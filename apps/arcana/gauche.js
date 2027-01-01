// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * gauche.js - cote gauche du compteur (0.9.0). Deux choix independants,
 * eteints par defaut :
 *  - fond : flou de la pochette, ou couleurs de la bande ;
 *  - vue  : vue live (live.js), route, trajet, souplesse, horloge ou couple.
 *
 * Tout reste AU-DESSUS de la vitesse numerique d'origine : a trois chiffres
 * elle s'etale vers la gauche. Ligne blanche, chiffres, panneau et halo rouge
 * d'origine ne sont jamais couverts. Des que la voiture affiche son aide a la
 * voie, tout le cote gauche s'efface.
 *
 * Route (0.14.0) : la voiture de devant est dessinee si la camera la mesure.
 * C'est un dessin, pas une alerte : aucune distance chiffree, aucun conseil.
 */
const draw = require('./draw');
const couleurs = require('./couleurs');
const unites = require('./unites');
const live = require('./live');
const { traduire } = require('./langue');
const { creerMasque, fondFlou } = require('./fond');

const CALQUE = { x: 200, y: 100, w: 556, h: 236 };          // fond
const VUE = { x: 322, y: 166, w: 208, h: 158 };             // element, bien plus petit : il bouge
const PLAGE = [[747, 107], [743, 123], [653, 141], [630, 153], [547, 267], [518, 327], [515, 353], [530, 427], [597, 580],
    [373, 583], [327, 560], [263, 473], [220, 393], [209, 343], [220, 293], [287, 227], [373, 170], [493, 133]];
/* Les memes mesures pour chaque compteur. Sur le 260 (deux photos redressees
 * d'une F40 de serie) la partie grise est plus etroite : l'element se decale. */
const ZONES = {
    m330: { calque: CALQUE, vue: VUE, plage: PLAGE, bord: [9, 17], bas: 326, dx: 0, dy: 0, lueur: { x: 236, y: 418, w: 372, h: 160 }, vitesse: { haut: 336, x0: 285, x1: 700, droite: 618, unite: 634 } },
    std260: { calque: { x: 150, y: 92, w: 520, h: 228 }, vue: { x: VUE.x - 38, y: VUE.y - 6, w: VUE.w, h: VUE.h }, bas: 316, dx: -38, dy: -6,
        plage: [[660, 98], [655, 105], [575, 119], [552, 127], [538, 137], [500, 200], [458, 266], [430, 305], [417, 330], [415, 350],
            [425, 400], [480, 535], [503, 592], [385, 594], [330, 594], [303, 586], [266, 552], [226, 497], [199, 448], [176, 404],
            [159, 364], [156, 336], [162, 304], [184, 268], [219, 229], [262, 192], [313, 159], [362, 136], [440, 119], [540, 106]],
        bord: [13, 29], lueur: { x: 206, y: 408, w: 310, h: 170 }, vitesse: { haut: 321, x0: 375, x1: 700, droite: 530, unite: 545 } }
};
/* La partie grise est la meme sur tous les compteurs de serie ; les vraies M en miles ont celle du 330. */
ZONES.std260.plage = ZONES.std260.plage.map(couleurs.surSerie);
Object.keys(couleurs.CADRANS).forEach(k => { if (!ZONES[k]) ZONES[k] = couleurs.estSerie(k) ? ZONES.std260 : ZONES.m330; });
const nomCadran = cset => (cset && ZONES[cset.cadran] ? cset.cadran : 'm330');
const zone = cset => ZONES[nomCadran(cset)];
const FONDS = [['non', 'Sans'], ['pochette', 'Pochette'], ['couleur', 'Ma couleur']];
const VUES = [['rien', 'Rien'], ['live', 'Vue live'], ['route', 'Route'], ['trajet', 'Trajet'], ['souplesse', 'Souplesse'], ['horloge', 'Horloge'], ['couple', 'Couple']];
const CADENCE = { live: 90, route: 200, couple: 200 };                // les autres : une fois par seconde
const CX = 426, CY = 245, R = 70;
const GRIS = '#aeb9c8', BLANC = '#ffffff';

const nombre = v => (typeof v === 'number' && isFinite(v) ? v : null);
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const absent = (drapeaux, bit) => typeof drapeaux === 'number' && ((drapeaux >> bit) & 1) === 1;

/* ---------- lignes de la route vues par la camera ---------- */
/* Une ligne : ecart lateral en metres (positif a gauche), cap en degres,
 * courbure en 1/m et sa variation. Une valeur marquee absente vaut 0, sauf
 * l'ecart : sans lui, pas de ligne. Une ligne douteuse n'est pas dessinee. */
function ligne(b, props) {
    if (!b || typeof b !== 'object' || b.statusMeasurement === 255 || b.statusMeasurement === 'SIGNAL_UNFILLED') return null;
    if ([2, 255, 'LANE_BOUNDARY_MODEL_NOT_AVAILABLE'].indexOf(b.modelQualifier) >= 0) return null;
    const p = b.pointSegment1 || {}, base = b.baseSegment1 || {}, s = b.parametersSegment1 || {};
    const lu = (v, drapeaux, bit) => (absent(drapeaux, bit) ? null : nombre(v));
    const y = lu(p.y, p.commonPoint2DInvalidFlags, 1), sur = lu(b.existenceProbability, b.laneBoundaryInvalidFlags, 0);
    if (y === null || Math.abs(y) > 6 || (sur !== null && sur < 0.5)) return null;
    const cap = lu(base.angle, base.commonClothoidBaseInvalidFlags, 0), c = lu(base.curvature, base.commonClothoidBaseInvalidFlags, 1);
    const k = lu(s.curvatureChange, s.commonClothoidParametersInvalidFlags, 0), l = lu(s.validLength, s.commonClothoidParametersInvalidFlags, 1);
    if (Math.abs(cap || 0) > 12 || Math.abs(c || 0) > 0.03 || Math.abs(k || 0) > 0.002 || (l !== null && l < 3)) return null;
    const type = props && props.typeInfo ? props.typeInfo.type : '';
    return { y, a: (cap || 0) * Math.PI / 180, c: cap === null ? 0 : c || 0, k: cap === null ? 0 : k || 0,
        l: borne(l === null ? 25 : l, 8, 60), tirets: /DASHED|DOTTED/.test(String(type)) || type === 1 || type === 3 };
}
function decodeVoie(v) {
    const h = v && Array.isArray(v.laneBoundaryFront) ? v : v && typeof v === 'object' ? Object.keys(v).map(k => v[k]).find(x => x && Array.isArray(x.laneBoundaryFront)) : null;
    if (!h) return null;
    const p = Array.isArray(h.laneBoundaryPropertiesFront) ? h.laneBoundaryPropertiesFront : [];
    return { g: ligne(h.laneBoundaryFront[0], p[0]), d: ligne(h.laneBoundaryFront[1], p[1]) };
}

/* ---------- voiture de devant, mesuree par la voiture ---------- */
/* Deux champs du meme service : GapVehicleDrivingAhead (metres entiers) et
 * DataFrontVehicle (1/16 m, plus fin). undefined = champ sans rapport,
 * null = la voiture dit qu'il n'y a personne, sinon la distance en metres. */
const dedans = (v, champ) => (!v || typeof v !== 'object' ? null : v[champ] !== undefined ? v : Object.keys(v).map(k => v[k]).find(x => x && typeof x === 'object' && x[champ] !== undefined) || null);
const brut = v => (v && typeof v === 'object' ? (v.value !== undefined ? v.value : v.name) : v);
function decodeDevant(v) {
    const h = dedans(v, 'gapVehicleDrivingAhead');
    if (!h) return undefined;
    const e = brut(h.statusMeasurementVehicleDrivingAhead), m = nombre(brut(h.gapVehicleDrivingAhead));
    const mesure = typeof e === 'number' ? e >= 1 && e <= 4 : /GEMESSEN|PRAEDIZIERT/.test(String(e)) && !/KEIN|NICHT/.test(String(e));
    return mesure && m !== null && m > 0 && m < 250 ? m : null;
}
function decodeDevantFin(v) {
    const h = dedans(v, 'frontVehicleGapX');
    if (!h) return undefined;
    const q = brut(h.qualifierEventDataFunctionFrontVehicle), id = nombre(brut(h.frontVehicleObjectID)), x = nombre(brut(h.frontVehicleGapX));
    if (q === 2 || q === 15 || /NOT_AVAILABLE|UNBEFUELLT|INVALID|UNFILLED/.test(String(q)) || (id !== null && id >= 250)) return null;
    return x !== null && x > 0 && x < 4090 ? x / 16 : null;
}

/* Aide a la voie affichee par la voiture : true, false, ou null si inconnu. */
function decodeAide(v) {
    const h = v && v.steeringWheelDisplay !== undefined ? v : v && typeof v === 'object' ? Object.keys(v).map(k => v[k]).find(x => x && x.steeringWheelDisplay !== undefined) : null;
    if (!h) return null;
    const e = h.steeringWheelDisplay, nom = String(e && typeof e === 'object' ? (e.name !== undefined ? e.name : e.value) : e);
    // Etat inconnu (nombre brut) : on suppose affichee, le cote gauche s'efface.
    return !/^(NO_DISPLAY|NOT_DISPLAY|DISPLAY_OFF|OFF|NO_.*|SIGNAL_UNFILLED|INVALID|0|15|255)$/.test(nom);
}
/* Couple au vilebrequin : brut x 0,5 - 1023,5 Nm ; frein moteur = 0. */
function decodeCouple(v) {
    const n = nombre(v && typeof v === 'object' ? v.actualValueTorqueCrankshaft : v);
    return n === null || n < 0 || n >= 4095 ? null : Math.max(0, n * 0.5 - 1023.5);
}
/* L'horloge interne de l'ordinateur de bord est en UTC. Le compteur, lui, dit l'heure qu'il
 * affiche (statusShowTimeDate) : la difference donne le fuseau et l'heure d'ete, partout
 * dans le monde (methode de carclock.js, idrive7-apps, MIT). Etat impair : une heure est
 * affichee ; 15 : champ non rempli. A moins de deux minutes d'un quart d'heure rond, c'est
 * ce quart d'heure, car le message a pu attendre. Plus loin, l'heure BMW a ete reglee a la
 * main : on la suit. -> secondes a ajouter a l'heure UTC, ou null. */
const JOUR = 86400;
function decodeHeure(v, t) {
    const h = !v || typeof v !== 'object' ? null : v.displayHour !== undefined ? v : Object.keys(v).map(k => v[k]).find(x => x && typeof x === 'object' && x.displayHour !== undefined);
    if (!h) return null;
    const etat = nombre(h.statusDisplayClockTimeDate), hh = nombre(h.displayHour), mm = nombre(h.displayMinute), ss = nombre(h.displaySecond);
    if (etat === null || etat === 15 || etat % 2 !== 1 || hh === null || hh < 0 || hh > 23 || mm === null || mm < 0 || mm > 59) return null;
    const brut = (((hh * 60 + mm) * 60 + (ss !== null && ss >= 0 && ss < 60 ? ss : 0) - Math.floor(t / 1000)) % JOUR + JOUR) % JOUR;
    const quart = Math.round(brut / 900) * 900, s = (Math.abs(brut - quart) <= 120 ? quart : brut) % JOUR;
    return s > 14 * 3600 ? s - JOUR : s;
}
/* Fuseau choisi dans la voiture -> minutes. Seule l'Europe est traitee : ailleurs, on attend l'heure du compteur. */
function decodeFuseau(v) {
    const z = v && nombre(v.statusTimeZonesId);
    if (z === null || z === undefined || z < 36 || z > 52) return null;
    return (z < 39 ? 0 : z < 43 ? 60 : 120) + (v.offsetWintertimeSummertimeUTC === 1 ? 60 : 0);
}

/* ---------- mesures dans le temps ---------- */
const AIDE_MS = 3000;          // l'aide disparue, on attend un peu avant de revenir
const NOUVEAU_MS = 20 * 60000; // arret plus long : nouveau trajet
const DEVANT_MS = 1500;        // sans nouvelle mesure, la voiture de devant disparait
const VOIE = 3.5;              // largeur d'une voie en metres, tant que la camera ne l'a pas mesuree
const VUE_MS = 600, PERDUE_MS = 1500, TROU_MS = 250, TYPE_MS = 700;   // lignes : voir creerGauche
const DEVANT_MAX = 80;         // plus loin, elle serait trop petite pour etre lue
/* ecartVu : l'ecart d'heure appris la derniere fois, pour etre juste des le demarrage. */
function creerGauche(ecartVu) {
    let voie = null, voieAt = -1e12, recues = 0, aide = null, aideAt = -1e12, couple = null, coupleAt = -1e12, fuseau = null, echelle = 250;
    let avant = null, metres = 0, debut = null, dernier = null, brusque = 0, mesure = 0;
    /* Les deux lignes de la route restent toujours dessinees, en gris. Une ligne s'eclaire quand la
     * camera la voit sans interruption depuis VUE_MS, et s'eteint en douceur apres PERDUE_MS sans elle.
     * Un oubli d'un instant ne change donc rien au dessin (0.24.2). */
    const droite = c => ({ y: c * VOIE / 2, a: 0, c: 0, k: 0, l: 60, tirets: false });
    const lignes = { g: { q: droite(1), f: 0, depuis: null, vueA: -1e12, type: 0 }, d: { q: droite(-1), f: 0, depuis: null, vueA: -1e12, type: 0 } };
    let largeur = VOIE, lignesAt = null;
    function suivreLignes(t) {
        const dt = lignesAt === null ? 0 : borne(t - lignesAt, 0, 1000), n = voie && t - voieAt < 1000 ? voie : { g: null, d: null }; lignesAt = t;
        const vers = (x, y, tau) => x + (y - x) * (1 - Math.exp(-dt / tau));
        if (n.g && n.d) largeur = vers(largeur, borne(n.g.y - n.d.y, 2.4, 4.6), 800);
        for (const k of ['g', 'd']) {
            const L = lignes[k], ici = n[k], autre = n[k === 'g' ? 'd' : 'g'], c = k === 'g' ? 1 : -1;
            const premiere = L.vueA < 0; if (ici) { if (L.depuis === null) L.depuis = t; L.vueA = t; } else if (t - L.vueA > TROU_MS) L.depuis = null;
            // Pas vue : elle suit sa voisine, a la largeur de la voie ; sans voisine, tout droit apres un moment.
            const but = ici || (autre ? Object.assign({}, autre, { y: autre.y + c * largeur, l: 60 }) : t - Math.max(lignes.g.vueA, lignes.d.vueA) > PERDUE_MS ? droite(c) : null);
            if (but) {
                const neuve = ici && (premiere || L.f === 0 && Math.abs(L.q.y - but.y) > 1.2);      // premiere fois, changement de voie : pas de glissade
                for (const m of ['y', 'a', 'c', 'k', 'l']) L.q[m] = neuve ? but[m] : vers(L.q[m], but[m], m === 'y' ? 250 : 450);
            }
            // Continue ou pointilles : seulement si la camera le dit avec insistance.
            if (ici) { L.type = borne(L.type + (ici.tirets ? dt : -dt), -TYPE_MS, TYPE_MS); if (Math.abs(L.type) === TYPE_MS) L.q.tirets = L.type > 0; }
            const allumee = L.depuis !== null && t - L.depuis >= VUE_MS || L.f > 0 && t - L.vueA < PERDUE_MS && L.vise;
            L.vise = allumee;
            L.f = allumee ? Math.min(1, L.f + dt / 400) : Math.max(0, L.f - dt / 900);
        }
    }
    /* Vue live : le chemin parcouru fait defiler les pointilles. La vitesse n'arrive que deux ou quatre
     * fois par seconde : elle est lissee. Sans vitesse, la route s'arrete. */
    let vite = null, viteLisse = 0, jourVu = null, jour = 0.5, chemin = 0, cheminAt = null;
    function avancer(t) {
        const dt = cheminAt === null ? 0 : borne(t - cheminAt, 0, 500); cheminAt = t;
        viteLisse += ((vite === null ? 0 : vite) - viteLisse) * (1 - Math.exp(-dt / 350));
        if (viteLisse < 0.3) viteLisse = 0;
        // Du jour a la nuit en deux secondes environ : un pont ou un tunnel ne fait pas d'eclair.
        if (jourVu !== null) jour = borne(jour + borne(jourVu - jour, -dt / 2000, dt / 2000), 0, 1);
        chemin = (chemin + viteLisse / 3.6 * dt / 1000) % live.PERIODE;
        return chemin;
    }
    let devant = null, devantAt = -1e12, finAt = -1e12, devantRecus = 0, ecart = null;
    const garde = nombre(ecartVu) !== null && Math.abs(ecartVu) <= 14 * 3600 ? ecartVu : null;
    // Ce que le compteur affiche, sinon le fuseau, sinon l'ecart de la derniere fois. Rien : pas d'heure.
    const decalage = () => (ecart !== null ? ecart : fuseau !== null ? fuseau * 60 : garde);
    const utc = s => { const a = Math.round(Math.abs(s) / 60), m = a % 60; return 'UTC' + (s < 0 ? '-' : '+') + Math.floor(a / 60) + (m ? ':' + ('0' + m).slice(-2) : ''); };
    function placer(m, t) {
        // Une autre voiture (saut) est placee aussitot, sinon le mouvement est adouci.
        devant = m === null ? null : devant === null || t - devantAt > DEVANT_MS || Math.abs(m - devant) > 8 ? m : devant + (m - devant) * 0.4;
        devantAt = t;
    }
    return {
        voie(v, t) {
            const n = decodeVoie(v); recues++;
            if (!n) return;
            voie = n; voieAt = t;
            suivreLignes(t);
        },
        devant(v, t) { const m = decodeDevant(v); if (m === undefined) return; devantRecus++; if (t - finAt > 900) placer(m, t); },
        devantFin(v, t) { const m = decodeDevantFin(v); if (m === undefined) return; devantRecus++; if (m !== null) finAt = t; if (m !== null || t - finAt < 900) placer(m, t); },
        aide(v, t) { const n = decodeAide(v); if (n === null) return; if (n || aide) aideAt = t; aide = n; },
        couple(v, t) { const n = decodeCouple(v); if (n !== null) { couple = n; coupleAt = t; while (n > echelle) echelle += 50; } },
        nuit(n) { if (n === null) return; if (jourVu === null) jour = n ? 0 : 1; jourVu = n ? 0 : 1; },
        fuseau(v) { fuseau = decodeFuseau(v); },
        // Moins d'une minute de difference : le meme ecart, le message a juste attendu.
        heure(v, t) { const s = decodeHeure(v, t); if (s !== null && (ecart === null || Math.abs(s - ecart) >= 60)) ecart = s; },
        // L'heure de la voiture a ete corrigee : on revient au fuseau, ou a l'ecart de la derniere fois.
        oublierHeure() { ecart = null; },
        decalage,
        zoneHoraire: () => (decalage() === null ? 'UTC ?' : utc(decalage())),
        /* Toutes les 250 ms. Un trou de mesure (> 2 s) n'est jamais comble. */
        suivre(m, t) {
            const kmh = m.speedKmh, dt = avant === null ? 0 : t - avant;
            avant = t; vite = nombre(kmh);
            if (kmh === null || kmh === undefined) return;
            const roule = kmh > 1;
            if (roule && (debut === null || (dernier !== null && t - dernier > NOUVEAU_MS))) { debut = t; metres = 0; mesure = 0; brusque = 0; }
            if (roule || m.rpm > 300) dernier = t;
            if (!roule || dt <= 0 || dt > 2000) return;
            metres += kmh / 3.6 * dt / 1000;
            const g = m.gforce && m.gforce.total;
            if (g === null || g === undefined) return;
            // Moyenne glissante d'environ deux minutes : 0,12 g et moins = souple, 0,45 g = brusque.
            const k = Math.min(1, dt / Math.min(120000, mesure + dt));
            brusque += (borne((g - 0.12) / 0.33, 0, 1) - brusque) * k; mesure += dt;
        },
        masque: t => aide === true || t - aideAt < AIDE_MS,
        donnees(id, t, langue, u) {
            const d = { id, langue: langue || 'fr', u: u || unites.METRIQUE }, r1 = x => Math.round(x * 10) / 10;
            if (id === 'route' || id === 'live') {
                if (recues) suivreLignes(t);
                const tr = L => { const l = L.q; return { y: Math.round(l.y * 50) / 50, a: Math.round(l.a * 500) / 500, c: Math.round(l.c * 1e4) / 1e4, k: Math.round(l.k * 1e5) / 1e5, l: Math.round(l.l), tirets: l.tirets, f: Math.round(L.f * 10) / 10 }; };
                d.g = recues ? tr(lignes.g) : null; d.d = recues ? tr(lignes.d) : null;
                d.devant = devant !== null && t - devantAt < DEVANT_MS && devant <= DEVANT_MAX ? (devant < 20 ? Math.round(devant * 4) / 4 : Math.round(devant)) : null;
                if (id === 'live') { d.phase = Math.round(avancer(t) * 100) / 100; d.jour = Math.round(jour * 100) / 100; }
            } else if (id === 'trajet') {
                const ms = debut === null ? null : dernier - debut;
                d.min = ms === null ? null : Math.floor(ms / 60000);
                // Distance et moyenne deja dans l'unite de la voiture.
                d.km = ms === null ? null : r1(unites.longueur(metres / 1000, d.u));
                d.moyenne = ms === null || ms < 60000 ? null : Math.round(unites.longueur(metres / (ms / 1000) * 3.6, d.u));
            } else if (id === 'souplesse') d.note = mesure < 20000 ? null : Math.round(100 * (1 - brusque));
            else if (id === 'horloge') {
                const e = decalage();
                d.s = e === null ? null : ((Math.floor(t / 1000) + e) % JOUR + JOUR) % 43200;
            } else if (id === 'couple') { d.nm = couple !== null && t - coupleAt < 2000 ? unites.couple(couple, d.u) : null; d.max = unites.couple(echelle, d.u); }
            return d;
        },
        nm: t => (couple !== null && t - coupleAt < 5000 ? Math.round(couple) + ' Nm' : ''),
        texteAide: () => (aide === null ? 'jamais' : aide ? 'affichée' : 'cachée'),
        texteRoute(t) { return this.etat(t).split(', aide')[0]; },
        etat(t) {
            const l = t - voieAt < 1000 && voie ? (voie.g ? 'G' : '-') + (voie.d ? 'D' : '-') : recues ? 'perdues' : 'jamais';
            const v = t - devantAt < DEVANT_MS ? (devant === null ? 'personne' : Math.round(devant) + ' m') : devantRecus ? 'perdue' : 'jamais';
            return 'lignes ' + l + ', devant ' + v + ', aide ' + (aide === null ? 'jamais' : aide ? 'affichée' : 'cachée') + (couple === null ? '' : ', ' + Math.round(couple) + ' Nm');
        }
    };
}

/* ---------- dessin ---------- */
const pt = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };
function trait(o, r0, d0, r1, d1, w, c) { const a = pt(r0, d0), b = pt(r1, d1); o.line(a[0], a[1], b[0], b[1], w, c); }
function anneau(o, lut, a0, a1, part) {
    o.arc(CX, CY, R - 4, R - 1.5, a0, a1, draw.alpha(BLANC, 0.2));
    if (!(part > 0)) return;
    const n = Math.max(1, Math.round(part * 36)), fin = (a1 - a0) * part;
    for (let i = 0; i < n; i++) o.arc(CX, CY, R - 7, R, a0 + fin * i / n, a0 + fin * (i + 1) / n + (i < n - 1 ? 0.6 : 0), couleurs.lutHex(lut, (i + 0.5) / n * part));
}
/* L'arriere d'une voiture, en formes simples : x au milieu, y au sol, l en largeur. Sombre, avec
 * un filet clair : elle se lit sans attirer l'oeil avant la route. */
function dessinAuto(o, x, y, l) {
    const P = pts => pts.map(q => [x + q[0] * l, y + q[1] * l]), forme = (c, ...pts) => o.poly(P(pts), c);
    const filet = (c, w, ...pts) => { const q = P(pts); for (let i = 1; i < q.length; i++) o.line(q[i - 1][0], q[i - 1][1], q[i][0], q[i][1], w, c); };
    // Quatre points par forme : le moteur de l'ecran central les remplit d'un seul trait, sans couture.
    forme('#000000b8', [-0.56, -0.05], [0.56, -0.05], [0.5, 0.05], [-0.5, 0.05]);                                  // ombre
    for (const c of [-1, 1]) forme('#0b0d11', [c * 0.355 - 0.085, -0.2], [c * 0.355 + 0.085, -0.2], [c * 0.355 + 0.085, 0.01], [c * 0.355 - 0.085, 0.01]);   // roues
    forme('#4a525e', [-0.33, -0.75], [0.33, -0.75], [0.46, -0.44], [-0.46, -0.44]);                                // toit
    forme('#12161c', [-0.28, -0.7], [0.28, -0.7], [0.37, -0.47], [-0.37, -0.47]);                                  // lunette
    forme('#4a525e', [-0.46, -0.47], [0.46, -0.47], [0.5, -0.4], [-0.5, -0.4]);                                    // caisse
    forme('#3d444f', [-0.5, -0.41], [0.5, -0.41], [0.5, -0.19], [-0.5, -0.19]);
    forme('#262b33', [-0.5, -0.2], [0.5, -0.2], [0.45, -0.08], [-0.45, -0.08]);                                    // bas de caisse
    const w = Math.max(1, l * 0.022);
    filet('#c3cbd6', w, [-0.5, -0.19], [-0.5, -0.4], [-0.46, -0.45], [-0.33, -0.75], [0.33, -0.75], [0.46, -0.45], [0.5, -0.4], [0.5, -0.19]);
    // Feux gris : ARCANA ne sait pas si elle freine, rien ne doit le laisser croire.
    for (const c of [-1, 1]) forme('#8b95a3', [c * 0.46, -0.37], [c * 0.24, -0.345], [c * 0.24, -0.295], [c * 0.46, -0.285]);
}
const DEMI_TRAIT = 0.075, TIRET = 3, PERIODE = 6;      // en metres : demi-largeur d'une ligne, un tiret, un tiret et son vide
const HORIZON = 176, RECUL = 6, HAUT = 1440, LARGE = 405, PRES = 4, LOIN = 60;      // la perspective
const ecartA = (l, z) => l.y + l.a * z + l.c * z * z / 2 + l.k * z * z * z / 6;
const force = l => (l.f === undefined ? 1 : l.f);
const pale = z => Math.pow(borne(1 - (z - PRES) / (LOIN - PRES), 0, 1), 1.5);       // de 1 pres de soi a 0 a l'horizon
const lueurA = e => 0.62 * Math.exp(-Math.pow(Math.max(0, e) / 0.42, 1.15));        // e : metres depuis la ligne, vers le milieu
const LUEUR_M = 1.8, LUEURS = Array.from({ length: LUEUR_M * 100 + 1 }, (_, i) => lueurA(i / 100) * (1 - Math.pow(i / (LUEUR_M * 100), 3)));      // par centimetre, jusqu'a zero
/* La route au compteur, pixel par pixel : lignes et lueur parfaitement lisses. Chaque rangee de
 * pixels est une distance devant la voiture. */
function pixelsRoute(d, lut) {
    const W = VUE.w, H = VUE.h, out = Buffer.alloc(W * H * 4), aZ = y => HAUT / (y - HORIZON) - RECUL, aX = (l, z) => CX - ecartA(l, z) * LARGE / (z + RECUL);
    const cotes = [[d.g, 1], [d.d, -1]].filter(q => q[0]), gris = [1, 3, 5].map(i => parseInt(GRIS.slice(i, i + 2), 16));
    for (let j = 0; j < H; j++) {
        const y = VUE.y + j + 0.5;
        if (y <= HORIZON + 1) continue;
        const z = aZ(y), loin = aZ(Math.max(HORIZON + 0.6, y - 0.5)), pres = aZ(y + 0.5);
        if (z < PRES || z > LOIN) continue;
        const s = LARGE / (z + RECUL), p = pale(z), t = lut[Math.round(borne((z - PRES) / (LOIN - PRES), 0, 1) * 190)], bas = borne((HORIZON + HAUT / (PRES + RECUL) - y) / 14, 0, 1);
        const L = cotes.map(([l, sens]) => {
            const x = aX(l, z), pente = aX(l, loin) - aX(l, pres), cos = 1 / Math.sqrt(1 + pente * pente);
            let plein = z <= l.l ? 1 : 0;
            if (plein && l.tirets) {
                plein = 0;
                for (let k = Math.floor((pres - PRES) / PERIODE); PRES + k * PERIODE < loin; k++) plein += Math.max(0, Math.min(loin, PRES + k * PERIODE + TIRET) - Math.max(pres, PRES + k * PERIODE));
                plein = Math.min(1, plein / (loin - pres));
            }
            return { x, sens, cos, f: force(l), demi: Math.max(0.6, DEMI_TRAIT * s * cos), plein };
        });
        // Rien a calculer loin des lignes : la lueur s'arrete a LUEUR_M metres.
        const gauche = Math.min(...L.map(q => q.sens > 0 ? q.x - q.demi / q.cos : q.x - LUEUR_M * s)), droite = Math.max(...L.map(q => q.sens > 0 ? q.x + LUEUR_M * s : q.x + q.demi / q.cos));
        const i0 = Math.max(0, Math.floor(gauche - VUE.x) - 1), i1 = Math.min(W, Math.ceil(droite - VUE.x) + 1), kb = 0.3 + 0.7 * p, kd = 0.42 * (0.35 + 0.65 * p);
        for (let i = i0; i < i1; i++) {
            const x = VUE.x + i + 0.5;
            let vide = 1, blanc = 0, decor = 0;
            for (let m = 0; m < L.length; m++) {
                const q = L[m], dx = x - q.x, couvre = Math.min(1, q.demi - Math.abs(dx) * q.cos + 0.5), e = dx * q.sens / s;
                if (q.f > 0 && e > -DEMI_TRAIT && e < LUEUR_M) vide *= 1 - LUEURS[e > 0 ? (e * 100) | 0 : 0] * q.f * p;
                if (couvre > 0) { blanc = Math.max(blanc, couvre * q.f * q.plein * kb); decor = Math.max(decor, couvre * (1 - q.f) * kd); }
            }
            const lu = (1 - vide) * (1 - decor), a0 = decor + lu, a = blanc + a0 * (1 - blanc);
            if (a < 0.004) continue;
            const n = (j * W + i) * 4, cote = Math.min(i, W - 1 - i), r = (1 - blanc) / a, w = 255 * blanc / a;
            out[n] = w + (gris[0] * decor + t[0] * lu) * r + 0.5; out[n + 1] = w + (gris[1] * decor + t[1] * lu) * r + 0.5; out[n + 2] = w + (gris[2] * decor + t[2] * lu) * r + 0.5;
            out[n + 3] = 255 * a * bas * (cote < 10 ? cote / 10 : 1) + 0.5;
        }
    }
    return out;
}
/* La meme route en formes simples, pour l'apercu de l'ecran central. */
function formesRoute(o, d, lut) {
    const point = (y, z) => [CX - y * LARGE / (z + RECUL), HORIZON + HAUT / (z + RECUL)];
    const tenu = p => p[0] > VUE.x + 3 && p[0] < VUE.x + VUE.w - 3 && p[1] < VUE.y + VUE.h - 3;
    // Des tranches egales a l'ecran, pas sur la route : le loin reste lisse, le pres aussi.
    const N = 20, u0 = 1 / (PRES + RECUL), u1 = 1 / (LOIN + RECUL), zi = i => 1 / (u0 + (u1 - u0) * i / N) - RECUL;
    for (const [l, vers] of [[d.g, -1], [d.d, 1]]) if (l) {
        const f = force(l), trait = (a, b, c) => { const A = point(ecartA(l, a), a), B = point(ecartA(l, b), b); if (tenu(A) && tenu(B)) o.line(A[0], A[1], B[0], B[1], Math.max(1.2, 2 * DEMI_TRAIT * LARGE / ((a + b) / 2 + RECUL)), c); };
        for (let i = 0; i < N; i++) {
            const za = zi(i), zb = zi(i + 1), p = pale((za + zb) / 2);
            if (f > 0) for (const [e0, e1] of [[0, 0.2], [0.2, 0.45], [0.45, 0.8], [0.8, 1.2]]) {
                const q = [[e0, za], [e1, za], [e1, zb], [e0, zb]].map(([e, z]) => point(ecartA(l, z) + vers * e, z));
                if (q.every(tenu)) o.poly(q, draw.alpha(couleurs.lutHex(lut, 0.75 * i / N), lueurA((e0 + e1) / 2) * f * p));
            }
            if (f < 1) trait(za, zb, draw.alpha(GRIS, 0.42 * (1 - f) * (0.35 + 0.65 * p)));
        }
        if (f <= 0) continue;
        if (l.tirets) for (let a = PRES; a < l.l; a += PERIODE) trait(a, Math.min(l.l, a + TIRET), draw.alpha(BLANC, f * (0.3 + 0.7 * pale(a))));
        else for (let i = 0; i < N && zi(i + 1) <= l.l; i++) trait(zi(i), zi(i + 1), draw.alpha(BLANC, f * (0.3 + 0.7 * pale(zi(i)))));
    }
}
function dessinRoute(o, d, lut, mot, pixels) {
    const auto = typeof d.devant === 'number';
    if (!d.g && !d.d && !auto) { mot('aucune ligne en vue', CX, CY + 27, 24, 200); return; }
    if (d.g || d.d) { if (pixels) o.fond(VUE, pixelsRoute(d, lut)); else formesRoute(o, d, lut); }
    if (!auto) return;
    // Au milieu de la voie vue ; sans lignes (elles sont cachees dans un bouchon), droit devant.
    const zv = Math.max(d.devant, 5.5), milieu = d.g && d.d ? (ecartA(d.g, Math.min(zv, d.g.l)) + ecartA(d.d, Math.min(zv, d.d.l))) / 2 : 0;
    const x = CX - milieu * LARGE / (zv + RECUL), l = Math.max(17, 1.85 * LARGE / (zv + RECUL));
    dessinAuto(o, borne(x, VUE.x + 6 + l / 2, VUE.x + VUE.w - 6 - l / 2), HORIZON + HAUT / (zv + RECUL), l);
}
/* pixels : au compteur, la route est une image lisse. Sinon, des formes que l'ecran central sait agrandir. */
function vueOps(d, cset, pixels) {
    if (!d) return [];
    const o = draw.ops(), brut = o.text, lut = couleurs.makeLUT(couleurs.stopsFor(cset || {})), u = d.u || unites.METRIQUE;
    if (d.langue && d.langue !== 'fr') o.text = (s, x, y, t, c, opt) => brut(traduire(s, d.langue), x, y, t, c, opt);
    // Un mot traduit peut etre plus long : il retrecit un peu plutot que de toucher son voisin.
    const mot = (s, x, y, t, large) => { s = traduire(s, d.langue || 'fr'); while (t > 12 && draw.largeur(s, t) > large) t--; brut(s, x, y, t, GRIS, { align: 'center' }); };
    const centre = { align: 'center' }, gras = { align: 'center', font: 'bold' };
    if (d.id === 'live') {
        if (pixels) o.fond(VUE, pixels === 'autos' ? live.pixelsAutos(live.scene(d, lut)) : live.pixels(d, lut));
        else live.formes(o, d, lut, (c, a) => draw.alpha('#' + c.slice(0, 3).map(v => ('0' + Math.round(borne(v, 0, 255)).toString(16)).slice(-2)).join(''), a));
    } else if (d.id === 'route') dessinRoute(o, d, lut, mot, pixels);
    else if (d.id === 'trajet') {
        const t = d.min === null ? '--' : d.min < 60 ? d.min + ' min' : Math.floor(d.min / 60) + ' h ' + ('0' + d.min % 60).slice(-2);
        o.text(t, CX, 222, 42, BLANC, gras);
        for (let i = 0; i < 24; i++) o.rect(CX - 84 + i * 7, 240, 7, 2, couleurs.lutHex(lut, (i + 0.5) / 24));
        o.text((d.km === null ? '--' : d.km < 100 ? d.km.toFixed(1).replace('.', d.langue === 'en' ? '.' : ',') : Math.round(d.km)) + ' ' + u.distance, CX - 50, 274, 25, BLANC, centre);
        o.text((d.moyenne === null ? '--' : d.moyenne) + ' ' + unites.nomVitesse(u), CX + 50, 274, 25, BLANC, centre);
        mot('distance', CX - 50, 300, 22, 94);
        mot('moyenne', CX + 50, 300, 22, 94);
    } else if (d.id === 'souplesse') {
        anneau(o, lut, 0, 360, d.note === null ? 0 : d.note / 100);
        o.text(d.note === null ? '--' : String(d.note), CX, CY + 12, 48, BLANC, gras);
        mot('souplesse', CX, CY + 39, 22, 88);
    } else if (d.id === 'horloge') {
        for (let i = 0; i < 12; i++) trait(o, i % 3 ? R - 6 : R - 11, i * 30, R, i * 30, i % 3 ? 1.6 : 2.8, draw.alpha(BLANC, i % 3 ? 0.6 : 1));
        // Heure inconnue : le cadran sans aiguilles, jamais une heure fausse.
        if (d.s === null || d.s === undefined) o.text('--', CX, CY + 12, 46, BLANC, gras);
        else {
            trait(o, -10, d.s / 120, 38, d.s / 120, 5, BLANC);
            trait(o, -10, d.s / 10, 56, d.s / 10, 3.2, BLANC);
            const ton = couleurs.lutHex(lut, 0.5);
            trait(o, -15, d.s * 6, 62, d.s * 6, 1.8, ton);
            o.circle(CX, CY, 4.5, ton);
        }
    } else if (d.id === 'couple') {
        anneau(o, lut, -130, 130, d.nm === null ? 0 : borne(d.nm / d.max, 0, 1));
        o.text(d.nm === null ? '--' : String(d.nm), CX, CY + 12, 46, BLANC, gras);
        o.text(unites.nomCouple(u), CX, CY + 41, 24, GRIS, centre);
    }
    const z = zone(cset);
    if (z.dx || z.dy) for (const p of o.list) {
        if (p.pts) p.pts = p.pts.map(a => [a[0] + z.dx, a[1] + z.dy]);
        if (p.x !== undefined) { p.x += z.dx; p.y += z.dy; }
        if (p.x1 !== undefined) { p.x1 += z.dx; p.x2 += z.dx; p.y1 += z.dy; p.y2 += z.dy; }
    }
    return o.list;
}

/* ---------- fond ---------- */
let masque = null;
function masqueFond(cadran) {
    const z = ZONES[cadran];
    if (masque && masque.cadran === cadran) return masque;
    masque = creerMasque({ rect: z.calque, plage: z.plage, chiffres: couleurs.CADRANS[cadran].chiffres.filter(c => c[0] < 800), exterieur: z.bord,
        // Fondu vers le bas : la vitesse d'origine commence juste dessous.
        attenue: (x, y) => borne((z.bas - y) / 80, 0, 1), ombre: (x, y) => borne(1.15 - Math.hypot((x - z.dx - CX) / 170, (y - z.dy - CY) / 120), 0, 0.55) });
    masque.cadran = cadran;
    return masque;
}
/* Image carree dont le flou sert de fond : la pochette, ou la palette de la bande. */
function sourceCouleur(cset) {
    const n = 12, lut = couleurs.makeLUT(couleurs.stopsFor(cset)), rgba = Buffer.alloc(n * n * 4, 255);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const c = lut[Math.round(255 * borne(0.55 + 0.45 * (1 - y / (n - 1)) - 0.25 * (1 - x / (n - 1)), 0, 1))], i = (y * n + x) * 4;
        rgba[i] = c[0]; rgba[i + 1] = c[1]; rgba[i + 2] = c[2];
    }
    return { id: 'c' + couleurs.cleCouleurs(cset), n, rgba };
}
/* Sous la vitesse (0.15.0) : la meme couleur, en lueur. BMW peut y montrer des
 * symboles : elle reste donc tres transparente (38 % au plus), et s'arrete avant
 * les chiffres du bas, le halo rouge et le panneau de limitation. */
const LUEUR_ALPHA = 97;
let masqueBas = null, cacheBas = { id: null };
function lueurGauche(img, cset) {
    const cadran = nomCadran(cset), z = ZONES[cadran], r = z.lueur;
    if (!masqueBas || masqueBas.cadran !== cadran) {
        masqueBas = creerMasque({ rect: r, plage: z.plage, chiffres: couleurs.CADRANS[cadran].chiffres.filter(c => c[0] < 800), exterieur: z.bord,
            attenue: (x, y) => Math.min(borne((y - r.y) / 34, 0, 1), borne((r.y + r.h - 10 - y) / 70, 0, 1)), ombre: () => 0 });
        masqueBas.cadran = cadran;
    }
    if (cacheBas.id !== img.id || cacheBas.cadran !== cadran) cacheBas = { id: img.id, cadran, rgba: fondFlou(img, r, masqueBas, true, { lum: 1, alpha: LUEUR_ALPHA }) };
    return cacheBas.rgba;
}
let cache = { id: null, rgba: null };
function fondGauche(img, cset) {
    const cadran = nomCadran(cset);
    if (cache.id !== img.id || cache.cadran !== cadran) cache = { id: img.id, cadran, rgba: fondFlou(img, ZONES[cadran].calque, masqueFond(cadran), true) };
    return cache.rgba;
}

/* Valeurs d'exemple, pour l'apercu de l'ecran central seulement. */
const EXEMPLES = {
    live: { id: 'live', g: { y: 1.8, a: 0, c: -0.0028, k: 0, l: 60, tirets: true, f: 1 }, d: { y: -1.7, a: 0, c: -0.0028, k: 0, l: 60, tirets: false, f: 1 }, devant: 16, phase: 0 },
    route: { id: 'route', g: { y: 1.8, a: 0, c: -0.0028, k: 0, l: 60, tirets: false }, d: { y: -1.7, a: 0, c: -0.0028, k: 0, l: 60, tirets: true }, devant: 14 },
    trajet: { id: 'trajet', min: 24, km: 18.4, moyenne: 46 }, souplesse: { id: 'souplesse', note: 82 },
    horloge: { id: 'horloge', s: 36536 }, couple: { id: 'couple', nm: 146, max: 250 }
};
module.exports = { CALQUE, VUE, PLAGE, ZONES, zone, FONDS, VUES, CADENCE, EXEMPLES, decodeVoie, decodeDevant, decodeDevantFin, decodeAide, decodeCouple, decodeFuseau, decodeHeure, creerGauche, vueOps, sourceCouleur, fondGauche, lueurGauche, LUEUR_ALPHA };
