'use strict';
/* Tests hors voiture : noyau, presets, dessin, protocole, manifest.
 * Usage : node tools/test_all.js   (aucun SDK BMW, aucun reseau) */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = path.join(root, 'apps', 'f40_widgets');
var core = require(path.join(app, 'core'));
var draw = require(path.join(app, 'draw'));
var presets = require(path.join(app, 'presets'));
var screens = require(path.join(app, 'screens'));
var overlay = require(path.join(app, 'overlay'));
var client = require(path.join(app, 'cluster_client'));

var n = 0;
function ok(cond, msg) { n++; assert(cond, msg); }
function eq(a, b, msg) { n++; assert.strictEqual(a, b, msg + ' (' + a + ' !== ' + b + ')'); }

/* ---- vitesse / regime ---- */
eq(core.decodeSpeed({ speedVehicleCentreOfGravity: 3200 }), 50, 'vitesse 3200 brut = 50 km/h');
eq(core.decodeSpeed({ speedVehicleCentreOfGravity: 65535 }), null, 'vitesse invalide');
eq(core.decodeRpm({ actualValueRPMEngineCrankshaft: 23200 }), 5800, 'regime x0.25');
eq(core.decodeRpm({ actualValueRPMEngineCrankshaft: 65535 }), null, 'regime invalide');

/* ---- panneaux camera ---- */
var signs = core.decodeCameraSigns({
    trafficSignRecognition: { numberSigns: 3, speedLimitUnit: 'KM_H' },
    trafficSign: [
        { type: 'SPEED_LIMIT', value: 50, location: { x: 80, y: -4 } },
        { type: 20, value: 0, location: { x: 120, y: 3 } },
        { type: 'SIGNAL_UNFILLED', value: 0, location: { x: 0, y: 0 } }
    ]
});
eq(signs.length, 2, 'panneau non rempli ignore');
eq(signs[0].kind, 'limit', 'limitation camera');
eq(signs[0].distM, 80, 'distance panneau');
eq(signs[1].kind, 'stop', 'STOP type 20');
eq(core.signKind(21), 'giveway', 'cedez type 21');
eq(core.signKind('DS_ROAD_WORKS'), null, 'type inconnu jamais dessine comme sur');

/* ---- fusion ---- */
var fused = core.decodeFusedSigns({
    presentClassLimitSpeed: 10, nextClassLimitSpeed: 6,
    presentWithdrawalLimitSpeed: 0, recognitionNoPassing: 1,
    unitOfMeasurementSpeedLimit: 1
});
eq(fused.limit, 50, 'classe 10 x5 = 50');
eq(fused.nextLimit, 30, 'prochaine limitation 30');
eq(fused.noPassing, true, 'interdiction de depasser');
eq(core.decodeFusedSigns({ presentClassLimitSpeed: 254 }).limit, null, 'classe 254 = aucune');

/* ---- feu ---- */
eq(core.decodeForesight({ dispForesightEvent: 'AMPEL_ROT' }), 'red', 'prevision rouge');
eq(core.decodeForesight({ dispForesightEvent: 15 }), 'green', 'prevision vert');
eq(core.decodeForesight({ dispForesightEvent: 0 }), null, 'prevision aucune');
var cam = core.decodeCameraLight({ trafficLightID: 3, trafficLightColor: 2,
    trafficLightPositionX: 65, trafficLightPositionY: -2 });
eq(cam.present, true, 'feu camera present');
eq(cam.distM, 65, 'distance feu');
eq(core.decodeCameraLight({ trafficLightID: 63, trafficLightColor: 15 }).present, false, 'feu absent');
eq(core.cameraLightColour(0, 'b', null), 'red', 'code B rouge');
eq(core.cameraLightColour(2, 'b', null), 'green', 'code B vert');
eq(core.cameraLightColour(2, 'auto', { green: null, red: [], yellow: [] }), 'unknown',
   'auto sans apprentissage : aucune couleur affirmee');
eq(core.cameraLightColour(7, 'auto', { green: 7, red: [1], yellow: [] }), 'green', 'code appris');

/* apprentissage : deux arrets au rouge puis departs */
var learner = core.createLightLearner(null);
var t = 100000;
for (var cycle = 0; cycle < 3; cycle++) {
    learner.note(1, 0, t); learner.note(1, 0, t + 6000);       // arrete, code 1
    learner.note(4, 0, t + 7000);                              // rouge+orange bref
    learner.note(7, 12, t + 8000);                             // reparti, code 7
    t += 30000;
}
eq(learner.learned().green, 7, 'vert appris apres votes');
ok(learner.learned().red.indexOf(1) >= 0, 'rouge appris');

/* ---- voie ---- */
var lane = core.decodeLane({
    laneBoundaryFront: [
        { statusMeasurement: 'ELEMENT_MEASURED', modelQualifier: 0, existenceProbability: 0.95,
          pointSegment1: { x: 0, y: 1.8, commonPoint2DInvalidFlags: 252 },
          baseSegment1: { angle: 0.4, commonClothoidBaseInvalidFlags: 252 } },
        { statusMeasurement: 'ELEMENT_MEASURED', modelQualifier: 0, existenceProbability: 0.9,
          pointSegment1: { x: 0, y: -1.7, commonPoint2DInvalidFlags: 252 },
          baseSegment1: { angle: 0.4, commonClothoidBaseInvalidFlags: 252 } }
    ],
    laneBoundaryPropertiesFront: [{ typeInfo: { type: 'DASHED' } }, { typeInfo: { type: 'SOLID' } }],
    laneRecognitionFront: { widthEgoLane: 3.5, laneRecognitionInvalidFlags: 254 }
});
ok(lane && lane.left.y === 1.8 && lane.right.y === -1.7, 'voie gauche/droite');
eq(lane.left.dashed, true, 'ligne discontinue');
eq(core.decodeLane({ laneBoundaryFront: [] }), null, 'pas de voie inventee');

/* ---- voiture devant ---- */
var gap = core.createGap();
gap.fine({ frontVehicleGapX: 384, frontVehicleObjectID: 5,
           qualifierEventDataFunctionFrontVehicle: 1 }, 1000);
eq(gap.now(1000, 50).gapM, 24, 'distance fine 384/16 = 24 m');
ok(Math.abs(gap.now(1000, 50).sec - 1.73) < 0.02, 'temps de suivi');
eq(gap.now(1000 + 2600, 50), null, 'distance perimee apres 2,5 s');
gap.fine({ frontVehicleGapX: 0, frontVehicleObjectID: 250 }, 5000);
eq(gap.now(5000, 50), null, 'aucune voiture devant');

/* ---- etat complet, peremptions, securite ---- */
var st = core.createState({});
st.feed('speed', { speedVehicleCentreOfGravity: 3200 }, 1000);
st.feed('rpm', { actualValueRPMEngineCrankshaft: 24000 }, 1000);
st.feed('signs', { trafficSignRecognition: { numberSigns: 1, speedLimitUnit: 1 },
                   trafficSign: [{ type: 5, value: 50, location: { x: 80, y: 0 } }] }, 1000);
st.feed('fused', { presentClassLimitSpeed: 10, nextClassLimitSpeed: 6, recognitionNoPassing: 1 }, 1000);
var m = st.model(1500, {});
eq(m.speedKmh, 50, 'modele vitesse');
eq(m.moving, true, 'en mouvement');
ok(m.signs.some(function (s) { return s.kind === 'next_limit' && s.value === 30; }),
   'prochaine limitation fusionnee');
ok(m.signs.some(function (s) { return s.kind === 'no_overtaking'; }), 'depassement interdit fusionne');
eq(m.signs.filter(function (s) { return s.kind === 'limit'; }).length, 1, 'pas de limitation en double');
ok(m.shift && m.shift.flash, 'shift flash a 6000 tr/min');
var stale = st.model(1000 + 20000, {});
eq(stale.speedKmh, null, 'vitesse perimee = inconnue, jamais affichee');
eq(stale.signs.length, 0, 'panneaux perimes disparus');
eq(stale.shift, null, 'pas de shift sans regime frais');

/* demo etiquetee, jamais melangee */
var demo = core.demoModel(5000);
eq(demo.demo, true, 'demo etiquetee');
ok(demo.signs.length >= 2 && demo.light && demo.lane && demo.gap, 'demo complete');

/* verrouillage en roulant */
eq(core.canApply('m_sport', 50, presets.OFF_ID).ok, false, 'changement bloque en roulant');
eq(core.canApply(presets.OFF_ID, 130, presets.OFF_ID).ok, true, 'off toujours possible');
eq(core.canApply('m_sport', null, presets.OFF_ID).ok, false, 'vitesse inconnue = bloque');
eq(core.canApply('m_sport', 0, presets.OFF_ID).ok, true, 'a l\'arret ok');

/* ---- presets ---- */
ok(presets.PRESETS.length >= 24 && presets.PRESETS.length <= 36,
   'entre 24 et 36 presets : ' + presets.PRESETS.length);
var ids = {};
presets.PRESETS.forEach(function (p) {
    ok(!ids[p.id], 'id unique ' + p.id); ids[p.id] = true;
    ok(p.name && p.desc, 'nom + description FR ' + p.id);
    ok(['waze_big', 'waze_small', 'orig', 'data'].indexOf(p.center) >= 0, 'centre valide ' + p.id);
    ok(['top', 'left', 'right', 'bottom', 'off'].indexOf(p.signs) >= 0, 'panneaux valides ' + p.id);
    ok(p.palette && p.palette.accent, 'palette ' + p.id);
});
eq(presets.byId(presets.DEFAULT_ID).center, 'waze_big', 'defaut = M + Waze grand');
ok(presets.PRESETS.some(function (p) { return p.center === 'orig'; }), 'variantes origine');
ok(presets.PRESETS.filter(function (p) { return p.center === 'waze_big'; }).length >= 3,
   'variantes Waze grand');

/* chaque preset dessine, dans la zone autorisee uniquement */
presets.PRESETS.forEach(function (p) {
    var list = draw.overlayOps(demo, p);
    ok(list && list.length > 3, 'overlay dessine ' + p.id);
    list.forEach(function (op) {
        var pts = op.pts || [[op.x, op.y]];
        pts.forEach(function (pt) {
            if (pt[0] === undefined) return;
            ok(pt[0] >= 540 && pt[0] <= 1380, p.id + ' x dans zone centrale : ' + pt[0]);
            ok(pt[1] >= -40 && pt[1] <= 660, p.id + ' y hors bande voyants : ' + pt[1]);
        });
    });
    var o = draw.ops();
    draw.clusterPreview(o, 0, 0, 768, 288, p, demo);
    ok(o.list.length > 10, 'apercu compteur ' + p.id);
    var svg = draw.toSvg(o.list, 768, 288, '#000');
    ok(svg.indexOf('<svg') === 0 && svg.length > 500, 'SVG apercu ' + p.id);
});
/* rien a montrer -> null (layer cache) */
var empty = { demo: false, now: 0, speedKmh: 0, rpm: null, signs: [], light: null,
              lane: null, gap: null, shift: null };
eq(draw.overlayOps(empty, presets.byId('b_complet')), null, 'rien a montrer = layer cache');

/* ---- galerie / diagnostic ---- */
var items = screens.galleryList(['m_sport']);
eq(items[0].id, presets.OFF_ID, 'retour BMW/off en premier');
eq(items[1].id, 'm_sport', 'favori ensuite');
eq(items.length, presets.PRESETS.length + 1, 'galerie complete');
var g = screens.galleryOps({ items: items, page: 0, selectedId: 'b_complet',
    activeId: 'b_complet', favourites: ['m_sport'], moving: false, message: '', demoOn: false }, demo);
ok(g.length > 100, 'galerie dessinee');
var d = screens.diagOps({ version: 'v0.1.0', presetName: 'B complet', model: m,
    diag: st.diag(1500), overlay: { ready: true, shown: true, targets: 'map:1088x480,panel:1920x720',
    backend: 'id7', connects: 1, lastFrameAgeMs: 100, lastError: '' },
    waze: 'etat showing · cible map', settingsLine: 'show=on' });
ok(d.length > 20, 'diagnostic dessine');

/* ---- protocole cluster-render (framing) ---- */
var jm = client.jsonMessage({ op: 'hello', app: 'f40_widgets', proto: 1 });
eq(jm[4], 0x4a, 'type J');
eq(jm.readUInt32LE(0), jm.length - 4, 'longueur JSON');
var fm = client.frameMessage(1, 42, [{ x: 0, y: 0, w: 2, h: 1 }], Buffer.alloc(8));
eq(fm[4], 0x46, 'type F');
eq(fm.readUInt32LE(5), 1, 'ref frame');
eq(fm.readUInt16LE(17), 1, 'rects frame');

/* diff pixels */
var a = Buffer.alloc(4 * 4 * 4), b = Buffer.from(a);
b[(1 * 4 + 2) * 4] = 255;
var r = overlay.diffRect(a, b, 4, 4);
ok(r && r.x === 2 && r.y === 1 && r.w === 1 && r.h === 1, 'rectangle modifie minimal');
eq(overlay.diffRect(a, a, 4, 4), null, 'aucun changement = aucun envoi');

/* ---- manifest / repo ---- */
var manifest = JSON.parse(fs.readFileSync(path.join(app, 'app.json'), 'utf8'));
eq(manifest.id, 'f40_widgets', 'id manifest');
eq(manifest.startType, 'autostart', 'autostart');
ok(manifest.requires['cluster-render'], 'dependance cluster-render declaree');
Object.keys(manifest.signals).forEach(function (iface) {
    var spec = manifest.signals[iface];
    Object.keys(spec).forEach(function (k) {
        if (k[0] !== '_') {
            ok(spec[k].indexOf('w') < 0, 'lecture seule : ' + iface + '.' + k);
        }
    });
    if (!/Vehicle2|CDS/.test(iface)) {
        ok(spec._optional, 'interface incertaine optionnelle : ' + iface);
    }
});
var presetSetting = manifest.settings.filter(function (s) { return s.key === 'preset'; })[0];
eq(presetSetting.options.length, presets.PRESETS.length, 'reglage preset = tous les designs');
presetSetting.options.forEach(function (opt) {
    ok(presets.byId(opt[0]), 'option preset connue ' + opt[0]);
});
ok(manifest.screens[0].buttons.length <= 4, 'max 4 boutons canvas');
var repo = JSON.parse(fs.readFileSync(path.join(root, 'mgu-repo.json'), 'utf8'));
eq(repo.schema, 1, 'mgu-repo schema 1');
ok(repo.apps.build && repo.apps.build.sdk === 'oap-sdk', 'build Store sur l\'unite');
ok(!repo.apps.build.network || repo.apps.build.network.length === 0, 'aucun reseau au build');

/* aucun VIN / telemetrie / reseau dans le code de l'app */
['main.js', 'core.js', 'draw.js', 'overlay.js', 'screens.js', 'presets.js', 'cluster_client.js']
.forEach(function (f) {
    var src = fs.readFileSync(path.join(app, f), 'utf8');
    ok(!/https?:\/\//.test(src.replace('http://www.w3.org/2000/svg', '')), f + ' sans URL reseau');
    ok(!/\bvin\b/i.test(src.replace(/aucun VIN|jamais|VIN lu|Aucun VIN/g, '')), f + ' sans VIN');
    ok(!/require\(['"](http|https|dns|dgram)['"]\)/.test(src), f + ' sans module reseau');
    ok(!/\?\.|\?\?/.test(src), f + ' compatible Node 8 (pas de ?. ni ??)');
});

console.log('OK - ' + n + ' assertions, ' + presets.PRESETS.length + ' presets');
