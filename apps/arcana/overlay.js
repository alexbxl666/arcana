// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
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
 *  - interrupteur de securite (0.22.0) : chaque shader s'efface de lui-meme si ARCANA ne
 *    donne plus signe de vie pendant 2 s, meme figee ;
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
const gauche = require('./gauche');
const live = require('./live');
const draw = require('./draw');
const vie = require('./vie');
const conduite = require('./conduite');
const calage = require('./calage');
const jauges = require('./jauges');
const { ClusterClient } = require('./cluster_client');
const { sur, maintenant } = require('./horloge');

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
const BUDGET_IMAGE = 3 * 1024 * 1024; // octets du plafond partage, hors page BC
const REPRISES_IMAGE = [5000, 15000, 60000];
const MAX_INCIDENTS = 5;
const MAX_CALQUES = 62;
const MAX_ERREURS = 5;
const AUTRES = 8 + jauges.JAUGES.n + jauges.NOMBRES.n;   // pages, fonds, calage, jauges et chiffres
/* Interrupteur de securite. Le service qui dessine fait avancer l'heure des shaders 4 fois par
 * seconde, sans ARCANA. ARCANA repousse l'heure limite de 2 s, toutes les 0,4 s. */
const VIVANT_MS = 2000, BATTEMENT_MS = 400, HORLOGE_FPS = 4;

const FONDU_MS = 500;                  // changement de couleur ou d'intensite
const OUVERTURE_MS = 900;              // premiere apparition, du bas vers le haut
const ANIM_MS = 40;
const VIE_MS = 50;                     // bande vivante : 20 fois par seconde, seulement si l'option est active
const EAU_MS = 40;                     // lumiere liquide : 25 fois
const VAGUE_MS = 33;                   // clignotant : 30 fois par seconde, le temps qu'il tourne

const cleParametres = p => [p.th, p.halo, p.intensite, p.pente, p.couvre].join('|');
const doux = k => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };

function loadCanvas() {
    try { return require('./kit/canvas').Canvas; } catch (e) { return null; }
}

function startOverlay(opts) {
    const log = opts.log || { info() {}, warn() {} };
    const now = opts.now || maintenant;
    const client = opts.client || new ClusterClient('arcana');
    const Canvas = opts.Canvas || loadCanvas();
    const bcActif = opts.bcEnabled || (() => false);
    const getDim = opts.getDim || (() => 1);          // attenuation de nuit, 1 = aucune
    const getVie = opts.getVie || (() => null);       // les deux arcs, voir vie.js
    const getLive = opts.getLive || (() => null);     // la vue live a cet instant, voir live.js
    const getPochette = opts.getPochette || (() => null);
    // Minuteries injectables pour les tests hors voiture.
    const chaque = opts.setInterval || setInterval, stopper = opts.clearInterval || clearInterval;

    let courante = null, suivante = null;   // bande affichee / bande en preparation
    let palette = { cle: null, lut: null, no: 0 };    // palette visee
    let fondu = null;                       // { de, t0 } pendant un changement de couleur
    let intensite = null;                   // { de, a, t0, v }
    let ouverture = null, dejaOuverte = false;   // instant de la premiere apparition
    let timerVie = null, pasVie = 0, arcsVie = null;
    let timerAnim = null, anime = null;     // anime : dernieres valeurs animees de la bande
    const visibles = new Set(), zones = [];
    let refSuivante = 1;
    let plan = 0, quarantaine = false, arret = null;
    let echecsImage = 0, incidents = 0, repriseA = 0;
    const chrono = opts.chrono || sur, veille = { base: null, valeur: null, seul: false, dernier: -1e12 }, armes = new Set();
    const eaux = { refs: null, dit: [null, null] };   // lumiere liquide : une valeur commune par arc
    let serre = false;                      // jauges et chiffres en attente, le temps d'un changement de bande
    const dits = {};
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
        for (const l of b.layers) abandonner(l.ref);
    }
    function lacherBande() { lacher(courante); lacher(suivante); courante = suivante = null; }
    function lacherPage() { zones.forEach(z => z.lacher()); }
    function oublier() {      // coupure : le service a tout efface
        visibles.clear(); courante = suivante = null; fondu = null;
        veille.base = null; armes.clear(); eaux.refs = null; eaux.dit = [null, null];
        zones.forEach(z => z.oublier());
    }

    /* ---------- interrupteur de securite ---------- */
    const limite = () => String(Math.round(chrono() - veille.base + VIVANT_MS) / 1000);
    /* Une fois par connexion : une heure limite commune a tous les calques (un seul message la
     * repousse). Service trop ancien : chaque calque recoit la sienne. */
    function ouvrirVeille() {
        if (veille.base !== null) return;
        veille.base = chrono(); veille.dernier = -1e12; veille.valeur = null;
        veille.seul = !(client.hello && client.hello.values === 1);
        if (!veille.seul) { veille.valeur = refSuivante++; client.send({ op: 'value', ref: veille.valeur, target: 'panel', type: 'float', v: limite() }); }
        // Un seul message par arc fait bouger le liquide dans tous ses rectangles.
        if (!veille.seul) eaux.refs = [0, 1].map(a => { const ref = refSuivante++; eaux.dit[a] = null; client.send({ op: 'value', ref, target: 'panel', type: 'vec4', v: texteEau(a) }); return ref; });
    }
    const texteEau = a => bande.texte(arcsVie && arcsVie[a].eau || [1, 0, 0, 0]);
    function poserEaux() {
        if (!eaux.refs) return true;
        for (const a of [0, 1]) { const v = texteEau(a); if (v === eaux.dit[a]) continue; if (!client.send({ op: 'value', ref: eaux.refs[a], v })) return false; eaux.dit[a] = v; }
        return true;
    }
    /* A chaque calque neuf, juste apres sa declaration. */
    function armer(ref) {
        armes.add(ref);
        client.send({ op: 'uniform', ref, name: 'uNaissance', type: 'float', v: String(Math.round(chrono() - veille.base) / 1000) });
        client.send({ op: 'uniform', ref, name: 'uVivant', type: 'float', v: limite() });
        if (veille.valeur !== null) client.send({ op: 'link', ref, name: 'uVivant', value: veille.valeur });
    }
    /* « Je suis la » : seule la boucle principale le dit, quand elle va au bout de son tour. */
    function battre() {
        if (veille.base === null || !client.ready || chrono() - veille.dernier < BATTEMENT_MS) return;
        const v = limite();
        if (veille.valeur !== null && !client.send({ op: 'value', ref: veille.valeur, v })) return;
        if (veille.seul) for (const ref of armes) if (!client.send({ op: 'uniform', ref, name: 'uVivant', type: 'float', v })) return;
        veille.dernier = chrono();
    }
    function abandonner(ref) { masquer(ref); armes.delete(ref); client.send({ op: 'drop', ref }); }

    /* ---------- construction d'une bande ---------- */
    /* Valeurs animees a l'instant t : couleurs, intensite, apparition.
     * Repli en tuiles : aucune animation, chaque image couterait trop. */
    function animer(cset, t) {
        const vivant = PLANS[plan].mode === 'shader' && visibles.size > 0;
        const cle = couleurs.cleCouleurs(cset);
        let lut = palette.lut;
        if (cle !== palette.cle) {
            const vieux = lut && fondu ? couleurs.melangeLUT(fondu.de, lut, doux((t - fondu.t0) / FONDU_MS)) : lut;
            palette = { cle, lut: couleurs.makeLUT(couleurs.stopsFor(cset)), no: palette.no + 1 };
            fondu = vivant && vieux ? { de: vieux, t0: t } : null;
            lut = palette.lut;
        }
        let etape = palette.no;
        if (fondu) {
            const k = (t - fondu.t0) / FONDU_MS;
            if (k >= 1 || k < 0 || !vivant) fondu = null;
            else { lut = couleurs.melangeLUT(fondu.de, palette.lut, doux(k)); etape = palette.no + ':' + Math.floor(t - fondu.t0); }
        }
        const p = bande.parametres(cset), but = Math.round(p.intensite * Math.min(1, Math.max(0.2, getDim())) * 1000) / 1000;
        if (!intensite || !vivant) intensite = { de: but, a: but, t0: t, v: but };
        else if (but !== intensite.a) intensite = { de: intensite.v, a: but, t0: t, v: intensite.v };
        const ki = (t - intensite.t0) / FONDU_MS;
        intensite.v = ki >= 1 || ki < 0 ? intensite.a : intensite.de + (intensite.a - intensite.de) * doux(ki);
        p.intensite = Math.round(intensite.v * 1000) / 1000;
        let ouvert = 1;
        if (!dejaOuverte && PLANS[plan].mode === 'shader') {
            ouvert = ouverture === null ? 0 : Math.round(doux((t - ouverture) / OUVERTURE_MS) * 1000) / 1000;
            if (ouvert >= 1) dejaOuverte = true;
        }
        rythme(!!fondu || intensite.v !== intensite.a || (!dejaOuverte && ouverture !== null));
        return { lut, cleLut: String(etape), p, ouvert };
    }
    // Pas de 40 ms pendant une animation, 100 ms le reste du temps.
    function rythme(rapide) {
        if (rapide && !timerAnim && !stopped) timerAnim = chaque(() => tick(), ANIM_MS);
        else if (!rapide && timerAnim) { stopper(timerAnim); timerAnim = null; }
    }

    function construire(cset, p, t) {
        const g = bande.geometrie(cset), essai = PLANS[plan], mode = essai.mode;
        const tuiles = mode === 'shader' ? bande.decouper(g, p, essai.k, essai.lim) : bande.tuilesImage(g, p, essai.k);
        if (mode === 'tuiles' && bande.octets(tuiles) > BUDGET_IMAGE) throw new Error('repli hors budget');
        // En repli, les texels sont deja calcules avec ces parametres.
        const initial = mode === 'tuiles' ? cleParametres(p) : null;
        const milieu = tu => conduite.position(g.arcs[tu.arc], tu.x + tu.w / 2, tu.y + tu.h / 2);
        const layers = tuiles.map(tu => ({ ref: refSuivante++, t: tu, milieu: milieu(tu), geo: false, lut: null, param: initial, ouvert: null, vie: null, teinte: null, eau: null }));
        const rejoint = g.arcs.map((arc, i) => vie.rencontre(arc, tuiles.filter(tu => tu.arc === i), vie.bord(couleurs.normalize(cset).cadran, i)));
        for (const l of layers) {
            const m = { op: 'layer', ref: l.ref, target: 'panel', kind: mode === 'shader' ? 'effect' : 'image',
                'class': 'content', z: 10, x: l.t.x, y: l.t.y, w: l.t.w, h: l.t.h, visible: 0, exclusive: 0, contend: 0 };
            if (mode === 'shader') Object.assign(m, { fs: essai.fs, time_fps: HORLOGE_FPS });
            else Object.assign(m, { iw: l.t.w, ih: l.t.h, opacity: 1, fps: 5, sampling: 'nearest' });
            client.send(m);
            if (mode === 'shader') armer(l.ref);
        }
        return { mode, nom: essai.nom, lim: essai.lim, g, p, cset, rejoint, cle: bande.cleGeometrie(cset), layers,
            declareeA: t, octets: mode === 'tuiles' ? bande.octets(tuiles) : 0 };
    }

    /* Niveau, teinte et force d'un rectangle (vie.js). Envoyes seulement s'ils changent. */
    function poserVie(b, l) {
        const P = b.g.arcs[l.t.arc].pts, q = vie.pourTuile(arcsVie ? arcsVie[l.t.arc] : vie.REPOS, P[l.t.premier][2], P[l.t.premier + l.t.n][2], l.milieu, b.rejoint[l.t.arc]);
        const v = bande.texte(q.vie), c = bande.texte(q.teinte), u = (nom, x) => client.send({ op: 'uniform', ref: l.ref, name: nom, type: bande.TYPES[nom], v: x });
        // Couleur de melange d'abord : jamais une image avec l'ancienne.
        if (l.teinte !== c && (l.teinte === null || q.vie[2] > 0)) { if (!u('uTeinteV', c)) return false; l.teinte = c; }
        if (l.vie !== v) { if (!u('uVie', v)) return false; l.vie = v; }
        if (l.eau === null || (!eaux.refs && l.eau !== texteEau(l.t.arc))) {
            const e = texteEau(l.t.arc); if (!u('uEau', e)) return false;
            if (l.eau === null && eaux.refs) client.send({ op: 'link', ref: l.ref, name: 'uEau', value: eaux.refs[l.t.arc] });
            l.eau = e;
        }
        return true;
    }
    function rythmeVie(actif, route) {
        const pas = stopped || (!actif && !route) ? 0 : !actif ? VIE_MS : arcsVie.some(q => q.onde) ? VAGUE_MS : arcsVie.some(q => q.eau) ? EAU_MS : VIE_MS;
        if (pas === pasVie) return;
        if (timerVie) { stopper(timerVie); timerVie = null; }
        pasVie = pas;
        if (pas) timerVie = chaque(battreVie, pas);
    }
    /* Entre deux tours de boucle : rien d'autre que ces deux valeurs. */
    function battreVie() {
        if (stopped || quarantaine || !client.ready || !visibles.size || client.busy()) return;
        try {
            const t = now(); arcsVie = getVie(t);
            if (!poserEaux()) return;
            for (const b of [courante, suivante]) if (b && b.mode === 'shader') for (const l of b.layers) if (l.vie !== null && !poserVie(b, l)) return;
            vueL.battre(getLive(t));
        } catch (e) { arcsVie = null; diag.lastAlert = 'vie : ' + (e && e.message || e); }
    }

    /* Envoie ce qui manque a une bande. true quand tout est a jour. */
    function alimenter(b, a) {
        const p = a.p, lut = a.lut, cleLut = a.cleLut, cleParam = cleParametres(p), shader = b.mode === 'shader';
        for (const l of b.layers) {
            if (shader && l.vie === null && (client.busy() || !poserVie(b, l))) return false;
            if (l.lut === cleLut && l.param === cleParam && (!shader || l.ouvert === a.ouvert)) continue;
            if (client.busy()) return false;
            if (b.mode === 'shader') {
                const u = nom => client.send({ op: 'uniform', ref: l.ref, name: nom, type: bande.TYPES[nom], v: bande.texte(bande.uniforme(nom, b.g, p, l.t, lut, b.lim, a.ouvert)) });
                if (!l.geo) { if (!bande.UNI_GEOMETRIE.every(u)) return false; l.geo = true; }
                if (l.param !== cleParam && (!u('uParam') || !u('uStyle'))) return false;
                if (l.ouvert !== a.ouvert) { if (!u('uOuvert')) return false; l.ouvert = a.ouvert; }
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
        // En roulant, seules les couleurs automatiques (mode de conduite, pochette) peuvent changer.
        if (courante && model.moving && !/^(mode conduite|pochette)/.test(String(source))) {
            // Sauf l'anneau du 260 : si les chiffres ne peuvent plus etre teintes, il redevient d'origine aussitot.
            cset = cset.couvre === courante.cset.couvre ? courante.cset : couleurs.normalize(Object.assign({}, courante.cset, { couvre: cset.couvre }));
        }
        const cle = bande.cleGeometrie(cset);
        if (arret && arret !== cle) arret = null;           // nouveau reglage : nouvel essai
        if (arret) { raison = 'bande arretee apres refus repetes'; return; }

        const cible = suivante || courante;
        if (!cible || cible.cle !== cle) {
            if (t < repriseA) return;
            lacher(suivante); suivante = null;
            // Shader (0 octet) : l'ancienne bande reste jusqu'a ce que la neuve soit prete.
            if (PLANS[plan].mode === 'tuiles') lacherBande();
            // 64 calques au plus : si la nouvelle bande ne tient pas, jauges et chiffres laissent la place.
            const n = PLANS[plan].mode === 'shader' ? bande.decouper(bande.geometrie(cset), bande.parametres(cset), PLANS[plan].k, PLANS[plan].lim).length : 0;
            if ((courante ? courante.layers.length : 0) + n + AUTRES > MAX_CALQUES) { petites.lacher(); nombres.lacher(); serre = true; }
            suivante = construire(cset, bande.parametres(cset), t);
        }
        const b = suivante || courante;
        anime = animer(cset, t);
        if (!alimenter(b, anime) || t - b.declareeA < ACCEPT_MS) return;
        b.cset = cset;
        const neufs = b.layers.filter(l => !visibles.has(l.ref));
        if (neufs.length) { diag.showCount++; raison = ''; }
        for (const l of neufs) montrer(l.ref);
        if (ouverture === null && visibles.size) { ouverture = t; if (b.mode === 'shader') rythme(true); else dejaOuverte = true; }
        if (b === suivante) { lacher(courante); courante = suivante; suivante = null; serre = false; }
        if (t - b.declareeA > 10000) { incidents = 0; echecsImage = 0; }
    }

    /* ---------- images : page de droite, fond et element de gauche ---------- */
    /* Zones independantes : l'une peut echouer sans toucher aux autres,
     * ni a la bande. ops(donnees, cset) -> operations draw.js.
     * rects : la place du calque sur chaque compteur (330 et 260), ou une fonction.
     * L'image est posee par un shader, pour porter l'interrupteur de securite. S'il est
     * refuse, un calque image prend sa place : tout s'affiche, sans cet interrupteur. */
    function creerZone(rects, plan, ops, suitPalette, propre) {
        const e = { ref: null, image: null, simple: false, sig: null, declareeA: 0, echecs: 0, repriseA: 0, dits: {} };
        const fixe = typeof rects !== 'function', memes = (a, b) => a === b || (a && b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);
        let r = fixe ? rects.m330 : { x: 0, y: 0, w: 1, h: 1 }, toile = null, pixels = null;
        const vider = () => { e.ref = null; e.image = null; e.sig = null; e.dits = {}; pixels = null; };
        function dessiner(donnees, cset) {
            if (!toile) toile = new Canvas(r.w, r.h);
            toile.clear([0, 0, 0, 0]);
            draw.replayKit(toile, ops(donnees, cset, e.simple), -r.x, -r.y);
            return Buffer.from(Buffer.from(toile.d.buffer, toile.d.byteOffset, toile.d.byteLength));
        }
        /* Seul le rectangle qui a change part : une seconde de musique ne
         * coute que la barre de progression. */
        function envoyer(px) {
            let x0 = 0, y0 = 0, x1 = r.w, y1 = r.h;
            if (pixels && pixels.length === px.length) {
                const ligne = r.w * 4;
                const pareil = y => px.compare(pixels, y * ligne, (y + 1) * ligne, y * ligne, (y + 1) * ligne) === 0;
                while (y0 < r.h && pareil(y0)) y0++;
                if (y0 === r.h) return true;                       // rien de visible n'a change
                while (pareil(y1 - 1)) y1--;
                x0 = r.w; x1 = 0;
                for (let y = y0; y < y1; y++) for (let x = 0; x < r.w; x++) {
                    const i = (y * r.w + x) * 4;
                    if (px.readUInt32LE(i) !== pixels.readUInt32LE(i)) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; }
                }
            }
            const w = x1 - x0, h = y1 - y0, bout = Buffer.alloc(w * h * 4);
            for (let y = 0; y < h; y++) px.copy(bout, y * w * 4, ((y0 + y) * r.w + x0) * 4, ((y0 + y) * r.w + x1) * 4);
            if (!client.frame(e.image === null ? e.ref : e.image, [{ x: x0, y: y0, w, h }], bout)) return false;
            pixels = px; diag.frames++;
            return true;
        }
        return {
            contient: ref => ref !== null && (ref === e.ref || ref === e.image),
            veille: () => e.ref === null || !e.simple,
            /* Shader de la vue live : ses nombres, seulement ceux qui changent. true quand il a tout. */
            battre(d) {
                if (!propre || e.ref === null || e.simple) return true;
                if (!d) return false;
                const l = propre.valeurs(d);
                for (const nom of Object.keys(l)) {
                    const v = bande.texte(l[nom]);
                    if (e.dits[nom] === v) continue;
                    if (!client.send({ op: 'uniform', ref: e.ref, name: nom, type: live.TYPES[nom], v })) return false;
                    e.dits[nom] = v;
                }
                return true;
            },
            octets: () => (e.ref !== null ? r.w * r.h * 8 : 0),
            oublier: vider,
            /* Cacher et supprimer, toujours : un calque oublie resterait affiche pour de bon. */
            refus() {
                this.lacher();
                if (!e.simple) { e.simple = true; return; }
                e.echecs++; e.repriseA = now() + 30000;
            },
            lacher() {
                if (e.ref !== null) abandonner(e.ref);
                if (e.image !== null) client.send({ op: 'drop', ref: e.image });      // apres le calque qui s'en sert
                vider();
            },
            reconcilier(actif, donnees, cle, cset, t) {
                if (!actif || !Canvas) { this.lacher(); return; }
                if (!fixe && !donnees) { if (e.ref !== null) masquer(e.ref); return; }
                const place = fixe ? rects[cset.cadran] || rects.m330 : rects(donnees, cset);
                if (!memes(place, r)) { this.lacher(); r = place; toile = null; }      // autre compteur, ou autre calage : autre calque
                if (e.ref === null) {
                    if (t < e.repriseA || e.echecs >= 3) return;
                    e.ref = refSuivante++; e.declareeA = t; e.sig = null; pixels = null;
                    const m = { op: 'layer', ref: e.ref, target: 'panel', kind: e.simple ? 'image' : 'effect', 'class': 'content', z: plan,
                        x: r.x, y: r.y, w: r.w, h: r.h, visible: 0, exclusive: 0, contend: 0 };
                    if (e.simple) client.send(Object.assign(m, { iw: r.w, ih: r.h, opacity: 1, fps: 5, sampling: 'nearest' }));
                    else {
                        e.image = refSuivante++;
                        client.send({ op: 'asset', ref: e.image, target: 'panel', format: 'rgba8', w: r.w, h: r.h, sampling: 'nearest' });
                        client.send(Object.assign(m, { fs: propre ? propre.fs : bande.SHADER_PAGE, time_fps: HORLOGE_FPS }));
                        client.send({ op: 'bind', ref: e.ref, sampler: 'uPage', asset: e.image });
                        armer(e.ref);
                    }
                }
                if (!donnees) { masquer(e.ref); return; }
                const sig = (typeof cle === 'function' ? cle(e.simple) : cle) + (suitPalette ? '|' + couleurs.keyOf(cset) : '');
                if (sig !== e.sig) {
                    if (client.busy()) return;
                    if (!envoyer(dessiner(donnees, cset))) return;
                    e.sig = sig;
                }
                if (!this.battre(propre ? getLive(t) : null)) return;
                if (t - e.declareeA >= ACCEPT_MS) montrer(e.ref);
            }
        };
    }
    const places = (zones, quoi) => Object.keys(zones).reduce((o, k) => { o[k] = zones[k][quoi]; return o; }, {});
    const droite = creerZone(places(bc.ZONES, 'calque'), 12, (d, cset) => bc.pageOps(d, cset, getPochette()), true);
    const fondG = creerZone(places(gauche.ZONES, 'calque'), 11,
        (img, cset) => [Object.assign({ k: 'fond', rgba: gauche.fondGauche(img, cset) }, gauche.zone(cset).calque)], false);
    const lueurG = creerZone(places(gauche.ZONES, 'lueur'), 11,
        (img, cset) => [Object.assign({ k: 'fond', rgba: gauche.lueurGauche(img, cset) }, gauche.zone(cset).lueur)], false);
    const vueG = creerZone(places(gauche.ZONES, 'vue'), 12, (d, cset) => gauche.vueOps(d, cset, true), true);
    /* Vue live : la route est un shader, l'image ne porte que les voitures. Shader refuse : tout en image. */
    const vueL = creerZone(places(gauche.ZONES, 'vue'), 12, (d, cset, tout) => gauche.vueOps(d, cset, tout ? 'tout' : 'autos'), true,
        { fs: live.shader(bande.VEILLE_DECL, bande.VEILLE), valeurs: d => Object.assign(live.uniformes(d), { uLut: bande.uniforme('uLut', null, null, null, palette.lut || couleurs.makeLUT(couleurs.stopsFor({}))) }) });
    // Calage guide : quatre petits traits, seulement pendant qu'on regle, a l'arret (calage.js).
    const traits = calage.REPERES.map((q, i) => creerZone((d, cset) => calage.place(cset, i), 14, (d, cset) => calage.traitOps(cset, i), false));
    /* Petites jauges et chiffres (jauges.js) : une image pour toute l'option, refaite seulement si la
     * couleur change. Refusee trois fois : l'option reste eteinte, le compteur BMW est intact dessous. */
    function creerPlanche(q) {
        let refs = [], image = null, cle = null, sig = null, declareeA = 0, echecs = 0, repriseA = 0;
        const vider = () => { refs = []; image = cle = sig = null; };
        return {
            contient: ref => ref !== null && (ref === image || refs.indexOf(ref) >= 0),
            veille: () => true, oublier: vider, octets: () => (image === null ? 0 : q.w * q.h * 4),
            refus() { this.lacher(); echecs++; repriseA = now() + 30000; },
            lacher() { for (const r of refs) abandonner(r); if (image !== null) client.send({ op: 'drop', ref: image }); vider(); },
            reconcilier(actif, cset, t) {
                if (!actif || echecs >= 3 || t < repriseA || PLANS[plan].mode !== 'shader') { if (image !== null) this.lacher(); return; }
                const R = q.places.map((p, i) => q.rect(cset, i)), ici = JSON.stringify(R);
                if (cle !== ici) {
                    this.lacher(); cle = ici; declareeA = t; image = refSuivante++;
                    client.send({ op: 'asset', ref: image, target: 'panel', format: 'rgba8', w: q.w, h: q.h, sampling: 'nearest' });
                    refs = R.map((r, i) => {
                        const ref = refSuivante++, p = q.places[i];
                        client.send({ op: 'layer', ref, target: 'panel', kind: 'effect', 'class': 'content', z: 11, x: r.x, y: r.y, w: r.w, h: r.h, visible: 0, exclusive: 0, contend: 0, fs: bande.SHADER_PLANCHE, time_fps: HORLOGE_FPS });
                        client.send({ op: 'bind', ref, sampler: 'uPage', asset: image });
                        client.send({ op: 'uniform', ref, name: 'uCadre', type: 'vec4', v: [p.x / q.w, p.y / q.h, p.w / q.w, p.h / q.h].map(v => v.toFixed(7)).join(' ') });
                        armer(ref);
                        return ref;
                    });
                }
                const c = couleurs.keyOf(cset);
                if (c !== sig) {
                    if (client.busy()) return;
                    if (!client.frame(image, [{ x: 0, y: 0, w: q.w, h: q.h }], jauges.planche(q, cset))) return;
                    sig = c;
                }
                if (t - declareeA >= ACCEPT_MS) refs.forEach(montrer);
            }
        };
    }
    const petites = creerPlanche(jauges.JAUGES), nombres = creerPlanche(jauges.NOMBRES);
    zones.push(droite, fondG, lueurG, vueG, vueL, ...traits, petites, nombres);

    /* ---------- chiffres du compteur 260 ---------- */
    /* Independant de la bande. Un refus : chiffres et anneau d'origine reviennent. */
    const chiffres = (() => {
        let layers = [], cle = null, declareeA = 0, echecs = 0, repriseA = 0;
        const vider = () => { layers = []; cle = null; };
        const occupes = () => (courante ? courante.layers.length : 0) + (suivante ? suivante.layers.length : 0) + 4 + traits.length;
        return {
            octets: () => 0, oublier: vider, veille: () => true,
            contient: ref => layers.some(l => l.ref === ref),
            possible: () => !!(client.hello && client.hello.render_state) && PLANS[plan].mode === 'shader' && echecs < 3 && now() >= repriseA,
            refus() { this.lacher(); echecs++; repriseA = now() + 30000; },
            lacher() { for (const l of layers) abandonner(l.ref); vider(); },
            reconcilier(t) {
                const voulue = this.possible() && courante && courante.cset.couvre && anime ? bande.chiffres(courante.cset) : [];
                // 64 calques au plus par application : la bande passe d'abord.
                if (!voulue.length || occupes() + voulue.length > MAX_CALQUES) { this.lacher(); return; }
                // Epaisseur, halo ou style ne deplacent pas les chiffres : rien a refaire.
                const place = JSON.stringify(voulue);
                if (cle !== place) {
                    this.lacher(); cle = place; declareeA = t;
                    layers = voulue.map(q => ({ ref: refSuivante++, prog: q.prog, sig: null, q }));
                    for (const l of layers) {
                        client.send({ op: 'layer', ref: l.ref, target: 'panel', kind: 'effect', 'class': 'content', z: 13, x: l.q.x, y: l.q.y, w: l.q.w, h: l.q.h,
                            visible: 0, exclusive: 0, contend: 0, blend: 'min', fs: bande.SHADER_CHIFFRE, time_fps: HORLOGE_FPS });
                        armer(l.ref);
                    }
                }
                if (client.busy()) return;
                const a = anime;
                for (const l of layers) {
                    const v = bande.texte(bande.teinte(a.lut, l.prog, a.ouvert));
                    if (v === l.sig) continue;
                    if (!client.send({ op: 'uniform', ref: l.ref, name: 'uTeinte', type: 'vec3', v })) return;
                    l.sig = v;
                }
                if (t - declareeA >= ACCEPT_MS) for (const l of layers) montrer(l.ref);
            }
        };
    })();
    zones.push(chiffres);

    /* ---------- erreurs du service ---------- */
    client.on('serviceError', ev => {
        try {
            diag.lastAlert = (ev.op ? ev.op + ' : ' : '') + (ev.reason || ev.ev);
            log.warn('cluster-render : ' + diag.lastAlert);
            if (ev.ev === 'quarantine') { quarantaine = true; toutCacher('quarantaine'); lacherBande(); lacherPage(); return; }
            // Heure limite commune refusee : chaque calque recoit la sienne, rien ne change a l'ecran.
            // Liquide : sans valeur commune, chaque rectangle recoit la sienne.
            if (ev.op === 'value' && eaux.refs && eaux.refs.includes(ev.ref)) { eaux.refs = null; return; }
            if (ev.op === 'link') eaux.refs = null;
            if (ev.op === 'value') { veille.valeur = null; veille.seul = true; veille.dernier = -1e12; return; }
            if (ev.op === 'link') { if (armes.has(ev.ref)) { veille.seul = true; veille.dernier = -1e12; } return; }
            const zone = zones.find(z => z.contient(ev.ref));
            if (zone) { zone.refus(); return; }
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
            // isOff et cede rendent la raison en clair, ou rien.
            const off = opts.isOff(), cede = off ? null : opts.cede ? opts.cede() : null;
            if (off) { toutCacher(typeof off === 'string' ? off : 'compteur d\'origine demande'); lacherBande(); lacherPage(); rythmeVie(false); }
            else if (!model || model.speedKmh === null || model.speedKmh === undefined) { toutCacher('vitesse inconnue ou perimee'); rythmeVie(false); }
            else if (!client.ready) raison = 'service indisponible';
            // BMW a quelque chose a montrer : tout s'efface, les calques restent prets a revenir.
            else if (cede) { toutCacher(cede); rythmeVie(false); dejaOuverte = false; ouverture = null; }
            else if (!quarantaine) {
                ouvrirVeille();
                const eff = opts.getColourSettings();
                const demande = eff.settings || eff;
                // Sans le melange "min", l'anneau orange ne peut pas etre couvert proprement.
                const cset = couleurs.normalize(Object.assign({}, demande, { couvre: !couleurs.estSerie(demande.cadran) || chiffres.possible() }));
                diag.source = String(eff.source || 'manuel');
                // Revenue au repos : un dernier envoi, pour ne laisser aucune trace de couleur.
                const vivait = pasVie > 0;
                const g = model.gauche || {}, enLive = !!(g.vueActive && g.live);
                arcsVie = getVie(t); rythmeVie(!!arcsVie && PLANS[plan].mode === 'shader', enLive && !!g.vue);
                if (arcsVie || vivait) battreVie();
                reconcilierBande(cset, model, diag.source, t);
                chiffres.reconcilier(t);
                droite.reconcilier(bcActif(), model.bcPage || null, bc.pageSig(model.bcPage), cset, t);
                // Cote gauche : hors service = aucune memoire ; efface pendant l'aide a la voie.
                fondG.reconcilier(!!g.fondActif, g.fond || null, g.fond ? String(g.fond.id) : '', cset, t);
                lueurG.reconcilier(!!g.fondActif, g.fond || null, g.fond ? String(g.fond.id) : '', cset, t);
                vueG.reconcilier(!!g.vueActive && !enLive, g.vue || null, JSON.stringify(g.vue || null), cset, t);
                vueL.reconcilier(enLive, g.vue || null, tout => JSON.stringify(tout ? g.vue : live.scene(g.vue)), cset, t);
                const mesure = cset.cadran === jauges.POUR;
                petites.reconcilier(mesure && !serre && !!model.jauges, cset, t); nombres.reconcilier(mesure && !serre && !!model.nombres, cset, t);
                const c = model.calage || null, cle = c ? c.etape + '|' + bande.cleGeometrie(cset) : '';
                traits.forEach((z, i) => z.reconcilier(!!c, c && calage.ETAPES[c.etape].montre.indexOf(i) >= 0 ? c : null, cle, cset, t));
            }
            battre();                       // tour complet, sans erreur : « je suis la »
            dernierTickOk = t; erreurs = 0;
        } catch (e) {
            erreurs++;
            const quoi = String(e && e.message || e).replace(/\d+/g, '#').slice(0, 80);
            if ((dits[quoi] = (dits[quoi] || 0) + 1) <= 3) log.warn('overlay : ' + (e && e.stack || e));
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
            stopper(timer); stopper(garde); if (timerAnim) stopper(timerAnim); if (timerVie) stopper(timerVie);
            try { toutCacher('arret'); lacherBande(); lacherPage(); client.close(); } catch (e) { /* fin de vie */ }
        },
        status() {
            const b = suivante || courante;
            return {
                shown: visibles.size > 0, visibles: visibles.size, ready: client.ready, connects: client.connects,
                mode: arret ? 'arret' : b ? b.mode : 'aucun', rendu: arret ? 'arret' : b ? b.nom : 'aucun',
                layers: b ? b.layers.length : 0,
                imageBytes: (b ? b.octets : 0) + zones.reduce((n, z) => n + z.octets(), 0),
                framesSent: diag.frames, lastFrameAgeMs: diag.dernierEnvoi ? now() - diag.dernierEnvoi : null,
                lastError: client.lastError, lastAlert: diag.lastAlert, hideReason: raison,
                hideCount: diag.hideCount, showCount: diag.showCount, watchdogTrips: diag.watchdogTrips,
                pendingBytes: client.pendingBytes(), colourSource: diag.source,
                // Vrai si tout ce qui est affiche s'efface seul quand ARCANA se fige.
                veille: !!b && b.mode === 'shader' && zones.every(z => z.veille()),
                targets: client.hello && client.hello.targets || null,
                backend: client.hello && client.hello.backend || null
            };
        },
        /* Clignotant : ne pas attendre le tour de boucle suivant. */
        reveiller: tick,
        _tick: tick
    };
}

module.exports = { startOverlay, VIVANT_MS, BATTEMENT_MS, FONDU_MS, OUVERTURE_MS, TICK_MS, WATCHDOG_MS, ACCEPT_MS, K_EFFET, K_IMAGE, BUDGET_IMAGE };
