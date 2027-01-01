// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * vie.js - la bande qui vit avec la voiture. Cinq options, coupees au depart :
 *
 *  - vivante : la couleur s'allume jusqu'a l'aiguille (vitesse a gauche, regime a droite) ;
 *  - passage : pres du regime choisi l'arc de droite rougit, au regime les deux sont
 *    rouges. Lumiere fixe, jamais de clignotement ;
 *  - froid   : l'arc de droite reste bleute tant que l'huile n'est pas chaude ;
 *  - clignotant : une vague orange, du centre du compteur vers le cote ou l'on tourne,
 *    au rythme de la voiture (0.21.0) ;
 *  - liquide : la couleur bouge comme un liquide (liquide.js). Elle remplace « vivante ».
 *
 * Si plusieurs parlent en meme temps, un arc n'en montre qu'une, dans cet ordre :
 * passage de rapport, clignotant, moteur froid.
 * Rien n'est invente : une mesure absente ou perimee rend la bande normale.
 * Les graduations sont relevees sur photos redressees : la valeur est placee sur
 * l'arc par rapport a elles, car l'echelle BMW n'est pas reguliere.
 */
const bande = require('./bande');
const couleurs = require('./couleurs');
const { creerLiquide } = require('./liquide');

/* [valeur, x, y] de chaque graduation, sur le panneau 1920 x 720. */
const ECHELLES = {
    m330: [
        [[0, 366, 642], [30, 259, 625], [60, 182, 545], [90, 130, 446], [120, 95, 344], [150, 134, 252], [180, 210, 178], [210, 297, 118], [240, 394, 86], [270, 495, 69], [300, 599, 58], [330, 702, 48]],
        [[0, 1554, 637], [1000, 1692, 597], [2000, 1785, 476], [3000, 1837, 334], [4000, 1762, 208], [5000, 1645, 119], [6000, 1506, 74], [7000, 1360, 56], [8000, 1211, 45]]
    ]
};
/* Serie : quinze points fixes sur la ligne de gauche (les huit nombres et leurs milieux), et les
 * milliers a droite. « Power » n'est pas un regime : son arc ne suit rien. */
const REPERES_G = [[373, 646], [307, 645], [233, 605], [185, 548], [146, 486], [111, 420], [90, 342], [124, 252], [184, 189], [251, 134], [328, 90], [420, 66], [510, 54], [600, 46], [692, 38]];
const NOMBRES = { 260: [0, 20, 40, 60, 100, 140, 200, 260], 330: [0, 30, 60, 100, 150, 210, 270, 330], 160: [0, 10, 20, 40, 60, 80, 120, 160], 200: [0, 20, 40, 60, 80, 120, 160, 200] };
const REGIMES = {
    std: [[1549, 646], [1681, 605], [1770, 484], [1822, 340], [1723, 186], [1574, 87], [1393, 52], [1218, 37]],
    six: [[1549, 646], [1680, 606], [1770, 484], [1822, 340], [1735, 197], [1603, 99], [1445, 59], [1285, 43]],
    die: [[1549, 646], [1731, 547], [1822, 338], [1723, 186], [1574, 87], [1393, 52], [1219, 37]]
};
Object.keys(couleurs.CADRANS).filter(couleurs.estSerie).forEach(k => {
    const n = NOMBRES[k.slice(-3)], r = REGIMES[k.slice(0, -3)];
    ECHELLES[k] = [REPERES_G.map((q, i) => [i % 2 ? (n[(i - 1) / 2] + n[(i + 1) / 2]) / 2 : n[i / 2]].concat(q)), r ? r.map((q, i) => [i * 1000].concat(q)) : null];
});
ECHELLES.m200 = [[[380, 648], [276, 636], [193, 554], [131, 461], [89, 350], [137, 241], [222, 159], [328, 95], [445, 66], [567, 52], [692, 41]].map((q, i) => [i * 20].concat(q)), ECHELLES.m330[1]];
const PLEIN = 2;               // niveau au-dela du bout : toute la bande allumee
const RESTE = 0.32;            // lumiere gardee apres l'aiguille
const APPROCHE = 500;          // tr/min avant le passage ou l'arc commence a rougir
const RETOUR = 200;            // le rouge s'eteint un peu plus bas : pas de va-et-vient
const TIEDE = 50, CHAUD = 70;  // huile, en degres : bleu jusqu'a 50, fondu, plus rien a 70
const ROUGE = [1, 0.13, 0.1], BLEU = [0.36, 0.74, 1], ORANGE = [1, 0.6, 0.06];
const REPOS = { niveau: PLEIN, reste: 1, mel: 0, force: 1, teinte: BLEU };
// Memes paliers que app.json ; 0 = option coupee.
const PASSAGES = [0, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5250, 5500, 5750, 6000, 6250, 6500, 6750, 7000];

/* Position 0..1 de chaque graduation sur la polyligne de la bande. */
function reperes(cadran) {
    return bande.CADRANS[cadran].map((arc, a) => (ECHELLES[cadran][a] || []).map(([v, x, y]) => {
        let best = Infinity, prog = 0;
        for (let i = 0; i < arc.pts.length - 1; i++) {
            const A = arc.pts[i], B = arc.pts[i + 1], dx = B[0] - A[0], dy = B[1] - A[1];
            const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy || 1)));
            const d = Math.hypot(x - A[0] - dx * t, y - A[1] - dy * t);
            if (d < best) { best = d; prog = A[2] + (B[2] - A[2]) * t; }
        }
        return [v, prog];
    }));
}
const memo = {};
function placer(cadran, arc, valeur) {
    const l = (memo[cadran] = memo[cadran] || reperes(cadran))[arc];
    if (valeur <= l[0][0]) return l[0][1];
    for (let i = 1; i < l.length; i++) if (valeur <= l[i][0]) return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * (valeur - l[i - 1][0]) / (l[i][0] - l[i - 1][0]);
    return l[l.length - 1][1];
}

/* ---------- la vague du clignotant ---------- */
const VAGUE = 0.42, PLEINE = 0.62, FIN_VAGUE = 0.8;   // parts d'un eclat : elle file, reste pleine, s'eteint
const FORT = 1.15, FAIBLE = 0.2;                      // lumiere de l'orange allume, et de l'arc en attente
const DEBORD = 0.03;                                  // les deux vagues se croisent un peu : pas de trou a la rencontre
/* Le bout de l'arc le plus a l'exterieur du compteur (tout a gauche, ou tout a droite) :
 * les deux vagues partent du centre et s'y rejoignent. */
const bords = {};
function bord(cadran, a) {
    const cle = cadran + a;
    if (bords[cle] === undefined) bords[cle] = bande.CADRANS[cadran][a].pts.reduce((m, p) => ((a ? p[0] > m[0] : p[0] < m[0]) ? p : m))[2];
    return bords[cle];
}
/* Un rectangle ne peut montrer qu'une des deux vagues : elles se rejoignent donc a la
 * limite entre deux rectangles, la plus proche du bord exterieur. */
function rencontre(arc, tuiles, m) {
    const P = arc.pts, dans = p => {
        let i = 0; while (i < P.length - 2 && P[i + 1][2] < p) i++;
        const A = P[i], B = P[i + 1], k = Math.max(0, Math.min(1, (p - A[2]) / ((B[2] - A[2]) || 1))), x = A[0] + (B[0] - A[0]) * k, y = A[1] + (B[1] - A[1]) * k;
        return tuiles.find(t => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h);
    };
    const ici = dans(m);
    let bas = m, haut = m;
    while (bas > 0 && dans(bas) === ici) bas -= 0.004;
    while (haut < 1 && dans(haut) === ici) haut += 0.004;
    return Math.max(0, Math.min(1, m - bas <= haut - m ? bas : haut));
}
/* phase 0 a 1 -> avancee k (0 a 1) et lumiere de la partie deja passee. */
function vague(phase) {
    const doux = x => x * x * (3 - 2 * x);
    if (phase < VAGUE) return { k: 1 - Math.pow(1 - phase / VAGUE, 1.6), fort: FORT };
    if (phase < PLEINE) return { k: 1, fort: FORT };
    if (phase < FIN_VAGUE) return { k: 1, fort: FORT + (FAIBLE - FORT) * doux((phase - PLEINE) / (FIN_VAGUE - PLEINE)) };
    return { k: 0, fort: FAIBLE };
}

/* mesures : { vitesse, rpm, huile, clignotant, gLong, gLat } (null ou false si absentes).
 * options : { vivante, liquide, passage, froid, cadran, sansVitesse }. Un compteur gradue en miles recoit la
 * vitesse en miles. sansVitesse : la voiture est en miles sur un compteur dit en km/h ; dans le doute,
 * la gauche ne suit pas l'aiguille. */
function creerVie() {
    let t0 = null, rouge = false;
    const v = [Object.assign({}, REPOS), Object.assign({}, REPOS)], env = [0, 0], reste = [null, null], liquide = creerLiquide(), place = [1, 1];
    /* Les deux arcs a l'instant t, adoucis ; null si aucune option n'est active et que tout est revenu au repos. */
    return function vie(mesures, options, t) {
        const m = mesures || {}, dt = t0 === null ? 1e6 : Math.max(0, t - t0), actif = !!(options.vivante || options.passage || options.froid || options.liquide || m.clignotant);
        t0 = t;
        const P = options.passage || 0, rpm = typeof m.rpm === 'number' ? m.rpm : null, cadran = ECHELLES[options.cadran] ? options.cadran : 'm330';
        rouge = P > 0 && rpm !== null && rpm >= P - (rouge ? RETOUR : 0);
        const monte = P > 0 && rpm !== null ? Math.max(0, Math.min(1, (rpm - P + APPROCHE) / APPROCHE)) : 0;
        const bleu = options.froid && typeof m.huile === 'number' ? Math.max(0, Math.min(1, (CHAUD - m.huile) / (CHAUD - TIEDE))) * 0.9 : 0;
        [options.sansVitesse ? null : typeof m.vitesse === 'number' && couleurs.enMiles(cadran) ? m.vitesse / 1.609344 : m.vitesse, ECHELLES[cadran][1] ? rpm : null].forEach((valeur, a) => {
            const q = v[a], cl = m.clignotant, tourne = !!cl && !rouge && (cl.cote === 'deux' || cl.cote === (a ? 'd' : 'g'));
            delete q.onde;
            /* Clignotant : la vague remplace tout le reste sur cet arc, puis lui rend la place en fondu. */
            if (tourne) { env[a] = Math.min(1, env[a] + dt / 70); reste[a] = Object.assign({ m: bord(cadran, a) }, vague(cl.phase)); }
            else env[a] = rouge ? 0 : Math.max(0, env[a] - dt / 170);
            if (env[a] > 0 && reste[a]) {
                Object.assign(q, REPOS, { onde: Object.assign({ env: Math.round(env[a] * 50) / 50 }, reste[a]) });
                return;
            }
            const suit = options.vivante && !options.liquide && typeof valeur === 'number' && !rouge;
            const but = { niveau: suit ? placer(cadran, a, valeur) : PLEIN, reste: suit ? RESTE : 1, mel: 0, force: 1 };
            let teinte = null;
            if (rouge) { but.mel = 1; but.force = 1.35; teinte = ROUGE; }
            else if (a === 1 && monte > 0) { but.mel = Math.max(Math.sqrt(monte) * 0.9, bleu); teinte = bleu ? BLEU.map((c, i) => c + (ROUGE[i] - c) * monte) : ROUGE; }
            else if (a === 1 && bleu > 0) { but.mel = bleu; teinte = BLEU; }
            // Le niveau suit vite, sans a-coup ; entrer ou sortir du mode est plus doux.
            const vers = (x, y, tau) => x + (y - x) * (1 - Math.exp(-dt / tau));
            if (teinte) q.teinte = q.mel < 0.02 ? teinte : q.teinte.map((c, i) => Math.round(vers(c, teinte[i], 90) * 50) / 50);
            if (suit && q.niveau >= PLEIN) q.niveau = 1.05;
            q.niveau = suit ? vers(q.niveau, but.niveau, 80) : PLEIN;
            q.reste = vers(q.reste, but.reste, 160); q.mel = vers(q.mel, but.mel, but.mel > q.mel ? 60 : 180); q.force = vers(q.force, but.force, 100);
            for (const k of ['reste', 'mel', 'force']) if (Math.abs(q[k] - but[k]) < 0.004) q[k] = but[k];
        });
        // Le passage de rapport et le clignotant passent devant : le liquide leur laisse l'arc, puis revient.
        const eau = liquide(!!options.liquide, m.gLong, m.gLat, place.map((x, a) => (place[a] = Math.max(0, Math.min(1, x + (rouge ? -dt : dt) / 180))) * (1 - env[a])), t);
        v.forEach((q, a) => { q.eau = eau ? eau[a] : null; });
        if (!actif && v.every(q => !q.eau) && v.every(q => !q.onde && q.reste === 1 && q.mel === 0 && q.force === 1)) return null;
        return v;
    };
}
/* Le rouge du passage et le bleu du moteur froid se voient-ils avec ces couleurs ? Ecart median (OKLab) entre la
 * bande telle qu'elle s'affiche et l'alerte. Le menu previent sous ces seuils ; l'effet, lui, ne change pas. */
const SEUIL_ROUGE = 0.145, SEUIL_BLEU = 0.11;
function peuVisible(cset) {
    const lut = couleurs.makeLUT(couleurs.stopsFor(cset)), lum = bande.parametres(cset).intensite;
    const ecart = (t, mel, force) => {
        const l = [];
        for (let i = 8; i < 248; i += 8) {
            const q = lut[i].map(v => v / 255), a = couleurs.rgbToOklab(q.map(v => v * lum)), b = couleurs.rgbToOklab(q.map((v, k) => (v + (t[k] - v) * mel) * Math.min(1, lum * force)));
            l.push(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
        }
        return l.sort((x, y) => x - y)[l.length >> 1];
    };
    return { passage: ecart(ROUGE, 1, 1.35) < SEUIL_ROUGE, froid: ecart(BLEU, 0.9, 1) < SEUIL_BLEU };
}
/* Uniforms d'un rectangle : le niveau est ramene a la partie de l'arc qu'il couvre, donc
 * un rectangle loin de l'aiguille ne recoit rien de nouveau. milieu : la position du
 * rectangle sur l'arc, rejoint : celle ou les deux vagues du clignotant se rencontrent. */
const cent = x => Math.round(x * 100) / 100;
function pourTuile(q, a, b, milieu, rejoint) {
    const borne = n => Math.max(a - 0.03, Math.min(b + 0.03, Math.round(n * 400) / 400)), o = q.onde;
    if (o) {
        const mele = f => 1 + (f - 1) * o.env, fort = mele(o.fort), faible = mele(FAIBLE);
        if (o.k >= 1) return { vie: [PLEIN, 1, cent(o.env), cent(fort)], teinte: ORANGE };
        if (o.k <= 0) return { vie: [PLEIN, 1, cent(o.env), cent(faible)], teinte: ORANGE };
        const m = rejoint === undefined ? o.m : rejoint;
        // Bas de l'arc : allume jusqu'au front. Haut de l'arc : allume apres le front, qui descend.
        if (milieu <= m) return { vie: [borne(o.k * (m + DEBORD)), cent(faible / fort), cent(o.env), cent(fort)], teinte: ORANGE };
        return { vie: [borne(1 - o.k * (1 - m + DEBORD)), cent(fort / faible), cent(o.env), cent(faible)], teinte: ORANGE };
    }
    const n = q.niveau >= PLEIN ? PLEIN : borne(q.niveau);
    return { vie: [n, cent(q.reste), cent(q.mel), cent(q.force)], teinte: q.teinte };
}
module.exports = { ECHELLES, PLEIN, RESTE, REPOS, PASSAGES, ROUGE, BLEU, ORANGE, FORT, FAIBLE, bord, rencontre, vague, placer, creerVie, pourTuile, peuVisible };
