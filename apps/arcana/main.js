'use strict';
/**
 * ARCANA - bande coloree seule sur les arceaux du compteur
 * d'origine, reglages sur l'ecran central. Application separee,
 * uniquement le concept couleurs : aucun compteur redessine.
 * Lecture seule : aucun signal n'est ecrit, aucun VIN lu, aucun
 * reseau, aucune telemetrie. Changements bloques en roulant ou
 * vitesse inconnue (retour BMW/off toujours possible), overlay
 * transparent fail-safe (overlay.js), menu BC droit temporaire
 * (appui long, reglage bcMenu off par defaut ; appui court jamais
 * intercepte, BC natif intact ; appui tres long gare = palette
 * suivante, ancien cycle conserve), palette selon mode conduite
 * reel en option (signal frais seulement).
 */
var mgu = require('./kit/mgu');
var core = require('./core');
var draw = require('./draw');
var couleurs = require('./couleurs');
var screens = require('./screens');
var bc = require('./bc');
var startOverlay = require('./overlay').startOverlay;

var VERSION = '0.4.5';

mgu.run({
    async start(ctx) {
        var settings = ctx.settings, log = ctx.log;
        var state = core.createState();

        /* ---------- signaux (memes declarations que l'app installee) ---------- */
        function watch(iface, handlers, label, opts) {
            state.setSub(label, 'en cours');
            var pending;
            try {
                pending = ctx.signals.watch(iface, (opts && opts.instance) || '1',
                                            handlers, log, opts || {});
            } catch (e) {
                /* Signal refuse synchronement au demarrage : jamais
                 * de crash, le Diagnostic le montre, le reste vit. */
                state.setSub(label, 'refuse : ' + e);
                log.warn(label + ' : ' + e);
                return null;
            }
            return Promise.resolve(pending)
                .then(function (s) {
                    s = s || {};
                    state.setSub(label, s.error ? 'refuse : ' + s.error : 'abonne');
                    if (s.error) log.warn(label + ' : ' + s.error);
                    return s;
                })
                .catch(function (e) { state.setSub(label, 'refuse : ' + e); });
        }
        /* Un handler ecran qui jette ne doit jamais tuer l'app. */
        function safe(label, fn) {
            return function () {
                try { return fn.apply(null, arguments); }
                catch (e) { log.warn(label + ' : ' + (e && e.stack || e)); }
            };
        }
        watch('de.bmw.infotainment.vehicle.Vehicle2', {
            statusCarSpeed2: function (v) { state.feed('speed', v, Date.now()); }
        }, 'vitesse', { pollMs: 100 });
        watch('de.bmw.infotainment.vehicle.CDS', {
            statusEngineSpeed2: function (v) { state.feed('rpm', v, Date.now()); }
        }, 'regime', { pollMs: 100 });
        watch('de.bmw.infotainment.vehicle.CDS', {
            statusEngineTemperature: function (v) { state.feed('temps', v, Date.now()); }
        }, 'temperatures', { pollMs: 30000 });
        /* Bouton BC commodo : appui court jamais intercepte (BC
         * natif intact), appui long = menu droit temporaire si
         * bcMenu on, appui tres long gare = palette suivante.
         * Le BC natif BMW reagit aussi en parallele (un appui long
         * peut reinitialiser sa valeur affichee) : rien ici ne peut
         * ni l'empecher ni le masquer. Non prouve voiture : a
         * valider gare, Diagnostic a l'appui. */
        watch('de.bmw.body.Light', {
            IndicatorSteeringColumn: function (v) { state.feed('stalk', v, Date.now()); }
        }, 'bouton BC commodo');
        /* Mode conduite reel : FES declare rs, optionnel. Absent ou
         * perime = choix manuel garde, aucun mode invente. */
        watch('de.bmw.infotainment.drivingexcitement.FES', {
            statusFESVehicleDynamicSwitchHMI: function (v) { state.feed('mode', v, Date.now()); }
        }, 'mode conduite', { pollMs: 6100 });
        /* Media texte titre/artiste, optionnel, sans pochette. */
        watch('de.bmw.infotainment.hmi.hmimediastate.HmiMediaState', {
            playerMetadata: function (v) { state.feed('mediaHmi', v, Date.now()); }
        }, 'media titre/artiste', { instance: 'HMI_CID', pollMs: 5000 });
        watch('de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer', {
            currentItemMetadata: function (v) { state.feed('mediaCarplay', v, Date.now()); }
        }, 'media CarPlay', { instance: 'CarPlayMedia', pollMs: 7300 });
        /* Signaux optionnels menu BC (declares _optional) : absents
         * ou refuses = page en attente, installation protegee. */
        watch('de.bmw.infotainment.vehicle.TPMS', {
            statusTyrePressure: function (v) { state.feed('tpmsP', v, Date.now()); },
            statusTargetTyrePressure: function (v) { state.feed('tpmsTgt', v, Date.now()); },
            statusTyreTemperature: function (v) { state.feed('tpmsTemp', v, Date.now()); }
        }, 'pressions pneus TPMS', { pollMs: 30000 });
        watch('de.bmw.infotainment.vehicle.CDS2', {
            statusLongitudinalAccelerationMassCenter: function (v) { state.feed('gLong', v, Date.now()); },
            statusLateralAccelerationMassCenter: function (v) { state.feed('gLat', v, Date.now()); }
        }, 'g-force', { pollMs: 200 });
        watch('de.bmw.infotainment.drivingexcitement.FES', {
            statusSwitchDriveDynamicSport2: function (v) { state.feed('boost', v, Date.now()); }
        }, 'boost', { pollMs: 500 });
        watch('de.bmw.infrastructure.EnvironmentalInformation', {
            ExteriorTemperature: function (v) { state.feed('outside', v, Date.now()); }
        }, 'temperature exterieure', { pollMs: 60000 });
        /* Etat voiture : laisser dormir la voiture verrouillee (kit awake) */
        var awake = null;
        try {
            awake = require('./kit/awake').watch(ctx, log, {
                sample: function () {
                    var m = state.model(Date.now());
                    return { speed: m.speedKmh, rpm: m.rpm };
                }
            });
        } catch (e) { log.warn('awake indisponible : ' + e); }

        /* ---------- reglages -> couleurs effectives ---------- */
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
        function effective() {
            return core.effectiveColourSettings(colourSettings(),
                state.model(Date.now()), settings.get('driveModeAuto') === 'on');
        }
        function isOff() {
            return settings.get('show') === 'off' || !!(awake && awake.parked());
        }
        function gate() {
            return core.canChange(state.model(Date.now()).speedKmh);
        }
        var view = { mode: 'couleurs', message: '',
                     colourUi: couleurs.defaultUi(colourSettings()) };

        /* Applique un patch couleurs (mode/palette/roulette/BC) :
         * bloque en roulant ou vitesse inconnue. */
        function applyColourPatch(patch) {
            if (!patch) return true;
            var g = gate();
            if (!g.ok) { view.message = 'Bloque : ' + g.why + '.'; return false; }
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
        function stepColourParam(param, dir) {
            var g = gate();
            if (!g.ok) { view.message = 'Bloque : ' + g.why + '.'; return; }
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
        function colourInput(action) {
            var g = gate();
            /* Sans bouton Appliquer (0.4.3) : Suivant sur un curseur
             * l'augmente d'un pas ; au maximum, Suivant avance au
             * focus suivant. Presets, modes et roulette s'appliquent
             * tout seuls (couleurs.inputUi / tactile). */
            if (action === 'next' && g.ok &&
                    view.colourUi.focus.indexOf('param:') === 0) {
                var pkey = view.colourUi.focus.slice(6);
                var param2 = screens.COL_PARAMS.filter(function (x) {
                    return x.key === pkey;
                })[0];
                if (param2) {
                    var cal2 = colourSettings();
                    var cur2 = param2.key === 'intensity' || param2.key === 'scale'
                        ? Math.round(cal2[param2.key] * 100)
                        : Math.round(cal2[param2.key]);
                    if (cur2 < param2.steps[param2.steps.length - 1]) {
                        stepColourParam(param2, 1);
                        return;
                    }
                }
            }
            var res = couleurs.inputUi(view.colourUi, colourSettings(), action, !g.ok);
            view.colourUi = res.ui;
            if (res.exit) { view.mode = 'diag'; view.message = ''; return; }
            if (!g.ok) { view.message = 'Bloque : ' + g.why + '.'; return; }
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

        /* ---------- menu BC droit + palette tres long ---------- */
        var lastBcCycleAt = 0, bcLastAction = 'aucune';
        var bcPageId = null, bcPageUntil = 0, bcPageData = null, bcPageAt = 0;
        function showBcPage(id) {
            bcPageId = id;
            bcPageUntil = Date.now() + bc.PAGE_MS;
            bcPageAt = 0; bcPageData = null;
        }
        /* Modele compteur : page BC temporaire rafraichie 1 fois/s
         * maximum, auto-effacee apres bc.PAGE_MS (~8 s). */
        function currentModel() {
            var model = state.model(Date.now());
            if (bcPageId && Date.now() < bcPageUntil &&
                    settings.get('show') !== 'off') {
                if (Date.now() - bcPageAt >= 1000 || !bcPageData) {
                    bcPageAt = Date.now();
                    bcPageData = bc.pageData(bcPageId, model, {
                        paletteName: couleurs.themeName(effective().settings),
                        modePaletteOn: settings.get('driveModeAuto') === 'on'
                    });
                }
                model.bcPage = bcPageData;
            } else { bcPageId = null; bcPageData = null; }
            return model;
        }
        function bcAction(event, model) {
            var action = bc.decide(event, {
                menuEnabled: settings.get('bcMenu') === 'on',
                cycleEnabled: settings.get('bcCycle') !== 'off',
                show: settings.get('show') !== 'off',
                speedKmh: model.speedKmh
            });
            if (action === 'none') {
                if (event === 'long') log.info('BC long sans effet (menu off ou affichage off)');
                return;
            }
            bcLastAction = event + ' -> ' + action;
            log.info('BC ' + bcLastAction);
            if (action === 'blocked') {
                view.message = 'BC : palette bloquee en roulant ' +
                    '(ou vitesse inconnue), arrete-toi.';
                return;
            }
            if (action === 'page-next') {
                showBcPage(bc.nextPage(bcPageId));
                return;
            }
            if (action === 'palette-next') {
                var res = core.bcCycle(colourSettings(), model.speedKmh, {
                    enabled: settings.get('bcCycle') !== 'off',
                    show: settings.get('show') !== 'off',
                    autoOn: settings.get('driveModeAuto') === 'on',
                    now: Date.now(), lastCycleAt: lastBcCycleAt
                });
                if (!res.ok) { log.info('BC sans effet : ' + res.why); return; }
                /* Choix manuel BC : la palette auto par mode conduite
                 * se desactive, sinon elle ecraserait ce choix. */
                if (res.turnAutoOff) {
                    settings.set('driveModeAuto', 'off');
                    log.info('BC : palette auto mode conduite desactivee (choix manuel)');
                }
                if (applyColourPatch(res.patch)) {
                    lastBcCycleAt = Date.now();
                    view.colourUi = couleurs.defaultUi(colourSettings());
                    log.info('BC : palette ' + res.patch.palette + ' (tres long, gare)');
                    if (settings.get('bcMenu') === 'on') showBcPage('palette');
                }
            }
        }
        /* Polling 100 ms : etat tenu BC, action au relachement.
         * Appui court : jamais intercepte, aucune action ici. */
        var bcDetector = bc.createDetector();
        var bcTimer = setInterval(function () {
            try {
                var model = state.model(Date.now());
                var event = bcDetector.feed(
                    !!(model.bc && model.bc.held), Date.now());
                if (event && event !== 'short') bcAction(event, model);
            } catch (e) { log.warn('BC : ' + e); }
        }, 100);

        var overlay;
        try {
            overlay = startOverlay({
                log: log,
                getModel: currentModel,
                getColourSettings: effective,
                isOff: isOff
            });
        } catch (e) {
            /* Lancement : si l'overlay compteur refuse de demarrer,
             * l'ecran central et le Diagnostic restent vivants,
             * compteur BMW seul dessous, aucun ecran noir. */
            log.warn('overlay indisponible au demarrage : ' + e);
            view.message = 'Compteur indisponible, BMW d\'origine.';
            overlay = {
                stop: function () {},
                status: function () {
                    return { shown: false, ready: false, lastError: String(e),
                             hideReason: 'overlay indisponible au demarrage' };
                }
            };
        }

        /* ---------- ecran central ---------- */
        ctx.ui.onClick('BTN_NEXT', safe('BTN_NEXT', function () {
            if (view.mode === 'diag') { view.mode = 'couleurs'; return; }
            colourInput('next');
        }));
        ctx.ui.onClick('BTN_DIAG', safe('BTN_DIAG', function () {
            view.mode = view.mode === 'diag' ? 'couleurs' : 'diag';
        }));
        if (ctx.onTap) {
            ctx.onTap(safe('tap ecran central', function (x, y) {
                if (view.mode !== 'couleurs') return;
                var cal = colourSettings();
                var co = screens.CLUSTER_OFF;
                if (x >= co.x && x <= co.x + co.w && y >= co.y && y <= co.y + co.h) {
                    if (settings.get('show') === 'off') {
                        if (!gate().ok) { view.message = 'Bloque : ' + gate().why + '.'; return; }
                        settings.set('show', 'on');
                    } else settings.set('show', 'off');
                    return;
                }
                for (var gi = 0; gi < screens.MENU.length; gi++) {
                    var gr = screens.menuRect(gi);
                    if (x >= gr.x && x <= gr.x + gr.w && y >= gr.y && y <= gr.y + gr.h) {
                        var gid = screens.MENU[gi].id;
                        if (gid === 'carte') { view.mode = 'diag'; view.message = ''; }
                        else if (gid === 'reglages') {
                            view.colourUi.focus = 'cal'; colourInput('press');
                        } else if (gid === 'themes') {
                            view.colourUi.focus = 'mode:preset'; colourInput('press');
                        } else {
                            view.colourUi.focus = 'mode:fade'; colourInput('press');
                        }
                        return;
                    }
                }
                var rr = screens.COLOUR_RETOUR;
                if (x >= rr.x && x <= rr.x + rr.w && y >= rr.y && y <= rr.y + rr.h) {
                    view.mode = 'diag'; view.message = ''; return;
                }
                var cr = screens.COLOUR_CAL;
                if (x >= cr.x && x <= cr.x + cr.w && y >= cr.y && y <= cr.y + cr.h) {
                    view.colourUi.focus = 'cal';
                    colourInput('press'); return;
                }
                for (var mi = 0; mi < 3; mi++) {
                    var mr = screens.colourModeRect(mi);
                    if (x >= mr.x && x <= mr.x + mr.w && y >= mr.y && y <= mr.y + mr.h) {
                        view.colourUi.focus = 'mode:' + couleurs.MODES[mi].id;
                        colourInput('press'); return;
                    }
                }
                if (cal.mode === 'preset') {
                    for (var pi = 0; pi < couleurs.PALETTES.length; pi++) {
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
                var visibleParams = view.colourUi.calib
                    ? screens.COL_PARAMS.slice(3) : screens.COL_PARAMS.slice(0, 3);
                for (var qi = 0; qi < visibleParams.length; qi++) {
                    var qr = screens.colourParamRect(qi);
                    if (x >= qr.x && x <= qr.x + qr.w && y >= qr.y && y <= qr.y + qr.h) {
                        view.colourUi.focus = 'param:' + visibleParams[qi].key;
                        stepColourParam(visibleParams[qi],
                                        x < qr.x + qr.w / 2 ? -1 : 1);
                        return;
                    }
                }
            }));
        }

        /* Reglages modifies en roulant ou vitesse inconnue : refuses,
         * sauf show (off = retour BMW toujours possible). */
        var GUARDED = ['colourMode', 'colourPalette', 'colourFrom', 'colourTo',
            'colourThickness', 'colourHalo', 'colourIntensity',
            'colourOffsetX', 'colourOffsetY', 'colourScale',
            'bcCycle', 'bcMenu', 'driveModeAuto'];
        var lastSettings = {}, reverting = false;
        GUARDED.forEach(function (k) { lastSettings[k] = settings.get(k); });
        settings.onChange(function (k, v) {
            if (reverting || GUARDED.indexOf(k) < 0) return;
            try {
                if (!gate().ok && v !== lastSettings[k]) {
                    log.warn('reglage ' + k + ' refuse en roulant/vitesse inconnue');
                    reverting = true;
                    try { settings.set(k, lastSettings[k]); }
                    finally { reverting = false; }
                    view.message = 'Reglages bloques en roulant.';
                    return;
                }
                lastSettings[k] = v;
            } catch (e) { log.warn('reglage ' + k + ' : ' + e); }
        });

        function statusLine() {
            return 'BC menu ' + (settings.get('bcMenu') === 'on' ? 'on (long)' : 'off') +
                ' · palette ' + (settings.get('bcCycle') === 'off' ? 'off' : 'tres long gare') +
                ' · auto ' + (settings.get('driveModeAuto') === 'on' ? 'on' : 'off');
        }
        var lastPaintSig = null, lastPaintAt = 0, paintErrors = 0;
        ctx.loop('MAIN', 1, function () {
          try {
            var now = Date.now();
            var model = state.model(now);
            var paintSig = view.mode === 'diag'
                ? 'diag|' + Math.floor(now / 1000)
                : ['col', JSON.stringify(view.colourUi), view.message,
                   settings.get('show'), statusLine(),
                   JSON.stringify(colourSettings()), model.moving].join('|');
            if (paintSig === lastPaintSig && now - lastPaintAt < 30000) return;
            lastPaintSig = paintSig; lastPaintAt = now;
            var cv = ctx.canvas(screens.W, screens.H);
            var list;
            if (view.mode === 'diag') {
                var eff = effective();
                list = screens.diagOps({
                    version: 'v' + VERSION,
                    model: model,
                    diag: state.diag(now),
                    overlay: overlay.status(),
                    colourLine: couleurs.themeName(eff.settings) + ' (' + eff.source + ')',
                    settingsLine: 'show=' + settings.get('show') +
                        ' bcMenu=' + settings.get('bcMenu') +
                        ' bc=' + settings.get('bcCycle') +
                        ' (' + bcLastAction + ')' +
                        ' autoMode=' + settings.get('driveModeAuto') +
                        ' mode=' + settings.get('colourMode') +
                        ' palette=' + settings.get('colourPalette')
                });
            } else {
                list = screens.couleursOps({
                    colour: colourSettings(), ui: view.colourUi,
                    moving: model.moving, message: view.message,
                    active: settings.get('show') !== 'off',
                    statusLine: statusLine()
                });
            }
            draw.replayKit(cv, list, 0, 0);
            paintErrors = 0;
            return ctx.ui.image('MAIN_GFX', cv);
          } catch (e) {
            /* Peinture ecran central en erreur : on saute l'image,
             * on reessaiera au prochain changement, jamais de crash
             * ni de boucle d'erreurs journalisees. */
            paintErrors++;
            if (paintErrors <= 3) log.warn('ecran central : ' + (e && e.stack || e));
            lastPaintSig = null;
          }
        });

        if (ctx.app && ctx.app.on) {
            ctx.app.on('shutdown', function () { clearInterval(bcTimer); try { overlay.stop(); } catch (e) {} });
        }
        log.info('ARCANA ' + VERSION + ' demarre, palette ' +
                 couleurs.themeName(colourSettings()));
    }
});
