'use strict';
/**
 * F40 Widgets - galerie de designs sur l'ecran central + widgets compteur.
 * Lecture seule : aucun signal n'est ecrit, aucun VIN lu, aucun reseau.
 * Changement de design bloque en roulant (sauf retour BMW/off), demo
 * uniquement garee et etiquetee, overlay fail-safe (overlay.js).
 */
var fs = require('fs');
var path = require('path');
var mgu = require('./kit/mgu');
var core = require('./core');
var draw = require('./draw');
var presets = require('./presets');
var couleurs = require('./couleurs');
var bc = require('./bc'); /* 0.9.0 bouton BC : appuis longs, pages */
var screens = require('./screens');
var startOverlay = require('./overlay').startOverlay;

var VERSION = '0.9.1';

mgu.run({
    async start(ctx) {
        var settings = ctx.settings, log = ctx.log;
        /* 0.8.0 : ID8 M en pause, retire du selecteur. Reglage
         * existant migre vers ID8 Road sans crash, favori retire. */
        if (settings.get('preset') === 'id8_m') {
            settings.set('preset', presets.DEFAULT_ID);
            log.info('ID8 M en pause : design migre vers ' + presets.DEFAULT_ID);
        }
        var stateFile = path.join(ctx.dataDir, 'f40-widgets.json');
        var saved = {};
        try { saved = JSON.parse(fs.readFileSync(stateFile, 'utf8')) || {}; } catch (e) { saved = {}; }
        var favourites = (Array.isArray(saved.favourites) ? saved.favourites : [])
            .filter(function (id) { return !!presets.byId(id); });
        function persist() {
            try {
                fs.writeFileSync(stateFile, JSON.stringify({
                    favourites: favourites,
                    learnedLight: state.learner.learned()
                }));
            } catch (e) { log.warn('sauvegarde etat : ' + e); }
        }
        var state = core.createState({ learnedLight: saved.learnedLight });

        /* ---------- signaux : champs (watch) et broadcasts (proxy+on) ---------- */
        function watch(iface, handlers, label, opts) {
            state.setSub(label, 'en cours');
            return ctx.signals.watch(iface, (opts && opts.instance) || '1', handlers, log, opts || {})
                .then(function (s) {
                    state.setSub(label, s.error ? 'refuse : ' + s.error : 'abonne');
                    if (s.error) log.warn(label + ' : ' + s.error);
                    return s;
                })
                .catch(function (e) { state.setSub(label, 'refuse : ' + e); });
        }
        function broadcast(iface, members, label) {
            state.setSub(label, 'en cours');
            return ctx.signals.proxy(iface, '1').then(function (p) {
                if (ctx.signals.onAvailable) {
                    ctx.signals.onAvailable(p, function (on) {
                        state.setSub(label, on ? 'fournisseur present' : 'fournisseur absent');
                    }).catch(function () {});
                }
                var chain = Promise.resolve();
                var ok = 0;
                members.forEach(function (m) {
                    chain = chain.then(function () {
                        return ctx.signals.on(p, m.name, function (v) {
                            state.feed(m.key, v, Date.now());
                        }, log).then(function () { ok++; })
                        .catch(function (e) { log.warn(label + '.' + m.name + ' : ' + e); });
                    });
                });
                return chain.then(function () {
                    state.setSub(label, ok === members.length ? 'abonne'
                        : ok ? 'partiel ' + ok + '/' + members.length : 'refuse');
                });
            }).catch(function (e) {
                state.setSub(label, 'absent/refuse : ' + String(e && e.message || e).slice(0, 90));
                log.warn(label + ' : ' + e);
            });
        }

        /* 0.4.1 latence regime ~2 s constatee gare : c'etait pollMs.
         * Vitesse/regime prioritaires relus a 80 ms, temperatures a part
         * a 5 s pour ne pas charger le meme watch rapide. */
        watch('de.bmw.infotainment.vehicle.Vehicle2', {
            statusCarSpeed2: function (v) { state.feed('speed', v, Date.now()); }
        }, 'vitesse', { pollMs: 100 }); /* 0.5.0 latence: poll complement push, garde une lecture en vol */
        watch('de.bmw.infotainment.vehicle.CDS', {
            statusEngineSpeed2: function (v) { state.feed('rpm', v, Date.now()); }
        }, 'regime', { pollMs: 100 });
        watch('de.bmw.infotainment.vehicle.CDS', {
            statusEngineTemperature: function (v) { state.feed('temps', v, Date.now()); }
        }, 'temperatures', { pollMs: 30000 }); /* 0.5.3 jauge lente, moins de polls synchrones */
        watch('de.bmw.infotainment.KombiIF', {
            statusRangeTankStatus: function (v) { state.feed('tank', v, Date.now()); },
            statusMenuCCMessage: function (v) { state.feed('checkControl', v, Date.now()); }
        }, 'carburant+autonomie+checkcontrol', { pollMs: 15000 });
        /* Lane assist : symbole volant BMW (etat lateral reel).
         * Optionnel : absent = repli lignes camera, rien invente. */
        watch('de.bmw.dass.driverassistanceapplications.DisplayDriverAssistanceLateralCoordinated', {
            displaySteeringWheel: function (v) { state.feed('laneAssist', v, Date.now()); }
        }, 'lane assist volant');
        /* Bouton BC commodo : bit 0x40 prouve. Appui court
         * jamais intercepte (BC natif), appuis longs seulement
         * si le reglage bcActions est on (defaut off). */
        watch('de.bmw.body.Light', {
            IndicatorSteeringColumn: function (v) { state.feed('stalk', v, Date.now()); }
        }, 'bouton BC commodo');
        watch('de.bmw.dass.GapVehicleAhead', {
            GapVehicleDrivingAhead: function (v) { state.feed('gapCoarse', v, Date.now()); },
            DataFrontVehicle: function (v) { state.feed('gapFine', v, Date.now()); }
        }, 'voiture devant');
        watch('de.bmw.dass.driverassistanceapplications.TrafficSignDisplayControl', {
            displayForesight: function (v) { state.feed('foresight', v, Date.now()); },
            displayDriverAssistanceLongitudinal: function (v) { state.feed('assist', v, Date.now()); }
        }, 'feu BMW + regulateur/limiteur');
        watch('de.bmw.infotainment.fasus.FASuS', {
            displayDriverAssistenceSystemLongitudinalGuidance: function (v) {
                state.feed('assistFasus', v, Date.now());
            }
        }, 'regulateur/limiteur FASuS');
        broadcast('de.bmw.environmentalmodel.SignRecognitionFrontCamera',
            [{ name: 'TrafficSignRecognitionFrontCamera', key: 'signs' }], 'panneaux camera');
        broadcast('de.bmw.dass.TrafficSignRecognition',
            [{ name: 'TrafficSignRecognition', key: 'fused' }], 'fusion limitation');
        broadcast('de.bmw.environmentalmodel.TrafficLightRecognitionFrontCameraLegacy',
            [{ name: 'RecognitionTrafficLightCamera', key: 'lightCam' }], 'feu camera');
        /* Mode conduite reel : FES declare rs, type exact des
         * manifestes communautaires (en broadcast, refus 0.2.5).
         * Repli reglage manuel si aucun signal. */
        watch('de.bmw.infotainment.drivingexcitement.FES', {
            statusFESVehicleDynamicSwitchHMI: function (v) { state.feed('mode', v, Date.now()); }
        }, 'mode conduite', { pollMs: 6100 }); /* 0.5.2 polls desynchronises, plus de coupure 2 s */
        /* Media texte titre/chanteur (0.4.1), manifeste exact
         * communautaire, optionnel, sans pochette/progression. */
        watch('de.bmw.infotainment.hmi.hmimediastate.HmiMediaState', {
            playerMetadata: function (v) { state.feed('mediaHmi', v, Date.now()); }
        }, 'media titre/chanteur', { instance: 'HMI_CID', pollMs: 5000 });
        watch('de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer', {
            currentItemMetadata: function (v) { state.feed('mediaCarplay', v, Date.now()); }
        }, 'media CarPlay', { instance: 'CarPlayMedia', pollMs: 7300 });
        /* TPMS 0.9.0 : Diagnostic d'abord, interface optionnelle
         * declaration exacte communautaire (rs). Pressions/cibles/
         * temperatures seulement si la voiture les envoie, page
         * Pneus en attente sinon, jamais de valeur inventee. */
        watch('de.bmw.infotainment.vehicle.TPMS', {
            statusTyrePressure: function (v) { state.feed('tpmsP', v, Date.now()); },
            statusTargetTyrePressure: function (v) { state.feed('tpmsTgt', v, Date.now()); },
            statusTyreTemperature: function (v) { state.feed('tpmsTemp', v, Date.now()); }
        }, 'pressions pneus TPMS', { pollMs: 30000 });
        /* G-force + boost (local) : Diagnostic d'abord, membres
         * rs optionnels, declaration exacte communautaire.
         * Pages BC seulement si recus, frais et plausibles ;
         * sens G et echelle boost a calibrer, rien invente. */
        watch('de.bmw.infotainment.vehicle.CDS2', {
            statusLongitudinalAccelerationMassCenter: function (v) { state.feed('gLong', v, Date.now()); },
            statusLateralAccelerationMassCenter: function (v) { state.feed('gLat', v, Date.now()); }
        }, 'G-force CDS2', { pollMs: 250 });
        watch('de.bmw.infotainment.drivingexcitement.FES', {
            statusSwitchDriveDynamicSport2: function (v) { state.feed('boost', v, Date.now()); }
        }, 'boost FES', { pollMs: 500 });
        broadcast('de.bmw.environmentalmodel.LaneBoundaries',
            [{ name: 'LaneBoundaries', key: 'lane' }], 'voie');
        /* etat voiture : laisser dormir la voiture verrouillee (kit awake) */
        var awake = null;
        try {
            awake = require('./kit/awake').watch(ctx, log, {
                sample: function () {
                    var m = state.model(Date.now(), {});
                    return { speed: m.speedKmh, rpm: m.rpm };
                }
            });
        } catch (e) { log.warn('awake indisponible : ' + e); }

        /* ---------- reglages -> modele ---------- */
        function modelSettings() {
            return {
                showSigns: settings.get('signs') !== 'off',
                showLight: settings.get('light') !== 'off',
                lightCodes: settings.get('lightCodes') || 'auto',
                showLane: settings.get('lane') !== 'off',
                showGap: settings.get('gap') !== 'off',
                showShift: settings.get('shift') !== 'off',
                shiftRpm: settings.get('shiftRpm'),
                driveMode: settings.get('driveMode'),
                tankLitres: settings.get('tankLitres')
            };
        }
        function activeId() {
            return settings.get('show') === 'off' ? presets.OFF_ID
                : (presets.byId(settings.get('preset')) ? settings.get('preset') : presets.DEFAULT_ID);
        }
        function demoOn(model) {
            return settings.get('demo') === 'on' && !model.moving &&
                model.speedKmh !== null && model.speedKmh <= core.MOVING_KMH;
        }
        /* Page BC temporaire (0.9.0) : lignes rafraichies 1/s
         * maximum, auto-effacee apres bc.PAGE_MS. */
        var bcPage = null, bcPageUntil = 0, bcPageLinesAt = 0, bcPageId = null;
        function showBcPage(id) {
            bcPageId = id;
            bcPageUntil = Date.now() + bc.PAGE_MS;
            bcPageLinesAt = 0;
        }
        function currentModel() {
            var model = state.model(Date.now(), modelSettings());
            if (demoOn(model)) return core.demoModel(Date.now());
            if (bcPageId && Date.now() < bcPageUntil) {
                if (Date.now() - bcPageLinesAt >= 1000 || !bcPage) {
                    bcPageLinesAt = Date.now();
                    bcPage = bc.pageLines(bcPageId, model, {
                        paletteName: couleurs.themeName(colourSettings()),
                        modePaletteOn: settings.get('colourModeAuto') === 'on'
                    });
                }
                model.bcPage = bcPage;
            } else { bcPageId = null; bcPage = null; }
            if (settings.get('demo') === 'on' && model.moving) {
                settings.set('demo', 'off');   // la demo ne survit jamais au depart
                log.info('demo coupee : voiture en mouvement');
            }
            return model;
        }

        function colourSettings() {
            return couleurs.normalize({
                mode: settings.get('colourMode'),
                palette: settings.get('colourPalette'),
                from: settings.get('colourFrom'),
                to: settings.get('colourTo'),
                thickness: settings.get('colourThickness'),
                halo: settings.get('colourHalo'),
                intensity: (settings.get('colourIntensity') || 75) / 100,
                offsetX: settings.get('colourOffsetX') || 0,
                offsetY: settings.get('colourOffsetY') || 0,
                scale: (settings.get('colourScale') || 100) / 100
            });
        }
        /* Applique un patch Couleurs (mode/palette/roulette) :
         * bloque en roulant ou vitesse inconnue, active le mode
         * Couleurs au passage. Retour/off toujours possible. */
        function applyColourPatch(patch) {
            if (!patch) return true;
            var gate = colourGate();
            if (!gate.ok) { view.message = 'Bloque : ' + gate.why + '.'; return false; }
            if (activeId() !== 'couleurs' && !apply('couleurs')) return false;
            if (patch.mode !== undefined) settings.set('colourMode', patch.mode);
            if (patch.palette !== undefined) settings.set('colourPalette', patch.palette);
            if (patch.from !== undefined) settings.set('colourFrom', patch.from);
            if (patch.to !== undefined) settings.set('colourTo', patch.to);
            if (patch.thickness !== undefined) settings.set('colourThickness', patch.thickness);
            if (patch.halo !== undefined) settings.set('colourHalo', patch.halo);
            if (patch.intensity !== undefined) {
                settings.set('colourIntensity', Math.round(patch.intensity * 100));
            }
            view.message = couleurs.themeName(colourSettings()) + ' — regarde le compteur.';
            return true;
        }
        function colourInput(action) {
            var gate = colourGate();
            var res = couleurs.inputUi(view.colourUi, colourSettings(), action, !gate.ok);
            view.colourUi = res.ui;
            if (res.exit) { view.mode = 'gallery'; view.message = ''; return; }
            if (!gate.ok) { view.message = 'Bloque : ' + gate.why + '.'; return; }
            if (res.param) {
                var param = screens.COL_PARAMS.filter(function (x) {
                    return x.key === res.param;
                })[0];
                if (param) stepColourParam(param, 1);
                return;
            }
            if (res.patch) applyColourPatch(res.patch);
            else view.message = '';
        }
        /* ---------- bouton BC + palette par mode (0.9.0) ---------- */
        var bcDetector = bc.createDetector();
        var bcLastAction = 'aucune';
        var modePaletteApplying = false;
        function modeMapping() {
            return {
                SPORT: settings.get('colourPaletteSport'),
                COMFORT: settings.get('colourPaletteComfort'),
                'ECO PRO': settings.get('colourPaletteEco')
            };
        }
        function modePaletteSettings(paletteId) {
            var pal = couleurs.paletteById(paletteId);
            var cal = colourSettings();
            return couleurs.normalize(Object.assign({}, cal, {
                mode: 'preset', palette: pal.id,
                thickness: pal.thickness, halo: pal.halo,
                intensity: pal.intensity
            }));
        }
        /* Palette liee au mode reel : seulement si le signal mode
         * voiture est frais (jamais le repli manuel), seulement en
         * mode Couleurs. Gare : pre-rendu borne des 3 palettes
         * (un par tick) + application. En roulant : application
         * seulement si deja pre-rendue, sinon differee a l'arret.
         * Desactivable : reglage colourModeAuto (defaut off). */
        function modePaletteTick(model) {
            if (settings.get('colourModeAuto') !== 'on') return;
            if (activeId() !== 'couleurs') return;
            var realMode = model.ages && model.ages.mode !== null &&
                model.ages.mode !== undefined && model.ages.mode <= 300000
                ? model.mode : null;
            if (!realMode) return;
            var mapping = modeMapping();
            var parkedNow = bc.parked(model.speedKmh);
            if (parkedNow) {
                couleurs.preRender(['SPORT', 'COMFORT', 'ECO PRO'].map(
                    function (m) {
                        return modePaletteSettings(
                            couleurs.paletteForMode(m, mapping));
                    }));
            }
            var targetId = couleurs.paletteForMode(realMode, mapping);
            if (!targetId) return;
            var cal = colourSettings();
            if (cal.mode === 'preset' && cal.palette === targetId) return;
            var target = modePaletteSettings(targetId);
            if (!parkedNow && !couleurs.isCached(target)) return;
            if (model.speedKmh === null || model.speedKmh === undefined) return;
            modePaletteApplying = true;
            settings.set('colourMode', 'preset');
            settings.set('colourPalette', targetId);
            settings.set('colourThickness', target.thickness);
            settings.set('colourHalo', target.halo);
            settings.set('colourIntensity', Math.round(target.intensity * 100));
            modePaletteApplying = false;
            bcLastAction = 'palette mode ' + realMode + ' -> ' + targetId;
            log.info(bcLastAction);
        }
        function bcAction(event, model) {
            var preset = presets.byId(activeId());
            var action = bc.decide(event, {
                enabled: settings.get('bcActions') === 'on',
                presetKind: preset ? preset.kind : null,
                speedKmh: model.speedKmh
            });
            if (action === 'none') return;
            bcLastAction = event + ' -> ' + action;
            log.info('BC ' + bcLastAction);
            if (action === 'blocked') {
                view.message = 'BC : changement de design bloque en roulant ' +
                    '(ou vitesse inconnue), arrete-toi.';
                return;
            }
            if (action === 'palette-next') {
                var next = couleurs.nextPalette(colourSettings().palette);
                if (applyColourPatch({ mode: 'preset', palette: next.id,
                        thickness: next.thickness, halo: next.halo,
                        intensity: next.intensity })) {
                    showBcPage('palette');
                }
                return;
            }
            if (action === 'page-next') {
                showBcPage(bc.nextPage(bcPageId));
                return;
            }
            if (action === 'theme-toggle') {
                apply(activeId() === 'couleurs'
                    ? presets.DEFAULT_ID : 'couleurs');
            }
        }
        /* Polling 100 ms : etat tenu BC (action au relachement)
         * + palette par mode. Aucun calcul lourd en roulant. */
        var bcTimer = setInterval(function () {
            try {
                var model = state.model(Date.now(), modelSettings());
                var event = bcDetector.feed(
                    !!(model.bc && model.bc.held), Date.now());
                if (event && event !== 'short') bcAction(event, model);
                modePaletteTick(model);
            } catch (e) { log.warn('BC/mode : ' + e); }
        }, 100);
        var overlay = startOverlay({
            log: log,
            getModel: currentModel,
            getPreset: function () { return presets.byId(activeId()); },
            getColourSettings: colourSettings,
            isOff: function () {
                return activeId() === presets.OFF_ID || (awake && awake.parked());
            },
            /* Garde anti-ecran-noir : message ecran central quand
             * l'overlay s'efface tout seul (watchdog/erreurs). */
            onAlert: function (msg) { view.message = msg; log.warn(msg); }
        });

        /* ---------- galerie / diagnostic ---------- */
        var view = { mode: 'gallery', page: 0, selectedId: activeId(), message: '',
                     colourUi: couleurs.defaultUi(colourSettings()) };
        function items() { return screens.galleryList(favourites); }
        function select(id) {
            view.selectedId = id;
            var list = items();
            for (var i = 0; i < list.length; i++) {
                if (list[i].id === id) view.page = Math.floor(i / screens.PER_PAGE);
            }
        }
        function apply(id) {
            var model = state.model(Date.now(), modelSettings());
            var gate = core.canApply(id, model.speedKmh, presets.OFF_ID);
            if (!gate.ok) {
                view.message = 'Bloque : ' + gate.why + '.';
                log.info('changement refuse : ' + gate.why);
                return false;
            }
            if (id === presets.OFF_ID) settings.set('show', 'off');
            else { settings.set('preset', id); settings.set('show', 'on'); }
            view.message = 'Applique : ' + screens.nameOf(id) + ' — regarde le compteur.';
            log.info('design applique : ' + id);
            if (id === 'couleurs') {
                view.colourUi = couleurs.defaultUi(colourSettings());
                view.mode = 'couleurs';
            }
            return true;
        }
        /* Mode Couleurs ecran central : palette + calibration,
         * bloque en roulant ou vitesse inconnue (canApply). */
        function colourGate() {
            var m = state.model(Date.now(), modelSettings());
            return core.canApply('couleurs', m.speedKmh, presets.OFF_ID);
        }
        function stepColourParam(param, dir) {
            var gate = colourGate();
            if (!gate.ok) { view.message = 'Bloque : ' + gate.why + '.'; return; }
            var cal = colourSettings();
            var cur = param.key === 'intensity' || param.key === 'scale'
                ? Math.round(cal[param.key] * 100) : Math.round(cal[param.key]);
            var idx = 0, best = 1e9;
            param.steps.forEach(function (s, i) {
                if (Math.abs(s - cur) < best) { best = Math.abs(s - cur); idx = i; }
            });
            idx = Math.max(0, Math.min(param.steps.length - 1, idx + dir));
            var key = 'colour' + param.key.charAt(0).toUpperCase() + param.key.slice(1);
            settings.set(key, param.steps[idx]);
            view.message = param.label + ' : ' + param.steps[idx] + param.unit;
        }
        ctx.ui.onClick('BTN_APPLY', function () {
            if (view.mode === 'diag') { view.mode = 'gallery'; return; }
            if (view.mode === 'couleurs') { colourInput('press'); return; }
            if (view.selectedId === 'couleurs' && activeId() === 'couleurs') {
                view.colourUi = couleurs.defaultUi(colourSettings());
                view.mode = 'couleurs'; return;
            }
            apply(view.selectedId);
        });
        ctx.ui.onClick('BTN_NEXT', function () {
            if (view.mode === 'couleurs') { colourInput('next'); return; }
            var list = items();
            var idx = 0;
            for (var i = 0; i < list.length; i++) if (list[i].id === view.selectedId) idx = i;
            select(list[(idx + 1) % list.length].id);
            view.message = '';
        });
        ctx.ui.onClick('BTN_DIAG', function () {
            view.mode = view.mode === 'diag' ? 'gallery' : 'diag';
        });
        if (ctx.onTap) {
            ctx.onTap(function (x, y) {
                if (view.mode === 'couleurs') {
                    var cal = colourSettings();
                    var rr = screens.COLOUR_RETOUR;
                    if (x >= rr.x && x <= rr.x + rr.w && y >= rr.y && y <= rr.y + rr.h) {
                        view.mode = 'gallery'; view.message = ''; return;
                    }
                    for (var mi = 0; mi < 3; mi++) {
                        var mr = screens.colourModeRect(mi);
                        if (x >= mr.x && x <= mr.x + mr.w && y >= mr.y && y <= mr.y + mr.h) {
                            view.colourUi.focus = 'mode:' + couleurs.MODES[mi].id;
                            colourInput('press'); return;
                        }
                    }
                    if (cal.mode === 'preset') {
                        for (var pi = 0; pi < 6; pi++) {
                            var pr = screens.colourPaletteRect(pi);
                            if (x >= pr.x && x <= pr.x + pr.w && y >= pr.y && y <= pr.y + pr.h) {
                                view.colourUi.focus = 'palette:' + couleurs.PALETTES[pi].id;
                                colourInput('press'); return;
                            }
                        }
                    } else {
                        for (var wi = 0; wi < couleurs.WHEEL.length; wi++) {
                            var wd = screens.colourWheelDot(wi);
                            if (Math.hypot(x - wd.x, y - wd.y) <= 34) {
                                view.colourUi.focus = 'wheel';
                                view.colourUi.cursor = wi;
                                var wp = {}; wp[view.colourUi.row] = wi;
                                applyColourPatch(wp); return;
                            }
                        }
                        var rows = cal.mode === 'fade' ? ['from', 'to'] : ['from'];
                        for (var ri = 0; ri < rows.length; ri++) {
                            var rowId = rows[ri], lbr = screens.colourRowRect(rowId);
                            if (x >= lbr.x && x <= lbr.x + lbr.w &&
                                y >= lbr.y && y <= lbr.y + lbr.h) {
                                view.colourUi.focus = 'row:' + rowId;
                                colourInput('press'); return;
                            }
                            for (var di = 0; di < couleurs.WHEEL.length; di++) {
                                var dd = screens.colourRowDot(rowId, di);
                                if (Math.abs(x - dd.x) <= 17 && Math.abs(y - dd.y) <= 32) {
                                    view.colourUi.row = rowId;
                                    view.colourUi.cursor = di;
                                    view.colourUi.focus = 'wheel';
                                    var dp = {}; dp[rowId] = di;
                                    applyColourPatch(dp); return;
                                }
                            }
                        }
                    }
                    for (var qi = 0; qi < 6; qi++) {
                        var qr = screens.colourParamRect(qi);
                        if (x >= qr.x && x <= qr.x + qr.w && y >= qr.y && y <= qr.y + qr.h) {
                            view.colourUi.focus = 'param:' + screens.COL_PARAMS[qi].key;
                            stepColourParam(screens.COL_PARAMS[qi],
                                            x < qr.x + qr.w / 2 ? -1 : 1);
                            return;
                        }
                    }
                    return;
                }
                if (view.mode !== 'gallery') return;
                var list = items();
                for (var i = 0; i < screens.PER_PAGE; i++) {
                    var r = screens.cardRect(i);
                    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
                        var item = list[view.page * screens.PER_PAGE + i];
                        if (!item) return;
                        if (x > r.x + r.w - 72 && y < r.y + 72) { toggleFavourite(item.id); return; }
                        if (view.selectedId === item.id) apply(item.id);  // 2e touche = appliquer
                        else { select(item.id); view.message = item.name + ' selectionne — touche encore ou « Appliquer ».'; }
                        return;
                    }
                }
            });
        }
        /* favori : touche le coin haut-droit (etoile) d'une carte. */
        function toggleFavourite(id) {
            if (id === presets.OFF_ID) return;
            var i = favourites.indexOf(id);
            if (i >= 0) favourites.splice(i, 1); else favourites.unshift(id);
            persist();
            view.message = (i >= 0 ? 'Retire des favoris : ' : 'Favori ajoute : ') + screens.nameOf(id);
        }
        /* Reglages modifies en roulant : on refuse tout sauf off/demo off. */
        var lastSettings = {};
        ['preset', 'driveMode', 'signs', 'light', 'lightCodes', 'lane', 'gap', 'shift', 'shiftRpm',
         'colourMode', 'colourPalette', 'colourFrom', 'colourTo',
         'colourThickness', 'colourHalo', 'colourIntensity',
         'colourOffsetX', 'colourOffsetY', 'colourScale',
         'colourPaletteSport', 'colourPaletteComfort', 'colourPaletteEco']
            .forEach(function (k) { lastSettings[k] = settings.get(k); });
        settings.onChange(function (k, v) {
            if (lastSettings[k] === undefined) return;
            var model = state.model(Date.now(), modelSettings());
            var colourKey = k.indexOf('colour') === 0 || k === 'preset';
            /* Palette par mode pre-rendue : seul changement
             * couleur autorise en roulant, pose par modePaletteTick
             * apres verification du cache. */
            if (modePaletteApplying && colourKey) { lastSettings[k] = v; return; }
            if ((model.moving || (colourKey &&
                    (model.speedKmh === null || model.speedKmh === undefined))) &&
                    v !== lastSettings[k]) {
                log.warn('reglage ' + k + ' refuse en roulant');
                settings.set(k, lastSettings[k]);
                view.message = 'Reglages bloques en roulant.';
                return;
            }
            lastSettings[k] = v;
            if (k === 'preset') select(v);
        });

        /* Statut Waze on cluster, pour le diagnostic (lecture seule).
         * 0.3.5 : raison idle explicite. Host live + etat idle = le
         * producteur ne fournit aucune image (Waze pas au premier plan
         * CarPlay, ou layout en attente de reconnexion du telephone),
         * pas un refus du host. Champs optionnels selon version. */
        function wazeStatus() {
            try {
                var s = JSON.parse(fs.readFileSync('/run/waze-on-cluster/status.json', 'utf8'));
                var out = 'etat ' + (s.state || '?') + ' · cible ' + (s.target || '?') +
                    (s.hud_state ? ' · hud ' + s.hud_state : '');
                if (s.layouts_pending) out += ' · layout en attente reconnexion iPhone';
                var layout = s.layout || s.active_layout || s.host_layout;
                if (layout) out += ' · layout ' + layout;
                if (s.reason || s.error) out += ' · ' + (s.reason || s.error);
                if (s.state === 'idle') {
                    out += ' · aucune image producteur (pas de carte BMW native hebergeable) : fond propre affiche, ouvrir Waze CarPlay + reconnecter iPhone';
                }
                return out;
            } catch (e) { return 'status.json absent (Maps on cluster pas en cours ?)'; }
        }

        var lastPersistCheck = 0, loopCount = 0, lastPaintSig = null, lastPaintAt = 0;
        /* 0.4.8 crash/latence : avec le renderer GPU, ctx.loop tourne a
         * chaque refresh (jusqu'a 60/s) malgre fps=1 : la galerie
         * rejouait ~1290 ops ID8 60x/s sur le thread du compteur.
         * Repaint seulement si la vue change (diag : 1/s). */
        ctx.loop('MAIN', 1, function () {
            loopCount++;
            var now = Date.now();
            var paintSig = view.mode === 'couleurs'
                ? ['col', JSON.stringify(view.colourUi), view.message, activeId(),
                   JSON.stringify(colourSettings()),
                   state.model(now, modelSettings()).moving].join('|')
                : view.mode === 'diag' ? 'diag|' + Math.floor(now / 1000)
                : ['gal', view.page, view.selectedId, view.message, activeId(),
                   favourites.join(','), settings.get('demo')].join('|');
            if (paintSig === lastPaintSig && now - lastPaintAt < 30000) return; /* 0.5.2 galerie statique, pas de repaint periodique */
            lastPaintSig = paintSig; lastPaintAt = now;
            if (now - lastPersistCheck > 5000) {
                lastPersistCheck = now;
                if (state.learner.takeDirty()) { persist(); log.info('codes feu appris sauvegardes'); }
            }
            var cv = ctx.canvas(screens.W, screens.H);
            var list;
            if (view.mode === 'couleurs') {
                var cmodel = state.model(now, modelSettings());
                list = screens.couleursOps({
                    colour: colourSettings(), ui: view.colourUi,
                    moving: cmodel.moving, message: view.message,
                    active: activeId() === 'couleurs'
                });
            } else if (view.mode === 'diag') {
                list = screens.diagOps({
                    version: 'v' + VERSION,
                    presetName: screens.nameOf(activeId()),
                    model: state.model(now, modelSettings()),
                    diag: state.diag(now),
                    overlay: overlay.status(),
                    waze: wazeStatus(),
                    settingsLine: 'show=' + settings.get('show') + ' preset=' + settings.get('preset') +
                        ' demo=' + settings.get('demo') + ' feu=' + settings.get('lightCodes') +
                        ' bc=' + settings.get('bcActions') + ' (' + bcLastAction + ')' +
                        ' palMode=' + settings.get('colourModeAuto') +
                        ' shift=' + settings.get('shiftRpm') + ' tr/min'
                });
            } else {
                var model = state.model(now, modelSettings());
                list = screens.galleryOps({
                    items: items(), page: view.page, selectedId: view.selectedId,
                    activeId: activeId(), favourites: favourites,
                    moving: model.moving, speedKmh: model.speedKmh,
                    message: view.message, demoOn: demoOn(model),
                    colourPalette: colourSettings().palette,
                    colourSettings: colourSettings()
                }, core.demoModel(now));
            }
            draw.replayKit(cv, list, 0, 0);
            return ctx.ui.image('MAIN_GFX', cv);
        });

        if (ctx.app && ctx.app.on) {
            ctx.app.on('shutdown', function () { clearInterval(bcTimer); overlay.stop(); persist(); });
        }
        log.info('F40 Widgets ' + VERSION + ' demarre, design ' + activeId());
    }
});
