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
var id8 = require(path.join(app, 'id8'));

var n = 0;
function ok(cond, msg) { n++; assert(cond, msg); }
function eq(a, b, msg) { n++; assert.strictEqual(a, b, msg + ' (' + a + ' !== ' + b + ')'); }

/* ---- vitesse / regime ---- */
eq(core.decodeSpeed({ speedVehicleCentreOfGravity: 3200 }), 50, 'vitesse 3200 brut = 50 km/h');
eq(core.decodeSpeed({ speedVehicleCentreOfGravity: 65535 }), null, 'vitesse invalide');
eq(core.decodeRpm({ actualValueRPMEngineCrankshaft: 23200 }), 5800, 'regime x0.25');
eq(core.decodeRpm({ actualValueRPMEngineCrankshaft: 65535 }), null, 'regime invalide');

/* ---- carburant / temperatures (0.3.5) ---- */
var tank = core.decodeTank({ rangeFuelKilometre: 295, fuelTankLevelLitre: 21,
    fuelTankLevelLeftLitre: 0, mileageKilometre: 123456 });
eq(tank.rangeKm, 295, 'autonomie KombiIF par nom de champ');
eq(tank.litres, 21, 'niveau litres total, pas la moitie gauche');
var temps = core.decodeTemps({ temperatureEngineDrive: 140,
    temperatureEngineOilDrive: 153 });
eq(temps.coolantC, 92, 'refroidissement CDS brut-48');
eq(temps.oilC, 105, 'huile CDS brut-48');
eq(core.decodeTemps({ temperatureEngineDrive: 255,
    temperatureEngineOilDrive: 255 }), null, 'temperatures invalides 255');
var gaugeState = core.createState();
gaugeState.feed('speed', { speedVehicleCentreOfGravity: 0 }, 1000);
gaugeState.feed('rpm', { actualValueRPMEngineCrankshaft: 3600 }, 1000);
gaugeState.feed('tank', { rangeFuelKilometre: 295, fuelTankLevelLitre: 21 }, 1000);
gaugeState.feed('temps', { temperatureEngineDrive: 140,
    temperatureEngineOilDrive: 153 }, 1000);
var gaugeModel = gaugeState.model(1000, { tankLitres: 42 });
eq(gaugeModel.fuel, 0.5, 'jauge essence 21/42 L');
eq(gaugeModel.rangeKm, 295, 'autonomie modele');
eq(gaugeModel.oil, 0.55, 'jauge huile 105C sur echelle 50-150');
eq(gaugeModel.coolantC, 92, 'refroidissement modele');
eq(gaugeState.model(1000, { tankLitres: 50 }).fuel, 0.42,
   'grand reservoir 50 L reglable');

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
eq(stale.signs.filter(function (s) { return s.kind !== 'limit'; }).length, 0,
   'panneaux courts perimes disparus, limitation courante conservee (0.7.5)');
/* 0.7.5 regression Alex : panneau 90 depasse, limitation toujours affichee */
var stLim = core.createState({});
stLim.feed('speed', { speedVehicleCentreOfGravity: 5760 }, 1000); /* 90 km/h */
stLim.feed('signs', { trafficSignRecognition: { numberSigns: 1, speedLimitUnit: 1 },
    trafficSign: [{ type: 5, value: 90, location: { x: 40, y: 0 } }] }, 1000);
for (var lt = 2000; lt <= 121000; lt += 1000) stLim.feed('speed', { speedVehicleCentreOfGravity: 5760 }, lt);
ok(stLim.model(31000, {}).signs.some(function (s) { return s.kind === 'limit' && s.value === 90; }),
   'limitation 90 encore affichee 30 s apres depassement (0.7.5)');
ok(stLim.model(121000, {}).signs.some(function (s) { return s.kind === 'limit' && s.value === 90; }),
   'limitation 90 encore affichee 120 s apres depassement (0.7.5)');
stLim.feed('signs', { trafficSignRecognition: { numberSigns: 1, speedLimitUnit: 1 },
    trafficSign: [{ type: 5, value: 50, location: { x: 60, y: 0 } }] }, 122000);
ok(stLim.model(122500, {}).signs.some(function (s) { return s.kind === 'limit' && s.value === 50; }) &&
   !stLim.model(122500, {}).signs.some(function (s) { return s.value === 90; }),
   'nouvelle limitation 50 remplace 90 (0.7.5)');
stLim.feed('fused', { presentClassLimitSpeed: 254, presentWithdrawalLimitSpeed: 1 }, 123000);
ok(!stLim.model(140000, {}).signs.some(function (s) { return s.kind === 'limit'; }),
   'fin de limitation explicite efface la limitation courante (0.7.5)');
eq(stLim.model(1000 + core.LIMIT_HOLD_MS + 300000, {}).signs.length, 0,
   'limitation bornee dans le temps, jamais eternelle (0.7.5)');
eq(stale.shift, null, 'pas de shift sans regime frais');

/* demo etiquetee, jamais melangee */
var demo = core.demoModel(5000);
eq(demo.demo, true, 'demo etiquetee');
ok(demo.signs.length >= 2 && demo.light && demo.lane && demo.gap, 'demo complete');

/* verrouillage en roulant */
eq(core.canApply('id8_road', 50, presets.OFF_ID).ok, false, 'changement bloque en roulant');
eq(core.canApply(presets.OFF_ID, 130, presets.OFF_ID).ok, true, 'off toujours possible');
eq(core.canApply('id8_road', null, presets.OFF_ID).ok, false, 'vitesse inconnue = bloque');
eq(core.canApply('id8_road', 0, presets.OFF_ID).ok, true, 'a l\'arret ok');

/* ---- presets ---- */
eq(presets.PRESETS.length, 2, 'galerie 0.8.0 : ID8 Road + Couleurs, ID8 M en pause');
var ids = {};
presets.PRESETS.forEach(function (p) {
    ok(!ids[p.id], 'id unique ' + p.id); ids[p.id] = true;
    ok(p.name && p.desc, 'nom + description FR ' + p.id);
    ok(['waze_big', 'waze_small', 'orig', 'data'].indexOf(p.center) >= 0, 'centre valide ' + p.id);
    ok(['top', 'left', 'right', 'bottom', 'off'].indexOf(p.signs) >= 0, 'panneaux valides ' + p.id);
    ok(p.palette && p.palette.accent, 'palette ' + p.id);
});
eq(presets.DEFAULT_ID, 'id8_road', 'defaut = ID8 Road');
ok(id8.DESIGNS.some(function (d) { return d.id === 'id8_m' && d.variant === 'm' && !d.planned; }), 'ID8 M code, plus planned (0.7.0)');

/* chaque preset dessine, dans la zone autorisee uniquement */
presets.PRESETS.forEach(function (p) {
    var list = draw.overlayOps(demo, p);
    ok(list && list.length > 3, 'overlay dessine ' + p.id);
    list.forEach(function (op) {
        var pts = op.pts || [[op.x, op.y]];
        pts.forEach(function (pt) {
            if (pt[0] === undefined) return;
            ok(pt[0] >= -20 && pt[0] <= 1940, p.id + ' x panel : ' + pt[0]);
            ok(pt[1] >= -40 && pt[1] <= 740, p.id + ' y panel : ' + pt[1]);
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
eq(draw.overlayOps(empty, presets.byId('id8_road')), null, 'sans regime frais = layer cache (BMW reapparait)');

/* ---- galerie / diagnostic ---- */
var items = screens.galleryList(['id8_road']);
eq(items[0].id, presets.OFF_ID, 'retour BMW/off en premier');
eq(items[1].id, 'id8_road', 'favori ensuite');
eq(items.length, presets.PRESETS.length + 1, 'galerie complete');
var g = screens.galleryOps({ items: items, page: 0, selectedId: 'id8_road',
    activeId: 'id8_road', favourites: ['id8_road'], moving: false, message: '', demoOn: false }, demo);
ok(g.length > 100, 'galerie dessinee');
/* 0.2.7 : le Recorder ecran central du kit n'a pas convex() (seulement
 * le Canvas compteur) - replayKit doit retomber sur quad(), sinon crash
 * a chaque frame et galerie noire (constate en voiture sur 0.2.6) */
var recCalls = { quad: 0, text: 0 };
var fakeRecorder = {
    fillRect: function () {}, roundRect: function () {}, strokeRoundRect: function () {},
    circle: function () {}, arc: function () {}, line: function () {},
    quad: function (pts) { recCalls.quad++; eq(pts.length, 4, 'quad Recorder 4 points'); },
    text: function () { recCalls.text++; }
};
draw.replayKit(fakeRecorder, g, 0, 0);
ok(recCalls.quad > 10, 'galerie rejouee sur Recorder sans convex (quad x' + recCalls.quad + ')');
ok(recCalls.text > 5, 'textes galerie rejoues sur Recorder');
var d = screens.diagOps({ version: 'v0.1.0', presetName: 'ID8 Road', model: m,
    diag: st.diag(1500), overlay: { ready: true, shown: true, targets: 'map:1088x480,panel:1920x720',
    backend: 'id7', connects: 1, lastFrameAgeMs: 100, lastError: '' },
    waze: 'etat showing · cible map', settingsLine: 'show=on' });
ok(d.length > 20, 'diagnostic dessine');

/* ---- protocole cluster-render (framing) ---- */
var jm = client.jsonMessage({ op: 'hello', app: 'f40_widgets', proto: 1 });
eq(jm[4], 0x4a, 'type J');
eq(jm.readUInt32LE(0), jm.length - 4, 'longueur JSON');
/* 0.3.0 : les evenements du service portent `ev`, pas `op`
 * (PROTOCOL.md). Lire ev.op ignorait le hello : ready restait false,
 * layer jamais cree, compteur natif (constate en voiture 0.2.7). */
var cc = new client.ClusterClient('f40_widgets');
cc.setLayer({ target: 'panel', x: 0, y: 0, w: 1920, h: 720 });
cc._event({ ev: 'hello', proto: 1, backend: 'id7',
            targets: 'map:1088x480,panel:1920x720,hud:480x240',
            host_layers: 1, host_layout: 1, cutout: 1 });
ok(cc.ready, 'hello ev -> ready');
ok(cc.hostLayers && cc.hostLayout, 'hello ev -> host_layers/layout lus');
ok(cc.cutoutSupported && cc.status().cutoutSupported, 'hello ev -> cutout lu (0.5.8)');
eq(cc.status().hello.backend, 'id7', 'hello ev -> backend conserve');
cc._event({ op: 'hello', backend: 'id8' });
eq(cc.status().hello.backend, 'id7', 'message op ignore cote service');
cc._event({ ev: 'error', op: 'layer', ref: 1, reason: "the service's pixel memory is full" });
ok(/pixel memory/.test(cc.lastError), 'cause layer refuse conservee');
cc._event({ ev: 'error', op: 'frame', ref: 1, reason: 'no such layer' });
ok(/pixel memory/.test(cc.lastError), 'no such layer secondaire necrase pas la cause');
eq(cc.status().layersFailed, 1, 'tuile refusee marquee');
var tileBytes = overlay.TILES.reduce(function (a, t) { return a + t.w * t.h * 8; }, 0);
ok(tileBytes > 5 * 1024 * 1024 && tileBytes < 7.95 * 1024 * 1024,
   'tuiles ciblees pleine resolution memoire pixel ~6,6 Mo (' +
   Math.round(tileBytes / 104857.6) / 10 + ' Mo, plafond partage 16 Mo)');
ok(overlay.TILES.length >= 4, 'tuiles ciblees instruments/digitaux/barres');
ok(overlay.TILE_SCALE === 1, 'aucune demi-resolution (qualite 0.3.3 effondree)');
ok(overlay.MASK_FS.indexOf('p.y > 640.0') >= 0 && overlay.MASK_FS.indexOf('585') < 0 && overlay.MASK_FS.indexOf('riseY') >= 0 && overlay.MASK_FS.indexOf('592.0') >= 0 && overlay.STRIP_MASK_FS.indexOf('centreWin') >= 0, 'montee centrale restauree plateau y592, natif dessous (0.5.3)');
var bottomTile = overlay.TILES.filter(function (t) { return t.y === 440; })[0]; /* 0.5.1 tuile basse etendue, titre musique dedans */
ok(bottomTile && bottomTile.x === 608 && bottomTile.x + bottomTile.w === 1312,
   'tuile basse centre jointive aux zones laterales, contour continu (0.3.7)');
ok(overlay.TILES[0].x + overlay.TILES[0].w >= 600 && overlay.TILES[1].x <= 1320 &&
   overlay.TILES.every(function (t) { return t.y <= 62; }) === false,
   'tuiles laterales couvrent zones instruments entieres (0.3.7)');
ok(overlay.TILES.every(function (t) { return t.y + t.h <= 640; }),
   'aucune tuile sur la strip native 640-720 (0.3.9)');
var diffA = Buffer.alloc(1920 * 720 * 4), diffB = Buffer.from(diffA);
diffB[((300 * 1920) + 1500) * 4] = 255;
var blockRects = overlay.tileDiffRects(diffA, diffB, 1920, overlay.TILES[1]);
eq(blockRects.length, 1, 'diff par blocs : un seul bloc modifie');
ok(blockRects[0].w <= 32 && blockRects[0].h <= 8,
   'diff par blocs borne 32x8 minimal (0.4.2)');
var ds = overlay.downsample2(Buffer.from([0,0,0,255, 40,40,40,255, 80,80,80,255, 120,120,120,255]), 2, 2);
eq(ds[0], 60, 'downsample2 moyenne 2x2');
cc.layers[0].failed = false;
ok(/pixel memory/.test(cc.status().lastError),
   'erreur service conservee au diagnostic, jamais masquee (0.3.4)');
/* 0.3.3 : PROTOCOL.md layer image, sampling = nearest|bilinear only.
 * 'linear' refuse en voiture (tuiles 0/4) : normalise en bilinear,
 * valeur inconnue en nearest, jamais envoye tel quel. */
var ccS = new client.ClusterClient('f40_widgets');
var sentLayers = [];
ccS._send = function (buf) {
    sentLayers.push(JSON.parse(buf.slice(5).toString('utf8'))); return true;
};
ccS.setLayers([
    { target: 'panel', x: 0, y: 0, w: 480, h: 720, iw: 240, ih: 360,
      klass: 'content', z: 10, opacity: 1, fps: 8, sampling: 'linear' },
    { target: 'panel', x: 480, y: 0, w: 480, h: 720, iw: 240, ih: 360,
      klass: 'content', z: 11, opacity: 1, fps: 8, sampling: 'bilinear' },
    { target: 'panel', x: 960, y: 0, w: 480, h: 720, iw: 240, ih: 360,
      klass: 'content', z: 12, opacity: 1, fps: 8, sampling: 'trilinear' },
    { target: 'panel', x: 1440, y: 0, w: 480, h: 720, iw: 240, ih: 360,
      klass: 'content', z: 13, opacity: 1, fps: 8 }
]);
ccS.layers.forEach(function (l) { ccS._makeLayer(l); });
eq(sentLayers.map(function (m) { return m.sampling; }).join(','),
   'bilinear,bilinear,nearest,nearest',
   'sampling normalise nearest|bilinear (0.3.3)');
ok(sentLayers.every(function (m) {
    return m.op === 'layer' && m.target === 'panel' && m.kind === 'image' &&
        m['class'] === 'content' && m.z >= -1000 && m.z <= 1000 &&
        m.x >= 0 && m.y >= 0 && m.x + m.w <= 1920 && m.y + m.h <= 720 &&
        m.iw === 240 && m.ih === 360 && m.visible === 0 &&
        m.opacity >= 0 && m.opacity <= 1 && m.fps === 8 &&
        m.exclusive === 0 && m.contend === 0 &&
        m.guide_hold === undefined && m.yield === undefined;
}), 'autres champs layer valides PROTOCOL.md (0.3.3)');
ok(fs.readFileSync(path.join(app, 'overlay.js'), 'utf8')
    .indexOf("sampling: 'nearest'") >= 0,
   'tuiles overlay pleine resolution sampling nearest (0.3.3)');
var ccE = new client.ClusterClient('f40_widgets');
var sentEffect = [];
ccE._send = function (buf) {
    sentEffect.push(JSON.parse(buf.slice(5).toString('utf8'))); return true;
};
ccE.setLayers([{ target: 'panel', kind: 'effect', x: 0, y: 0, w: 1920, h: 720,
                 klass: 'content', z: 0, exclusive: 1, contend: 1, fs: overlay.MASK_FS }]);
ccE._makeLayer(ccE.layers[0]);
ok(sentEffect[0].kind === 'effect' && sentEffect[0].fs === overlay.MASK_FS &&
   sentEffect[0].iw === undefined && sentEffect[0].sampling === undefined &&
   sentEffect[0]['class'] === 'content' && sentEffect[0].exclusive === 1 &&
   sentEffect[0].contend === 1,
   'backdrop effect content exclusive+contend (voie Cluster-3D 0.3.4)');
/* 0.3.0 : socket bloque, chaque tuile garde sa frame (photo 0.2.9 :
 * tuile droite perdue, Waze sur le compte-tours) */
var cc2 = new client.ClusterClient('f40_widgets');
cc2.setLayers([0,1,2,3,4].map(function (i) {
    return { target: 'panel', x: i * 100, y: 0, w: 100, h: 100 }; }));
cc2.ready = true;
var written = [];
cc2.sock = { write: function (b) { written.push(b); return written.length > 1; },
             once: function (ev, fn) { this._drain = fn; } };
for (var ti = 1; ti <= 5; ti++) {
    ok(cc2.pixels([{ x: 0, y: 0, w: 1, h: 1 }], Buffer.alloc(4), ti),
       'tuile ' + ti + ' en file FIFO');
    ok(cc2.pixels([{ x: 0, y: 0, w: 1, h: 1 }], Buffer.alloc(4), ti),
       'diff tuile ' + ti + ' en file FIFO sans ecraser');
}
eq(cc2.outQueue.length, 9, 'FIFO : 1 ecrite bloquee + 9 en attente, aucun diff ecrase');
ok(cc2.pendingBytes > 0 && cc2.status().pendingMessages === 9,
   'diagnostic file pendingBytes/messages');
cc2.sock._drain();
eq(cc2.outQueue.length, 0, 'drain vide la FIFO entierement');
eq(id8.parisHHMM(Date.UTC(2026, 11, 22, 14, 13)), '15:13',
   'heure Paris hiver UTC+1 (photo 0.2.9)');
eq(id8.parisHHMM(Date.UTC(2026, 6, 22, 13, 13)), '15:13',
   'heure Paris ete UTC+2');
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
['main.js', 'core.js', 'draw.js', 'id8.js', 'overlay.js', 'screens.js', 'presets.js', 'cluster_client.js', 'fx.js']
.forEach(function (f) {
    var src = fs.readFileSync(path.join(app, f), 'utf8');
    ok(!/https?:\/\//.test(src.replace('http://www.w3.org/2000/svg', '')), f + ' sans URL reseau');
    ok(!/\bvin\b/i.test(src.replace(/aucun VIN|jamais|VIN lu|Aucun VIN/g, '')), f + ' sans VIN');
    ok(!/require\(['"](http|https|dns|dgram)['"]\)/.test(src), f + ' sans module reseau');
    ok(!/\?\.|\?\?/.test(src), f + ' compatible Node 8 (pas de ?. ni ??)');
});

/* ---- ID8 Road : remplissage calcule, aucun D, fail-safe ---- */
ok(id8.scaleY(87, id8.SPEED_SCALE, id8.SPEED_Y) > id8.SPEED_Y[3] &&
   id8.scaleY(87, id8.SPEED_SCALE, id8.SPEED_Y) < id8.SPEED_Y[2], 'trait 87 entre 60 et 90');
eq(id8.scaleY(130, id8.SPEED_SCALE, id8.SPEED_Y), 346, 'trait 130 pile sur 130');
eq(id8.scaleY(4, id8.RPM_SCALE, id8.RPM_Y), 346, 'trait regime 4,0 pile sur 4 (v12)');
ok(id8.scaleY(200, id8.SPEED_SCALE, id8.SPEED_Y) < id8.scaleY(100, id8.SPEED_SCALE, id8.SPEED_Y),
   'remplissage monte avec la vitesse');
eq(id8.nearestIndex(87, id8.SPEED_SCALE), 3, 'valeur proche 90 en blanc');
var road = draw.overlayOps(demo, presets.byId('id8_road'));
var texts = road.filter(function (op) { return op.k === 'text'; }).map(function (op) { return op.s; });
ok(texts.indexOf('MANUELLE') >= 0 && texts.indexOf('COMFORT') >= 0, 'MANUELLE + COMFORT');
ok(!texts.some(function (t) { return /^[0-9]D$|^D[0-9]$/.test(t); }), 'aucun rapport D invente');
/* chiffres vectoriels v10, pas la police du kit : aucun texte chiffre,
 * les digitaux/echelles sont des quads de polygones */
ok(['87', '320', '4,0', '625'].every(function (t) { return texts.indexOf(t) < 0; }),
   'digitaux/echelles pas en police kit (polygones v10)');
ok(road.filter(function (op) { return op.k === 'poly'; }).length > 800,
   'rendu polygonal v10 (bandes, contour, chiffres, jauges, logo M)');
var go = draw.ops();
id8.glyphText(go, '87', 520.5, 280, 63, '#ffffff', { align: 'right', ratio: 0.9, sw: 0.21, gap: 0.12 });
var gxs = [], gys = [];
go.list.forEach(function (op) { (op.pts || []).forEach(function (pt) { gxs.push(pt[0]); gys.push(pt[1]); }); });
ok(Math.abs(Math.max.apply(null, gxs) - 520.5) < 1 && Math.abs(Math.min.apply(null, gys) - 280) < 1,
   'digital 87 ancre comme v10 (520,5 / 280 / h63)');
eq(id8.SPEED_Y[8], 98.5, 'echelle 320 a la hauteur v10');
eq(id8.RPM_Y[0], 605.5, 'regime 0 a la hauteur v12');
/* 0.2.3 v12 : deux angles seulement par cote (3 sommets par bord,
 * diagonales droites sans pli), miroir exact gauche/droite */
ok(id8.OUT_L.length === 3 && id8.IN_L.length === 3 &&
   id8.OUT_R.length === 3 && id8.IN_R.length === 3,
   'chevrons v12 deux angles, aucun pli intermediaire');
ok(id8.OUT_R.every(function (pt, i) { return pt[0] === 1920 - id8.OUT_L[i][0] && pt[1] === id8.OUT_L[i][1]; }) &&
   id8.IN_R.every(function (pt, i) { return pt[0] === 1920 - id8.IN_L[i][0] && pt[1] === id8.IN_L[i][1]; }),
   'chevrons symetriques v12 (miroir 1920-x)');
/* logo M compresse taille d'origine : bbox 70x32 (v12/v13 : 85x32) */
var mxs = [], mys = [];
id8.LOGO_M.forEach(function (poly) { poly.forEach(function (pt) { mxs.push(pt[0]); mys.push(pt[1]); }); });
eq(Math.max.apply(null, mxs) - Math.min.apply(null, mxs), 70, 'logo M largeur 70 (compresse)');
eq(Math.max.apply(null, mys) - Math.min.apply(null, mys), 32, 'logo M hauteur 32');
eq(Math.min.apply(null, mxs), 66.5, 'logo M x min 66,5');
eq(Math.max.apply(null, mxs), 136.5, 'logo M ancrage droit 136,5');
/* 0.2.4 v13 : barres exterieures pleines miroir, bande sombre decalee */
ok(id8.BAR_R.every(function (pt, i) { return Math.abs(pt[0] - (1920 - id8.BAR_L[i][0])) < 0.01 && pt[1] === id8.BAR_L[i][1]; }) &&
   id8.HALO_R.every(function (pt, i) { return Math.abs(pt[0] - (1920 - id8.HALO_L[i][0])) < 0.01 && pt[1] === id8.HALO_L[i][1]; }),
   'barres exterieures v13 symetriques (miroir 1920-x)');
ok(Math.abs(id8.BAR_L[5][0] - id8.BAR_L[0][0] - 15.7) < 0.01, 'barre bleue largeur horizontale 15,7 (v13)');
eq(id8.OUT_LT[0][0], 264, 'bande sombre gauche decalee v13');
eq(id8.OUT_RT[0][0], 1656, 'bande sombre droite decalee v13');
/* 0.2.5 v14 : tour interieur bleu tout le tour (plus de rouge a
 * droite), segment jaune 6-7 exact v14, segment rouge 7-8 original */
var id8Src = fs.readFileSync(path.join(app, 'id8.js'), 'utf8');
ok(id8Src.indexOf('#b4323f') < 0 && id8Src.indexOf('#2c0b13') < 0,
   'tour interieur sans rouge a droite (v14)');
ok(id8Src.indexOf('[p[7], p[8], p[9], p[0], p[1], p[2]]') >= 0 &&
   id8Src.indexOf('CONTOUR_B, 15') >= 0,
   'tour interieur bleu, bas un seul trait sans rails paralleles (0.5.1)');
ok(road.some(function (op) { return op.k === 'poly' && op.c === '#e8d64c'; }),
   'segment jaune regime dessine (v14)');
ok(id8.RPM_SEG_YELLOW[0][1] > id8.RPM_Y[7] && id8.RPM_SEG_YELLOW[1][1] < id8.RPM_Y[6],
   'segment jaune entre 7 et 6 (v14)');
ok(id8.RPM_SEG_RED[0][1] > id8.RPM_Y[8] && id8.RPM_SEG_RED[1][1] < id8.RPM_Y[7],
   'segment rouge entre 8 et 7 (original)');
ok(Math.abs((id8.RPM_SEG_YELLOW[0][0] - id8.RPM_SEG_RED[0][0]) - 34.7) < 0.01 &&
   Math.abs((id8.RPM_SEG_YELLOW[0][1] - id8.RPM_SEG_RED[0][1]) - 61.5) < 0.01,
   'segment rouge = jaune decale dun intervalle');
eq(core.decodeMode({ actualValueModeDrivingExperience: 5 }), 'COMFORT', 'mode FES comfort');
eq(core.decodeMode({ actualValueModeDrivingExperience: 99 }), null, 'mode inconnu = null');
eq(core.decodeMode({ actualValueModeDrivingExperience: 'SPORT' }), 'SPORT', 'mode nom SPORT');
eq(core.decodeMode({ actualValueModeDrivingExperience: 8 }), 'ECO PRO', 'mode code ECO');
var stRealMode = core.createState({});
stRealMode.feed('mode', { actualValueModeDrivingExperience: 2 }, 1000);
eq(stRealMode.model(2000, { driveMode: 'COMFORT' }).mode, 'SPORT',
   'mode reel voiture ecrase repli manuel (0.3.9)');
var layouts = JSON.parse(fs.readFileSync(path.join(app, 'cluster-map-layouts.json'), 'utf8'));
eq(layouts.layouts[0].name, 'road_center', 'layout carte road_center declare (0.5.9)');
eq(id8.MAP_LAYOUT, 'f40_widgets/road_center', 'host layout id coherent (0.5.9)');
/* 0.2.1 : carte plein hexagone, rectangle host = geometrie du layout
 * (1:1, aucune deformation), centre sur le panel, derriere les bandes */
eq(id8.MAP_RECT.x, 288, 'carte large derriere digitaux x288 (0.3.9)');
eq(id8.MAP_RECT.y, 86, 'carte y 86 sous contour haut (0.3.6)');
eq(id8.MAP_RECT.y + id8.MAP_RECT.h, 616, 'Waze descend jusqu a la ligne bleue basse y616 (0.5.8)');
eq(id8.MAP_RECT.w, layouts.layouts[0].w, 'largeur host = largeur layout');
eq(id8.MAP_RECT.h, layouts.layouts[0].h, 'hauteur host = hauteur layout');
eq(id8.MAP_RECT.x + id8.MAP_RECT.w, 1632, 'carte large jusqua 1632 (0.3.9)');
eq(id8.MAP_RECT.x + id8.MAP_RECT.w / 2, 960, 'carte centree panel');
ok(layouts.layouts[0].w % 4 === 0 && layouts.layouts[0].h % 2 === 0,
   'layout w multiple de 4, h pair (regles catalogue)');
var safe = layouts.layouts[0].safe;
ok(safe.x >= 0 && safe.y >= 0 && safe.x + safe.w <= layouts.layouts[0].w &&
   safe.y + safe.h <= layouts.layouts[0].h && safe.w >= 8 && safe.h >= 16,
   'safe area dans le layout');
eq(id8.MAP_RECT.x + safe.x + safe.w / 2, 960, 'safe area centree panel (fleche/itineraire)');
/* packaging : build.py copie le fichier a cote de package.json et le
 * liste dans "files" (mecanisme catalogue waze-on-cluster) */
var buildPy = fs.readFileSync(path.join(root, 'kit', 'tools', 'build.py'), 'utf8');
ok(buildPy.indexOf("os.path.join(src, 'cluster-map-layouts.json')") >= 0,
   'build copie cluster-map-layouts.json a la racine du package');
ok(buildPy.indexOf("'cluster-map-layouts.json']") >= 0,
   'build liste cluster-map-layouts.json dans files');
var appJson = JSON.parse(fs.readFileSync(path.join(app, 'app.json'), 'utf8'));
eq(appJson.version, '0.9.1', 'version app.json 0.8.1 roulette couleurs');
/* 0.2.6 : refus installation 0.2.5 sur unite Alex (FES broadcast
 * absent, _optional ne protege que l'interface absente) */
eq(appJson.signals['de.bmw.infotainment.drivingexcitement.FES']
    .statusFESVehicleDynamicSwitchHMI, 'rs',
   'mode conduite FES declare rs, pas broadcast refuse 0.2.5 (0.3.9)');
ok(!!appJson.signals['de.bmw.infotainment.drivingexcitement.FES']._optional,
   'FES optionnelle (0.3.9)');
eq(JSON.stringify(appJson.signals['de.bmw.environmentalmodel.LaneBoundaries']._broadcasts),
   '["LaneBoundaries"]', 'LaneChange inutilise retire du manifeste (0.2.6)');
var driveModeSetting = appJson.settings.filter(function (x) { return x.key === 'driveMode'; })[0];
ok(driveModeSetting && driveModeSetting.default === 'COMFORT',
   'mode affiche manuel, COMFORT par defaut (0.2.6)');
var stMode = core.createState({});
eq(stMode.model(1000, {}).mode, 'COMFORT', 'mode modele defaut COMFORT');
eq(stMode.model(1000, { driveMode: 'SPORT' }).mode, 'SPORT', 'mode modele manuel SPORT');
eq(stMode.model(1000, { driveMode: 'nimporte' }).mode, 'COMFORT', 'mode modele invalide = COMFORT');
ok(fs.readFileSync(path.join(app, 'main.js'), 'utf8').indexOf("VERSION = '0.9.1'") >= 0,
   'version main.js 0.8.1');
eq(appJson.signals['de.bmw.infotainment.vehicle.CDS'].statusEngineTemperature, 'rs',
   'temperatures CDS declarees rs comme apps installees (0.3.5)');
eq(appJson.signals['de.bmw.infotainment.KombiIF'].statusRangeTankStatus, 'rs',
   'carburant KombiIF declare rs, interface optionnelle (0.3.5)');
ok(!!appJson.signals['de.bmw.infotainment.KombiIF']._optional,
   'KombiIF optionnelle : interface absente ne bloque pas installation');

var photoModel = Object.assign({}, demo, { speedKmh: 0, rpm: 900, fuel: 0.55,
    fuelLitres: 23, rangeKm: 295, oil: 0, oilC: 28 });
var photoOps = draw.overlayOps(photoModel, presets.byId('id8_road'));
var photoTexts = photoOps.filter(function (op) { return op.k === 'text'; });
ok(!photoTexts.some(function (op) { return op.s === '23 L' || /295 km/.test(op.s); }),
   'aucun texte litres/autonomie, jauge seule (0.3.9)');
ok(!photoTexts.some(function (op) { return op.s === 'MOTEUR' || op.s === '28°C'; }),
   'aucun texte/logo temperature, jauge seule (0.3.9)');
var rpmLabel = photoTexts.filter(function (op) { return op.s === '1/min x 1000'; })[0];
ok(rpmLabel && rpmLabel.y === 62 && rpmLabel.x === 1668 && rpmLabel.size === 18,
   'libelle 1/min juste au-dessus ligne, sans chevauchement COMFORT (0.3.7)');
var kmhLabel = photoTexts.filter(function (op) { return op.s === 'km/h'; })[0];
ok(kmhLabel && kmhLabel.y === 62, 'libelle km/h juste au-dessus ligne (0.3.7)');
var limitOps = draw.overlayOps(Object.assign({}, photoModel,
    { signs: [{ kind: 'limit', value: 50, distM: null }] }), presets.byId('id8_road'));
ok(limitOps.some(function (op) { return op.k === 'text' && op.s === '50' && op.x === 664; }),
   'limitation 50 discrete coin carte, plus au milieu (0.3.9)');
var assist = core.decodeAssist({ dispXCC: { dispXCCStatus: 'DISP_XCC', functionActive: true },
    dispSLD: {}, dispRequestedSpeed: { dispRequestedSpeedStatus: 'DISP_REQUESTED_SPEED' },
    valueRequestedSpeed: 50 });
ok(assist.cruise === 'CC' && assist.active && assist.setSpeed === 50,
   'regulateur SET 50 decode signal reel (0.3.9)');
var assistLim = core.decodeAssist({ dispXCC: {}, dispSLD: { dispSLDStatus: 'SLD_ACTIVE' },
    dispRequestedSpeed: { dispRequestedSpeedStatus: 'DISP_REQUESTED_SPEED' }, valueRequestedSpeed: 30 });
ok(assistLim.limiter === 'active' && assistLim.setSpeed === 30,
   'limiteur actif consigne decodee (0.3.9)');
eq(appJson.signals['de.bmw.dass.driverassistanceapplications.TrafficSignDisplayControl']
    .displayDriverAssistanceLongitudinal, 's', 'signal SET manifeste exact communaute (0.3.9)');
ok(!!appJson.signals['de.bmw.infotainment.fasus.FASuS']._optional,
   'FASuS optionnelle repli SET (0.3.9)');
var setOps = draw.overlayOps(Object.assign({}, photoModel, { assist: assist }), presets.byId('id8_road'));
ok(setOps.some(function (op) { return op.k === 'text' && op.s === '50' && op.c === '#e9eef3' && op.y < 272; }),
   'consigne 50 blanc perle, pictogramme BMW regulateur premium sobre (Alex 23h25)');
ok(photoOps.some(function (op) { return op.k === 'rect' && /^#02040a[0-9a-f]{2}$/.test(op.c); }),
   'panneaux lateraux fumes semi-transparents degrade (0.3.9)');
var mediaState = core.createState({});
mediaState.feed('mediaHmi', { firstLineText: 'Titre', firstLineType: 'TITLE', secondLineText: 'Chanteur', secondLineType: 'ARTIST' }, 2000);
var mediaOps = draw.overlayOps(Object.assign({}, photoModel, { media: mediaState.model(2500, {}).media }), presets.byId('id8_road'));
mediaState.feed('mediaHmi', { firstLineText: 'Autre', firstLineType: 'TITLE' }, 3000);
var mediaNew = mediaState.model(3500, {}).media;
ok(mediaNew && mediaNew.title === 'Autre' && !mediaNew.artist,
   'media nouveau titre sans ancien chanteur (0.4.2)');
ok(core.decodeMedia({ firstLineText: 'Screen Mirroring', firstLineType: 'TITLE', secondLineText: 'Aucune information disponible.', secondLineType: 'ARTIST' }, 'hmi') === null,
   'media Screen Mirroring/Aucune info filtre, rien affiche (0.4.2)');
ok(!mediaOps.some(function (op) { return op.k === 'line' && op.c === '#4aa6ee99'; }),
   'musique sans tirets bleus, juste grise titre/chanteur (0.4.4)');
var dynOps = draw.overlayOps(photoModel, presets.byId('id8_road'), 'dynamic');
var statOps = draw.overlayOps(photoModel, presets.byId('id8_road'), 'static');
ok(dynOps.length < 250 && statOps.length > 500 && dynOps.length + statOps.length < 1400,
   'cache fond statique + dynamique minimal anti-latence (0.4.4)');
ok(overlay.MASK_FS.indexOf('p.y > 640.0') >= 0 && overlay.MASK_FS.indexOf('585') < 0 && overlay.MASK_FS.indexOf('riseY') >= 0 && overlay.MASK_FS.indexOf('592.0') >= 0 && overlay.STRIP_MASK_FS.indexOf('centreWin') >= 0, 'montee centrale restauree plateau y592, natif dessous (0.5.3)');
ok(overlay.DYN_RECTS.length===4 && overlay.DYN_RECTS.every(function(r){return r.w<=268;}), 'zones dynamiques petites seulement (0.4.6)');
ok(fs.readFileSync(path.join(app,'cluster_client.js'),'utf8').indexOf('others_fps')>=0, 'others_fps budget Waze si hello le connait (0.4.6)');
/* 0.5.0 fx uniforms audites : 7 petits effects, maj legere */
var fx = require(path.join(app, 'fx'));
ok(fx.FX_STAGE === 2 && fx.layers(2).length === 7 && fx.layers(0).length === 0, 'fx 7 layers effect stage2, repli stage0');
ok(fx.uniforms(0, 4000, 2).length <= 33 && JSON.stringify(fx.uniforms(0, 4000, 2)).length < 2000, 'fx uniforms centaines octets, pas image');
ok(fx.digitSegments('888', 556, 272, {x:312,y:264}).every(function(a){return a.length<=10;}), 'fx segments chiffres <=10');
ok(overlay.TICK_MS === 16, 'tick fx 16 ms interpolation regime (0.5.9)');
ok(fx.BAND_FS.indexOf('smoothstep(u_cut - 11.0, u_cut + 11.0, y)') >= 0, 'fade bande regime 22 px, pas de marche (0.5.1)');
/* 0.7.0 ID8 M manuelle, fragment fx_m.js audite */
ok(fx.layersFor(2, 'm').length === 7 && fx.layersFor(2, 'road').length === 7 &&
   fx.layersFor(2, 'm')[0].fs === fx.BAND_FS_M && fx.layersFor(2, 'road')[0].fs === fx.BAND_FS,
   'fx M : 7 layers, shader M, Road inchange');
eq(JSON.stringify(fx.SPEED_SCALE_M), JSON.stringify(id8.SPEED_SCALE_M), 'echelle M fx=id8 synchrone');
eq(JSON.stringify(fx.SCALE_Y_M), JSON.stringify(id8.SCALE_Y_M), 'positions M fx=id8 synchrones');
ok(fx.SPEED_SCALE_M.indexOf(90) >= 0 && fx.SPEED_SCALE_M.indexOf(80) < 0 &&
   fx.SPEED_SCALE_M[8] === 330, 'echelle M maquette validee 90/330 (0.7.1)');
eq(id8.scaleY(90, id8.SPEED_SCALE_M, id8.SCALE_Y_M), 414, 'trait M 90 pile sur 90');
eq(id8.scaleY(4, id8.RPM_SCALE_M, id8.SCALE_Y_M), 353, 'trait M regime 4,0 pile sur 4');
var mUni = fx.uniformsFor(132, 4000, 2, 132, 4000, 'm');
ok(mUni.filter(function (u) { return u[1] === 'u_cut'; }).length === 2, 'uniforms M : 2 cuts bandes');
ok(fx.digitSegmentsM('888', 580, 300, {x:320,y:292}, 0.165, 'right')
     .every(function (a) { return a.length <= 10; }), 'segments chiffres M <=10 (shader DIGIT_FS)');
ok(fx.digitSegmentsM('4,0', 1465, 300, {x:1360,y:292}, 0.14, 'center')
     .reduce(function (n, a) { return n + a.length; }, 0) <= 20, 'segments 4,0 M dans 2 layers');
var mOps = draw.overlayOps(Object.assign({}, photoModel, { speedKmh: 132, rpm: 4000 }),
                           Object.assign({}, presets.byId('id8_road'), { id: 'id8_m', variant: 'm' }));
var mTexts = mOps.filter(function (op) { return op.k === 'text'; });
ok(mTexts.some(function (op) { return op.s === 'MANUELLE' && op.x === 1465; }), 'M manuelle centree, aucun D');
ok(!mTexts.some(function (op) { return /^D[0-9]$/.test(op.s) || op.s === 'READY' || op.s === 'XTRABOOST'; }),
   'M aucun D/READY/XTRABOOST invente');
ok(mTexts.some(function (op) { return op.s === 'COMFORT' && op.x === 1585 && op.y === 612; }),
   'M mode reel en bas a droite comme maquette, pas en haut (0.7.1)');
ok(!mOps.some(function (op) { return op.k === 'poly' && op.c === '#64b2f4'; }),
   'M aucun contour hexagonal bleu Road (0.7.1)');
var mStatic = draw.overlayOps(photoModel, Object.assign({}, presets.byId('id8_road'), { id: 'id8_m', variant: 'm' }), 'static-base', 2);
ok(mStatic.length > 500 && !mStatic.some(function (op) { return op.k === 'rect' && op.c.length > 7; }),
   'M fond statique panneaux facettes, zero rectangle degrade Road (0.7.1)');
var mDyn = draw.overlayOps(photoModel, Object.assign({}, presets.byId('id8_road'), { id: 'id8_m', variant: 'm' }), 'dynamic', 0);
ok(mDyn.length > 0 && mDyn.length < 400, 'M repli image dynamique borne si fx refuse');
ok(presets.byId('id8_m') === null && presets.byId('id8_road').variant === 'road',
   'presets Road/M meme kind id8, variantes distinctes');
ok(overlay.STRIP_MASK_FS.indexOf('0.45') < 0 && overlay.MASK_FS.indexOf('riseY') >= 0, 'plus de voile grise, montee centrale restauree (0.5.3)');
var mediaTitleOp = mediaOps.filter(function (op) { return op.k === 'text' && op.s === 'Titre'; })[0];
var mediaArtistOp = mediaOps.filter(function (op) { return op.k === 'text' && op.s === 'CHANTEUR'; })[0];
ok(mediaTitleOp && mediaArtistOp && mediaTitleOp.x === 960 && mediaArtistOp.x === 960 &&
   mediaTitleOp.y === 122 && mediaArtistOp.y === 151,
   'musique tout en haut milieu juste sous cadre bleu, plus sur bonhomme Waze (0.6.1)');
/* 0.5.2 accents + coupure 2 s */
var accentOps = draw.overlayOps(Object.assign({}, photoModel,
    { media: { title: 'Encore une fois', artist: 'Orelsan et Yam\u00e9', source: 'carplay' } }),
    presets.byId('id8_road'));
ok(accentOps.some(function (op) { return op.k === 'text' && op.s === 'ORELSAN ET YAME'; }) &&
   !accentOps.some(function (op) { return op.k === 'text' && op.s.indexOf('?') >= 0; }),
   'accents musique : Yame en lettre de base, pas YAM? (0.5.2)');
ok(accentOps.some(function (op) { return op.k === 'poly' && op.c === '#c3d2e6'; }),
   'accent aigu dessine en trait au-dessus du E (0.5.2)');
var overlaySrc = fs.readFileSync(path.join(app, 'overlay.js'), 'utf8');
ok(overlaySrc.indexOf("model.media.title || ''") >= 0 &&
   overlaySrc.indexOf('JSON.stringify(model.media') < 0,
   'signature media sans source, plus de redessin fond toutes les 2 s (0.5.2)');
var mainSrc = fs.readFileSync(path.join(app, 'main.js'), 'utf8');
ok(mainSrc.indexOf('pollMs: 2000') < 0 && mainSrc.indexOf('pollMs: 7300') >= 0,
   'polls media/mode desynchronises, plus de coupure 2 s (0.5.2)');
ok(id8Src.indexOf('[[378,616],[760,616],[830,592],[1090,592],[1160,616],[1542,616]]') >= 0,
   'montee centrale un seul trait cyan, pas de fleches/rails (0.5.3)');
/* 0.5.3 volatile separe du fond : expiration panneaux 3,5 s ne bloque plus le regime */
var baseOps = draw.overlayOps(Object.assign({}, photoModel, { signs: [{kind:'limit',value:50,distM:null}] }), presets.byId('id8_road'), 'static-base');
var volOps = draw.overlayOps(Object.assign({}, photoModel, { signs: [{kind:'limit',value:50,distM:null}] }), presets.byId('id8_road'), 'volatile');
ok(volOps.length > 0 && volOps.length < 60 && baseOps.length > 500,
   'volatile panneaux seul petit, fond base en cache (0.5.3)');
ok(!baseOps.some(function(op){return op.k==='text' && op.s==='50' && op.x===664;}),
   'panneau absent du fond base, seulement volatile (0.5.3)');
ok(overlaySrc.indexOf('volSig') >= 0 && overlaySrc.indexOf('VOL_RECTS') >= 0 &&
   overlaySrc.indexOf('JSON.stringify(model.signs') < 0,
   'signature volatile separee, aucun JSON par tick (0.5.3)');
/* 0.5.8 base 0.5.6 propre, seule la zone sous la montee devient
 * transparente : compteur non remonte, natif entier dessous,
 * aucun patch lignes, fleches natives acceptees. */
ok(overlay.MASK_FS.indexOf('linePatch') < 0 &&
   overlay.MASK_FS.indexOf('if (p.x > 760.0 && p.x < 1160.0 && p.y > riseY) discard;') >= 0 &&
   overlay.MASK_FS.indexOf('underRise') < 0,
   'sous montee transparente, natif entier, aucun patch lignes (0.5.8)');
ok(overlay.CUTOUT_RECTS.length === 5 &&
   overlay.CUTOUT_RECTS.every(function (r) {
       return r.y + r.h === 616 && r.x >= 760 && r.x + r.w <= 1160 && r.y >= 594;
   }),
   'cutouts escalier sous montee, Waze y616 gauche/droite (0.5.8)');
var aposOps = draw.overlayOps(Object.assign({}, photoModel,
    { media: { title: 'J\u2019aimerais lui dire', artist: 'VACRA', source: 'carplay' } }),
    presets.byId('id8_road'));
ok(aposOps.some(function (op) { return op.k === 'text' && op.s === "J'aimerais lui dire"; }) &&
   !aposOps.some(function (op) { return op.k === 'text' && op.s.indexOf('?') >= 0; }),
   'apostrophe typographique normalisee, pas J?aimerais (0.5.8)');

/* 0.5.8 audit SET fleche 90 + priorite sources */
var assist90 = core.decodeAssist({ dispXCC: { dispXCCStatus: 'DISP_XCC', functionActive: true },
    dispSLD: {}, dispRequestedSpeed: { dispRequestedSpeedStatus: 'DISP_REQUESTED_SPEED' },
    valueRequestedSpeed: 90 });
var set90Ops = draw.overlayOps(Object.assign({}, photoModel, { assist: assist90 }), presets.byId('id8_road'));
ok(set90Ops.some(function (op) { return op.k === 'text' && op.s === '90' && op.c === '#e9eef3'; }) &&
   !set90Ops.some(function (op) { return op.k === 'text' && /SET|LIM/.test(op.s); }),
   'regulateur vrai pictogramme BMW cadran + 90 blanc perle, pas de pastille SET (Alex 23h25)');
ok(set90Ops.some(function (op) { return op.k === 'poly' && op.pts.length === 4 &&
    Math.abs(op.pts[0][1] - 412) <= 4 && op.c === '#76d626'; }),
   'repere limite fin vert sauge dans bande vitesse au niveau exact 90 (Alex)');
var vol90 = draw.overlayOps(Object.assign({}, photoModel, { assist: assist90 }), presets.byId('id8_road'), 'volatile');
ok(vol90.some(function (op) { return op.k === 'poly' && op.pts.length === 4 && Math.abs(op.pts[0][1] - 412) <= 4 && op.c === '#76d626'; }),
   'repere SET aussi en volatile seul, niveau exact (Alex)');
ok(overlay.VOL_RECTS.some(function (r) { return r.x <= 225 && r.x + r.w >= 410 && r.y <= 98 && r.y + r.h >= 616; }),
   'zone volatile couvre fleche SET toute echelle (0.5.8)');
var assistState = core.createState({});
assistState.feed('assist', { invalidFlag: true }, 1000);
assistState.feed('assistFasus', { activeFunctionDriverAssistenceSystemLDM: 'XCC_AKTIV',
    displayRequestSpeed: true, valueRequestSpeed: 90 }, 1100);
var am = assistState.model(1200, {});
ok(am.assist && am.assist.cruise === 'CC' && am.assist.setSpeed === 90,
   'long invalide -> repli FASuS SET 90 (0.5.8)');
assistState.feed('assist', { dispXCC: {}, dispSLD: {}, dispRequestedSpeed: {} }, 1300);
ok(!assistState.model(1400, {}).assist || !assistState.model(1400, {}).assist.cruise,
   'long valide vide = off, FASuS ne ressuscite pas (0.5.8)');
var limStandby = core.decodeAssist({ dispXCC: {}, dispSLD: { dispSLDStatus: 'SLD_STANDBY' },
    dispRequestedSpeed: { dispRequestedSpeedStatus: 'DISP_REQUESTED_SPEED' }, valueRequestedSpeed: 90 });
var limOps = draw.overlayOps(Object.assign({}, photoModel, { assist: limStandby }), presets.byId('id8_road'));
ok(limOps.some(function (op) { return op.k === 'text' && op.s === 'LIM' && op.c === '#8b949d'; }) &&
   limOps.some(function (op) { return op.k === 'text' && op.s === '90' && op.c === '#8b949d'; }) &&
   limOps.some(function (op) { return op.k === 'poly' && op.pts.length === 4 && op.c === '#8b949d'; }),
   'limiteur standby comme BMW base : LIM 90 gris, repere gris (Alex)');

/* 0.5.8 debordement Waze sous musique */
var baseVeil = draw.overlayOps(photoModel, presets.byId('id8_road'), 'static-base');
function alphaAt(ops, x, y) {
    var a = 0;
    ops.forEach(function (op) {
        if (op.k === 'rect' && x >= op.x && x < op.x + op.w && y >= op.y && y < op.y + op.h &&
                /^#02040a[0-9a-f]{2}$/.test(op.c)) {
            a = Math.max(a, parseInt(op.c.slice(7), 16) / 255);
        }
    });
    return a;
}
ok(alphaAt(baseVeil, 700, 608) > 0.65 && alphaAt(baseVeil, 1220, 608) > 0.65,
   'Waze fondu sous musique milieu gauche/droite bas (0.5.8)');
ok(alphaAt(baseVeil, 960, 520) < 0.25, 'fondu bas progressif, pas de bloc noir sous musique (0.5.8)');
ok(alphaAt(baseVeil, 460, 608) < 0.65, 'cotes Waze jusqua ligne bleue conserves hors centre (0.5.8)');

/* 0.5.9 Waze centre + audit technique */
eq(safe.w, 8, 'safe area etroite force fleche Waze au milieu (0.5.9)');
eq(id8.MAP_RECT.x + safe.x + safe.w / 2, 960, 'localisation Waze centree x960 ecran (0.5.9)');
ok(overlay.TILES[2].y + overlay.TILES[2].h >= 260,
   'tuile haute centre couvre feu + distance y250, plus de trou (0.5.9)');
ok(overlay.TILES[3].y <= 496 && overlay.TILES[3].y + overlay.TILES[3].h >= 580 &&
   overlay.VOL_RECTS.some(function (r) { return r.x <= 840 && r.y <= 496 && r.x + r.w >= 1080 && r.y + r.h >= 580; }),
   'SHIFT + distance voiture dans tuile basse et zone volatile (0.5.9)');
var packBuf = Buffer.alloc(1920 * 720 * 4);
packBuf[((100 * 1920) + 700) * 4] = 77; packBuf[((500 * 1920) + 960) * 4] = 99;
var packed = overlay.packRects(packBuf, 1920, [{x:700,y:100,w:2,h:1},{x:960,y:500,w:1,h:1}]);
ok(packed.length === 12 && packed[0] === 77 && packed[8] === 99,
   'packRects un seul buffer memes octets (0.5.9 RSS/GC)');

/* 0.6.0 fusion audit utile + feu reel seulement */
var lightOps = draw.overlayOps(Object.assign({}, photoModel,
    { light: { colour: 'red', source: 'bmw', distM: 80 } }), presets.byId('id8_road'), 'volatile');
ok(lightOps.some(function (op) { return op.k === 'circle' && op.x === 1248 && op.y < 131; }),
   'feu petit 1248,131,h56 garde (0.6.0)');
var lightState = core.createState({});
lightState.feed('foresight', { dispForesightEvent: 12 }, 1000);
ok(lightState.model(1100, {}).light && lightState.model(1100, {}).light.colour === 'red',
   'feu rouge reel foresight BMW (0.6.0)');
lightState.feed('foresight', { dispForesightEvent: 0 }, 1200);
eq(lightState.model(1250, {}).light, null, 'plus de feu = disparition immediate (0.6.0)');
lightState.feed('signs', { trafficSignRecognition: { numberSigns: 1 },
    trafficSign: [{ type: 'TRAFFIC_LIGHT', value: 0, location: { x: 50, y: 0 } }] }, 1300);
eq(lightState.model(1400, {}).light, null, 'panneau feu a venir ne dessine aucun feu (0.6.0)');
lightState.feed('lightCam', { trafficLightID: 3, trafficLightColor: 7,
    trafficLightPositionX: 40, trafficLightPositionY: 0 }, 1500);
eq(lightState.model(1600, {}).light, null, 'camera couleur inconnue = aucun feu affirme (0.6.0)');
var mediaShift = draw.overlayOps(Object.assign({}, photoModel,
    { media: { title: 'Titre', artist: 'Chanteur' }, gap: { gapM: 42 },
      shift: { flash: true } }), presets.byId('id8_road'), 'volatile');
ok(mediaShift.some(function (op) { return op.k === 'text' && op.s === 'SHIFT' && op.x === 1030 && op.y === 580; }) &&
   mediaShift.some(function (op) { return op.k === 'text' && op.s === '42 m' && op.x === 880 && op.y === 578; }),
   'SHIFT/distance sous musique, jamais superposes (0.6.0)');
var ip = overlay.makeInterp(3000, 6);
overlay.interpStep(ip, 900, 1000, 1000, 16);
overlay.interpStep(ip, 1900, 1100, 1100, 16);
var ipMid = overlay.interpStep(ip, 1900, 1100, 1165, 16);
ok(ipMid > 900 && ipMid < 1900, 'interpolation lineaire sans extrapolation (0.6.0)');
eq(overlay.hyst(900, 949, 100, 12), 900, 'chiffre regime hysteresis anti-clignotement (0.6.0)');
eq(overlay.hyst(900, 970, 100, 12), 1000, 'chiffre regime reel des seuil franchi (0.6.0)');

/* Lane assist + barre limite +/- + Check Control + BC (Alex 22h37) */
eq(core.decodeLaneAssist({ steeringWheelDisplay: 'DISPLAY',
    steeringWheelColor: 'DISPLAY_ACTIVE_GUIDING' }).state, 'active',
   'lane assist actif signal volant BMW');
eq(core.decodeLaneAssist({ steeringWheelDisplay: 'DISPLAY',
    steeringWheelColor: 'DISPLAY_WARNING', handsOnSymbol: 'DISPLAY' }).handsOn, true,
   'lane assist warning + mains signal BMW');
eq(core.decodeLaneAssist({ steeringWheelDisplay: 'NO_DISPLAY' }).state, null,
   'lane assist non affiche = aucun etat invente');
var laneState = core.createState({});
laneState.feed('lane', { laneBoundaryFront: [
    { pointSegment1: { y: 1.8 }, baseSegment1: { angle: 0 }, existenceProbability: 0.9 },
    { pointSegment1: { y: -1.7 }, baseSegment1: { angle: 0 }, existenceProbability: 0.9 }],
    laneBoundaryPropertiesFront: [], laneRecognitionFront: { widthEgoLane: 3.5 } }, 1000);
var laneModel = laneState.model(1100, {});
eq(laneModel.laneAssist, null, '0.7.6 lignes camera seules = aucun logo lane');
laneState.feed('speed', Math.round(75 / 0.015625), 1150);
laneState.feed('laneAssist', { steeringWheelDisplay: 'DISPLAY',
    steeringWheelColor: 'DISPLAY_ACTIVE_GUIDING' }, 1200);
eq(laneState.model(1300, {}).laneAssist.state, 'active',
   'signal volant actif a 75 km/h = vert');
var laneOps = draw.overlayOps(Object.assign({}, photoModel,
    { laneAssist: { state: 'active', handsOn: false, source: 'lateral' } }),
    presets.byId('id8_road'), 'volatile');
ok(laneOps.some(function (op) { return op.k === 'poly' && op.c === '#e9eef3' &&
        op.pts.some(function (q) { return q[1] < 280; }); }) &&
   laneOps.filter(function (op) { return op.k === 'rrect' && op.c === '#6db35f' && op.w === 3.5; }).length >= 5 &&
   !laneOps.some(function (op) { return op.k === 'rrect' && op.x === 878; }),
   'symbole BMW sortie de voie auto blanc perle, lignes sauge, sans pastille (Alex premium)');
var laneOpsM = draw.overlayOps(Object.assign({}, photoModel,
    { laneAssist: { state: 'active', handsOn: false, source: 'lateral' } }),
    Object.assign({}, presets.byId('id8_road'), { id: 'id8_m', variant: 'm' }), 'volatile');
ok(laneOpsM.some(function (op) { return op.k === 'poly' && op.c === '#e9eef3' &&
        op.pts.some(function (q) { return q[1] < 300; }); }),
   'symbole BMW sortie de voie meme DA ID8 M');
ok(overlay.VOL_RECTS.some(function (r) { return r.x <= 392 && r.x + r.w >= 620 && r.y <= 240 && r.y + r.h >= 280; }),
   'zone volatile couvre symboles assistance au-dessus vitesse');
/* Barre limite fx : +/- volant = setSpeed, niveau exact, couleur */
var setFx90 = fx.uniformsFor(54, 2000, 2, 54, 2000, 'road',
    { limiter: 'active', active: true, setSpeed: 90 }).filter(function (u) { return u[1] === 'u_set'; });
eq(setFx90[0][2].join(','), '412,1,1', 'fx barre LIM active 90 niveau exact vert Road');
eq(setFx90[1][2].join(','), '0,0,0', 'fx barre limite jamais a droite');
var setFx100 = fx.uniformsFor(54, 2000, 2, 54, 2000, 'road',
    { limiter: 'active', active: true, setSpeed: 100 }).filter(function (u) { return u[1] === 'u_set'; });
ok(setFx100[0][2][0] < 412 && setFx100[0][2][0] > 380,
   'fx barre limite suit +/- volant (100 au-dessus de 90)');
var setFxM = fx.uniformsFor(54, 2000, 2, 54, 2000, 'm',
    { cruise: 'CC', active: true, setSpeed: 90 }).filter(function (u) { return u[1] === 'u_set'; });
eq(setFxM[0][2].join(','), '414,1,1', 'fx barre SET active 90 niveau exact vert M');
ok(fx.BAND_FS.indexOf('u_set') >= 0 && fx.BAND_FS_M.indexOf('u_set') >= 0,
   'barre limite dans les deux shaders bandes');
/* Petit compteur +/- BMW (correction Alex 23h32) : jamais
 * l'ecart, seulement la vitesse CIBLE qui monte ou baisse,
 * agrandie temporairement a gauche sans pastille. */
var adjUpOps = draw.overlayOps(Object.assign({}, photoModel, {
    assist: { cruise: null, limiter: 'active', active: true, setSpeed: 91 },
    assistAdjust: { target: 91 } }), presets.byId('id8_road'), 'volatile');
ok(adjUpOps.some(function (op) { return op.k === 'text' && op.s === '91' && op.size === 30 && op.c === '#e9eef3' && op.x > 380 && op.x < 620 && op.y < 280; }) &&
   !adjUpOps.some(function (op) { return op.k === 'text' && /^[+-]\d+$/.test(op.s); }),
   'cible LIM 91 agrandie a gauche blanc perle, aucun ecart affiche');
var adjTenOps = draw.overlayOps(Object.assign({}, photoModel, {
    assist: { cruise: null, limiter: 'active', active: true, setSpeed: 100 },
    assistAdjust: { target: 100 } }), Object.assign({}, presets.byId('id8_road'), { id: 'id8_m', variant: 'm' }), 'volatile');
ok(adjTenOps.some(function (op) { return op.k === 'text' && op.s === '100' && op.size === 30 && op.x > 380 && op.x < 650; }) &&
   !adjTenOps.some(function (op) { return op.k === 'text' && /^[+-]\d+$/.test(op.s); }),
   'cible 100 agrandie a gauche ID8 M, aucun ecart affiche');
var adjDownOps = draw.overlayOps(Object.assign({}, photoModel, {
    assist: { cruise: 'CC', limiter: null, active: true, setSpeed: 99 },
    assistAdjust: { target: 99 } }), presets.byId('id8_road'), 'volatile');
ok(adjDownOps.some(function (op) { return op.k === 'text' && op.s === '99' && op.size === 30; }) &&
   !adjDownOps.some(function (op) { return op.k === 'text' && /^[+-]\d+$/.test(op.s); }) &&
   !set90Ops.some(function (op) { return op.k === 'text' && /^[+-]\d+$/.test(op.s); }),
   'cible regulateur 99 en baissant, aucun ecart dans ou hors reglage');
ok(overlaySrc.indexOf('assistAdjustUntil = t + 1600') >= 0 &&
   overlaySrc.indexOf('assistSource === lastAssistSource') >= 0 &&
   overlaySrc.indexOf("'adj' + assistAdjust.target") >= 0 &&
   overlaySrc.indexOf('assistAdjustDelta') < 0,
   'cible agrandie expire 1,6 s en volatile, meme fonction/source seulement');
eq(appJson.signals['de.bmw.dass.driverassistanceapplications.DisplayDriverAssistanceLateralCoordinated']
    .displaySteeringWheel, 's', 'signal lane assist manifeste communaute');
/* Check Control natif en cutout, jamais dessine par nous */
eq(JSON.stringify(core.decodeCheckControl({ numberCheckControlMessage1: 42,
    numberCheckControlMessage2: 65534, numberCheckControlMessage3: 65535 })), '[42]',
   'check control ids KombiIF decodes');
var ccState = core.createState({});
ccState.feed('checkControl', { numberCheckControlMessage1: 0 }, 1000);
eq(ccState.model(1100, {}).checkControl.open, false, 'check control aucun = pas de fenetre');
ccState.feed('checkControl', { numberCheckControlMessage1: 42 }, 2000);
eq(ccState.model(2100, {}).checkControl.open, true, 'check control nouveau = fenetre native');
ccState.feed('checkControl', { numberCheckControlMessage1: 0 }, 3000);
eq(ccState.model(3100, {}).checkControl.open, false, 'check control parti = fenetre fermee');
ccState.feed('checkControl', { numberCheckControlMessage1: 275 }, 4000);
eq(ccState.model(4100, {}).checkControl.open, true, 'check control 275 fenetre ouverte');
eq(ccState.model(4000 + 12001, {}).checkControl.open, false,
   'check control 275 lasting ferme apres 12 s');
eq(appJson.signals['de.bmw.infotainment.KombiIF'].statusMenuCCMessage, 'rs',
   'signal check control manifeste communaute');
ok(overlay.CC_RECT.x === 740 && overlay.CC_RECT.y === 570,
   'fenetre check control bas-centre communaute, a tester gare');
/* BC detection diagnostic seulement */
eq(core.decodeStalk({ operationColumnStalks: 0x40 }).bc, true, 'BC bit 0x40 commodo');
var bcState = core.createState({});
bcState.feed('stalk', { operationColumnStalks: 0 }, 1000);
bcState.feed('stalk', { operationColumnStalks: 0x40 }, 1100);
bcState.feed('stalk', { operationColumnStalks: 0x40 }, 1200);
bcState.feed('stalk', { operationColumnStalks: 0 }, 1300);
eq(bcState.model(1400, {}).bc.count, 1, 'BC un appui compte une fois, tenu pas recompte');
eq(appJson.signals['de.bmw.body.Light'].IndicatorSteeringColumn, 's',
   'signal BC manifeste communaute');

console.log('OK - ' + n + ' assertions, ' + presets.PRESETS.length + ' presets');

/* 0.7.6 regressions Alex : panneau BMW affiche prioritaire, +1 jamais cible */
var st76 = core.createState({});
st76.feed('fused', { presentClassLimitSpeed: 10, presentWithdrawalLimitSpeed: 0 }, 1000);
st76.feed('signs', { trafficSignRecognition: { numberSigns: 1 }, trafficSign: [{ type: 5, value: 90, location: { x: 20 } }] }, 1100);
eq(st76.model(1200, {}).signs[0].value, 50, '0.7.6 panneau BMW affiche (50) avant camera (90)');
eq(core.decodeAssist({ dispXCC: { dispXCCStatus: 'DISP_XCC', functionActive: true }, dispSLD: {},
  dispRequestedSpeed: { dispRequestedSpeedStatus: 'DISP_REQUESTED_SPEED' }, valueRequestedSpeed: 1 }).setSpeed,
  null, '0.7.6 +1 increment jamais affiche comme cible');
eq(core.decodeAssist({ dispXCC: { dispXCCStatus: 'DISP_XCC', functionActive: true }, dispSLD: {},
  dispRequestedSpeed: { dispRequestedSpeedStatus: 'DISP_REQUESTED_SPEED' }, valueRequestedSpeed: 31 }).setSpeed,
  31, '0.7.6 cible reelle 31');
ok(core.LIMIT_HOLD_MS >= 600000 && core.LIMIT_HOLD_M >= 10000, '0.7.6 panneau garde jusqua intersection (borne 10min/10km)');
console.log('regressions 0.7.6 ok');

/* 0.7.6 lane assist Alex : actif vert >=70 seulement */
function laneAt(kmh, state) {
  var st = core.createState({});
  st.feed('speed', Math.round(kmh / 0.015625), 1000);
  st.feed('laneAssist', { steeringWheelDisplay: 'DISPLAY',
    steeringWheelColor: state === 'active' ? 'DISPLAY_ACTIVE_GUIDING' : 'DISPLAY_STANDBY' }, 1000);
  return st.model(1100, {}).laneAssist;
}
eq(laneAt(20, 'active'), null, '0.7.6 lane 20 km/h = aucun logo');
ok(laneAt(75, 'active') && laneAt(75, 'active').state === 'active', '0.7.6 lane 75 actif = vert');
eq(laneAt(90, 'standby'), null, '0.7.6 lane 90 indisponible = absent');
console.log('lane 0.7.6 ok');

/* 0.8.0 mode Couleurs + ID8 M en pause */
var couleurs = require(path.join(app, 'couleurs'));
eq(presets.byId('id8_m'), null, '0.8.0 ID8 M retire du selecteur (en pause)');
ok(presets.byId('couleurs') && presets.byId('couleurs').kind === 'couleurs',
   '0.8.0 preset Couleurs present');
eq(screens.galleryList(['id8_m']).map(function (i) { return i.id; }).join(','),
   'bmw_off,id8_road,couleurs', '0.8.0 galerie Off/Road/Couleurs, favori ID8 M ignore');
ok(fs.readFileSync(path.join(app, 'main.js'), 'utf8')
     .indexOf("settings.get('preset') === 'id8_m'") >= 0,
   '0.8.0 migration reglage ID8 M vers Road dans main');
eq(couleurs.PALETTES.map(function (x) { return x.id; }).join(','),
   'sunset,ice,aurora,toxic,m,mono', '0.8.0 six palettes');
var calN = couleurs.normalize({ palette: 'inconnue', thickness: 999, halo: -5,
                                intensity: 2, offsetX: 999, scale: 3 });
eq(calN.palette, 'sunset', '0.8.0 palette inconnue = Sunset');
eq(calN.thickness, 44, '0.8.1 epaisseur bornee');
eq(calN.halo, 0, '0.8.0 halo borne');
eq(calN.intensity, 1, '0.8.0 intensite bornee');
eq(calN.offsetX, 80, '0.8.0 offset borne');
eq(calN.scale, 1.12, '0.8.0 echelle bornee');
var rendu = couleurs.render({ palette: 'sunset' });
eq(rendu.data.length, 1920 * 720 * 4, '0.8.0 rendu panel complet');
eq(rendu.data[(360 * 1920 + 960) * 4 + 3], 0, '0.8.0 centre 100 % transparent');
eq(rendu.data[(700 * 1920 + 960) * 4 + 3], 0, '0.8.0 bas natif transparent');
ok(rendu.data[(376 * 1920 + 80) * 4 + 3] > 0, '0.8.0 bande presente arceau gauche');
ok(rendu.data[(369 * 1920 + 1590) * 4 + 3] > 0, '0.8.0 bande presente arceau droit');
var alphaMax = 0, nanFound = false;
for (var ai = 3; ai < rendu.data.length; ai += 4) {
    if (rendu.data[ai] > alphaMax) alphaMax = rendu.data[ai];
}
ok(alphaMax > 100 && alphaMax <= 255, '0.8.0 alpha bande visible et borne');
couleurs.render({ palette: 'ice' });
ok(couleurs.cacheSize() <= 3, '0.9.0 cache palettes borne a 3 (modes pre-rendus)');
var colOps = screens.couleursOps({ colour: { palette: 'aurora' },
                                   ui: { focus: 'palette:aurora', row: 'from', cursor: 2 },
                                   active: true, moving: false });
var colTexts = colOps.filter(function (o) { return o.k === 'text'; })
                     .map(function (o) { return o.s; });
['Sunset', 'Ice', 'Aurora', 'Toxic', 'M', 'Mono', 'Epaisseur', 'Halo',
 'Intensite', 'Decal. X', 'Decal. Y', 'Echelle'].forEach(function (s) {
    ok(colTexts.indexOf(s) >= 0, '0.8.0 ecran central contient ' + s);
});
ok(colOps.filter(function (o) { return o.k === 'circle'; }).length >= 30,
   '0.8.1 pastilles presets visibles (6 palettes x 5 stops)');
ok(colOps.filter(function (o) { return o.k === 'line'; }).length > 100,
   '0.8.0 apercu deux arceaux dessine');
eq(core.canApply('couleurs', 50, presets.OFF_ID).ok, false,
   '0.8.0 palette/calibration bloquees en roulant');
eq(core.canApply('couleurs', null, presets.OFF_ID).ok, false,
   '0.8.0 palette/calibration bloquees vitesse inconnue');
console.log('mode Couleurs 0.8.0 ok');
/* 0.8.1 palettes echantillonnees + roulette + De/Vers + modes */
eq(couleurs.PALETTES[0].stops.length, 8, '0.8.1 Sunset 8 stops');
eq(couleurs.PALETTES[0].stops[0][1], '#dc9554', '0.8.1 Sunset bas echantillonne');
eq(couleurs.PALETTES[0].stops[7][1], '#7526cb', '0.8.1 Sunset haut echantillonne');
eq(couleurs.PALETTES[5].intensity, 0.65, '0.8.1 Mono intensite 0.65');
var defN = couleurs.normalize({});
eq(defN.thickness, 27, '0.8.1 epaisseur defaut 27');
eq(defN.halo, 20, '0.8.1 halo defaut 20');
eq(defN.intensity, 0.75, '0.8.1 intensite defaut 0.75');
eq(couleurs.WHEEL.length, 24, '0.8.1 roulette 24 couleurs');
eq(couleurs.stopsFor({ mode: 'solid', from: 2 })[1][1], '#ff8a24',
   '0.8.1 Une couleur = Orange partout');
eq(couleurs.stopsFor({ mode: 'fade', from: 2, to: 17 })[1][1], '#7b2fe0',
   '0.8.1 Degrade Orange vers Violet');
eq(couleurs.themeName({ mode: 'fade', from: 2, to: 17 }), 'Orange > Violet',
   '0.8.1 nom degrade De/Vers');
var uiFade = couleurs.defaultUi({ mode: 'fade', from: 2, to: 17 });
eq(uiFade.focus, 'wheel', '0.8.1 focus roulette en Degrade');
var step1 = couleurs.inputUi(uiFade, { mode: 'fade', from: 2, to: 17 }, 'next', false);
eq(step1.patch.from, 3, '0.8.1 Suivant tourne la roulette (De 2->3)');
var step2 = couleurs.inputUi(step1.ui, { mode: 'fade', from: 3, to: 17 }, 'press', false);
eq(step2.ui.focus, 'row:from', '0.8.1 Appliquer valide et avance le focus');
var step3 = couleurs.inputUi({ focus: 'row:to', row: 'from', cursor: 3 },
                             { mode: 'fade', from: 3, to: 17 }, 'press', false);
eq(step3.ui.row, 'to', '0.8.1 rangee Vers active');
eq(step3.ui.cursor, 17, '0.8.1 curseur synchronise sur Vers');
var step4 = couleurs.inputUi(step3.ui, { mode: 'fade', from: 3, to: 17 }, 'next', false);
eq(step4.patch.to, 18, '0.8.1 roulette tourne la rangee Vers');
var stepMode = couleurs.inputUi({ focus: 'mode:solid', row: 'from', cursor: 2 },
                                { mode: 'preset' }, 'press', false);
eq(stepMode.patch.mode, 'solid', '0.8.1 bascule Une couleur');
eq(stepMode.ui.focus, 'wheel', '0.8.1 focus roulette apres bascule');
var stepPal = couleurs.inputUi({ focus: 'palette:mono', row: 'from', cursor: 2 },
                               { mode: 'preset' }, 'press', false);
eq(stepPal.patch.intensity, 0.65, '0.8.1 preset Mono applique son intensite');
eq(stepPal.patch.thickness, 27, '0.8.1 preset applique epaisseur 27');
var lockedUi = couleurs.inputUi(uiFade, { mode: 'fade', from: 2, to: 17 }, 'next', true);
eq(lockedUi.patch, null, '0.8.1 verrouille en roulant : aucun changement');
var lockedExit = couleurs.inputUi({ focus: 'retour', row: 'from', cursor: 2 },
                                  { mode: 'fade' }, 'press', true);
eq(lockedExit.exit, true, '0.8.1 Retour toujours possible verrouille');
var fadeOps = screens.couleursOps({ colour: { mode: 'fade', from: 2, to: 17 },
    ui: { focus: 'wheel', row: 'to', cursor: 17 }, active: true, moving: false });
var fadeTexts = fadeOps.filter(function (o) { return o.k === 'text'; })
                       .map(function (o) { return o.s; });
['Une couleur', 'Degrade', 'Presets', 'De', 'Vers', 'Violet',
 'Orange > Violet'].forEach(function (t) {
    ok(fadeTexts.indexOf(t) >= 0, '0.8.1 ecran roulette contient ' + t);
});
ok(fadeOps.filter(function (o) { return o.k === 'circle'; }).length >= 72,
   '0.8.1 roulette 24 + rangees De/Vers 48 pastilles');
var solidRendu = couleurs.render({ mode: 'solid', from: 2 });
ok(solidRendu.data[(376 * 1920 + 80) * 4 + 3] > 0,
   '0.8.1 bande Une couleur presente arceau gauche');
eq(solidRendu.data[(360 * 1920 + 960) * 4 + 3], 0,
   '0.8.1 centre transparent en Une couleur');
ok(couleurs.cacheSize() <= 3, '0.9.0 cache toujours borne a 3');
console.log('roulette Couleurs 0.8.1 ok');


/* 0.9.0 bouton BC, pages, TPMS, palette par mode, watchdog */
var bc = require(path.join(app, 'bc'));
var det = bc.createDetector();
eq(det.feed(true, 1000), null, 'BC tenu : rien avant relachement');
eq(det.feed(false, 1300), 'short', 'BC court 300 ms = natif, jamais intercepte');
det.feed(true, 2000); eq(det.feed(false, 3000), 'long', 'BC long 1 s');
det.feed(true, 4000); eq(det.feed(false, 6600), 'veryLong', 'BC tres long 2,6 s, pas aussi long');
det.feed(true, 10000); eq(det.feed(false, 25000), 'stuck', 'BC bloque >10 s : aucun declenchement');
eq(bc.decide('short', { enabled: true, presetKind: 'couleurs', speedKmh: 0 }),
   'none', 'BC court decide none (pages natives intactes)');
eq(bc.decide('long', { enabled: false, presetKind: 'couleurs', speedKmh: 0 }),
   'none', 'BC desactive par defaut : rien');
eq(bc.decide('long', { enabled: true, presetKind: 'couleurs', speedKmh: 0 }),
   'palette-next', 'BC long Couleurs gare = palette suivante');
eq(bc.decide('long', { enabled: true, presetKind: 'couleurs', speedKmh: 50 }),
   'blocked', 'BC long Couleurs en roulant bloque');
eq(bc.decide('long', { enabled: true, presetKind: 'couleurs', speedKmh: null }),
   'blocked', 'BC long Couleurs vitesse inconnue bloque');
eq(bc.decide('long', { enabled: true, presetKind: 'id8', speedKmh: 90 }),
   'page-next', 'BC long Road = page temporaire, meme en roulant');
eq(bc.decide('veryLong', { enabled: true, presetKind: 'id8', speedKmh: 0 }),
   'theme-toggle', 'BC tres long gare = Road/Couleurs');
eq(bc.decide('veryLong', { enabled: true, presetKind: 'couleurs', speedKmh: 3 }),
   'theme-toggle', 'BC tres long a 3 km/h autorise');
eq(bc.decide('veryLong', { enabled: true, presetKind: 'id8', speedKmh: 4 }),
   'blocked', 'BC tres long >3 km/h bloque');
eq(bc.decide('veryLong', { enabled: true, presetKind: null, speedKmh: 0 }),
   'none', 'BC off/BMW origine : rien, retour off toujours ecran central');
eq(bc.nextPage(null), 'musique', 'pages BC cycle debut');
eq(bc.nextPage('pneus'), 'mode', 'pages BC cycle');
eq(couleurs.nextPalette('mono').id, 'sunset', 'palette suivante boucle');
eq(couleurs.paletteForMode('SPORT', {}), 'm', 'palette SPORT defaut M');
eq(couleurs.paletteForMode('COMFORT', { COMFORT: 'mono' }), 'mono', 'mapping COMFORT reglable');
eq(couleurs.paletteForMode('ADAPTIVE', {}), 'ice', 'ADAPTIVE suit COMFORT');
eq(couleurs.paletteForMode('INCONNU', {}), null, 'mode inconnu : aucune palette inventee');
couleurs.clearCache();
eq(couleurs.preRender([{ palette: 'm' }, { palette: 'ice' }, { palette: 'toxic' }]),
   false, 'pre-rendu borne : un par tick');
couleurs.preRender([{ palette: 'm' }, { palette: 'ice' }, { palette: 'toxic' }]);
eq(couleurs.preRender([{ palette: 'm' }, { palette: 'ice' }, { palette: 'toxic' }]),
   true, 'pre-rendu 3 palettes modes termine gare');
ok(couleurs.isCached({ palette: 'm' }) && couleurs.cacheSize() === 3,
   'cache 3 palettes modes, bascule roulant sans calcul');
var pageMus = bc.pageLines('musique', { media: { title: 'Titre', artist: 'Artiste' } });
eq(pageMus.lines[0], 'Titre', 'page musique titre reel');
ok(bc.pageLines('musique', {}).lines.join(' ').indexOf('parole') >= 0,
   'page musique sans signal : aucune parole, mention honnete');
var pageMot = bc.pageLines('moteur', { rpm: 2400, oilC: 90, coolantC: 88,
    fuelLitres: 21.5, rangeKm: 320 });
ok(pageMot.lines.join(' ').indexOf('MANUELLE') >= 0, 'page moteur MANUELLE, aucun D');
ok(!/\bD\d\b/.test(pageMot.lines.join(' ')), 'page moteur aucun rapport D invente');
var tp = core.decodeTpms({ actualValuePressureTyreFLH: 25,
    actualValuePressureTyreFRH: 65535, actualValuePressureTyreRLH: 2700,
    actualValuePressureTyreRRH: 380 }, 'p');
eq(tp.fl, 2.5, 'TPMS bar 25 brut = 2,5');
eq(tp.fr, null, 'TPMS 65535 = aucune donnee');
ok(Math.abs(tp.rl - 2.7) < 0.001, 'TPMS kPa converti');
ok(Math.abs(tp.rr - 38 / 14.5038) < 0.01, 'TPMS psi converti en bar');
eq(core.decodeTpms({ actualValueTemperatureTyreFLH: 58 }, 'temp').fl, 18,
   'TPMS temperature brut-40');
eq(core.decodeTpms({}, 'p'), null, 'TPMS absent = null, rien invente');
var tpState = core.createState();
tpState.feed('speed', { speedVehicleCentreOfGravity: 0 }, 1000);
eq(tpState.model(1000, {}).tpms, null, 'TPMS modele null avant signal');
ok(bc.pageLines('pneus', tpState.model(1000, {})).lines.join(' ')
   .indexOf('Aucune pression') >= 0, 'page pneus attente signal explicite');
tpState.feed('tpmsP', { actualValuePressureTyreFLH: 25,
    actualValuePressureTyreFRH: 25, actualValuePressureTyreRLH: 27,
    actualValuePressureTyreRRH: 27 }, 1100);
eq(tpState.model(1200, {}).tpms.p.fl, 2.5, 'TPMS modele pression reelle');
ok(bc.pageLines('pneus', tpState.model(1200, {})).lines[0].indexOf('2.5') >= 0,
   'page pneus valeurs reelles seulement');
eq(tpState.model(1200 + core.TIMEOUTS.tpms + 1, {}).tpms, null,
   'TPMS perime efface, pas presente comme reel');
var pageOps = draw.bcPageOps({ bcPage: pageMus }, { kind: 'id8' });
ok(pageOps.length >= 4, 'carte page BC dessinee');
ok(pageOps.every(function (o) { return o.y === undefined || o.y < 640; }),
   'carte page BC jamais sur strip/voyants bas');
eq(draw.bcPageOps({}, { kind: 'id8' }).length, 0, 'pas de page = rien dessine');
eq(overlay.shouldHide(true, 1000, 1000 + overlay.WATCHDOG_MS + 1), true,
   'watchdog tick fige = effacement');
eq(overlay.shouldHide(true, 1000, 2000), false, 'watchdog tick frais = garde');
eq(overlay.shouldHide(false, 1000, 99999), false, 'watchdog cache deja = rien');
var manifest9 = JSON.parse(fs.readFileSync(path.join(app, 'app.json'), 'utf8'));
eq(manifest9.version, '0.9.1', 'manuelle 0.9.1');
eq(manifest9.signals['de.bmw.infotainment.vehicle.TPMS'].statusTyrePressure, 'rs',
   'TPMS rs optionnel declare');
ok(manifest9.signals['de.bmw.infotainment.vehicle.TPMS']._optional,
   'TPMS interface optionnelle (installation protegee)');
eq(manifest9.settings.filter(function (x) { return x.key === 'bcActions'; })[0].default,
   'off', 'BC actions off par defaut, activation apres test gare');
eq(manifest9.settings.filter(function (x) { return x.key === 'colourModeAuto'; })[0].default,
   'off', 'palette par mode off par defaut');
eq(presets.byId('id8_m'), null, 'ID8 M toujours desactive 0.9.0');
var diagTexts9 = screens.diagOps({ version: 'v0.9.0', presetName: 'ID8 Road',
    model: tpState.model(1200, {}), diag: tpState.diag(1200),
    overlay: {}, waze: '', settingsLine: '' })
    .filter(function (o) { return o.k === 'text'; }).map(function (o) { return o.s; }).join('\n');
ok(diagTexts9.indexOf('TPMS') >= 0, 'Diagnostic ligne TPMS');
ok(diagTexts9.indexOf('HUD : cible non prouvee') >= 0,
   'Diagnostic HUD non prouve, aucun layer HUD');
console.log('BC/pages/TPMS/mode/watchdog 0.9.0 ok');

/* G-force + boost (local, Diagnostic d'abord, rien invente) */
eq(core.decodeGforce({ longitudinalAccelerationCentreOfGravity: 32500 }, 'long'), 0,
   'G brut 32500 = 0 g');
ok(Math.abs(core.decodeGforce(
    { longitudinalAccelerationCentreOfGravity: 34953 }, 'long') - 0.5) < 0.01,
   'G longitudinal ~+0,5 g (brut*0,002-65)/9,81');
ok(Math.abs(core.decodeGforce(
    { statusLateralAccelerationMassCenter:
        { lateralAccelerationCentreOfGravity: 30048 } }, 'lat') + 0.5) < 0.01,
   'G lateral imbrique ~-0,5 g');
eq(core.decodeGforce({ longitudinalAccelerationCentreOfGravity: 65535 }, 'long'),
   null, 'G 65535 invalide');
eq(core.decodeGforce({ longitudinalAccelerationCentreOfGravity: 60000 }, 'long'),
   null, 'G implausible >3 g rejete, jamais affiche');
eq(core.decodeGforce({}, 'long'), null, 'G absent = null');
eq(core.decodeGforce({ longitudinalAccelerationCentreOfGravity: 'x' }, 'long'),
   null, 'G brut illisible = null');
var bo = core.decodeBoost({ displayBoostPressure: 85,
    displayMaximumValueBoostPressure: 116 });
eq(bo.bar, 0.85, 'boost brut 85 x0,01 = 0,85 (echelle a calibrer)');
eq(bo.maxBar, 1.16, 'boost fin echelle recue 1,16');
eq(core.decodeBoost({ displayBoostPressure: 255 }), null, 'boost 255 invalide');
eq(core.decodeBoost({ displayBoostPressure: -1 }), null, 'boost negatif rejete');
eq(core.decodeBoost({ displayBoostPressure: 200,
    displayMaximumValueBoostPressure: 116 }), null,
   'boost au-dela fin echelle +0,3 = implausible, page en attente');
eq(core.decodeBoost({}), null, 'boost absent = null, rien invente');
var gState = core.createState();
eq(gState.model(1000, {}).gforce, null, 'G modele null avant signal');
eq(gState.model(1000, {}).boost, null, 'boost modele null avant signal');
ok(bc.pageLines('gforce', gState.model(1000, {})).lines.join(' ')
   .indexOf('Aucune G') >= 0, 'page G-force attente signal explicite');
ok(bc.pageLines('boost', gState.model(1000, {})).lines.join(' ')
   .indexOf('Aucun boost plausible') >= 0, 'page Boost attente explicite');
gState.feed('gLong', { longitudinalAccelerationCentreOfGravity: 34953 }, 1100);
gState.feed('gLat', { lateralAccelerationCentreOfGravity: 30048 }, 1100);
gState.feed('boost', { displayBoostPressure: 85,
    displayMaximumValueBoostPressure: 116 }, 1100);
var gModel = gState.model(1200, {});
ok(Math.abs(gModel.gforce.combined - Math.SQRT1_2) < 0.02,
   'G combine sqrt(long^2+lat^2)');
eq(gModel.boost.bar, 0.85, 'boost modele valeur recue plausible');
ok(bc.pageLines('gforce', gModel).lines.join(' ').indexOf('Combine') >= 0,
   'page G-force valeurs reelles');
ok(bc.pageLines('boost', gModel).lines.join(' ')
   .indexOf('Echelle a calibrer') >= 0,
   'page Boost mention echelle a calibrer, pas mesure etalonne');
eq(bc.nextPage('moteur'), 'gforce', 'cycle BC moteur -> G-force');
eq(bc.nextPage('gforce'), 'boost', 'cycle BC G-force -> Boost');
eq(bc.nextPage('boost'), 'pneus', 'cycle BC Boost -> pneus');
eq(gState.model(1100 + core.TIMEOUTS.gforce + 1, {}).gforce, null,
   'G perime efface, pas presente comme reel');
eq(gState.model(1100 + core.TIMEOUTS.boost + 1, {}).boost, null,
   'boost perime efface');
gState.feed('gLong', { longitudinalAccelerationCentreOfGravity: 34953 }, 5000);
gState.feed('boost', { displayBoostPressure: 85 }, 5000);
gState.feed('gLong', { longitudinalAccelerationCentreOfGravity: 65535 }, 5100);
gState.feed('boost', { displayBoostPressure: 255 }, 5100);
eq(gState.model(5200, {}).gforce, null, 'G invalide explicite efface aussitot');
eq(gState.model(5200, {}).boost, null, 'boost 255 efface aussitot');
eq(manifest9.signals['de.bmw.infotainment.vehicle.CDS2']
    .statusLongitudinalAccelerationMassCenter, 'rs', 'CDS2 long rs declare');
eq(manifest9.signals['de.bmw.infotainment.vehicle.CDS2']
    .statusLateralAccelerationMassCenter, 'rs', 'CDS2 lat rs declare');
ok(manifest9.signals['de.bmw.infotainment.vehicle.CDS2']._optional,
   'CDS2 interface optionnelle (installation protegee)');
eq(manifest9.signals['de.bmw.infotainment.drivingexcitement.FES']
    .statusSwitchDriveDynamicSport2, 'rs',
   'boost statusSwitchDriveDynamicSport2 rs (pas displaySportPowertrain)');
var gDiagTexts = screens.diagOps({ version: 'v0.9.0', presetName: 'ID8 Road',
    model: gModel, diag: gState.diag(1200),
    overlay: {}, waze: '', settingsLine: '' })
    .filter(function (o) { return o.k === 'text'; }).map(function (o) { return o.s; }).join('\n');
ok(gDiagTexts.indexOf('G-force :') >= 0, 'Diagnostic ligne G-force');
ok(gDiagTexts.indexOf('Boost :') >= 0, 'Diagnostic ligne Boost');
ok(gDiagTexts.indexOf('TPMS :') >= 0, 'Diagnostic ligne TPMS conservee');
ok(gDiagTexts.indexOf('HUD : cible non prouvee') >= 0,
   'Diagnostic ligne HUD conservee');
console.log('G-force/boost Diagnostic + pages BC ok');
