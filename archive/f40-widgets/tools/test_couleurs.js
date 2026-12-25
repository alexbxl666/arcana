'use strict';
/* Tests hors voiture F40 Couleurs 0.1.0 : couleurs (palettes
 * echantillonnees, roulette, modes, rendu transparent), bouton BC
 * (cycle palettes a l'arret seulement), palette selon mode conduite
 * reel (signal frais seulement), fail-safe anti-ecran noir, manifeste
 * et surface publique. Usage : node tools/test_all.js */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = path.join(root, 'apps', 'f40_couleurs');
var couleurs = require(path.join(app, 'couleurs'));
var core = require(path.join(app, 'core'));
var screens = require(path.join(app, 'screens'));
var overlay = require(path.join(app, 'overlay'));

var n = 0, failures = 0;
function ok(cond, label) {
    n++;
    if (!cond) { failures++; console.log('ECHEC : ' + label); }
}
function eq(a, b, label) {
    ok(a === b, label + ' (attendu ' + JSON.stringify(b) + ', recu ' + JSON.stringify(a) + ')');
}

/* ---------- palettes echantillonnees / defauts 27/20/0.75 ---------- */
eq(couleurs.PALETTES.map(function (p) { return p.id; }).join(','),
   'sunset,ice,aurora,toxic,m,mono', '6 palettes Presets');
couleurs.PALETTES.forEach(function (pal) {
    eq(pal.stops.length, 8, pal.id + ' 8 stops');
    eq(pal.thickness, 27, pal.id + ' epaisseur 27');
    eq(pal.halo, 20, pal.id + ' halo 20');
    eq(pal.intensity, pal.id === 'mono' ? 0.65 : 0.75, pal.id + ' intensite');
});
eq(couleurs.PALETTES[0].stops[0][1], '#dc9554', 'Sunset bas echantillonne');
eq(couleurs.PALETTES[0].stops[7][1], '#7526cb', 'Sunset haut echantillonne');
var def = couleurs.normalize({});
eq(def.mode, 'preset', 'defaut mode Presets');
eq(def.palette, 'sunset', 'defaut palette Sunset');
eq(def.thickness, 27, 'defaut epaisseur 27');
eq(def.halo, 20, 'defaut halo 20');
eq(def.intensity, 0.75, 'defaut intensite 0.75');
var calN = couleurs.normalize({ palette: 'inconnue', thickness: 999, halo: -5,
                                intensity: 9, offsetX: 999, scale: 9 });
eq(calN.palette, 'sunset', 'palette inconnue = Sunset');
eq(calN.thickness, 44, 'epaisseur bornee');
eq(calN.halo, 0, 'halo borne');
eq(calN.intensity, 1, 'intensite bornee');
eq(calN.offsetX, 80, 'calibration X bornee');
eq(calN.scale, 1.12, 'calibration echelle bornee');

/* ---------- roulette 24 / modes Une couleur, Degrade, Presets ---------- */
eq(couleurs.WHEEL.length, 24, 'roulette 24 couleurs');
eq(couleurs.MODES.map(function (m) { return m.id; }).join(','),
   'solid,fade,preset', 'modes Une couleur/Degrade/Presets');
eq(couleurs.stopsFor({ mode: 'solid', from: 2 })[1][1], '#ff8a24',
   'Une couleur = Orange partout');
eq(couleurs.stopsFor({ mode: 'fade', from: 2, to: 17 })[0][1], '#ff8a24',
   'Degrade De = Orange en bas');
eq(couleurs.stopsFor({ mode: 'fade', from: 2, to: 17 })[1][1], '#7b2fe0',
   'Degrade Vers = Violet en haut');
eq(couleurs.themeName({ mode: 'fade', from: 2, to: 17 }), 'Orange > Violet',
   'nom degrade De > Vers');
eq(couleurs.wheelIndex(24, 0), 0, 'roulette boucle 24 -> 0');
eq(couleurs.wheelIndex(-1, 0), 23, 'roulette boucle -1 -> 23');

/* logique ecran central : focus, roulette, verrouillage roulant */
var uiFade = couleurs.defaultUi({ mode: 'fade', from: 2, to: 17 });
var step1 = couleurs.inputUi(uiFade, { mode: 'fade', from: 2, to: 17 }, 'next', false);
eq(step1.patch.from, 3, 'Suivant sur roulette tourne De');
var step2 = couleurs.inputUi(step1.ui, { mode: 'fade', from: 3, to: 17 }, 'press', false);
eq(step2.patch.from, 3, 'Appliquer valide la couleur roulette');
var stepMode = couleurs.inputUi({ focus: 'mode:solid', row: 'from', cursor: 2 },
                                { mode: 'preset', palette: 'sunset' }, 'press', false);
eq(stepMode.patch.mode, 'solid', 'bascule Une couleur');
var stepPal = couleurs.inputUi({ focus: 'palette:mono', row: 'from', cursor: 2 },
                               { mode: 'preset', palette: 'sunset' }, 'press', false);
eq(stepPal.patch.palette, 'mono', 'choix palette Mono');
eq(stepPal.patch.intensity, 0.65, 'palette Mono intensite 0.65 appliquee');
var lockedUi = couleurs.inputUi(uiFade, { mode: 'fade', from: 2, to: 17 }, 'next', true);
eq(lockedUi.patch, null, 'verrouille roulant : aucun patch roulette');
var lockedExit = couleurs.inputUi({ focus: 'retour', row: 'from', cursor: 2 },
                                  { mode: 'fade', from: 2, to: 17 }, 'press', true);
eq(lockedExit.exit, true, 'verrouille roulant : Diagnostic/retour reste possible');

/* ---------- rendu : bande seule, transparent hors arceaux ---------- */
function alphaAt(rendered, x, y) { return rendered.data[4 * (y * rendered.width + x) + 3]; }
var rendu = couleurs.render({ palette: 'sunset' });
eq(rendu.width, 1920, 'rendu largeur panel');
eq(rendu.height, 720, 'rendu hauteur panel');
ok(alphaAt(rendu, 100, 360) > 0, 'bande presente arceau gauche');
ok(alphaAt(rendu, 1600, 360) > 0, 'bande presente arceau droit');
eq(alphaAt(rendu, 960, 360), 0, 'centre 100 % transparent (BMW intact)');
eq(alphaAt(rendu, 960, 700), 0, 'bas 100 % transparent (voyants intacts)');
eq(alphaAt(rendu, 960, 60), 0, 'haut centre transparent');
couleurs.render({ palette: 'ice' });
eq(couleurs.cacheSize(), 1, 'une seule palette pre-rendue en cache');
var solidRendu = couleurs.render({ mode: 'solid', from: 2 });
ok(alphaAt(solidRendu, 100, 360) > 0, 'bande Une couleur presente');
eq(alphaAt(solidRendu, 960, 360), 0, 'centre transparent en Une couleur');
var segs = couleurs.previewSegments({ mode: 'preset', palette: 'sunset' });
ok(segs.length > 100, 'previewSegments arceaux generes');
ok(segs.every(function (s) { return /^#[0-9a-f]{6}$/.test(s.c); }),
   'previewSegments couleurs hex valides');

/* ecran central couleurs : textes attendus */
var fadeOps = screens.couleursOps({ colour: { mode: 'fade', from: 2, to: 17 },
    ui: { focus: 'wheel', row: 'to', cursor: 17 }, active: true, moving: false,
    message: '', statusLine: 'BC arret · auto off' });
var fadeText = fadeOps.filter(function (o) { return o.k === 'text'; })
    .map(function (o) { return o.s; }).join('|');
['F40 Couleurs', 'Une couleur', 'Degrade', 'Presets', 'De', 'Vers', 'Violet',
 'Diagnostic', '330', '8'].forEach(function (t) {
    ok(fadeText.indexOf(t) >= 0, 'ecran central affiche « ' + t + ' »');
});

/* ---------- decodages signaux ---------- */
eq(core.decodeSpeed({ speedVehicleCentreOfGravity: 3200 }), 50, 'vitesse x0.015625');
eq(core.decodeSpeed({ speedVehicleCentreOfGravity: 65535 }), null, 'vitesse invalide = null');
eq(core.decodeRpm({ actualValueRPMEngineCrankshaft: 3200 }), 800, 'regime x0.25');
eq(core.decodeTemps({ temperatureEngineOilDrive: 140, temperatureEngineDrive: 136 }).oilC,
   92, 'temperature huile brut-48');
eq(core.decodeTemps({ temperatureEngineOilDrive: 255, temperatureEngineDrive: 255 }),
   null, 'temperatures invalides = null');
eq(core.decodeMode({ actualValueModeDrivingExperience: 5 }), 'COMFORT', 'FES code Comfort');
eq(core.decodeMode({ actualValueModeDrivingExperience: 2 }), 'SPORT', 'FES code Sport');
eq(core.decodeMode({ actualValueModeDrivingExperience: 8 }), 'ECO PRO', 'FES code Eco');
eq(core.decodeMode({ actualValueModeDrivingExperience: 99 }), null, 'FES inconnu = null');
eq(core.decodeStalk({ operationColumnStalks: 0x40 }).bc, true, 'BC bit 0x40');
eq(core.decodeStalk({ operationColumnStalks: 0xbf }).bc, false, 'BC bit absent');
eq(core.decodeStalk({ operationColumnStalks: 0xff }).bc, true, 'BC parmi autres bits');
var media = core.decodeMedia([
    { key: 'TITLE', value: 'Titre' }, { key: 'ARTIST', value: 'Artiste' }], 'carplay');
eq(media.title, 'Titre', 'media titre CarPlay');
eq(media.artist, 'Artiste', 'media artiste CarPlay');

/* etat : fraicheur, peremption, BC front montant */
var st = core.createState();
st.feed('speed', { speedVehicleCentreOfGravity: 0 }, 1000);
st.feed('mode', { actualValueModeDrivingExperience: 2 }, 1000);
var m1 = st.model(1500);
eq(m1.speedKmh, 0, 'vitesse fraiche a l\'arret');
eq(m1.mode, 'SPORT', 'mode frais');
eq(m1.modeFresh, true, 'modeFresh vrai');
var mStale = st.model(1000 + core.TIMEOUTS.speed + 1);
eq(mStale.speedKmh, null, 'vitesse perimee = null (jamais presentee reelle)');
var mModeStale = st.model(1000 + core.TIMEOUTS.mode + 1);
eq(mModeStale.mode, null, 'mode perime = null');
eq(mModeStale.modeFresh, false, 'modeFresh faux apres timeout');
eq(m1.tyrePressures, null, 'pressions pneus toujours null (non branchees)');
var bcPresses = 0;
st.onBcPress(function () { bcPresses++; });
st.feed('stalk', { operationColumnStalks: 0 }, 2000);
st.feed('stalk', { operationColumnStalks: 0x40 }, 2100);
st.feed('stalk', { operationColumnStalks: 0x40 }, 2200);
st.feed('stalk', { operationColumnStalks: 0 }, 2300);
st.feed('stalk', { operationColumnStalks: 0x40 }, 2400);
eq(st.model(2500).bc.count, 2, 'BC tenu compte une fois par appui');
eq(bcPresses, 2, 'BC callback front montant seulement');

/* ---------- bouton BC : cycle palettes a l'arret seulement ---------- */
var bcOpts = { enabled: true, show: true, autoOn: false, now: 10000, lastCycleAt: 0 };
var bc1 = core.bcCycle({ mode: 'preset', palette: 'sunset' }, 0, bcOpts);
eq(bc1.ok, true, 'BC a l\'arret accepte');
eq(bc1.patch.palette, 'ice', 'BC Sunset -> Ice');
eq(bc1.patch.mode, 'preset', 'BC force mode Presets');
var bcLast = core.bcCycle({ mode: 'preset', palette: 'mono' }, 2, bcOpts);
eq(bcLast.patch.palette, 'sunset', 'BC boucle Mono -> Sunset');
var bcSolid = core.bcCycle({ mode: 'solid', from: 2 }, 0, bcOpts);
eq(bcSolid.patch.palette, 'sunset', 'BC depuis Une couleur -> premiere palette');
eq(core.bcCycle({ mode: 'preset', palette: 'sunset' }, 50, bcOpts).ok, false,
   'BC bloque en roulant');
eq(core.bcCycle({ mode: 'preset', palette: 'sunset' }, null, bcOpts).ok, false,
   'BC bloque vitesse inconnue');
eq(core.bcCycle({ mode: 'preset', palette: 'sunset' }, 0,
   { enabled: false, show: true, now: 10000 }).ok, false, 'BC reglage off = sans effet');
eq(core.bcCycle({ mode: 'preset', palette: 'sunset' }, 0,
   { enabled: true, show: false, now: 10000 }).ok, false, 'BC affichage off = sans effet');
eq(core.bcCycle({ mode: 'preset', palette: 'sunset' }, 0,
   { enabled: true, show: true, now: 10100, lastCycleAt: 10000 }).ok, false,
   'BC debounce appuis rapproches');
var bcAuto = core.bcCycle({ mode: 'preset', palette: 'm' }, 0,
   { enabled: true, show: true, autoOn: true, now: 10000, lastCycleAt: 0 });
eq(bcAuto.turnAutoOff, true, 'BC choix manuel desactive la palette auto');
ok(!('offsetX' in bc1.patch) && !('scale' in bc1.patch),
   'BC ne touche jamais la calibration');

/* ---------- palette selon mode conduite reel ---------- */
eq(core.DRIVE_MODE_PALETTES.COMFORT, 'sunset', 'Comfort = Sunset par defaut');
eq(core.DRIVE_MODE_PALETTES.SPORT, 'm', 'Sport = M par defaut');
eq(core.DRIVE_MODE_PALETTES['ECO PRO'], 'ice', 'Eco = Ice par defaut');
var base = { mode: 'fade', from: 2, to: 17, thickness: 20, offsetX: 6 };
var effSport = core.effectiveColourSettings(base, { mode: 'SPORT', modeFresh: true }, true);
eq(effSport.settings.palette, 'm', 'auto on + Sport frais = palette M');
eq(effSport.settings.mode, 'preset', 'auto impose Presets');
eq(effSport.settings.thickness, 20, 'auto conserve epaisseur utilisateur');
eq(effSport.settings.offsetX, 6, 'auto conserve calibration');
var effOff = core.effectiveColourSettings(base, { mode: 'SPORT', modeFresh: true }, false);
eq(effOff.settings.mode, 'fade', 'auto off = choix manuel garde');
eq(effOff.source, 'manuel', 'auto off source manuel');
var effStale = core.effectiveColourSettings(base, { mode: null, modeFresh: false }, true);
eq(effStale.settings.mode, 'fade', 'mode perime/absent = choix manuel, rien invente');
var effEco = core.effectiveColourSettings({ palette: 'sunset' },
    { mode: 'ECO PRO', modeFresh: true }, true);
eq(effEco.settings.palette, 'ice', 'auto on + Eco frais = Ice');

/* ---------- fail-safe anti-ecran noir ---------- */
eq(core.canChange(0).ok, true, 'changement a l\'arret ok');
eq(core.canChange(50).ok, false, 'changement en roulant bloque');
eq(core.canChange(null).ok, false, 'changement vitesse inconnue bloque');
eq(core.overlayDecision({ off: true, speedKmh: 0, shown: true, now: 0 }).action,
   'hide', 'off = cacher tout de suite (retour BMW)');
eq(core.overlayDecision({ off: false, speedKmh: 0, shown: false, now: 0 }).action,
   'show', 'vitesse fraiche = montrer');
eq(core.overlayDecision({ off: false, speedKmh: null, shown: false, now: 0 }).action,
   'wait', 'redemarrage sans vitesse fraiche = rien affiche (pas d\'ecran noir)');
var grace = core.overlayDecision({ off: false, speedKmh: null, shown: true,
                                   invalidSince: 0, now: 1000 });
eq(grace.action, 'keep', 'vitesse perimee grace courte');
eq(core.overlayDecision({ off: false, speedKmh: null, shown: true,
                          invalidSince: grace.invalidSince,
                          now: core.STALE_GRACE_MS + 1 }).action,
   'hide', 'vitesse perimee durablement = retour BMW');
eq(overlay.COULEUR_TILES.length, 2, 'overlay 2 tuiles transparentes seulement');
ok(overlay.couleurLayerOpts().every(function (l) {
    return l.kind === undefined && !l.exclusive && !l.contend && !l.fs;
}), 'aucun backdrop opaque/exclusive/shader dans les layers');
var mainSrc = fs.readFileSync(path.join(app, 'main.js'), 'utf8');
var overlaySrc = fs.readFileSync(path.join(app, 'overlay.js'), 'utf8');
ok(mainSrc.indexOf('hostMap') < 0 && overlaySrc.indexOf('hostMap') < 0 &&
   mainSrc.indexOf('unhostMap') < 0 && overlaySrc.indexOf('unhostMap') < 0,
   'aucun hebergement de carte appele (BC carte non inclus)');
ok(overlaySrc.indexOf('setVisible(true)') > overlaySrc.indexOf('client.pixels'),
   'visible seulement apres envoi frame fraiche');

/* diff tuiles : identique = rien, different = rects bornes */
var bufA = Buffer.alloc(1920 * 720 * 4);
var bufB = Buffer.alloc(1920 * 720 * 4);
eq(overlay.tileDiffRects(bufA, bufB, 1920, overlay.COULEUR_TILES[0]).length, 0,
   'diff identique = aucun envoi');
bufB[4 * (100 * 1920 + 100) + 3] = 255;
var diff = overlay.tileDiffRects(bufA, bufB, 1920, overlay.COULEUR_TILES[0]);
ok(diff.length >= 1 && diff.every(function (r) {
    return r.x >= 0 && r.y >= 0 && r.x + r.w <= 720 && r.y + r.h <= 640;
}), 'diff borne dans la tuile');

/* ---------- Diagnostic ecran central ---------- */
var diagOps = screens.diagOps({
    version: 'v0.1.0', colourLine: 'Sunset (manuel)',
    settingsLine: 'show=on bc=on autoMode=off',
    model: { speedKmh: 0, rpm: 820, oilC: null, coolantC: null, mode: null,
             media: null, moving: false },
    diag: { sub: {}, counts: {}, raw: {}, bc: { held: false, count: 0, byte: null },
            ages: { speed: 10, rpm: 10, temps: null, mode: null, media: null } },
    overlay: { ready: true, shown: true, layersTotal: 2, layersFailed: 0,
               colourSource: 'manuel' }
});
var diagText = diagOps.filter(function (o) { return o.k === 'text'; })
    .map(function (o) { return o.s; }).join('|');
ok(diagText.indexOf('Pressions pneus') >= 0 &&
   diagText.indexOf('non disponible (signal TPMS non branche') >= 0,
   'Diagnostic pressions pneus non disponibles, jamais inventees');
ok(diagText.indexOf('Musique') >= 0 && diagText.indexOf('Bouton BC') >= 0 &&
   diagText.indexOf('Regime') >= 0 && diagText.indexOf('Temperatures') >= 0,
   'Diagnostic musique/regime/temperatures/BC presents');

/* ---------- manifeste / depot ---------- */
var appJson = JSON.parse(fs.readFileSync(path.join(app, 'app.json'), 'utf8'));
eq(appJson.id, 'f40_couleurs', 'id f40_couleurs');
eq(appJson.title, 'F40 Couleurs', 'titre F40 Couleurs');
eq(appJson.version, '0.1.0', 'version 0.1.0');
var settingKeys = appJson.settings.map(function (s) { return s.key; });
['show', 'colourMode', 'colourPalette', 'colourFrom', 'colourTo',
 'bcCycle', 'driveModeAuto'].forEach(function (k) {
    ok(settingKeys.indexOf(k) >= 0, 'reglage ' + k + ' declare');
});
eq(appJson.settings.filter(function (s) { return s.key === 'driveModeAuto'; })[0].default,
   'off', 'palette auto mode conduite off par defaut');
eq(appJson.signals['de.bmw.infotainment.drivingexcitement.FES']
    .statusFESVehicleDynamicSwitchHMI, 'rs', 'FES declare rs (pas broadcast)');
ok(!Object.keys(appJson.signals).some(function (k) { return /TPMS/i.test(k); }),
   'aucun signal TPMS declare (non prouve, installation protegee)');
var repo = JSON.parse(fs.readFileSync(path.join(root, 'mgu-repo.json'), 'utf8'));
eq(repo.apps.build.python, 'kit/tools/build.py', 'build Store via kit');
ok(fs.existsSync(path.join(root, 'kit', 'tools', 'build.py')), 'kit copie present');
ok(fs.existsSync(path.join(root, 'kit', 'runtime', 'mgu.js')), 'kit runtime present');
ok(fs.existsSync(path.join(app, 'icon.png')), 'icone presente');
ok(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').indexOf('GNU GENERAL PUBLIC LICENSE') >= 0,
   'LICENSE GPL');
['palettes.svg', 'ecran-central.svg', 'diagnostic.svg'].forEach(function (f) {
    var p = path.join(root, 'previews', f);
    ok(fs.existsSync(p) && fs.readFileSync(p, 'utf8').indexOf('<svg') === 0,
       'apercu SVG ' + f);
});
/* surface publique : aucun autre design, aucune marque copiee,
 * aucune mention d'outil de generation, aucun VIN/reseau dans le code app */
var publicFiles = [];
['main.js', 'core.js', 'couleurs.js', 'screens.js', 'overlay.js', 'draw.js',
 'cluster_client.js', 'app.json'].forEach(function (f) {
    publicFiles.push(path.join(app, f));
});
publicFiles.push(path.join(root, 'README.md'));
publicFiles.push(path.join(root, 'docs', 'AUDIT-FONCTIONS.md'));
var banned = new RegExp(['id' + '8', 'ani' + 'motion', 'per' + 'plexity',
    'chat' + 'gpt', 'cla' + 'ude', 'game ?boy', 'poke' + 'mon'].join('|'), 'i');
publicFiles.forEach(function (p) {
    if (!fs.existsSync(p)) { ok(false, 'fichier public manquant : ' + p); return; }
    var s = fs.readFileSync(p, 'utf8');
    ok(!banned.test(s), 'aucune mention interdite dans ' + path.basename(p));
});
var appCode = ['main.js', 'core.js', 'overlay.js'].map(function (f) {
    return fs.readFileSync(path.join(app, f), 'utf8');
}).join('\n');
ok(!/require\(['"](https?|dgram|dns)['"]\)|fetch\(|XMLHttpRequest/.test(appCode),
   'aucun reseau dans le code application');
ok(!/getVin|readVin|vehicleIdentification|vinNumber/i.test(appCode),
   'aucune lecture VIN dans le code application');

console.log(n + ' assertions, ' + failures + ' echec(s)');
if (failures) process.exit(1);
console.log('F40 Couleurs 0.1.0 : tests hors voiture verts');
