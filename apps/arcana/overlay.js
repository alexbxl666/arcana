'use strict';
/**
 * overlay.js - affichage compteur, par reconciliation.
 *
 * Toutes les 100 ms : "ce qui doit etre a l'ecran" est compare a "ce qui
 * a ete envoye", et seule la difference part. Il n'y a donc ni file de
 * frames, ni drapeau qui puisse mentir.
 *
 * Regles fail-safe :
 *  - "visibles" est la seule verite sur ce qui est affiche ; cacher
 *    envoie set 0 pour chacune de ces references, toujours ;
 *  - une reference n'est JAMAIS reutilisee : une erreur en retard ne
 *    peut pas condamner un layer neuf ;
 *  - un layer n'est montre qu'apres tout son contenu et 300 ms sans refus ;
 *  - coupure du service : tout est oublie, rien ne reapparait seul ;
 *  - la page BC est independante : son refus ne touche jamais la bande ;
 *  - reprises bornees : shader fin -> shader compact -> tuiles -> compteur
 *    d'origine (un refus de compilation saute directement aux tuiles).
 */
const couleurs = require('./couleurs');
const bande = require('./bande');
const bc = require('./bc');
const draw = require('./draw');
const { ClusterClient } = require('./cluster_client');

const TICK_MS = 100;
const WATCHDOG_MS = 2500;
const ACCEPT_MS = 300;
const K_EFFET = 16;                    // rectangles vises en shader
const K_IMAGE = 28;                    // tuiles visees en repli
const PLANS = [                        // du meilleur au plus prudent
    { mode: 'shader', nom: 'shader', k: K_EFFET, lim: bande.FIN, fs: bande.SHADER },
    { mode: 'shader', nom: 'shader compact', k: 4, lim: bande.COMPACT, fs: bande.SHADER_COMPACT },
    { mode: 'tuiles', nom: 'tuiles', k: K_IMAGE },
    { mode: 'tuiles', nom: 'tuiles compactes', k: 12 }
];
const BUDGET_IMAGE = 2.5 * 1024 * 1024; // octets du plafond partage, hors page BC
const REPRISES_IMAGE = [5000, 15000, 60000];
const MAX_INCIDENTS = 5;
const MAX_ERREURS = 5;

const cleParametres = p => [p.th, p.halo, p.intensite].join('|');

function loadCanvas() {
    try { return require('./kit/canvas').Canvas; } catch (e) { return null; }
}

function startOverlay(opts) {
    const log = opts.log || { info() {}, warn() {} };
    const now = opts.now || Date.now;
    const client = opts.client || new ClusterClient('arcana');
    const Canvas = opts.Canvas || loadCanvas();
    const bcActif = opts.bcEnabled || (() => false);
    // Minuteries injectables pour les tests hors voiture.
    const chaque = opts.setInterval || setInterval, stopper = opts.clearInterval || clearInterval;

    let courante = null, suivante = null;   // bande affichee / bande en preparation
    let palette = { cle: null, lut: null };
    const visibles = new Set();
    let refSuivante = 1;
    let plan = 0, quarantaine = false, arret = null;
    let echecsImage = 0, incidents = 0, repriseA = 0;
    let page = { ref: null, sig: null, declareeA: 0, echecs: 0, repriseA: 0 };
    let canvasPage = null;
    let stopped = false, dernierTickOk = 0, erreurs = 0, raison = '';
    const diag = { frames: 0, hideCount: 0, showCount: 0, watchdogTrips: 0, lastAlert: '', dernierEnvoi: 0, source: '' };

    /* ---------- primitives ---------- */
    function montrer(ref) {
        if (visibles.has(ref)) return;
        if (client.send({ op: 'set', ref, visible: 1 })) visibles.add(ref);
    }
    function masquer(ref) {
        if (!visibles.delete(ref)) return;
        client.send({ op: 'set', ref, visible: 0 });
    }
    function toutCacher(pourquoi) {
        if (visibles.size) { diag.hideCount++; log.info('overlay cache : ' + pourquoi); }
        for (const ref of [...visibles]) masquer(ref);
        raison = pourquoi;
    }
    function lacher(b) {
        if (!b) return;
        for (const l of b.layers) { masquer(l.ref); client.send({ op: 'drop', ref: l.ref }); }
    }
    function lacherBande() { lacher(courante); lacher(suivante); courante = suivante = null; }
    function lacherPage() {
        if (page.ref !== null) { masquer(page.ref); client.send({ op: 'drop', ref: page.ref }); }
        page.ref = null; page.sig = null;
    }
    function oublier() {      // coupure : le service a tout efface
        visibles.clear(); courante = suivante = null; page.ref = null; page.sig = null;
    }

    /* ---------- construction d'une bande ---------- */
    function construire(cset, t) {
        const g = bande.geometrie(cset), p = bande.parametres(cset), essai = PLANS[plan], mode = essai.mode;
        const tuiles = mode === 'shader' ? bande.decouper(g, p, essai.k, essai.lim) : bande.tuilesImage(g, p, essai.k);
        if (mode === 'tuiles' && bande.octets(tuiles) > BUDGET_IMAGE) throw new Error('repli hors budget');
        // En repli, les texels sont deja calcules avec ces parametres.
        const initial = mode === 'tuiles' ? cleParametres(p) : null;
        const layers = tuiles.map(tu => ({ ref: refSuivante++, t: tu, geo: false, lut: null, param: initial }));
        for (const l of layers) {
            const m = { op: 'layer', ref: l.ref, target: 'panel', kind: mode === 'shader' ? 'effect' : 'image',
                'class': 'content', z: 10, x: l.t.x, y: l.t.y, w: l.t.w, h: l.t.h, visible: 0, exclusive: 0, contend: 0 };
            if (mode === 'shader') m.fs = essai.fs;
            else Object.assign(m, { iw: l.t.w, ih: l.t.h, opacity: 1, fps: 5, sampling: 'nearest' });
            client.send(m);
        }
        return { mode, nom: essai.nom, lim: essai.lim, g, p, cset, cle: bande.cleGeometrie(cset), layers,
            declareeA: t, octets: mode === 'tuiles' ? bande.octets(tuiles) : 0 };
    }

    /* Envoie ce qui manque a une bande. true quand tout est a jour. */
    function alimenter(b, cset, lut, cleLut) {
        const p = bande.parametres(cset), cleParam = cleParametres(p);
        for (const l of b.layers) {
            if (l.lut === cleLut && l.param === cleParam) continue;
            if (client.busy()) return false;
            if (b.mode === 'shader') {
                const u = nom => client.send({ op: 'uniform', ref: l.ref, name: nom, type: bande.TYPES[nom], v: bande.texte(bande.uniforme(nom, b.g, p, l.t, lut, b.lim)) });
                if (!l.geo) { if (!bande.UNI_GEOMETRIE.every(u)) return false; l.geo = true; }
                if (l.param !== cleParam && !u('uParam')) return false;
                if (l.lut !== cleLut && !u('uLut')) return false;
            } else {
                // L'intensite modifie l'alpha : recalcul des texels de cette tuile.
                if (l.param !== cleParam) { Object.assign(l.t, bande.rasteriser(b.g, p, l.t)); l.param = cleParam; l.lut = null; }
                if (!client.frame(l.ref, [{ x: 0, y: 0, w: l.t.w, h: l.t.h }], bande.colorer(l.t, lut))) return false;
            }
            l.lut = cleLut; l.param = cleParam;
            diag.frames++; diag.dernierEnvoi = now();
        }
        return true;
    }

    /* ---------- bande ---------- */
    function reconcilierBande(cset, model, source, t) {
        // En roulant, seule la palette automatique du mode de conduite peut changer.
        if (courante && model.moving && String(source).indexOf('mode conduite') !== 0) cset = courante.cset;
        const cle = bande.cleGeometrie(cset);
        if (arret && arret !== cle) arret = null;           // nouveau reglage : nouvel essai
        if (arret) { raison = 'bande arretee apres refus repetes'; return; }

        const cible = suivante || courante;
        if (!cible || cible.cle !== cle) {
            if (t < repriseA) return;
            lacher(suivante); suivante = null;
            // Shader (0 octet) : l'ancienne bande reste jusqu'a ce que la neuve soit prete.
            if (PLANS[plan].mode === 'tuiles') lacherBande();
            suivante = construire(cset, t);
        }
        const b = suivante || courante;
        const cleLut = couleurs.keyOf(cset);
        // Une seule palette en memoire, recalculee seulement si elle change.
        if (cleLut !== palette.cle) palette = { cle: cleLut, lut: couleurs.makeLUT(couleurs.stopsFor(cset)) };
        const lut = palette.lut;
        const complete = alimenter(b, cset, lut, cleLut);
        if (!complete || t - b.declareeA < ACCEPT_MS) return;
        b.cset = cset;
        const neufs = b.layers.filter(l => !visibles.has(l.ref));
        if (neufs.length) { diag.showCount++; raison = ''; }
        for (const l of neufs) montrer(l.ref);
        if (b === suivante) { lacher(courante); courante = suivante; suivante = null; }
        if (t - b.declareeA > 10000) { incidents = 0; echecsImage = 0; }
    }

    /* ---------- page BC ---------- */
    function dessinerPage(donnees, cset) {
        const r = bc.PAGE_RECT;
        if (!canvasPage) canvasPage = new Canvas(r.w, r.h);
        canvasPage.clear([0, 0, 0, 0]);
        draw.replayKit(canvasPage, bc.pageOps(donnees, cset), -r.x, -r.y);
        return Buffer.from(Buffer.from(canvasPage.d.buffer, canvasPage.d.byteOffset, canvasPage.d.byteLength));
    }
    function reconcilierPage(donnees, cset, t) {
        if (!bcActif() || !Canvas) { lacherPage(); return; }
        const r = bc.PAGE_RECT;
        if (page.ref === null) {
            if (t < page.repriseA || page.echecs >= 3) return;
            page.ref = refSuivante++; page.declareeA = t; page.sig = null;
            client.send({ op: 'layer', ref: page.ref, target: 'panel', kind: 'image', 'class': 'content', z: 12,
                x: r.x, y: r.y, w: r.w, h: r.h, iw: r.w, ih: r.h, visible: 0, exclusive: 0, contend: 0,
                opacity: 1, fps: 5, sampling: 'nearest' });
        }
        if (!donnees) { masquer(page.ref); return; }
        const sig = bc.pageSig(donnees) + '|' + couleurs.keyOf(cset);
        if (sig !== page.sig) {
            if (client.busy()) return;
            if (!client.frame(page.ref, [{ x: 0, y: 0, w: r.w, h: r.h }], dessinerPage(donnees, cset))) return;
            page.sig = sig; diag.frames++;
        }
        if (t - page.declareeA >= ACCEPT_MS) montrer(page.ref);
    }

    /* ---------- erreurs du service ---------- */
    client.on('serviceError', ev => {
        try {
            diag.lastAlert = (ev.op ? ev.op + ' : ' : '') + (ev.reason || ev.ev);
            log.warn('cluster-render : ' + diag.lastAlert);
            if (ev.ev === 'quarantine') { quarantaine = true; toutCacher('quarantaine'); lacherBande(); lacherPage(); return; }
            if (ev.ref === page.ref && page.ref !== null) {
                visibles.delete(page.ref);
                page.ref = null; page.sig = null; page.echecs++; page.repriseA = now() + 30000;
                return;
            }
            const b = [courante, suivante].find(x => x && x.layers.some(l => l.ref === ev.ref));
            if (!b) return;                                   // erreur d'un layer deja abandonne
            toutCacher('refus du service');
            const declaration = ev.op === 'layer' || ev.op === 'uniform';
            const cle = b.cle, mode = b.mode, motif = String(ev.reason || '');
            lacherBande();
            if (declaration && mode === 'shader') {
                // Compilation refusee : un autre shader ne passera pas non plus.
                plan = /compil|shader|glsl|program|link/i.test(motif) ? 2 : plan + 1;
                repriseA = 0; return;
            }
            // Calques refuses pour une autre raison que la memoire : en demander moins.
            if (declaration && plan === 2 && !/memory|full/i.test(motif)) { plan = 3; repriseA = 0; return; }
            if (declaration) {
                if (echecsImage >= REPRISES_IMAGE.length) { arret = cle; return; }
                repriseA = now() + REPRISES_IMAGE[echecsImage++];
            } else {
                if (++incidents > MAX_INCIDENTS) { arret = cle; return; }
                repriseA = now() + 1000 * incidents;
            }
        } catch (e) { log.warn('erreur service : ' + e); }
    });
    client.on('down', () => { oublier(); raison = 'service coupe'; });
    client.on('ready', () => { quarantaine = false; });

    /* ---------- boucle ---------- */
    function tick() {
        if (stopped) return;
        const t = now();
        try {
            if (t < dernierTickOk) dernierTickOk = t;
            const model = opts.getModel();
            const off = !!opts.isOff();
            if (off) { toutCacher('compteur d\'origine demande'); lacherBande(); lacherPage(); }
            else if (!model || model.speedKmh === null || model.speedKmh === undefined) toutCacher('vitesse inconnue ou perimee');
            else if (!client.ready) raison = 'service indisponible';
            else if (!quarantaine) {
                const eff = opts.getColourSettings();
                const cset = couleurs.normalize(eff.settings || eff);
                diag.source = String(eff.source || 'manuel');
                reconcilierBande(cset, model, diag.source, t);
                reconcilierPage(model.bcPage || null, cset, t);
            }
            dernierTickOk = t; erreurs = 0;
        } catch (e) {
            erreurs++;
            if (erreurs <= 3) log.warn('overlay : ' + (e && e.stack || e));
            diag.lastAlert = String(e && e.message || e);
            toutCacher('erreur interne');
            if (erreurs >= MAX_ERREURS) { repriseA = t + 8000; erreurs = 0; lacherBande(); }
        }
    }

    try { client.connect(); }
    catch (e) { diag.lastAlert = 'cluster-render indisponible : ' + e; log.warn(diag.lastAlert); }
    const timer = chaque(tick, TICK_MS);
    const garde = chaque(() => {
        if (visibles.size && now() - dernierTickOk > WATCHDOG_MS) { diag.watchdogTrips++; toutCacher('watchdog'); }
    }, 500);
    tick();

    return {
        stop() {
            stopped = true;
            stopper(timer); stopper(garde);
            try { toutCacher('arret'); lacherBande(); lacherPage(); client.close(); } catch (e) { /* fin de vie */ }
        },
        status() {
            const b = suivante || courante;
            return {
                shown: visibles.size > 0, visibles: visibles.size, ready: client.ready, connects: client.connects,
                mode: arret ? 'arret' : b ? b.mode : 'aucun', rendu: arret ? 'arret' : b ? b.nom : 'aucun',
                layers: b ? b.layers.length : 0,
                imageBytes: (b ? b.octets : 0) + (page.ref !== null ? bc.PAGE_RECT.w * bc.PAGE_RECT.h * 8 : 0),
                framesSent: diag.frames, lastFrameAgeMs: diag.dernierEnvoi ? now() - diag.dernierEnvoi : null,
                lastError: client.lastError, lastAlert: diag.lastAlert, hideReason: raison,
                hideCount: diag.hideCount, showCount: diag.showCount, watchdogTrips: diag.watchdogTrips,
                pendingBytes: client.pendingBytes(), colourSource: diag.source, bcPage: page.ref,
                targets: client.hello && client.hello.targets || null,
                backend: client.hello && client.hello.backend || null
            };
        },
        _tick: tick
    };
}

module.exports = { startOverlay, TICK_MS, WATCHDOG_MS, ACCEPT_MS, K_EFFET, K_IMAGE, BUDGET_IMAGE };
