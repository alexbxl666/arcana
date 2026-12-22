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
FakeClient.prototype.hostMap = function (r, l) { this.hosted = [r, l]; };
FakeClient.prototype.unhostMap = function () { this.hosted = null; };
FakeClient.prototype.status = function () {
    return { ready: true, connects: 1, lastError: '', pendingBytes: 0, pendingMessages: 0,
             hello: { targets: 'panel:1920x720', backend: 'id7' } };
};

var model = core.demoModel(6000), off = false;
var fc = new FakeClient();
var ov = startOverlay({
    log: { info: function () {}, warn: function () {} },
    getModel: function () { return model; },
    getPreset: function () { return presets.byId('id8_road'); },
    isOff: function () { return off; },
    Canvas: FakeCanvas, client: fc
});
assert.strictEqual(fc.layer.target, 'panel');
assert.strictEqual(fc.layers[0].kind, 'effect', 'masque effect plein panel');
assert.strictEqual(fc.layers[0].h, 640, 'backdrop arrete a 640, strip/voyants natifs libres');
assert.ok(fc.layers[0].fs.indexOf('discard') < 0, 'aucune encoche panneau natif (0.4.1)');
assert.strictEqual(fc.layers[5].kind, 'effect', 'masque strip effect separe (0.4.1)');
assert.deepStrictEqual([fc.layers[5].x, fc.layers[5].y, fc.layers[5].w, fc.layers[5].h], [0, 636, 1920, 84], 'masque strip y636-720 ligne/panneau/droite (0.4.1)');
assert.strictEqual(fc.layers[0].exclusive, 1, 'backdrop exclusive');
assert.strictEqual(fc.layers[0].contend, 1, 'backdrop contend');
assert.ok(fc.layers.length === 6, 'backdrop + tuiles ciblees ID8 + masque strip');
assert.strictEqual(fc.layers[1].x, 0, 'tuile gauche au bord');
assert.ok(fc.layers.slice(1, 5).every(function (t) {
    return t.w < 1920 && t.iw === t.w && t.ih === t.h && t.sampling === 'nearest';
}), 'tuiles ciblees pleine resolution, aucune demi-resolution');
assert.strictEqual(fc.layer.klass, 'content');
assert.ok(fc.frames >= 1 && fc.vis.indexOf(true) >= 0, 'frame envoyee, layer affiche');
assert.ok(fc.hosted && fc.hosted[1] === 'f40_widgets/road', 'carte hebergee layout road');
assert.deepStrictEqual(fc.hosted[0], { x: 288, y: 86, w: 1344, h: 500 },
    'carte large 1344x500 a (288,86) derriere digitaux fumes (0.3.8)');
model = { demo: false, now: 0, speedKmh: 0, rpm: null, signs: [], light: null,
          lane: null, gap: null, shift: null };
ov._tick();
assert.strictEqual(fc.vis[fc.vis.length - 1], false, 'rien a montrer = cache');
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
off = true; ov._tick();
assert.strictEqual(fc.vis[fc.vis.length - 1], false, 'off = cache immediat');
assert.strictEqual(fc.hosted, null, 'off = unhost carte');
ov.stop();
console.log('OK - overlay integration, frames=' + fc.frames);
