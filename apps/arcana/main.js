// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * ARCANA - bande coloree seule sur les arceaux du compteur d'origine.
 * Lecture seule sur la voiture : aucun signal n'est ecrit, aucun VIN lu, aucun reseau,
 * aucune telemetrie. Reglages bloques en roulant ou vitesse inconnue,
 * retour au compteur d'origine toujours possible.
 *
 * main.js : signaux, reglages, saisies. Le dessin est dans screens.js,
 * le compteur dans overlay.js.
 */
const mgu = require('./kit/mgu');
const { creerCompteur } = require('./compteur');
const core = require('./core');
const draw = require('./draw');
const couleurs = require('./couleurs');
const screens = require('./screens');
const bc = require('./bc');
const { startOverlay } = require('./overlay');
const { creerMedia } = require('./media');
const { creerFeux } = require('./feux');
const gauche = require('./gauche');
const { creerCentre, CHOIX: CENTRES } = require('./centre');
const { creerSauvegarde } = require('./sauvegarde');
const { creerVie, PASSAGES } = require('./vie');
const { sur, maintenant, surSaut } = require('./horloge');
const { creerMarche, cadence } = require('./marche');
const { creerEfface } = require('./efface');
const { creerSuivi } = require('./suivi');
const calage = require('./calage');
const catalogue = require('./catalogue');
const tuner = require('./station');
const { creerLogos } = require('./logos');
const unites = require('./unites');
const conduite = require('./conduite');
const { LANGUES, deVoiture, connue, traduireReglages } = require('./langue');
const avis = require('./avis');

const VERSION = '0.26.2';
/* Ce que l'ecran central envoie pour ce qui joue, tel quel : sur une photo du
 * Diagnostic, on voit ou la voiture range le nom de la station. */
function texteBrut(v) {
    let d = v;
    for (let i = 0; i < 2 && d && typeof d === 'object' && d.firstLineText === undefined && d.threeRowText === undefined; i++) d = Object.values(d).find(x => x && typeof x === 'object');
    if (!d || typeof d !== 'object') return 'en attente';
    const nu = x => String(x && typeof x === 'object' ? (x.name !== undefined ? x.name : x.value) : x === undefined || x === null ? '' : x).replace(/\s+/g, ' ').trim();
    const court = x => { const s = draw.lisible(nu(x)); return s.length > 16 ? s.slice(0, 15) + '…' : s || '-'; };
    return [nu(d.firstLineType) + ':' + court(d.firstLineText), nu(d.secondLineType) + ':' + court(d.secondLineText), '3:' + court(d.threeRowText), 'ui ' + nu(d.uiType)].join(' | ');
}
const CALAGE = [['colourOffsetX', 0], ['colourOffsetY', 0], ['colourScale', 100]];
const CLES = { mode: 'colourMode', palette: 'colourPalette', from: 'colourFrom', to: 'colourTo', intensity: 'colourIntensity' };

mgu.run({
    async start(ctx) {
        const settings = ctx.settings, log = ctx.log;
        const state = core.createState();
        const secours = creerSauvegarde(ctx.dataDir, settings, log);   // avant toute lecture d'un reglage

        /* ---------- la voiture est-elle allumee ? (marche.js) ---------- */
        let awake = null;
        const marche = creerMarche({ etat: () => (awake ? awake.condition() : undefined), mesure: () => { const m = state.model(maintenant()); return { speed: m.speedKmh, rpm: m.rpm }; } });
        const suivi = creerSuivi();             // ce que chaque signal a vraiment donne, pour le Diagnostic

        /* ---------- signaux ---------- */
        /* opts.pollMs : pas de la minuterie. opts.rythme() : delai voulu entre deux questions,
         * 0 = pas maintenant. Aucune question ne part si la voiture est eteinte. */
        function watch(iface, handlers, label, opts) {
            state.setSub(label, 'en cours'); suivi.ouvrir(label);
            opts = Object.assign({}, opts);
            if (opts.pollMs) {
                const a = cadence(sur, opts.rythme || (() => opts.pollMs));
                opts.active = () => { try { return marche.permis(label) && a(); } catch (e) { return false; } };
            }
            const dits = handlers;
            handlers = {};
            Object.keys(dits).forEach(c => { handlers[c] = v => { suivi.recu(label); dits[c](v); }; });
            let pending;
            try {
                pending = ctx.signals.watch(iface, (opts && opts.instance) || '1', handlers, log, opts || {});
            } catch (e) {
                state.setSub(label, 'refuse : ' + e); suivi.reponse(label, { error: String(e) });
                log.warn(label + ' : ' + e);
                return null;
            }
            return Promise.resolve(pending)
                .then(s => {
                    s = s || {};
                    state.setSub(label, s.error ? 'refuse : ' + s.error : 'abonne'); suivi.reponse(label, s);
                    if (s.error) log.warn(label + ' : ' + s.error);
                    return s;
                })
                .catch(e => { state.setSub(label, 'refuse : ' + e); suivi.reponse(label, { error: String(e) }); });
        }
        /* Une erreur qui s'echappe arreterait l'application, et BMW efface les reglages d'une application
         * qui s'arrete seule. Tout ce que le systeme appelle passe donc par ici. Cinq lignes au journal au plus. */
        const fautes = {};
        const safe = (label, fn) => (...args) => {
            try { return fn(...args); }
            catch (e) { if ((fautes[label] = (fautes[label] || 0) + 1) <= 5) log.warn(label + ' : ' + (e && e.stack || e)); }
        };
        let surBoutonBc = () => {};             // branche plus bas, une fois le menu pret
        const media = creerMedia({ log, now: maintenant });
        let nuit = null, mediaBrut = null;
        const feed = key => v => state.feed(key, v, maintenant());
        /* Langue et unites de la voiture (0.21.0). Ce qu'elle a dit la derniere fois sert des le
         * demarrage : pas d'anglais ni de km/h affiches une seconde avant la bonne valeur. */
        const lireJson = cle => { try { const v = JSON.parse(settings.get(cle) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };
        const rangUnite = {};                   // qui a dit chaque unite
        let unitesVues = lireJson('unitesVues'), langueVue = connue(settings.get('langueVue')) ? settings.get('langueVue') : null, uniteRelue = false;
        state.unites(unitesVues);
        /* Trois messages donnent les unites. S'ils se contredisent, le plus sur (rang 1) garde la main : sinon
         * l'affichage changerait, et serait enregistre, a chaque minute. */
        const surUnites = rang => safe('unites', v => {
            const dit = unites.decoder(v), u = Object.assign({}, unitesVues); uniteRelue = true;
            Object.keys(dit).forEach(k => { if (rangUnite[k] === undefined || rang <= rangUnite[k]) { rangUnite[k] = rang; u[k] = dit[k]; } });
            if (JSON.stringify(u) === JSON.stringify(unitesVues)) return;
            unitesVues = u; state.unites(u); settings.set('unitesVues', JSON.stringify(u));
        });
        const surLangue = safe('langue', v => {
            const l = deVoiture(v);
            if (!l) return;
            langueLue = true;
            if (l === langueVue) return;
            langueVue = l; settings.set('langueVue', l); surNouvelleLangue();
        });
        let langueLue = false, surNouvelleLangue = () => {};
        watch('de.bmw.infotainment.hmi.hmicontext.HMIContext', { currentDisplayLanguage: surLangue }, 'langue', { instance: 'HMI_CID', pollMs: 60000 });

        /* Chaque question reveille un calculateur : on ne demande que ce qui est affiche, au
         * rythme utile. La page Diagnostic demande tout, lentement. */
        const liquide = () => settings.get('lumiereLiquide') === 'on' && settings.get('show') !== 'off';
        const vivante = () => !liquide() && settings.get('bandeVivante') === 'on' && settings.get('show') !== 'off';
        const diagOuvert = () => !!view && view.page === 'diag';
        const siVu = (vu, ms) => () => (settings.get('show') !== 'off' && vu() ? ms : diagOuvert() ? 2000 : 0);
        const pageVue = id => settings.get('bcPages') !== 'off' && pageChoisie === id;
        const vueVue = id => settings.get('gaucheVue') === id;
        let view = null, pageChoisie = bc.PAGES.indexOf(settings.get('pageBC')) >= 0 ? settings.get('pageBC') : bc.PAGES[0];
        const gEnVue = siVu(() => pageVue('gforce') || vueVue('souplesse'), 200);
        watch('de.bmw.infotainment.vehicle.Vehicle2', { statusCarSpeed2: feed('speed') }, 'vitesse', { pollMs: 100, rythme: () => (vivante() ? 100 : vueVue('live') ? 250 : 500) });
        watch('de.bmw.infotainment.vehicle.CDS', { statusEngineSpeed2: feed('rpm') }, 'regime', { pollMs: 100, rythme: () => (vivante() || Number(settings.get('passage')) ? 100 : 1000) });
        watch('de.bmw.infotainment.vehicle.CDS', { statusEngineTemperature: feed('temps') }, 'temperatures', { pollMs: 30000 });
        watch('de.bmw.body.Light', { IndicatorSteeringColumn: v => { feed('stalk')(v); surBoutonBc(); } }, 'bouton BC commodo');
        watch('de.bmw.infotainment.drivingexcitement.FES', { statusFESVehicleDynamicSwitchHMI: feed('mode') }, 'mode conduite', { pollMs: 6100 });
        watch('de.bmw.infotainment.hmi.hmimediastate.HmiMediaState', { playerMetadata: v => { mediaBrut = v; feed('mediaHmi')(v); } }, 'media titre/artiste', { instance: 'HMI_CID', pollMs: 5000 });
        // Abonnement a part : une pochette arrive en gros morceaux, elle ne doit pas etre relue sans cesse.
        const suiviImage = watch('de.bmw.infotainment.hmi.hmimediastate.HmiMediaState', { coverArt: safe('pochette', v => media.coverArt(v)), menu: safe('source', v => { sourceMedia = state.source(v); }), trackProgress: safe('temps', v => { media.progression(v); state.sansTemps(media.sansTemps()); }) }, 'pochette et temps', { instance: 'HMI_CID' });
        if (suiviImage) suiviImage.then(s => { if (s && s.proxy && s.proxy.getValue) media.demanderAvec(() => (marche.permis('pochette') ? s.proxy.getValue('coverArt', 2500) : Promise.resolve(null))); });
        watch('de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer', {
            currentItemMetadata: v => { feed('mediaCarplay')(v); safe('pochette CarPlay', media.carplay)(v); },
            currentItemTime: safe('temps CarPlay', v => media.progression(v, true)), playerState: safe('lecture', v => media.lecture(v))
        }, 'media CarPlay', { instance: 'CarPlayMedia', pollMs: 7300 });
        watch('de.bmw.infotainment.vehicle.Vehicle', { statusDayNightChangeOver: v => { const n = core.decodeNuit(v); if (n !== null) nuit = n; }, statusNewCurrentUnitsStatusExt: surUnites(1) }, 'jour ou nuit', { pollMs: 60000 });
        /* Station en cours, FM, DAB ou AM. Hors de « Signaux refuses » : une voiture peut ne pas l'avoir. */
        let tunerBranche = null, sourceMedia = '';
        const logos = creerLogos({ dossier: ctx.dataDir, log });
        const station = tuner.creerStation({ now: maintenant, logos, redemander: () => { if (tunerBranche) tunerBranche.bientot(); } });
        state.station(t => ({ nom: station.nom(t), onde: station.onde(t) }));
        // Reglage du compteur : une question en lecture seule, a la demande et a l'arret (compteur.js).
        const lecteur = creerCompteur({ dossier: ctx.dataDir, log, permis: () => gate().ok, change: () => peindre(), ouvrir: () => global.lienDeTest || new (require('./kit/readonly-diag').ReadOnlyDiag)(ctx.signals, log) });
        const stationDepart = setTimeout(safe('station', () => { tunerBranche = tuner.brancher(ctx.signals, (i, f) => catalogue.instances(i, f, global.catalogueDeTest), station, log, () => marche.permis('station')); }), 5000);
        // A la radio : l'image de la station. Sinon, la pochette.
        let radioEnCours = false;
        const pochette = () => (radioEnCours ? station.image(maintenant(), media.pochette()) : media.pochette());
        // Feux vus par la camera : observes pour le Diagnostic, jamais affiches au compteur.
        const feux = creerFeux(settings.get('feuxVus'));
        watch('de.bmw.dass.driverassistanceapplications.TrafficSignDisplayControl', { displayForesight: safe('feux BMW', v => feux.prevision(v)) }, 'feux BMW');
        try {
            if (ctx.signals.proxy && ctx.signals.on) {
                ctx.signals.proxy('de.bmw.environmentalmodel.TrafficLightRecognitionFrontCameraLegacy', '1')
                    .then(p => { if (ctx.signals.onAvailable) ctx.signals.onAvailable(p, oui => feux.disponible(oui)); return p; })
                    .then(p => ctx.signals.on(p, 'RecognitionTrafficLightCamera', v => feux.camera(v, maintenant()), log))
                    .catch(e => log.info('feux camera absents : ' + e));
            }
        } catch (e) { log.info('feux camera absents : ' + e); }
        // Cote gauche du compteur : lignes de la route, aide a la voie, couple, fuseau.
        const cote = gauche.creerGauche(settings.get('ecartHeure'));
        // Seule l'horloge affichee se sert de l'heure de la voiture. Corrigee d'un coup : l'ecart appris avant ne vaut plus rien.
        const instant = (vue, t) => (vue === 'horloge' ? Date.now() : t);
        surSaut(() => cote.oublierHeure());
        watch('de.bmw.dass.driverassistanceapplications.DisplayDriverAssistanceLateralCoordinated', { displaySteeringWheel: safe('aide a la voie', v => cote.aide(v, maintenant())) }, 'aide a la voie');
        watch('de.bmw.infotainment.drivingexcitement.FES', { statusActualValueTorque2: safe('couple', v => cote.couple(v, maintenant())) }, 'couple', { pollMs: 400, rythme: siVu(() => vueVue('couple'), 400) });
        watch('de.bmw.infotainment.KombiIF', { timeDateUTC: safe('fuseau', v => cote.fuseau(v)), statusBordcomputerAverage: surUnites(2),
            // L'heure affichee par le compteur : juste partout, meme hors d'Europe.
            statusShowTimeDate: safe('heure', v => { cote.heure(v, Date.now()); const e = cote.decalage(); if (e !== null && e !== settings.get('ecartHeure')) settings.set('ecartHeure', e); }) }, 'fuseau horaire', { pollMs: 60000 });
        try {
            if (ctx.signals.proxy && ctx.signals.on) {
                ctx.signals.proxy('de.bmw.environmentalmodel.LaneBoundaries', '1')
                    .then(p => ctx.signals.on(p, 'LaneBoundaries', safe('lignes', v => cote.voie(v, maintenant())), log))
                    .catch(e => log.info('lignes de la route absentes : ' + e));
            }
        } catch (e) { log.info('lignes de la route absentes : ' + e); }
        /* Clignotants (conduite.js) : quatre signaux, une voiture n'en a souvent qu'un ou deux. */
        const clignotants = conduite.creerClignotants();
        // Un clignotant se voit tout de suite : on n'attend pas le tour de boucle suivant.
        let reveiller = () => {};
        const clignoteIci = () => oui('clignotants') || vueVue('live');
        const surClignotant = (fn, source) => safe('clignotants', v => { if (clignotants[fn](v, sur(), source) && clignoteIci()) reveiller(); });
        const suiviClignotant = watch('de.bmw.body.Light', {
            StatusFunctionsIndicators: surClignotant('recu', 'commande'), StatusFunctionsIndicators2: surClignotant('recu', 'rappel'), Indicators: surClignotant('lampe', 'lampe')
        }, 'clignotants');
        watch('de.bmw.infotainment.vehicle.CDS2', { statusIndicate: surClignotant('lampe', 'tableau') }, 'clignotants 2');
        /* Tant que la vague est affichee, l'etat est relu chaque seconde : un message
         * « eteint » perdu est rattrape. Une voiture qui ne sait pas repondre ne change rien. */
        let relecture = false;
        const veilleClignotant = setInterval(() => {
            try {
                if (relecture || !clignoteIci() || !clignotants.etat(sur()) || !marche.permis('clignotants') || !lumiere || !lumiere.getValue) return;
                relecture = true;
                const fini = () => { relecture = false; };
                Promise.resolve(lumiere.getValue('StatusFunctionsIndicators', 900)).then(v => { if (clignotants.relu(v, sur())) reveiller(); }).then(fini, fini);
            } catch (e) { relecture = false; }
        }, 1000);
        let lumiere = null;
        if (suiviClignotant) suiviClignotant.then(x => { lumiere = x && x.proxy || null; });
        /* ARCANA s'efface quand BMW a quelque chose a montrer (efface.js). */
        const efface = creerEfface();
        const surEfface = fn => safe('effacement', v => { const avant = efface.raison(); efface[fn](v); if (efface.raison() !== avant) reveiller(); });
        watch('de.bmw.infotainment.connectivity.telephony.ConnectivityAggregator', { aggregatedCallState: surEfface('appel') }, 'appel');
        watch('de.bmw.body.DoorsWindowsRoofMirrors', { CentralLockingSystemAndPanelStatus: surEfface('portes') }, 'portes');
        watch('de.bmw.infotainment.vehicle.Vehicle2', { statusDisplayedCCMessage: surEfface('alerteAffichee') }, 'alertes');
        watch('de.bmw.infotainment.KombiIF', { statusMenuCCMessage: surEfface('alerteListe') }, 'alertes 2');
        const cede = () => (settings.get('efface') !== 'off' ? efface.raison() : null);
        // La voiture de devant, pour l'element Route.
        watch('de.bmw.dass.GapVehicleAhead', {
            GapVehicleDrivingAhead: safe('voiture devant', v => cote.devant(v, maintenant())),
            DataFrontVehicle: safe('voiture devant', v => cote.devantFin(v, maintenant()))
        }, 'voiture devant');
        let feuxNotes = feux.nouveautes();
        const feuxVitesse = setInterval(safe('trajet', () => { const t = maintenant(), m = state.model(t); feux.vitesse(m.speedKmh, t); cote.nuit(nuit); cote.suivre(m, t); }), 250);
        const feuxGarde = setInterval(safe('feux', () => {
            // Ecrit seulement s'il y a du nouveau (code, suite ou service), pas a chaque message.
            const n = feux.nouveautes();
            if (n === feuxNotes) return;
            feuxNotes = n; settings.set('feuxVus', feux.memoire());
        }), 60000);
        // Second chemin du bouton BC : le compteur annonce le changement de sa propre page.
        let pageBmw = null, surChoixBmw = () => {};
        watch('de.bmw.infotainment.KombiIF', { statusKombiSelection: v => {
            if (!v || typeof v !== 'object') return;
            const sig = v.statusActivationInstrumentPackContent + ':' + v.statusActivationInstrumentPackBC, avant = pageBmw;
            if (/^(65535|undefined):/.test(sig)) return;
            pageBmw = sig;
            if (avant !== null && avant !== sig) surChoixBmw();
        } }, 'choix du compteur');
        watch('de.bmw.infotainment.vehicle.TPMS', {
            statusTyrePressure: feed('tpmsP'), statusTargetTyrePressure: feed('tpmsTgt'), statusTyreTemperature: feed('tpmsTemp')
        }, 'pressions pneus TPMS', { pollMs: 30000 });
        watch('de.bmw.infotainment.vehicle.CDS2', {
            statusLongitudinalAccelerationMassCenter: feed('gLong'), statusLateralAccelerationMassCenter: feed('gLat')
        }, 'g-force', { pollMs: 100, rythme: () => (liquide() ? 100 : gEnVue()) });
        watch('de.bmw.infotainment.drivingexcitement.FES', { statusSwitchDriveDynamicSport2: feed('boost') }, 'boost', { pollMs: 500, rythme: siVu(() => pageVue('moteur'), 500) });
        watch('de.bmw.infrastructure.EnvironmentalInformation', { ExteriorTemperature: feed('outside'), UnitBN2020: surUnites(3) }, 'temperature exterieure', { pollMs: 60000 });

        try {
            awake = require('./kit/awake').watch(ctx, log, {
                sample() { const m = state.model(maintenant()); return { speed: m.speedKmh, rpm: m.rpm }; }
            });
            suivi.ouvrir('etat de la voiture');
        } catch (e) { log.warn('awake indisponible : ' + e); }
        /* La batterie d'abord : deux messages de plus disent que la voiture s'arrete. Certaines voitures ne
         * donnent leur etat que dans le second ; et l'ecran central annonce lui-meme sa mise en veille. */
        const discret = (iface, instance, h) => { try { Promise.resolve(ctx.signals.watch(iface, instance, h, { warn() {}, info() {} })).catch(() => {}); } catch (e) { /* cette voiture ne l'a pas */ } };
        discret('de.bmw.infrastructure.VehicleCondition', '1', { vehicleConditionNoCrc: safe('etat', v => { if (awake && awake.note) awake.note(v); }) });
        discret('de.bmw.infotainment.lifecycle.lifecycle.Lifecycle', 'Front', { powerStateDetailed: safe('veille', v => marche.ecran(v)) });

        /* ---------- reglages ---------- */
        const colourSettings = () => couleurs.normalize({
            mode: settings.get('colourMode'), palette: settings.get('colourPalette'),
            from: settings.get('colourFrom'), to: settings.get('colourTo'),
            thickness: settings.get('colourThickness'), halo: settings.get('colourHalo'),
            intensity: (settings.get('colourIntensity') || 75) / 100,
            offsetX: settings.get('colourOffsetX') || 0, offsetY: settings.get('colourOffsetY') || 0,
            scale: (settings.get('colourScale') || 100) / 100, cadran: settings.get('cadran'), style: settings.get('colourStyle')
        });
        // Couleurs de la pochette : l'ancienne reste 6 s, le temps que la suivante arrive.
        const pochetteAuto = () => settings.get('coverAuto') === 'on';
        /* « Couleurs de la pochette » eclaire tout : la bande ET le cote gauche (0.15.0).
         * gaucheAuto retient que c'est ce mode qui a allume la gauche : en le quittant,
         * elle s'eteint. Un choix fait a la main a gauche est toujours respecte. */
        const pochettePartout = on => {
            if (on) { if ((settings.get('gaucheFond') || 'non') === 'non') { settings.set('gaucheAuto', 'on'); settings.set('gaucheFond', 'pochette'); } }
            else if (settings.get('gaucheAuto') === 'on') { settings.set('gaucheAuto', 'off'); if (settings.get('gaucheFond') === 'pochette') settings.set('gaucheFond', 'non'); }
            if (settings.get('coverAuto') !== (on ? 'on' : 'off')) settings.set('coverAuto', on ? 'on' : 'off');
        };
        // Mode deja choisi avant la 0.15.0 : la gauche s'allume une fois, puis suit les choix.
        if (pochetteAuto() && settings.get('gaucheAuto') === undefined) pochettePartout(true);
        let duo = null, duoId = 0, duoAt = 0;
        function duoActuel() {
            const img = pochette(), t = maintenant();
            if (img) {
                if (img.id !== duoId) { duoId = img.id; duo = couleurs.couleursImage(img.rgba); }
                duoAt = t;
            } else if (t - duoAt > 6000) { duo = null; duoId = 0; }
            return duo;
        }
        const effective = () => {
            const base = colourSettings(), d = pochetteAuto() ? duoActuel() : null;
            if (d) return { settings: couleurs.normalize(Object.assign({}, base, { mode: 'duo', duo: d })), source: 'pochette', palette: base.palette };
            return core.effectiveColourSettings(base, state.model(maintenant()), settings.get('driveModeAuto') === 'on', couleurDuMode);
        };
        /* Chaque mode de conduite a son choix : un preset, un favori, ou les couleurs
         * choisies a la main. Favori vide entre-temps : le preset d'origine du mode. */
        const choixMode = cle => { const v = settings.get(cle); return screens.choixModes(favoris()).indexOf(v) >= 0 ? v : screens.MODES.find(m => m.cle === cle).defaut; };
        function couleurDuMode(mode) {
            const m = screens.MODES.find(x => x.modes.indexOf(mode) >= 0);
            if (!m) return null;
            const v = choixMode(m.cle), f = /^fav[12]$/.test(v) ? favoris()[Number(v[3]) - 1] : null;
            if (v === 'manuel') return {};
            if (f) return { mode: f.mode, palette: f.palette, from: f.from, to: f.to, style: f.style, intensity: f.intensity / 100 };
            return { mode: 'preset', palette: v };
        }
        /* Bande vivante, passage et moteur froid. Une vie pour le compteur, une pour l'ecran. */
        const vieCompteur = creerVie(), vieEcran = creerVie(), oui = cle => settings.get(cle) === 'on';
        // Sur l'ecran central, pas de vague : il n'est redessine que deux fois par seconde.
        const vieDe = (vie, t, compteur) => {
            const m = state.model(t);
            return vie({
                vitesse: m.speedKmh, rpm: m.rpm, huile: m.oilC, gLong: m.gforce ? m.gforce.long : null, gLat: m.gforce ? m.gforce.lat : null,
                clignotant: compteur && oui('clignotants') ? clignotants.etat(sur()) : null
            }, { vivante: oui('bandeVivante'), liquide: oui('lumiereLiquide'), passage: Number(settings.get('passage')) || 0, froid: oui('moteurFroid'), cadran: settings.get('cadran'), sansVitesse: mph() && !couleurs.enMiles(settings.get('cadran')) }, t);
        };
        const cadranChoisi = () => Object.prototype.hasOwnProperty.call(couleurs.CADRANS, settings.get('cadran'));
        // Compteur pas encore choisi : rien n'est dessine, plutot qu'une bande mal placee.
        /* Compteurs remesures : ceux de serie en 0.24.0, les vrais M en 0.26.2. Un calage fait sur
         * l'ancienne mesure decalerait la nouvelle : il repart de zero, une seule fois. */
        if (settings.get('mesure') !== 26) {
            if (!couleurs.estSerie(settings.get('cadran')) || settings.get('mesure') !== 24) { settings.set('colourOffsetX', 0); settings.set('colourOffsetY', 0); settings.set('colourScale', 100); }
            settings.set('mesure', 26);
        }
        /* Avant la 0.21.0, « fr » etait enregistre d'office. Une seule fois : on passe en
         * automatique, et l'ancien choix reste pour une voiture qui ne dirait pas sa langue. */
        if (settings.get('langueSecours') === undefined) {
            const v = settings.get('langue'), avant = cadranChoisi() && (v === 'fr' || v === 'en');
            settings.set('langueSecours', avant ? v : '');
            if (avant) settings.set('langue', 'auto');
        }
        const langue = () => { const v = settings.get('langue'); return connue(v) ? v : langueVue || (connue(settings.get('langueSecours')) ? settings.get('langueSecours') : 'en'); };
        const unitesIci = () => unites.choisir(settings.get('unites'), unitesVues), mph = () => unitesIci().distance === 'mi';
        // La page de reglages du kit parle la meme langue que le menu.
        const reglagesKit = () => { try { if (ctx.spec) traduireReglages(ctx.spec.settings, langue()); } catch (e) { log.warn('langue des reglages : ' + e); } };
        surNouvelleLangue = () => { reglagesKit(); peindre(); };
        reglagesKit();
        const isOff = () => (!cadranChoisi() ? 'compteur a choisir' : settings.get('show') === 'off' ? 'compteur d\'origine demande' : marche.allumee() ? null : 'voiture eteinte');
        const gate = () => core.canChange(state.model(maintenant()).speedKmh);

        // Milieu du compteur : l'outil de la carte est regle sur le choix garde, une fois au demarrage.
        let centreChange = () => {};
        const choixCentre = () => (CENTRES.some(c => c[0] === settings.get('centre')) ? settings.get('centre') : 'tel');
        const centre = creerCentre({ log, ligne: global.ligneCentreDeTest, etat: global.etatCentreDeTest, surChangement: () => centreChange() });
        const centreDepart = setTimeout(safe('centre', () => centre.choisir(choixCentre())), 4000);     // l'outil demarre en meme temps que nous
        const centreVeille = setInterval(safe('centre', () => { if (marche.allumee()) centre.relire(); }), 5000);

        view = { page: cadranChoisi() ? 'couleurs' : 'cadran', sous: 'bande', memo: false, etape: 0, avant: null, details: false, bout: 'from', message: '', alerte: false, messageAt: 0, focus: null };
        // Le choix se voit sur le compteur dessine : un message seulement pour ce qui ne s'y voit pas.
        const MESSAGE_MS = 7000;
        const dire = (message, alerte) => { view.message = message; view.alerte = !!alerte; view.messageAt = maintenant(); };
        const lignesRadio = () => station.lignes(maintenant()).concat([
            ['Tuner', tunerBranche ? Object.keys(tunerBranche.etats).map(k => k + ' ' + tunerBranche.etats[k]).join(', ') || 'absent' : 'en attente'],
            ['Source', sourceMedia || 'inconnue'], ['Écran BMW', media.etat() + ' | ' + (media.recus().join(' | ') || 'aucun message')]
        ]).concat(signauxRadio || []);
        function regler(fn) {
            const g = gate();
            if (!g.ok) { dire(''); return false; }           // l'ecran affiche deja "En pause"
            fn();
            return true;
        }
        // Une couleur choisie s'applique aussitot et l'emporte sur la palette automatique.
        function choisirCouleur(patch) {
            return regler(() => {
                const autoCoupe = settings.get('driveModeAuto') === 'on';
                if (autoCoupe) settings.set('driveModeAuto', 'off');
                if (pochetteAuto()) pochettePartout(false);
                Object.keys(patch).forEach(k => settings.set(CLES[k], patch[k]));
                settings.set('show', 'on');
                dire(autoCoupe ? 'Couleurs par mode coupées.' : '');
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
        const indexPalier = param => screens.palier(param, colourSettings());
        /* Deux favoris : toute l'ambiance d'un coup (couleurs, Doux ou Flash, pochette,
         * epaisseur, halo, intensite). Pas le calage : il depend de la voiture, pas du gout. */
        const CLES_FAVORI = { mode: 'colourMode', palette: 'colourPalette', from: 'colourFrom', to: 'colourTo', style: 'colourStyle', thickness: 'colourThickness', halo: 'colourHalo', intensity: 'colourIntensity' };
        const ambiance = (c, pochette) => { const f = {}; Object.keys(CLES_FAVORI).forEach(k => { f[k] = k === 'intensity' ? Math.round(c[k] * 100) : c[k]; }); f.pochette = !!pochette; return f; };
        // Ce que l'on voit maintenant, palette selon conduite comprise.
        const actuelle = () => ambiance(pochetteAuto() ? colourSettings() : effective().settings, pochetteAuto());
        function favoris() {
            let l = null;
            // 'favoris' : les cases des versions 0.7 a 0.12, une couleur ou un degrade seulement.
            for (const cle of ['mesFavoris', 'favoris']) {
                try { l = JSON.parse(settings.get(cle) || 'null'); } catch (e) { l = null; }
                if (Array.isArray(l)) { if (cle === 'favoris') l = l.filter(Boolean); break; }
            }
            return [0, 1].map(i => {
                const f = Array.isArray(l) ? l[i] : null;
                if (!f || !/^(solid|fade|preset)$/.test(f.mode)) return null;
                return ambiance(couleurs.normalize(Object.assign({}, f, { intensity: f.intensity === undefined ? undefined : Number(f.intensity) / 100 })), f.pochette === true);
            });
        }
        function garderFavori(i) {
            regler(() => {
                const l = favoris(); l[i] = actuelle();
                settings.set('mesFavoris', JSON.stringify(l)); view.memo = false; dire('Favori ' + (i + 1) + ' enregistré.');
            });
        }
        function rappelerFavori(f) {
            regler(() => {
                const poser = (k, v) => { if (settings.get(k) !== v) settings.set(k, v); };
                poser('driveModeAuto', 'off');
                Object.keys(CLES_FAVORI).forEach(k => poser(CLES_FAVORI[k], f[k]));
                if (pochetteAuto() !== f.pochette) pochettePartout(f.pochette); poser('show', 'on'); dire('');
            });
        }
        let signauxRadio = null;                    // noms lus dans le catalogue de la voiture, a la demande
        function agir(a) {
            const cur = colourSettings();
            if (a.t !== 'favori' && a.t !== 'memo') view.memo = false;
            // Changer la langue ne change rien au compteur : possible avant tout autre choix.
            if (a.t === 'langue') {
                regler(() => {
                    // En boucle, « auto » compris ; sur la premiere page, on part de la langue affichee.
                    const l = (cadranChoisi() ? ['auto'] : []).concat(LANGUES.map(x => x[0])), v = settings.get('langue'), i = l.indexOf(connue(v) || cadranChoisi() ? (connue(v) ? v : 'auto') : langue());
                    settings.set('langue', l[(i + (a.dir || 1) + l.length) % l.length]); reglagesKit(); dire('');
                });
                return;
            }
            if (a.t === 'cadran') {
                regler(() => {
                    // Un calage fait pour un autre compteur ne vaut plus rien sur celui-ci.
                    if (settings.get('cadran') !== a.v) CALAGE.forEach(([k, v]) => { if (settings.get(k) !== v) settings.set(k, v); });
                    settings.set('cadran', a.v); view.page = 'couleurs'; view.bouts = null; dire('Compteur choisi. Vérifie que la bande suit les arcs.'); });
                return;
            }
            // Un bout d'arc touche : rien ne change au compteur avant « C'est le mien ».
            if (a.t === 'boutG' || a.t === 'boutD') {
                regler(() => {
                    const b = (view.bouts || couleurs.boutsDe(settings.get('cadran'))).slice();
                    b[a.t === 'boutG' ? 0 : 1] = a.v;
                    const possibles = couleurs.BOUTS_D.map(q => q[0]).filter(d => couleurs.cadranDe(b[0], d));
                    if (b[0] && possibles.length === 1) b[1] = possibles[0];
                    else if (b[0] && b[1] && possibles.indexOf(b[1]) < 0) b[1] = null;
                    view.bouts = b;
                });
                return;
            }
            if (!cadranChoisi() && a.t !== 'page' && a.t !== 'origine') { view.page = 'cadran'; return; }
            if (a.t === 'memo') { regler(() => { view.memo = !view.memo; dire(view.memo ? 'Touche le favori à remplacer.' : ''); }); return; }
            if (a.t === 'favori') {
                const f = favoris()[a.v];
                if (view.memo || !f) garderFavori(a.v); else rappelerFavori(f);
                return;
            }
            if (a.t === 'signaux') {
                view.signaux = !view.signaux;
                if (view.signaux && !signauxRadio) { signauxRadio = [['Catalogue', 'lecture…']]; catalogue.lire(l => { signauxRadio = l; peindre(); }, global.catalogueDeTest); }
                return;
            }
            if (a.t === 'lecture') { view.lecture = !view.lecture; view.signaux = false; if (view.lecture && !lecteur.lectures().length) lecteur.lire(); return; }
            if (a.t === 'relire') { lecteur.lire(); return; }
            if (a.t === 'details') { view.details = !view.details; return; }
            if (a.t === 'caler') {
                regler(() => {
                    const q = calage.ETAPES[view.etape], rep = q && q.reponses[a.v];
                    if (!rep) { view.etape++; if (view.etape >= calage.ETAPES.length) { view.page = 'reglages'; view.sous = 'bande'; view.avant = null; dire('Calage enregistré.'); } return; }
                    const p = screens.PARAMS.find(x => x.cle === rep[1]), i = indexPalier(p) + rep[2];
                    if (i < 0 || i >= p.paliers.length) { dire('C\'est le maximum de ce côté.', true); return; }
                    settings.set(p.cle, p.paliers[i]); settings.set('show', 'on'); dire('');
                });
                return;
            }
            if (a.t === 'annulerCalage') {
                regler(() => {
                    Object.keys(view.avant || {}).forEach(k => { if (settings.get(k) !== view.avant[k]) settings.set(k, view.avant[k]); });
                    view.page = 'reglages'; view.sous = 'bande'; view.avant = null; dire('Calage remis comme avant.');
                });
                return;
            }
            if (a.t === 'page' && a.v === 'calage') {
                if (!regler(() => { view.etape = 0; view.avant = {}; ['colourOffsetX', 'colourOffsetY', 'colourScale'].forEach(k => { view.avant[k] = settings.get(k); }); })) return;
            }
            if (a.t === 'page') { view.signaux = view.lecture = view.details = false; view.bouts = null; view.page = a.v; view.focus = null; dire(''); }
            else if (a.t === 'sous') { view.sous = a.v; view.focus = null; dire(''); }
            else if (a.t === 'origine') {
                if (settings.get('show') === 'off') regler(() => { settings.set('show', 'on'); dire(''); });
                else { settings.set('show', 'off'); dire('Compteur d\'origine.'); }
            } else if (a.t === 'style') {
                regler(() => {
                    settings.set('colourStyle', a.v); settings.set('show', 'on'); dire('');
                });
            } else if (a.t === 'gauche') {
                regler(() => {
                    if (a.cle === 'gaucheFond') settings.set('gaucheAuto', 'off');
                    settings.set(a.cle, a.v); settings.set('show', 'on'); dire('');
                });
            } else if (a.t === 'centre') {
                // Ne touche pas aux couleurs : la carte appartient a un autre outil.
                regler(() => { clearTimeout(centreDepart); if (settings.get('centre') !== a.v) settings.set('centre', a.v); centre.choisir(a.v); dire(''); });
            } else if (a.t === 'droite') {
                // La meme page que le bouton BC, choisie au doigt.
                regler(() => {
                    clearTimeout(pageTimer); pageChoisie = a.v; paletteJusqua = 0; donneesId = null;
                    settings.set('pageBC', a.v); settings.set('bcPages', 'on'); settings.set('show', 'on'); dire('');
                });
            } else if (a.t === 'mode' && a.v === 'pochette') regler(() => {
                settings.set('driveModeAuto', 'off'); pochettePartout(true); settings.set('show', 'on'); dire('');
            });
            else if (a.t === 'mode') { view.focus = null; view.bout = 'from'; choisirCouleur({ mode: a.v }); }
            else if (a.t === 'preset') choisirCouleur(patchPreset(a.v));
            else if (a.t === 'bout') view.bout = a.v;
            else if (a.t === 'pastille') choisirCouleur({ [cur.mode === 'fade' ? view.bout : 'from']: a.v });
            else if (a.t === 'pas') regler(() => {
                const p = screens.PARAMS.find(x => x.cle === a.cle);
                const i = Math.max(0, Math.min(p.paliers.length - 1, indexPalier(p) + a.dir));
                settings.set(p.cle, p.paliers[i]); dire('');
            });
            else if (a.t === 'recentrer') regler(() => {
                settings.set('colourOffsetX', 0); settings.set('colourOffsetY', 0); settings.set('colourScale', 100);
                view.etape = 0; dire('Bande recentrée.');
            });
            else if (a.t === 'unites') regler(() => {
                const l = unites.CHOIX, i = Math.max(0, l.indexOf(settings.get('unites')));
                settings.set('unites', l[(i + a.dir + l.length) % l.length]); dire('');
            });
            else if (a.t === 'passage') regler(() => {
                // En boucle : de « Non », moins donne le regime le plus haut.
                const n = PASSAGES.length, i = Math.max(0, PASSAGES.indexOf(Number(settings.get('passage')) || 0)), j = (i + a.dir + n) % n;
                settings.set('passage', PASSAGES[j]); settings.set('show', 'on'); dire(!i && j ? screens.explique('passage') : '');
            });
            else if (a.t === 'modeCouleur') regler(() => {
                const l = screens.choixModes(favoris()), n = l.length;
                settings.set(a.cle, l[(l.indexOf(choixMode(a.cle)) + a.dir + n) % n]);
                // Choisir la couleur d'un mode, c'est vouloir les couleurs par mode.
                if (!oui('driveModeAuto')) settings.set('driveModeAuto', 'on');
                if (pochetteAuto()) pochettePartout(false);
                settings.set('show', 'on'); dire('');
            });
            else if (a.t === 'bascule') regler(() => {
                const on = settings.get(a.cle) === 'on' || (screens.COUPES.indexOf(a.cle) < 0 && settings.get(a.cle) !== 'off');
                settings.set(a.cle, on ? 'off' : 'on');
                // Le liquide et l'aiguille reglent tous deux la hauteur de la couleur : un seul a la fois.
                const rival = { lumiereLiquide: 'bandeVivante', bandeVivante: 'lumiereLiquide' }[a.cle];
                if (rival && !on && oui(rival)) settings.set(rival, 'off');
                if (a.cle === 'driveModeAuto' && !on) pochettePartout(false);
                // Allumee : ce qu'elle fait, en une phrase. Beaucoup ne se voient qu'en roulant.
                dire(on ? '' : screens.explique(a.cle));
            });
        }

        /* ---------- menu BC et palette par appui tres long ---------- */
        // La page choisie reste affichee. Seule la page Palette est temporaire.
        let lastBcCycleAt = 0, paletteJusqua = 0, pageTimer = null;
        // La derniere page choisie revient au demarrage suivant.
        let donneesPage = null, donneesId = null, donneesAt = 0, donneesImage = 0;
        const menuDroit = () => settings.get('bcPages') !== 'off';
        const choixFond = () => (gauche.FONDS.some(f => f[0] === settings.get('gaucheFond')) ? settings.get('gaucheFond') : 'non');
        const choixVue = () => (gauche.VUES.some(f => f[0] === settings.get('gaucheVue')) ? settings.get('gaucheVue') : 'rien');
        /* La vue live a l'instant t. Le clignotant y est toujours, meme sans la vague orange de la bande. */
        let eclat = null;
        function donneesLive(t) {
            const d = cote.donnees('live', t, langue(), unitesIci()), c = clignotants.etat(sur());
            d.clig = c && c.phase < 0.5 ? c.cote : null;
            // Un reveil a l'instant exact ou la lampe change : l'eclat reste regulier.
            if (c && !eclat) eclat = setTimeout(safe('eclat', () => { eclat = null; vueAt = -1e12; reveiller(); }), clignotants.prochain(sur()) + 5);
            return d;
        }
        const liveVisible = t => cadranChoisi() && settings.get('show') !== 'off' && choixVue() === 'live' && !cote.masque(t);
        let vueData = null, vueAt = 0, fondImage = null, fondAt = 0, palFond = null;
        function coteGauche(t) {
            const f = choixFond(), v = choixVue(), permis = cadranChoisi() && settings.get('show') !== 'off';
            const g = { fondActif: permis && f !== 'non', vueActive: permis && v !== 'rien', fond: null, vue: null, live: v === 'live' };
            if (cote.masque(t)) return g;
            if (g.fondActif && f === 'couleur') {
                const cs = effective().settings, cle = couleurs.cleCouleurs(cs);
                if (!palFond || palFond.cle !== cle) palFond = { cle, img: gauche.sourceCouleur(cs) };
                g.fond = palFond.img;
            } else if (g.fondActif) {
                // Meme regle que la bande : l'ancienne pochette tient 6 s, le temps que la suivante arrive.
                const img = pochette();
                if (img) { fondImage = img; fondAt = t; } else if (t - fondAt > 6000) fondImage = null;
                g.fond = fondImage;
            }
            if (g.vueActive) {
                if (!vueData || vueData.id !== v || vueData.langue !== langue() || t - vueAt >= (gauche.CADENCE[v] || 1000)) { vueData = v === 'live' ? donneesLive(t) : cote.donnees(v, instant(v, t), langue(), unitesIci()); vueAt = t; }
                g.vue = vueData;
            }
            return g;
        }
        const donneesDroite = (id, model) => bc.pageData(id, model, {
            paletteName: couleurs.themeName(effective().settings), modePaletteOn: settings.get('driveModeAuto') === 'on',
            temps: model.media && model.media.radio ? null : media.temps(), pochette: pochette(), langue: langue(), unites: unitesIci()
        });
        function currentModel() {
            const model = state.model(maintenant()), t = maintenant();
            radioEnCours = !!(model.media && model.media.radio);
            if (model.media) media.morceau(model.media.cle, model.media.carplay);
            model.gauche = coteGauche(t);
            model.jauges = oui('petitesJauges'); model.nombres = oui('chiffresCouleur');
            // Calage guide : seulement sa page ouverte, a l'arret, vitesse connue.
            model.calage = view.page === 'calage' && gate().ok ? { etape: view.etape } : null;
            const id = t < paletteJusqua ? 'palette' : pageChoisie;
            if (!menuDroit() || settings.get('show') === 'off' || id === 'vide') { donneesId = null; return model; }
            const img = pochette(), noImage = img ? img.id : 0;
            if (id !== donneesId || langue() !== (donneesPage && donneesPage.langue) || noImage !== donneesImage || t - donneesAt >= (bc.CADENCE[id] || 1000)) {
                donneesImage = noImage;
                donneesId = id; donneesAt = t;
                donneesPage = donneesDroite(id, model);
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
            if (action === 'page-next') {
                pageChoisie = bc.nextPage(pageChoisie); paletteJusqua = 0;
                clearTimeout(pageTimer);                      // une seule ecriture, une fois la page trouvee
                pageTimer = setTimeout(safe('page BC', () => settings.set('pageBC', pageChoisie)), 3000);
                return;
            }
            const res = core.bcCycle(colourSettings(), model.speedKmh, {
                enabled: true, show: true, autoOn: settings.get('driveModeAuto') === 'on',
                now: maintenant(), lastCycleAt: lastBcCycleAt
            });
            if (res.ok && choisirCouleur(patchPreset(res.patch.palette))) {
                lastBcCycleAt = maintenant();
                paletteJusqua = maintenant() + bc.PAGE_MS; donneesId = null;
            }
        }
        const bcDetector = bc.createDetector();
        // Sur chaque changement du signal, pas par sondage : un appui bref n'est jamais rate.
        surBoutonBc = safe('BC', () => {
            const model = state.model(maintenant());
            const event = bcDetector.feed(!!(model.bc && model.bc.held), maintenant());
            if (!event || (event === 'short' && maintenant() - appuiBmwAt < 1200)) return;   // deja compte par l'autre chemin
            if (event === 'short') appuiAt = maintenant();
            bcAction(event, model); peindre();
        });
        let appuiAt = 0, appuiBmwAt = 0;
        surChoixBmw = safe('BC compteur', () => {
            const t = maintenant(), model = state.model(t);
            // Des que le commodo repond, lui seul compte : le compteur peut changer de page de lui-meme.
            if ((model.bc && model.bc.count) || t - appuiAt < 1200 || t - appuiBmwAt < 250) return;
            appuiBmwAt = t;
            if (bcDetector.heldMs(t) > bc.SHORT_MS) return;        // appui long en cours
            bcAction('short', model); peindre();
        });

        let overlay;
        try {
            overlay = startOverlay({
                // Voiture eteinte : rien n'est affiche, donc rien n'est calcule.
                log, getModel: () => (marche.allumee() ? currentModel() : null), getColourSettings: effective, isOff, cede,
                bcEnabled: menuDroit, getPochette: () => pochette(),
                getVie: t => vieDe(vieCompteur, t, true), getLive: t => (liveVisible(t) ? cote.donnees('live', t) : null),
                getDim: () => (nuit === true && settings.get('nightDim') !== 'off' ? 0.7 : 1)
            });
        } catch (e) {
            log.warn('overlay indisponible au demarrage : ' + e);
            dire('Compteur indisponible : affichage d\'origine.', true);
            overlay = { stop() {}, status: () => ({ shown: false, ready: false, lastError: String(e), mode: 'arret' }) };
        }
        if (overlay.reveiller) reveiller = overlay.reveiller;

        /* ---------- ecran central ---------- */
        const age = ms => ms === null || ms === undefined ? 'jamais' : ms < 1000 ? '< 1 s' : Math.round(ms / 1000) + ' s';
        const val = (v, unite, dec) => v === null || v === undefined ? 'en attente' : Number(v).toFixed(dec || 0) + unite;
        function diagLignes(now) {
            const m = state.model(now), g = state.diag(now), o = overlay.status();
            const refus = Object.keys(g.sub || {}).filter(k => g.sub[k] !== 'abonne' && !/^(clignotants|appel|portes|alertes)/.test(k)), u = unitesIci();
            const p = m.tpms && m.tpms.p;
            return [
                ['Version', VERSION + ', ' + langue() + (connue(settings.get('langue')) ? ' (choisi)' : langueLue ? ' (voiture)' : '') + ', ' + unites.resume(u) + (settings.get('unites') !== 'auto' && settings.get('unites') !== undefined ? ' (choisi)' : uniteRelue ? ' (voiture)' : '')],
                ['Service', o.ready ? 'prêt (' + (o.connects || 0) + ' connexion)' : 'PAS PRÊT', !o.ready],
                ['Rendu', (o.rendu || o.mode) + ', ' + (o.layers || 0) + ' calques, ' + Math.round((o.imageBytes || 0) / 1024) + ' Kio', o.mode === 'arret'],
                ['Calque', o.shown ? 'affiché (' + o.visibles + ')' : 'caché : ' + (o.hideReason || 'en préparation')],
                ['Envois', (o.framesSent || 0) + ', dernier ' + age(o.lastFrameAgeMs) + ', masquée ' + (o.hideCount || 0) + ', watchdog ' + (o.watchdogTrips || 0)],
                // En rouge seulement si le probleme dure : une erreur passee et reparee reste lisible, sans alarmer.
                ['Dernière erreur', o.lastAlert || o.lastError || 'aucune', !!(o.lastAlert || o.lastError) && !(o.ready && o.shown)],
                ['Sécurité gel', o.veille ? 'active' : 'non disponible', !o.veille && o.shown],
                ['Voiture', marche.texte()],
                ['Clignotants', clignotants.texte(sur())],
                ['Feux caméra', feux.texte()],
                ['Cible', ((/panel:\d+x\d+/.exec(o.targets) || [])[0] || o.targets || '?') + ' / ' + (o.backend || '?')],
                ['Palette', couleurs.themeName(effective().settings) + ' (' + effective().source + ')'],
                ['Vitesse', val(m.speedKmh, ' km/h', 1) + ', âge ' + age(g.ages.speed), m.speedKmh === null],
                ['Régime', val(m.rpm, ' tr/min') + ', âge ' + age(g.ages.rpm)],
                ['Températures', val(m.oilC, '°') + ' / ' + val(m.coolantC, '°') + ' / ' + val(m.outsideC, '°')],
                ['Pneus', p ? 'AV ' + val(p.fl, '', 1) + ' / ' + val(p.fr, '', 1) + ', AR ' + val(p.rl, '', 1) + ' / ' + val(p.rr, ' bar', 1) : 'en attente'],
                ['Gauche', cote.etat(now)],
                ['Centre', centre.texte()],
                ['Boost / g', val(m.boost, ' bar', 2) + ' / ' + val(m.gforce && m.gforce.total, ' g', 2)],
                ['Média', (m.media ? (m.media.radio ? 'Radio ' : '') + m.media.title : 'en attente') + (media.temps() ? ', temps OK' : ', sans temps')],
                ['Écran média', texteBrut(mediaBrut) + (media.sansTemps() ? ', radio' : '')],
                ['Mode / jour', (m.mode || 'en attente') + ' / ' + (nuit === null ? 'en attente' : nuit ? 'nuit' : 'jour') + ', ' + cote.zoneHoraire()],
                ['Bouton BC', (g.bc ? g.bc.count : 0) + ' appuis, page ' + (menuDroit() ? bc.PAGE_TITLES[pageChoisie] : 'off')],
                ['Pochette', media.etat()],
                // Une voiture peut ne pas tout donner : rouge seulement si la vitesse manque, sans elle rien ne s'affiche.
                ['Signaux refusés', refus.length ? refus.join(', ') : 'aucun', refus.indexOf('vitesse') >= 0]
            ];
        }
        /* Page Diagnostic : un signal par ligne, son etat, sa derniere valeur. */
        function diagSignaux(now) {
            const m = state.model(now), g = state.diag(now), p = m.tpms && m.tpms.p, u = unitesIci(), libre = (v, unite, dec) => (v === null || v === undefined ? '' : Number(v).toFixed(dec || 0) + unite);
            // [nom, abonnement(s), valeur lue, age maximal en ms ; 0 = ne parle que s'il se passe quelque chose]
            return [
                ['Vitesse', ['vitesse'], libre(m.speedKmh, ' km/h', 1), 2500],
                ['Régime', ['regime'], libre(m.rpm, ' tr/min'), 3000],
                ['Températures', ['temperatures'], m.oilC === null && m.coolantC === null ? '' : 'huile ' + libre(m.oilC, '°') + ', eau ' + libre(m.coolantC, '°'), 60000],
                ['Extérieur', ['temperature exterieure'], libre(m.outsideC, '°'), 300000],
                ['Pneus', ['pressions pneus TPMS'], p ? [p.fl, p.fr, p.rl, p.rr].map(x => libre(x, '', 1) || '-').join(' / ') + ' bar' : '', 600000],
                ['Boost', ['boost'], libre(m.boost, ' bar', 2), 5000],
                ['G-force', ['g-force'], libre(m.gforce && m.gforce.total, ' g', 2), 5000],
                ['Couple', ['couple'], cote.nm(now), 5000],
                ['Mode', ['mode conduite'], m.mode || '', 300000],
                ['Voiture', ['etat de la voiture'], marche.texte(), 0],
                ['Clignotants', ['clignotants', 'clignotants 2'], clignotants.connus() ? clignotants.texte(sur()) : '', 0],
                ['Bouton BC', ['bouton BC commodo', 'choix du compteur'], (g.bc ? g.bc.count : 0) + ' appuis', 0],
                ['Appel', ['appel'], efface.texteAppel(), 0],
                ['Portes', ['portes'], efface.textePortes(), 0],
                ['Alertes BMW', ['alertes', 'alertes 2'], efface.texteAlerte(), 0],
                ['Musique', ['media titre/artiste', 'media CarPlay'], m.media ? (m.media.radio ? 'Radio ' : '') + m.media.title : '', 0],
                ['Pochette', ['pochette et temps'], media.etat(), 0],
                ['Jour ou nuit', ['jour ou nuit'], nuit === null ? '' : nuit ? 'nuit' : 'jour', 0],
                ['Langue, unités', ['langue'], (langueLue ? langueVue : '') + (uniteRelue ? ', ' + unites.resume(u) : ''), 0],
                ['Heure', ['fuseau horaire'], cote.zoneHoraire(), 0],
                ['Aide à la voie', ['aide a la voie'], cote.texteAide(), 0],
                ['Lignes, devant', ['voiture devant'], cote.texteRoute(now), 0]
            ].map(q => { const e = suivi.etat(q[1], q[3], q[0] === 'Voiture' && awake && awake.condition() !== undefined); return [q[0], e, e === 'recu' || e === 'perime' ? q[2] : suivi.motif(q[1]), suivi.age(q[1])]; });
        }
        /* La phrase du haut : ce qui se passe, en clair. */
        function verdict(now) {
            const o = overlay.status(), m = state.model(now), c = cede(), g = state.diag(now);
            const refus = Object.keys(g.sub || {}).filter(k => /^refuse/.test(g.sub[k]));
            if (settings.get('show') === 'off') return ['Compteur d\'origine : ARCANA est coupée.', false];
            if (!marche.allumee()) return ['Voiture éteinte : ARCANA ne demande rien.', false];
            if (!o.ready) return ['Le service qui dessine ne répond pas.', true];
            if (m.speedKmh === null) return ['Pas de vitesse : ARCANA reste cachée.', true];
            if (c) return [phraseCede(c), false];
            if (!o.shown) return ['Rien n\'est affiché : ' + (o.hideReason || 'en préparation'), true];
            if (!o.veille) return ['Affichée, mais sans la sécurité contre le gel.', true];
            return refus.length ? ['Tout s\'affiche. Signaux refusés : ' + refus.length, false] : ['Tout va bien.', false];
        }
        const phraseCede = c => ({ 'appel entrant': 'Appel : ARCANA s\'efface.', 'porte ouverte': 'Porte ouverte : ARCANA s\'efface.', 'alerte BMW': 'Alerte BMW : ARCANA s\'efface.' })[c] || null;
        // Ce que le code a scanner ecrit dans le formulaire : rien de personnel.
        const infosAvis = () => ['v' + VERSION, 'cluster-' + (c => ({ m330: '330', std260: '260', hyb260: '260-hybrid' })[c] || couleurs.boutsDe(c).join('-'))(cadranChoisi() ? settings.get('cadran') : 'm330'), langue(), unites.resume(unitesIci()).replace('/', '').replace(/ °?/g, '-')];
        // L'apercu ne fait pas defiler la route : l'ecran central n'est redessine que si autre chose bouge.
        const sansPhase = d => { delete d.phase; return d; };
        function favorisEcran() {
            const ici = JSON.stringify(actuelle());
            return favoris().map(f => f && Object.assign({ actif: JSON.stringify(f) === ici }, f));
        }
        // Les deux cotes du compteur dessine montrent les vraies valeurs du moment, jamais un exemple.
        function etatEcran() {
            const g = gate(), eff = effective(), t = maintenant(), recent = t - view.messageAt < MESSAGE_MS || view.memo;
            const grand = screens.PLEINES.indexOf(view.page) < 0, img = pochette(), vue = choixVue(), fond = choixFond(), page = menuDroit() ? pageChoisie : 'vide';
            return {
                page: view.page, sous: view.sous, bout: view.bout, message: recent ? view.message : '', alerte: recent && view.alerte, focus: view.focus,
                cset: eff.settings, source: eff.source, actif: settings.get('show') !== 'off', verrou: g.ok ? null : g.why,
                bascules: {
                    bcPages: menuDroit(), bcCycle: settings.get('bcCycle') !== 'off',
                    driveModeAuto: oui('driveModeAuto'), nightDim: settings.get('nightDim') !== 'off',
                    bandeVivante: oui('bandeVivante'), lumiereLiquide: oui('lumiereLiquide'), petitesJauges: oui('petitesJauges'), chiffresCouleur: oui('chiffresCouleur'), moteurFroid: oui('moteurFroid'), efface: settings.get('efface') !== 'off', clignotants: oui('clignotants')
                },
                unites: unitesIci(), unitesAuto: unites.CHOIX.indexOf(settings.get('unites')) < 1, langueAuto: !connue(settings.get('langue')),
                cede: settings.get('show') === 'off' ? null : phraseCede(cede()), etape: view.etape, qr: view.page === 'avis' ? avis.code(avis.adresse(infosAvis())) : null,
                passage: Number(settings.get('passage')) || 0, vie: grand ? screens.vieEcran(vieDe(vieEcran, t)) : null, modeVu: view.page === 'reglages' ? state.model(t).mode : null,
                mienne: view.page === 'reglages' ? (c => ({ mode: c.mode, palette: c.palette, from: c.from, to: c.to, style: c.style }))(colourSettings()) : null,
                modes: view.page === 'reglages' ? screens.MODES.map(m => [m.cle, choixMode(m.cle)]) : null,
                pochetteAuto: pochetteAuto(), duo: pochetteAuto() ? duoActuel() : null, chanson: img ? img.id : 0,
                gaucheFond: fond, gaucheVue: vue, fondDuo: grand && fond === 'pochette' ? duoActuel() : null,
                gaucheDonnees: grand && vue !== 'rien' ? sansPhase(cote.donnees(vue, instant(vue, t), langue(), unitesIci())) : null,
                droite: page, droiteDonnees: grand && page !== 'vide' ? donneesDroite(page, state.model(t)) : null,
                centre: view.page === 'centre' ? centre.etat() : null,
                langue: langue(), favoris: grand ? favorisEcran() : null, memo: view.memo, cadran: cadranChoisi() ? settings.get('cadran') : null, bouts: view.bouts || null,
                version: VERSION, signaux: !!view.signaux, lecture: !!view.lecture, details: !!view.details,
                verdict: view.page === 'diag' ? verdict(t) : null, diag: view.page !== 'diag' ? null : view.lecture ? lecteur.lignes() : view.signaux ? lignesRadio() : view.details ? diagLignes(t) : diagSignaux(t)
            };
        }
        let zones = [], lastSig = null, lastPaintAt = 0, paintErrors = 0, regardAt = 0, rythme = 500;
        // Appelee apres chaque saisie (retour immediat), et deux fois par seconde pour les valeurs.
        function peindre() {
            try {
                regardAt = maintenant();
                const etat = etatEcran(), sig = JSON.stringify(etat), now = maintenant();
                if (sig === lastSig && now - lastPaintAt < 30000) return undefined;
                const scene = screens.composer(etat, pochette());
                const cv = ctx.canvas(screens.W, screens.H);
                draw.replayKit(cv, scene.ops, 0, 0);
                rythme = cv.place === null ? 5000 : 500;     // sans carte graphique, un dessin coute cher
                // Molette de la console : tourner va d'un bouton a l'autre, appuyer le choisit.
                if (cv.target) screens.cibles(scene.zones, etat.page).forEach(c => cv.target(c.x, c.y, c.w, c.h, safe('molette', () => { marche.appui(); view.focus = null; agir(c.a); peindre(); }), c.cle, 12));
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
        // Le kit appelle cette boucle jusqu'a 60 fois par seconde : presque toujours, rien a faire.
        ctx.loop('MAIN', 1, () => (maintenant() - regardAt < rythme ? undefined : peindre()));

        centreChange = () => { if (view.page === 'centre') peindre(); };
        // La ou la molette parcourt la page, ces deux boutons du bas ne servent plus.
        if (ctx.hideButton) { ctx.hideButton('BTN_NEXT'); ctx.hideButton('BTN_DIAG'); }
        ctx.ui.onClick('BTN_NEXT', safe('BTN_NEXT', () => {
            marche.appui();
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
            if (a.t === 'page' || a.t === 'preset' || a.t === 'pastille' || a.t === 'mode' || a.t === 'gauche' || a.t === 'droite' || a.t === 'centre') agir(a);
            peindre();
        }));
        ctx.ui.onClick('BTN_DIAG', safe('BTN_DIAG', () => {
            view.page = view.page === 'diag' ? 'couleurs' : 'diag'; view.focus = null; peindre();
        }));
        if (ctx.onTap) {
            ctx.onTap(safe('tap ecran central', (x, y) => {
                marche.appui();
                const a = screens.toucher(zones, x, y);
                if (!a) return;
                view.focus = null;
                agir(a);
                peindre();
            }));
        }

        /* Reglages modifies hors de cet ecran en roulant : annules. */
        const GUARDED = ['show', 'colourMode', 'colourPalette', 'colourFrom', 'colourTo', 'colourThickness', 'colourHalo',
            'colourIntensity', 'colourOffsetX', 'colourOffsetY', 'colourScale', 'bcCycle', 'bcPages', 'driveModeAuto', 'modeComfort', 'modeSport', 'modeEco', 'bandeVivante', 'lumiereLiquide', 'petitesJauges', 'chiffresCouleur', 'passage', 'moteurFroid', 'efface', 'clignotants', 'unites', 'nightDim', 'cadran', 'coverAuto', 'colourStyle', 'gaucheFond', 'gaucheVue', 'centre'];
        const lastSettings = {};
        let reverting = false;
        GUARDED.forEach(k => { lastSettings[k] = settings.get(k); });
        settings.onChange((k, v) => {
            if (reverting || GUARDED.indexOf(k) < 0) return;
            try {
                // Eteindre reste toujours permis, meme en roulant. Rallumer, non.
                if (k === 'show' && v === 'off') { lastSettings.show = v; return; }
                if (!gate().ok && v !== lastSettings[k]) {
                    log.warn('reglage ' + k + ' refuse en roulant/vitesse inconnue');
                    reverting = true;
                    try { settings.set(k, lastSettings[k]); } finally { reverting = false; }
                    dire('Réglages bloqués en roulant.', true);
                    return;
                }
                const autre = k === 'cadran' && v !== lastSettings.cadran;
                lastSettings[k] = v;
                // Compteur choisi depuis la page de reglages du kit : meme regle qu'au menu, le calage repart de zero.
                if (autre) { view.bouts = null; CALAGE.forEach(([c, n]) => { if (settings.get(c) !== n) settings.set(c, n); }); }
            } catch (e) { log.warn('reglage ' + k + ' : ' + e); }
        });

        if (ctx.app && ctx.app.on) {
            ctx.app.on('shutdown', safe('arret', () => {
                clearTimeout(pageTimer); clearTimeout(eclat); clearTimeout(stationDepart); logos.fermer(); if (tunerBranche) tunerBranche.fermer(); lecteur.fermer(); clearInterval(feuxVitesse); clearInterval(veilleClignotant); clearInterval(feuxGarde); clearTimeout(centreDepart); clearInterval(centreVeille); centre.fermer();
                // Page changee juste avant de couper le contact : gardee aussi.
                if (settings.get('pageBC') !== pageChoisie) settings.set('pageBC', pageChoisie);
                secours.fermer();
                try { overlay.stop(); } catch (e) { /* fin */ }
            }));
        }
        log.info('ARCANA ' + VERSION + ' demarre, palette ' + couleurs.themeName(colourSettings()));
    }
});
