'use strict';
/**
 * ARCANA - bande coloree seule sur les arceaux du compteur d'origine.
 * Lecture seule : aucun signal n'est ecrit, aucun VIN lu, aucun reseau,
 * aucune telemetrie. Reglages bloques en roulant ou vitesse inconnue,
 * retour au compteur d'origine toujours possible.
 *
 * main.js : signaux, reglages, saisies. Le dessin est dans screens.js,
 * le compteur dans overlay.js.
 */
const mgu = require('./kit/mgu');
const core = require('./core');
const draw = require('./draw');
const couleurs = require('./couleurs');
const screens = require('./screens');
const bc = require('./bc');
const { startOverlay } = require('./overlay');

const VERSION = '0.5.2';
const CLES = { mode: 'colourMode', palette: 'colourPalette', from: 'colourFrom', to: 'colourTo', intensity: 'colourIntensity' };

mgu.run({
    async start(ctx) {
        const settings = ctx.settings, log = ctx.log;
        const state = core.createState();

        /* ---------- signaux (memes declarations qu'en 0.4.5) ---------- */
        function watch(iface, handlers, label, opts) {
            state.setSub(label, 'en cours');
            let pending;
            try {
                pending = ctx.signals.watch(iface, (opts && opts.instance) || '1', handlers, log, opts || {});
            } catch (e) {
                state.setSub(label, 'refuse : ' + e);
                log.warn(label + ' : ' + e);
                return null;
            }
            return Promise.resolve(pending)
                .then(s => {
                    s = s || {};
                    state.setSub(label, s.error ? 'refuse : ' + s.error : 'abonne');
                    if (s.error) log.warn(label + ' : ' + s.error);
                    return s;
                })
                .catch(e => { state.setSub(label, 'refuse : ' + e); });
        }
        const safe = (label, fn) => (...args) => {
            try { return fn(...args); }
            catch (e) { log.warn(label + ' : ' + (e && e.stack || e)); }
        };
        let surBoutonBc = () => {};             // branche plus bas, une fois le menu pret
        const feed = key => v => state.feed(key, v, Date.now());

        watch('de.bmw.infotainment.vehicle.Vehicle2', { statusCarSpeed2: feed('speed') }, 'vitesse', { pollMs: 100 });
        watch('de.bmw.infotainment.vehicle.CDS', { statusEngineSpeed2: feed('rpm') }, 'regime', { pollMs: 100 });
        watch('de.bmw.infotainment.vehicle.CDS', { statusEngineTemperature: feed('temps') }, 'temperatures', { pollMs: 30000 });
        watch('de.bmw.body.Light', { IndicatorSteeringColumn: v => { feed('stalk')(v); surBoutonBc(); } }, 'bouton BC commodo');
        watch('de.bmw.infotainment.drivingexcitement.FES', { statusFESVehicleDynamicSwitchHMI: feed('mode') }, 'mode conduite', { pollMs: 6100 });
        watch('de.bmw.infotainment.hmi.hmimediastate.HmiMediaState', { playerMetadata: feed('mediaHmi') }, 'media titre/artiste', { instance: 'HMI_CID', pollMs: 5000 });
        watch('de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer', { currentItemMetadata: feed('mediaCarplay') }, 'media CarPlay', { instance: 'CarPlayMedia', pollMs: 7300 });
        watch('de.bmw.infotainment.vehicle.TPMS', {
            statusTyrePressure: feed('tpmsP'), statusTargetTyrePressure: feed('tpmsTgt'), statusTyreTemperature: feed('tpmsTemp')
        }, 'pressions pneus TPMS', { pollMs: 30000 });
        watch('de.bmw.infotainment.vehicle.CDS2', {
            statusLongitudinalAccelerationMassCenter: feed('gLong'), statusLateralAccelerationMassCenter: feed('gLat')
        }, 'g-force', { pollMs: 200 });
        watch('de.bmw.infotainment.drivingexcitement.FES', { statusSwitchDriveDynamicSport2: feed('boost') }, 'boost', { pollMs: 500 });
        watch('de.bmw.infrastructure.EnvironmentalInformation', { ExteriorTemperature: feed('outside') }, 'temperature exterieure', { pollMs: 60000 });

        let awake = null;
        try {
            awake = require('./kit/awake').watch(ctx, log, {
                sample() { const m = state.model(Date.now()); return { speed: m.speedKmh, rpm: m.rpm }; }
            });
        } catch (e) { log.warn('awake indisponible : ' + e); }

        /* ---------- reglages ---------- */
        const colourSettings = () => couleurs.normalize({
            mode: settings.get('colourMode'), palette: settings.get('colourPalette'),
            from: settings.get('colourFrom'), to: settings.get('colourTo'),
            thickness: settings.get('colourThickness'), halo: settings.get('colourHalo'),
            intensity: (settings.get('colourIntensity') || 75) / 100,
            offsetX: settings.get('colourOffsetX') || 0, offsetY: settings.get('colourOffsetY') || 0,
            scale: (settings.get('colourScale') || 100) / 100
        });
        const effective = () => core.effectiveColourSettings(colourSettings(), state.model(Date.now()), settings.get('driveModeAuto') === 'on');
        const isOff = () => settings.get('show') === 'off' || !!(awake && awake.parked());
        const gate = () => core.canChange(state.model(Date.now()).speedKmh);

        const view = { page: 'couleurs', bout: 'from', message: '', alerte: false, focus: null };
        const dire = (message, alerte) => { view.message = message; view.alerte = !!alerte; };
        function regler(fn) {
            const g = gate();
            if (!g.ok) { dire('Bloqué : ' + g.why + '.', true); return false; }
            fn();
            return true;
        }
        // Une couleur choisie s'applique aussitot et l'emporte sur la palette automatique.
        function choisirCouleur(patch) {
            return regler(() => {
                const autoCoupe = settings.get('driveModeAuto') === 'on';
                if (autoCoupe) settings.set('driveModeAuto', 'off');
                Object.keys(patch).forEach(k => settings.set(CLES[k], patch[k]));
                settings.set('show', 'on');
                dire('Appliqué : ' + couleurs.themeName(colourSettings()) + '.' + (autoCoupe ? ' Palette selon conduite coupée.' : ''));
            });
        }
        // Epaisseur et halo de l'utilisateur conserves ; l'intensite suit la
        // palette seulement si elle n'a pas ete personnalisee.
        function patchPreset(id) {
            const cur = colourSettings();
            const patch = { mode: 'preset', palette: id };
            if (Math.abs(cur.intensity - couleurs.paletteById(cur.palette).intensity) < 0.005) {
                patch.intensity = Math.round(couleurs.paletteById(id).intensity * 100);
            }
            return patch;
        }
        function indexPalier(param) {
            const v = screens.valeurParam(param, colourSettings());
            return param.paliers.reduce((m, s, i) => Math.abs(s - v) < Math.abs(param.paliers[m] - v) ? i : m, 0);
        }
        function agir(a) {
            const cur = colourSettings();
            if (a.t === 'page') { view.page = a.v; view.focus = null; dire(''); }
            else if (a.t === 'origine') {
                if (settings.get('show') === 'off') regler(() => { settings.set('show', 'on'); dire('Couleurs remises.'); });
                else { settings.set('show', 'off'); dire('Compteur d\'origine.'); }
            } else if (a.t === 'mode') choisirCouleur({ mode: a.v });
            else if (a.t === 'preset') choisirCouleur(patchPreset(a.v));
            else if (a.t === 'bout') view.bout = a.v;
            else if (a.t === 'pastille') choisirCouleur({ [cur.mode === 'fade' ? view.bout : 'from']: a.v });
            else if (a.t === 'pas') regler(() => {
                const p = screens.PARAMS.find(x => x.cle === a.cle);
                const i = Math.max(0, Math.min(p.paliers.length - 1, indexPalier(p) + a.dir));
                settings.set(p.cle, p.paliers[i]);
                dire(p.nom + ' : ' + p.paliers[i] + p.unite);
            });
            else if (a.t === 'bascule') regler(() => {
                const on = settings.get(a.cle) === 'on' || (a.cle !== 'driveModeAuto' && settings.get(a.cle) !== 'off');
                settings.set(a.cle, on ? 'off' : 'on');
                dire(screens.BASCULES.find(b => b.cle === a.cle).nom + (on ? ' : désactivé.' : ' : activé.'));
            });
        }

        /* ---------- menu BC et palette par appui tres long ---------- */
        // La page choisie reste affichee. Seule la page Palette est temporaire.
        let lastBcCycleAt = 0, pageChoisie = bc.PAGES[0], paletteJusqua = 0;
        let donneesPage = null, donneesId = null, donneesAt = 0;
        const menuDroit = () => settings.get('bcPages') !== 'off';
        function currentModel() {
            const model = state.model(Date.now()), t = Date.now();
            const id = t < paletteJusqua ? 'palette' : pageChoisie;
            if (!menuDroit() || settings.get('show') === 'off' || id === 'vide') { donneesId = null; return model; }
            if (id !== donneesId || t - donneesAt >= 1000) {
                donneesId = id; donneesAt = t;
                donneesPage = bc.pageData(id, model, {
                    paletteName: couleurs.themeName(effective().settings), modePaletteOn: settings.get('driveModeAuto') === 'on'
                });
            }
            model.bcPage = donneesPage;
            return model;
        }
        function bcAction(event, model) {
            const action = bc.decide(event, {
                menuEnabled: menuDroit(), cycleEnabled: settings.get('bcCycle') !== 'off',
                show: settings.get('show') !== 'off', speedKmh: model.speedKmh
            });
            if (action === 'none') return;
            log.info('BC ' + event + ' -> ' + action);
            if (action === 'blocked') { dire('BC : palette bloquée en roulant.', true); return; }
            if (action === 'page-next') { pageChoisie = bc.nextPage(pageChoisie); paletteJusqua = 0; return; }
            const res = core.bcCycle(colourSettings(), model.speedKmh, {
                enabled: true, show: true, autoOn: settings.get('driveModeAuto') === 'on',
                now: Date.now(), lastCycleAt: lastBcCycleAt
            });
            if (res.ok && choisirCouleur(patchPreset(res.patch.palette))) {
                lastBcCycleAt = Date.now();
                paletteJusqua = Date.now() + bc.PAGE_MS; donneesId = null;
            }
        }
        const bcDetector = bc.createDetector();
        // Sur chaque changement du signal, pas par sondage : un appui bref n'est jamais rate.
        surBoutonBc = safe('BC', () => {
            const model = state.model(Date.now());
            const event = bcDetector.feed(!!(model.bc && model.bc.held), Date.now());
            if (event) { bcAction(event, model); peindre(); }
        });

        let overlay;
        try {
            overlay = startOverlay({
                log, getModel: currentModel, getColourSettings: effective, isOff,
                bcEnabled: menuDroit
            });
        } catch (e) {
            log.warn('overlay indisponible au demarrage : ' + e);
            dire('Compteur indisponible : affichage d\'origine.', true);
            overlay = { stop() {}, status: () => ({ shown: false, ready: false, lastError: String(e), mode: 'arret' }) };
        }

        /* ---------- ecran central ---------- */
        const age = ms => ms === null || ms === undefined ? 'jamais' : ms < 1000 ? '< 1 s' : Math.round(ms / 1000) + ' s';
        const val = (v, unite, dec) => v === null || v === undefined ? 'en attente' : Number(v).toFixed(dec || 0) + unite;
        // Dit si la voiture fournit une pochette, sans rien montrer du contenu.
        function pochetteTexte(sonde) {
            const l = Object.values(sonde || {});
            if (!l.length) return 'en attente';
            const img = l.map(x => x.image).filter(Boolean);
            const cles = l.map(x => x.cles.join(',')).filter(Boolean).join(' / ');
            return (img.length ? 'OUI ' + img.join(' + ') : 'non') + (cles ? ', cles ' + cles : '');
        }
        function diagLignes(now) {
            const m = state.model(now), g = state.diag(now), o = overlay.status();
            const refus = Object.keys(g.sub || {}).filter(k => g.sub[k] !== 'abonne');
            const p = m.tpms && m.tpms.p;
            return [
                ['Version', VERSION],
                ['Service', o.ready ? 'prêt (' + (o.connects || 0) + ' connexion)' : 'PAS PRÊT', !o.ready],
                ['Rendu', (o.rendu || o.mode) + ', ' + (o.layers || 0) + ' calques', o.mode === 'arret'],
                ['Calque', o.shown ? 'affiché (' + o.visibles + ')' : 'caché : ' + (o.hideReason || 'en préparation')],
                ['Mémoire image', Math.round((o.imageBytes || 0) / 1024) + ' Kio'],
                ['Envois', (o.framesSent || 0) + ', dernier ' + age(o.lastFrameAgeMs)],
                ['Dernière erreur', o.lastAlert || o.lastError || 'aucune', !!(o.lastAlert || o.lastError)],
                ['Masquages', (o.hideCount || 0) + ', watchdog ' + (o.watchdogTrips || 0)],
                ['File d\'envoi', Math.round((o.pendingBytes || 0) / 1024) + ' Kio'],
                ['Cible', (o.targets || '?') + ' / ' + (o.backend || '?')],
                ['Palette', couleurs.themeName(effective().settings) + ' (' + effective().source + ')'],
                ['Vitesse', val(m.speedKmh, ' km/h', 1) + ', âge ' + age(g.ages.speed), m.speedKmh === null],
                ['Régime', val(m.rpm, ' tr/min') + ', âge ' + age(g.ages.rpm)],
                ['Températures', val(m.oilC, '°') + ' / ' + val(m.coolantC, '°') + ' / ' + val(m.outsideC, '°')],
                ['Pneus AV', p ? val(p.fl, '', 1) + ' / ' + val(p.fr, ' bar', 1) : 'en attente'],
                ['Pneus AR', p ? val(p.rl, '', 1) + ' / ' + val(p.rr, ' bar', 1) : 'en attente'],
                ['Boost / g', val(m.boost, ' bar', 2) + ' / ' + val(m.gforce && m.gforce.total, ' g', 2)],
                ['Média', m.media ? (m.media.title || m.media.artist) : 'en attente'],
                ['Mode conduite', m.mode || 'en attente'],
                ['Bouton BC', (g.bc ? g.bc.count : 0) + ' appuis, page ' + (menuDroit() ? bc.PAGE_TITLES[pageChoisie] : 'off')],
                ['Pochette', pochetteTexte(g.sonde)],
                ['Signaux refusés', refus.length ? refus.join(', ') : 'aucun', refus.length > 0]
            ];
        }
        function etatEcran() {
            const g = gate(), eff = effective();
            return {
                page: view.page, bout: view.bout, message: view.message, alerte: view.alerte, focus: view.focus,
                cset: eff.settings, source: eff.source, actif: settings.get('show') !== 'off', verrou: g.ok ? null : g.why,
                bascules: {
                    bcPages: menuDroit(), bcCycle: settings.get('bcCycle') !== 'off',
                    driveModeAuto: settings.get('driveModeAuto') === 'on'
                },
                diag: view.page === 'diag' ? diagLignes(Date.now()) : null
            };
        }
        let zones = [], lastSig = null, lastPaintAt = 0, paintErrors = 0;
        // Appelee apres chaque saisie (retour immediat) et une fois par seconde.
        function peindre() {
            try {
                const etat = etatEcran(), sig = JSON.stringify(etat), now = Date.now();
                if (sig === lastSig && now - lastPaintAt < 30000) return undefined;
                const scene = screens.composer(etat);
                const cv = ctx.canvas(screens.W, screens.H);
                draw.replayKit(cv, scene.ops, 0, 0);
                zones = scene.zones; lastSig = sig; lastPaintAt = now; paintErrors = 0;
                const envoi = ctx.ui.image('MAIN_GFX', cv);
                // Si le kit rend une promesse, un rejet ne doit pas arreter l'application.
                if (envoi && envoi.catch) envoi.catch(e => { lastSig = null; log.warn('ecran central : ' + e); });
                return envoi;
            } catch (e) {
                if (++paintErrors <= 3) log.warn('ecran central : ' + (e && e.stack || e));
                lastSig = null;
                return undefined;
            }
        }
        ctx.loop('MAIN', 1, () => peindre());

        ctx.ui.onClick('BTN_NEXT', safe('BTN_NEXT', () => {
            if (view.page === 'diag') { view.page = 'couleurs'; view.focus = null; peindre(); return; }
            let cibles = screens.focusables(zones, view.page);
            const courant = view.focus === null ? null : cibles[view.focus];
            // Sur un reglage : Suivant monte d'un palier, puis passe au suivant au maximum.
            if (courant && courant.a.t === 'pas') {
                const p = screens.PARAMS.find(x => x.cle === courant.a.cle);
                if (indexPalier(p) < p.paliers.length - 1 && gate().ok) { agir(courant.a); peindre(); return; }
            }
            if (!cibles.length) return;
            view.focus = view.focus === null ? 0 : (view.focus + 1) % cibles.length;
            const a = cibles[view.focus].a;
            if (a.t === 'page' || a.t === 'preset' || a.t === 'pastille' || a.t === 'mode') agir(a);
            peindre();
        }));
        ctx.ui.onClick('BTN_DIAG', safe('BTN_DIAG', () => {
            view.page = view.page === 'diag' ? 'couleurs' : 'diag'; view.focus = null; peindre();
        }));
        if (ctx.onTap) {
            ctx.onTap(safe('tap ecran central', (x, y) => {
                const a = screens.toucher(zones, x, y);
                if (!a) return;
                view.focus = null;
                agir(a);
                peindre();
            }));
        }

        /* Reglages modifies hors de cet ecran en roulant : annules. */
        const GUARDED = ['colourMode', 'colourPalette', 'colourFrom', 'colourTo', 'colourThickness', 'colourHalo',
            'colourIntensity', 'colourOffsetX', 'colourOffsetY', 'colourScale', 'bcCycle', 'bcPages', 'driveModeAuto'];
        const lastSettings = {};
        let reverting = false;
        GUARDED.forEach(k => { lastSettings[k] = settings.get(k); });
        settings.onChange((k, v) => {
            if (reverting || GUARDED.indexOf(k) < 0) return;
            try {
                if (!gate().ok && v !== lastSettings[k]) {
                    log.warn('reglage ' + k + ' refuse en roulant/vitesse inconnue');
                    reverting = true;
                    try { settings.set(k, lastSettings[k]); } finally { reverting = false; }
                    dire('Réglages bloqués en roulant.', true);
                    return;
                }
                lastSettings[k] = v;
            } catch (e) { log.warn('reglage ' + k + ' : ' + e); }
        });

        if (ctx.app && ctx.app.on) {
            ctx.app.on('shutdown', () => { try { overlay.stop(); } catch (e) { /* fin */ } });
        }
        log.info('ARCANA ' + VERSION + ' demarre, palette ' + couleurs.themeName(colourSettings()));
    }
});
