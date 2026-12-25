'use strict';
/* Tests version automatique separee : rapport reel seulement, manuelle intacte. */
var assert = require('assert');
var fs = require('fs');
var core = require('../apps/f40_widgets_auto/core');
var id8 = require('../apps/f40_widgets_auto/id8');
var presets = require('../apps/f40_widgets_auto/presets');
var n = 0;
function ok(c, m) { assert.ok(c, m); n++; }
function eq(a, b, m) { assert.strictEqual(a, b, m); n++; }

var manual = JSON.parse(fs.readFileSync(__dirname + '/../apps/f40_widgets/app.json', 'utf8'));
var auto = JSON.parse(fs.readFileSync(__dirname + '/../apps/f40_widgets_auto/app.json', 'utf8'));
eq(manual.id, 'f40_widgets', 'manuelle id intact');
eq(manual.version, '0.9.1', 'manuelle 0.9.0 BC/pages/TPMS');
ok(!manual.signals['de.bmw.infrastructure.VehicleInformation'], 'manuelle sans signal boite ajoute');
eq(auto.id, 'f40_widgets_auto', 'auto id separe');
eq(auto.version, '0.3.1', 'auto 0.3.0 BC/pages/TPMS alignee');
eq(id8.MAP_LAYOUT, 'f40_widgets_auto/road_center', 'layout carte namespace auto, pas manuelle');
ok(require('fs').readFileSync(__dirname + '/../apps/f40_widgets_auto/overlay.js','utf8').indexOf("ClusterClient('f40_widgets_auto')") >= 0, 'client cluster id auto');
ok(core.TIMEOUTS.gear >= 900000, 'rapport event-only conserve, pas efface en rapport stable');
eq(auto.signals['de.bmw.infrastructure.VehicleInformation'].statusGearboxDrive, 's', 'auto statusGearboxDrive');
eq(auto.signals['de.bmw.infrastructure.VehicleInformation'].DataPowerTrain2, 's', 'auto DataPowerTrain2');
eq(auto.settings.filter(function (s) { return s.key === 'shift'; })[0].default, 'off', 'shift auto off par defaut');
eq(presets.DEFAULT_ID, 'id8_road_auto', 'preset auto');

eq(core.gearLabel(core.decodeGearbox({ statusActualGearDrive: 'G3', statusActualStageDrive: 'D' })), 'D3', 'G3/D');
eq(core.gearLabel(core.decodeGearbox({ statusActualGearDrive: 6, statusActualStageDrive: 4 })), 'D4', 'nombres filaires');
eq(core.gearLabel(core.decodeGearbox({ statusActualGearDrive: 'R', statusActualStageDrive: 'R' })), 'R', 'R');
eq(core.gearLabel(core.decodeGearbox({ statusActualGearDrive: 'N_OR_P', statusActualStageDrive: 'P' })), 'P', 'P distingue de N');
eq(core.gearLabel(core.decodeGearbox({ statusActualStageDrive: 'D' })), 'D', 'D sans rapport connu, pas invente');
eq(core.gearLabel(core.decodeGearSelection({ statusGearSelectionDrive: '_7' })), 'D7', 'selection _7');
eq(core.gearLabel(core.decodeGearSelection({ statusGearSelectionDrive: 3 })), 'P', 'selection P');
eq(core.gearLabel(core.decodeGearSelection({ statusGearSelectionDrive: 'NP' })), '', 'NP ambigu = rien');
eq(core.decodeGearbox({}), null, 'vide = null');
eq(core.gearLabel(null), '', 'absent = vide');

var st = core.createState({});
st.feed('speed', { speedVehicleCentreOfGravity: 0 }, 1000);
st.feed('rpm', { actualValueRPMEngineCrankshaft: 3600 }, 1000);
eq(st.model(1000, {}).gearLabel, '', 'aucun rapport avant signal');
st.feed('gearSel', { statusGearSelectionDrive: '_2' }, 1100);
eq(st.model(1100, {}).gearLabel, 'D2', 'repli selection');
st.feed('gear', { statusActualGearDrive: 'G5', statusActualStageDrive: 'D' }, 1200);
eq(st.model(1200, {}).gearLabel, 'D5', 'gearbox prioritaire');
eq(st.model(1200 + core.TIMEOUTS.gear + 1, {}).gearLabel, '', 'rapport perime efface');
eq(st.diag(1200).gear.stage, 'D', 'diag rapport');

var model = core.demoModel(0);
eq(model.gearLabel, 'D4', 'demo D4 etiquete DEMO');
var texts = id8.id8Ops(model, presets.PRESETS[0], 'static', 0)
    .filter(function (o) { return o.k === 'text'; }).map(function (o) { return o.s; });
ok(texts.indexOf('D4') >= 0, 'D4 dessine');
ok(texts.indexOf('MANUELLE') < 0, 'plus de MANUELLE en auto');
model.gearLabel = '';
texts = id8.id8Ops(model, presets.PRESETS[0], 'static', 0)
    .filter(function (o) { return o.k === 'text'; }).map(function (o) { return o.s; });
ok(!texts.some(function (t) { return /^D\d$/.test(t); }), 'aucun D invente sans signal');

var stA = core.createState({});
stA.feed('signs', { trafficSignRecognition: { numberSigns: 1, speedLimitUnit: 1 },
    trafficSign: [{ type: 5, value: 90, location: { x: 40, y: 0 } }] }, 1000);
ok(stA.model(121000, {}).signs.some(function (s) { return s.kind === 'limit' && s.value === 90; }),
   'auto : limitation 90 encore affichee 120 s apres depassement (0.1.3)');
console.log('test_auto.js OK — ' + n + ' assertions');

ok(presets.byId('couleurs') && presets.byId('couleurs').kind === 'couleurs',
   'auto 0.2.1 preset Couleurs aligne');
eq(presets.byId('id8_m'), null, 'auto ID8 M toujours inaccessible');
var colAuto = require('../apps/f40_widgets_auto/couleurs');
eq(colAuto.render({ palette: 'sunset' }).data[(360 * 1920 + 960) * 4 + 3], 0,
   'auto Couleurs centre transparent');
eq(colAuto.PALETTES[0].stops[7][1], '#7526cb', 'auto Sunset echantillonne aligne');
eq(colAuto.WHEEL.length, 24, 'auto roulette 24 couleurs');
eq(colAuto.normalize({}).thickness, 27, 'auto epaisseur defaut 27');
console.log('auto Couleurs 0.3.0 ok');

var bcAuto = require('../apps/f40_widgets_auto/bc');
eq(bcAuto.decide('long', { enabled: true, presetKind: 'id8', speedKmh: 0 }),
   'page-next', 'auto BC long Road = page');
var stBc = core.createState({});
stBc.feed('stalk', { operationColumnStalks: 0x40 }, 1000);
eq(stBc.model(1000, {}).bc.held, true, 'auto BC bit 0x40 detecte');
stBc.feed('tpmsP', { actualValuePressureTyreFLH: 24 }, 1000);
ok(Math.abs(stBc.model(1000, {}).tpms.p.fl - 2.4) < 0.001, 'auto TPMS Diagnostic');
var pageAuto = bcAuto.pageLines('moteur', { rpm: 2000, gearLabel: 'D4' });
ok(pageAuto.lines.join(' ').indexOf('D4') >= 0, 'auto page moteur rapport reel D4');
ok(auto.signals['de.bmw.body.Light']._optional, 'auto BC signal optionnel');
ok(auto.signals['de.bmw.infotainment.vehicle.TPMS']._optional, 'auto TPMS optionnel');
eq(auto.settings.filter(function (x) { return x.key === 'bcActions'; })[0].default,
   'off', 'auto BC off par defaut');
console.log('auto BC/TPMS 0.3.0 ok');

/* G-force + boost alignes (local, Diagnostic d'abord) */
eq(core.decodeGforce({ longitudinalAccelerationCentreOfGravity: 32500 }, 'long'), 0,
   'auto G brut 32500 = 0 g');
eq(core.decodeGforce({ lateralAccelerationCentreOfGravity: 65535 }, 'lat'), null,
   'auto G 65535 invalide');
eq(core.decodeBoost({ displayBoostPressure: 85 }).bar, 0.85,
   'auto boost 0,85 echelle a calibrer');
eq(core.decodeBoost({ displayBoostPressure: 255 }), null, 'auto boost 255 invalide');
var stG = core.createState({});
eq(stG.model(1000, {}).gforce, null, 'auto G null avant signal');
ok(bcAuto.pageLines('boost', stG.model(1000, {})).lines.join(' ')
   .indexOf('Aucun boost plausible') >= 0, 'auto page Boost attente');
stG.feed('gLat', { lateralAccelerationCentreOfGravity: 34953 }, 1100);
stG.feed('boost', { displayBoostPressure: 85,
    displayMaximumValueBoostPressure: 116 }, 1100);
ok(stG.model(1200, {}).gforce.lat > 0.49, 'auto G lateral reel');
eq(stG.model(1200, {}).boost.bar, 0.85, 'auto boost modele');
eq(bcAuto.nextPage('moteur'), 'gforce', 'auto cycle BC G-force');
eq(bcAuto.nextPage('gforce'), 'boost', 'auto cycle BC Boost');
eq(stG.model(1100 + core.TIMEOUTS.gforce + 1, {}).gforce, null,
   'auto G perime efface');
ok(auto.signals['de.bmw.infotainment.vehicle.CDS2']._optional,
   'auto CDS2 optionnel');
eq(auto.signals['de.bmw.infotainment.drivingexcitement.FES']
    .statusSwitchDriveDynamicSport2, 'rs', 'auto boost FES rs declare');
console.log('auto G-force/boost ok');
