'use strict';
/* Integration overlay hors voiture : faux canvas kit + faux cluster-render.
 * Verifie affichage, cache fail-safe (rien a montrer / off), geometrie. */
var assert = require('assert');
var path = require('path');
var app = path.join(__dirname, '..', 'apps', 'f40_widgets');
var startOverlay = require(path.join(app, 'overlay')).startOverlay;
var core = require(path.join(app, 'core'));
var presets = require(path.join(app, 'presets'));
var EventEmitter = require('events');

function FakeCanvas(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); }
FakeCanvas.prototype.clear = function () { this.d.fill(0); };
FakeCanvas.prototype._px = function (x, y) {
    x = Math.max(0, Math.min(this.w - 1, x | 0)); y = Math.max(0, Math.min(this.h - 1, y | 0));
    var i = (y * this.w + x) * 4; this.d[i] = 200; this.d[i + 3] = 255;
};
FakeCanvas.prototype.fillRect = function (x, y) { this._px(x, y); };
FakeCanvas.prototype.roundRect = function (x, y) { this._px(x, y); };
FakeCanvas.prototype.strokeRoundRect = function () {};
FakeCanvas.prototype.circle = function (x, y) { this._px(x, y); };
FakeCanvas.prototype.arc = function () {};
FakeCanvas.prototype.line = function (x, y) { this._px(x, y); };
FakeCanvas.prototype.convex = function (pts) { this._px(pts[0][0], pts[0][1]); };
FakeCanvas.prototype.text = function (s, x, y) { this._px(x, y); return 10; };

function FakeClient() { EventEmitter.call(this); this.vis = []; this.frames = 0; }
FakeClient.prototype = Object.create(EventEmitter.prototype);
FakeClient.prototype.setLayer = function (o) { this.layer = o; };
FakeClient.prototype.setLayers = function (l) { this.layers = l; this.layer = l[0]; };
FakeClient.prototype.connect = function () { this.emit('ready', { targets: 'panel:1920x720' }); };
FakeClient.prototype.setVisible = function (v) { this.vis.push(v); };
FakeClient.prototype.dropLayer = function () {};
FakeClient.prototype.close = function () {};
FakeClient.prototype.pixels = function (rects, px, ref) { this.frames++; this.lastRects = rects; this.lastRef = ref; this.lastBytes = px.length; return true; };
FakeClient.prototype.uniform = function (ref, name, values, type) { this.uniforms = (this.uniforms||0)+1; return true; };
FakeClient.prototype.removeFrom = function (ref) { this.layers = this.layers.slice(0, ref-1); };
FakeClient.prototype.replaceFrom = function (ref, list, vis) {
    this.replaced = (this.replaced || 0) + 1;
    this.layers = this.layers.slice(0, ref - 1).concat(list);
};
FakeClient.prototype.hostMap = function (r, l) { this.hosted = [r, l]; };
FakeClient.prototype.unhostMap = function () { this.hosted = null; };
FakeClient.prototype.setCutouts = function (r) { this.cutouts = r; };
FakeClient.prototype.clearCutouts = function () { this.cutouts = null; };
FakeClient.prototype.status = function () {
    return { ready: true, connects: 1, lastError: '', pendingBytes: 0, pendingMessages: 0,
             hello: { targets: 'panel:1920x720', backend: 'id7' } };
};

var model = core.demoModel(6000), off = false, presetId = 'id8_road';
var fc = new FakeClient();
var ov = startOverlay({
    log: { info: function () {}, warn: function () {} },
    getModel: function () { return model; },
    getPreset: function () { return presets.byId(presetId); },
    isOff: function () { return off; },
    Canvas: FakeCanvas, client: fc
});
assert.strictEqual(fc.layer.target, 'panel');
assert.strictEqual(fc.layers[0].kind, 'effect', 'masque effect plein panel');
assert.strictEqual(fc.layers[0].h, 640, 'backdrop arrete a 640, strip/voyants natifs libres');
assert.ok(fc.layers[0].fs.indexOf('p.y > 640.0') >= 0 && fc.layers[0].fs.indexOf('riseY') >= 0 && fc.layers[0].fs.indexOf('592.0') >= 0, 'montee centrale restauree y592 plateau 830-1090 (0.5.3)');
assert.ok(fc.layers[0].fs.indexOf('linePatch') < 0 && fc.layers[0].fs.indexOf('if (p.x > 760.0 && p.x < 1160.0 && p.y > riseY) discard;') >= 0 && fc.layers[0].fs.indexOf('underRise') < 0, 'sous montee transparente, natif entier, aucun patch lignes (0.5.8)');
assert.ok(fc.layers.some(function(l){return l.y===636 && l.kind==='effect';}), 'masque strip restaure y636 (0.4.7)');
assert.strictEqual(fc.layers[0].exclusive, 1, 'backdrop exclusive');
assert.strictEqual(fc.layers[0].contend, 1, 'backdrop contend');
assert.ok(fc.layers.length === 13, 'backdrop + tuiles + strip + 7 fx effects (0.5.0)');
assert.strictEqual(fc.layers[1].x, 0, 'tuile gauche au bord');
assert.ok(fc.layers.slice(1, 5).every(function (t) {
    return t.w < 1920 && t.iw === t.w && t.ih === t.h && t.sampling === 'nearest';
}), 'tuiles ciblees pleine resolution, aucune demi-resolution');
assert.strictEqual(fc.layer.klass, 'content');
assert.ok(fc.frames >= 1 && fc.vis.indexOf(true) >= 0, 'frame envoyee, layer affiche');
assert.ok(fc.uniforms >= 1 && ov.status().fxStage === 2 && ov.status().fxSent >= 1, 'fx uniforms envoyes, diagnostic fx2');
assert.ok(fc.hosted && fc.hosted[1] === 'f40_widgets/road_center', 'carte hebergee layout road_center centre (0.5.9)');
assert.deepStrictEqual(fc.hosted[0], { x: 288, y: 86, w: 1344, h: 530 },
    'Waze descend jusqu a la ligne bleue basse y616 gauche/droite (0.5.8)');
assert.ok(Array.isArray(fc.cutouts) && fc.cutouts.length === 5 &&
    fc.cutouts.every(function (r) { return r.y + r.h === 616 && r.x >= 760 && r.x + r.w <= 1160; }),
    'cutouts sous montee : natif entier, trait bleu non coupe (0.5.8)');
model = { demo: false, now: 0, speedKmh: 0, rpm: null, signs: [], light: null,
          lane: null, gap: null, shift: null };
ov._tick();
assert.strictEqual(ov.status().shown, true, 'regime brievement absent = hysteresis, pas de masquage/telephone deconnecte (0.7.5)');
model = core.demoModel(7000); ov._tick();
assert.strictEqual(fc.vis[fc.vis.length - 1], true, 'reaffiche quand donnees reviennent');
/* 0.3.1 : changement du dixieme de regime = renvoi complet tuile droite */
model = { demo: false, now: 8000, speedKmh: 0, rpm: 0, signs: [], light: null,
          lane: null, gap: null, shift: null, mode: 'COMFORT' };
ov._tick();
model = { demo: false, now: 8100, speedKmh: 0, rpm: 897, signs: [], light: null,
          lane: null, gap: null, shift: null, mode: 'COMFORT' };
ov._tick();
assert.ok(fc.lastRef >= 2, 'tuile image renvoyee apres 897 tr/min');
assert.ok(fc.lastBytes < 200000,
    'diff par blocs, pas de renvoi complet (upload non sature)');
for (var settle = 0; settle < 12; settle++) ov._tick(); // lissage regime converge
var framesBefore = fc.frames;
ov._tick();
assert.strictEqual(fc.frames, framesBefore,
    'signature inchangee = aucun redessin/envoi (pas image figee forcee)');
assert.ok(ov.status().framesSent >= 1 && ov.status().lastFrameAgeMs !== null,
    'diagnostic frames envoyees + age reel');
/* 0.5.3 volatile seul : panneau qui expire/revient ne refait pas le fond */
var fondsBefore = ov.status().staticRedraws;
model = { demo: false, now: 9000, speedKmh: 0, rpm: 897, signs: [{kind:'limit',value:50,distM:null}], light: null,
          lane: null, gap: null, shift: null, mode: 'COMFORT' };
ov._tick();
model = { demo: false, now: 9100, speedKmh: 0, rpm: 897, signs: [], light: null,
          lane: null, gap: null, shift: null, mode: 'COMFORT' };
ov._tick();
assert.strictEqual(ov.status().staticRedraws, fondsBefore,
    'panneau volatile expire/revient sans redessin fond complet (0.5.3 coupure 3-4 s)');
/* 0.8.0 bascule Road -> Couleurs -> Road : layers recrees,
 * Couleurs = 2 tuiles transparentes seules, aucun backdrop/host */
off = false; model = core.demoModel(9500); model.demo = false;
presetId = 'couleurs'; ov._tick();
assert.strictEqual(ov.status().layerMode, 'couleurs', 'diagnostic mode Couleurs');
assert.strictEqual(fc.layers.length, 2, 'Couleurs : 2 tuiles seulement');
assert.ok(fc.layers.every(function (l) { return !l.kind || l.kind === 'image'; }),
    'Couleurs : aucun layer effect opaque (backdrop/strip absents)');
assert.strictEqual(fc.hosted, null, 'Couleurs : carte deshebergee, natif entier');
assert.strictEqual(ov.status().shown, true, 'Couleurs affiche');
assert.ok(ov.status().colourSig.indexOf('preset|sunset') === 0, 'preset Sunset par defaut 0.8.1');
presetId = 'id8_road'; ov._tick();
assert.strictEqual(ov.status().layerMode, 'id8', 'retour Road layers ID8');
assert.strictEqual(fc.layers.length, 13, 'retour Road : 13 layers restaures');
assert.ok(fc.hosted, 'retour Road : carte re-hebergee');
/* 0.7.5 anti-cycle : transitoire vitesse/regime ne masque pas,
 * ne desheberge pas la carte, aucun unhost/rehost telephone */
off = false; model = core.demoModel(9600); model.demo = false; ov._tick();
var hostedBefore = fc.hosted;
model = Object.assign({}, model, { speedKmh: null, rpm: null });
ov._tick(); ov._tick();
assert.strictEqual(fc.hosted, hostedBefore, 'transitoire : carte toujours hebergee, pas de cycle unhost/rehost (0.7.5)');
assert.strictEqual(ov.status().shown, true, 'transitoire bref : compteur garde affiche (hysteresis 0.7.5)');
model = core.demoModel(9700); model.demo = false; ov._tick();
assert.strictEqual(fc.hosted, hostedBefore, 'retour signal : aucun rehost (0.7.5)');
off = true; ov._tick();
assert.strictEqual(fc.vis[fc.vis.length - 1], false, 'off = cache immediat');
assert.ok(ov.status().hideCount >= 1 && ov.status().hideReason, 'raison masquage journalisee diagnostic (0.7.5)');
assert.strictEqual(fc.hosted, null, 'off = unhost carte');
assert.strictEqual(fc.cutouts, null, 'off = cutouts effaces (0.5.8)');
/* 0.9.0 page BC temporaire Road + watchdog/erreurs */
off = false; presetId = 'id8_road';
model = core.demoModel(9800); model.demo = false;
model.bcPage = { title: 'Musique', lines: ['Titre', 'Artiste'] };
var framesPage = fc.frames; ov._tick();
assert.ok(fc.frames > framesPage, 'page BC Road envoyee (volatile)');
model = core.demoModel(9900); model.demo = false; ov._tick();
assert.strictEqual(ov.status().shown, true, 'page effacee : compteur garde');
assert.strictEqual(typeof ov.status().watchdogTrips, 'number', 'watchdog diagnostic');
assert.strictEqual(ov.status().errors, 0, 'erreurs diagnostic a zero');
ov.stop();
/* erreurs persistantes : effacement complet + alerte, pas de fige */
var fc2 = new FakeClient(), alerts = [];
var ov2 = startOverlay({
    log: { info: function () {}, warn: function () {} },
    getModel: function () { throw new Error('modele casse'); },
    getPreset: function () { return presets.byId('id8_road'); },
    isOff: function () { return false; },
    onAlert: function (m) { alerts.push(m); },
    Canvas: FakeCanvas, client: fc2
});
for (var ei = 0; ei < 6; ei++) ov2._tick();
assert.ok(alerts.length >= 1, 'alerte ecran central apres erreurs persistantes');
assert.ok(ov2.status().lastAlert.indexOf('retour BMW') >= 0,
    'message retour BMW explicite');
ov2.stop();
console.log('OK - overlay integration, frames=' + fc.frames);
