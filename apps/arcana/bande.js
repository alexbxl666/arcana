// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * bande.js - la bande sur les arceaux, calculs purs (aucune E/S).
 *
 * Un seul modele mathematique, ecrit deux fois : le shader (layer
 * effect, zero memoire pixel) et alphaPixel() en JavaScript (repli en
 * tuiles image, et reference des tests). Les deux decoupent la bande en
 * petits rectangles disjoints : moins de pixels ombres, moins de
 * segments testes par pixel, et aucune couture puisque chaque rectangle
 * connait tous les segments a portee.
 */
const couleurs = require('./couleurs');

const PANEL = { w: 1920, h: 720 };
const TOL = 0.2;          // ecart maximal polyligne / spline, en px
const LMAX = 32;          // longueur maximale d'un segment, en px
const MAXSEG = 20;        // segments testes par le shader (boucle a borne constante)
const MAXELL = 6;         // zones de chiffres par rectangle
const SEUIL = 0.004;      // alpha en dessous duquel rien n'est dessine
const PAS = 4;            // grille de decoupage, en px
// Deux variantes du meme shader. FIN : beaucoup de petits rectangles (le moins de
// calcul). COMPACT : 6 a 8 rectangles, si le service limite le nombre de calques.
const FIN = { seg: MAXSEG, ell: MAXELL };
const COMPACT = { seg: 32, ell: 12 };
const DEHORS = 3;         // debord exterieur (antialias) : la bande est vers le centre

const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- arceaux : polyligne adaptative (serree dans les virages) ---------- */
function ecartAuSegment(p, a, b) {
    const bx = b[0] - a[0], by = b[1] - a[1], l2 = bx * bx + by * by || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * bx + (p[1] - a[1]) * by) / l2));
    return Math.hypot(p[0] - a[0] - bx * t, p[1] - a[1] - by * t);
}
function simplifier(d) {
    const garde = [0];
    for (let i = 0; i < d.length - 1;) {
        let j = i + 1;
        for (let k = i + 2; k < d.length; k++) {
            if (Math.hypot(d[k][0] - d[i][0], d[k][1] - d[i][1]) > LMAX) break;
            let ok = true;
            for (let m = i + 1; m < k && ok; m++) ok = ecartAuSegment(d[m], d[i], d[k]) <= TOL;
            if (!ok) break;
            j = k;
        }
        garde.push(j); i = j;
    }
    return garde;
}
/* retrait : px entre la ligne blanche du compteur et le debut de la bande, vers le centre. */
const polyligne = (arc, retrait) => {
    let d = couleurs.catmullRom(arc.points, 48);
    if (retrait) d = d.map((p, i) => {
        const a = d[Math.max(0, i - 12)], b = d[Math.min(d.length - 1, i + 12)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
        const s = n[0] * (arc.center[0] - p[0]) + n[1] * (arc.center[1] - p[1]) >= 0 ? retrait : -retrait;
        return [p[0] + n[0] * s, p[1] + n[1] * s];
    });
    const long = [0];
    for (let i = 1; i < d.length; i++) long.push(long[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
    return { c: arc.center, pts: simplifier(d).map(i => [d[i][0], d[i][1], long[i] / long[long.length - 1]]) };
};
const CADRANS = {};
const LIGNES = {};       // la ligne blanche elle-meme : c'est sur elle qu'on cale
/* Seize compteurs ont les memes arcs : chacun n'est calcule qu'une fois (0.24.1). */
const deja = [];
function arcs(l, retrait) {
    return l.map(a => {
        let q = deja.find(d => d.points === a.points && d.retrait === retrait);
        if (!q) deja.push(q = { points: a.points, retrait, arc: polyligne(a, retrait) });
        return q.arc;
    });
}
Object.keys(couleurs.CADRANS).forEach(k => {
    const c = couleurs.CADRANS[k];
    LIGNES[k] = arcs(c.arcs, 0); CADRANS[k] = c.retrait ? arcs(c.arcs, c.retrait) : LIGNES[k];
});
const ARCS = CADRANS.m330;

/* ---------- reglages -> geometrie et parametres ---------- */
function geometrie(cset) {
    const k = couleurs.normalize(cset);
    const T = p => [960 + (p[0] - 960) * k.scale + k.offsetX, 360 + (p[1] - 360) * k.scale + k.offsetY];
    const placer = l => l.map(a => ({ c: T(a.c), pts: a.pts.map(p => { const q = T(p); return [q[0], q[1], p[2]]; }) })), arcs = placer(CADRANS[k.cadran]);
    return {
        arcs, lignes: LIGNES[k.cadran] === CADRANS[k.cadran] ? arcs : placer(LIGNES[k.cadran]),
        ell: couleurs.CADRANS[k.cadran].chiffres.map(z => { const q = T(z); return [q[0], q[1], z[2] * k.scale, z[3] * k.scale]; })
    };
}
/* Anneau orange du 260, en px depuis la ligne blanche : debut, plein, fin, plus rien. */
const ANNEAU = [22, 29, 65, 74];
/* Bas des arcs du 260 : la bande y est large, un bout net y faisait un angle droit. La couleur nait
 * en fondu sur PIED (part de l'arc), et plus tard vers l'interieur (COIN, par px) : un coin arrondi.
 * Ce qui cache l'anneau BMW va plus pres du bout, sinon il reapparaitrait sous le fondu ; il s'y
 * resserre, comme cet anneau, pour ne pas mordre sur la zone du 0. */
const PIED = 0.06, COIN = 0.0009, PIED_C = 0.012, COIN_C = 0.003, BORD_C = 42;
function parametres(cset) {
    const k = couleurs.normalize(cset);
    const flash = k.style === 'flash', couvre = couleurs.estSerie(k.cadran) && k.couvre, retrait = couleurs.CADRANS[k.cadran].retrait || 0, halo = k.halo + (flash ? 12 : 0);
    // couvre : opacite posee sur l'anneau orange du 260 (0 = rien a cacher).
    // pente : baisse de lumiere du bord vers l'interieur ; faible = couleur plus forte.
    return { th: k.thickness, halo, intensite: flash ? Math.min(1, k.intensity * 1.3) : k.intensity, protect: k.protect,
        couvre: couvre ? 0.93 : 0, pente: flash ? 0.25 : couvre ? 0.4 : 0.55,
        retrait, portee: Math.max(k.thickness + halo, couvre ? ANNEAU[3] - retrait : 0) };
}
/* Change quand les rectangles doivent etre recalcules. */
function cleGeometrie(cset) {
    const k = couleurs.normalize(cset);
    return [k.thickness, k.halo, k.offsetX, k.offsetY, k.scale, k.cadran, k.style, k.couvre].join('|');
}

/* ---------- modele de reference d'un pixel (identique au shader) ---------- */
/* Lumiere liquide (liquide.js) : force de la lumiere et part de blanc, selon la hauteur sur l'arc.
 * e = [hauteur, vaguelettes, phase, poids]. Les memes nombres sont dans le shader. */
const SOMBRE = 0.27, SURFACE = 0.022, CRETE = 0.035;
function eauA(e, prog) {
    const d = e[0] + e[1] * Math.sin(18 * prog + 3 * e[2]) - prog, corps = 1 / (1 + Math.exp(Math.max(-30, Math.min(30, -d / SURFACE))));
    const f = SOMBRE + corps * (1 - SOMBRE - 0.09 + 0.07 * Math.sin(24 * prog - 4 * e[2]) + 0.04 * Math.sin(41 * prog + 3 * e[2])) + 0.7 * Math.exp(-Math.min(30, d * d / (CRETE * CRETE)));
    return { force: 1 + (Math.min(1, f) - 1) * e[3], blanc: Math.max(0, Math.min(0.55, f - 1)) * e[3] };
}
function alphaPixel(g, p, t, px, py, sortie, vie, eau) {
    const arc = g.arcs[t.arc], P = arc.pts;
    let best = Infinity, prog = 0, cote = 1;
    for (let i = t.premier; i < t.premier + t.n; i++) {
        const a = P[i], b = P[i + 1], abx = b[0] - a[0], aby = b[1] - a[1];
        let u = ((px - a[0]) * abx + (py - a[1]) * aby) / Math.max(abx * abx + aby * aby, 0.001);
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        const wx = px - a[0] - abx * u, wy = py - a[1] - aby * u, d = wx * wx + wy * wy;
        if (d < best) {
            best = d; prog = a[2] + (b[2] - a[2]) * u;
            cote = Math.sign(abx * (py - a[1]) - aby * (px - a[0])) *
                   Math.sign(abx * (arc.c[1] - a[1]) - aby * (arc.c[0] - a[0]));
        }
    }
    const d = Math.sqrt(best);
    if (!(d < p.portee)) return 0;
    const dd = cote >= 0 ? d : -d;
    let al = dd < 0 ? 1 - lisse(0, 3, -dd)
        : dd < p.th ? 1 - p.pente * lisse(0, p.th, dd)
        : (1 - p.pente) * (1 - lisse(p.th, p.th + Math.max(p.halo, 0.001), dd));
    const haut = 1 - lisse(0.998, 1, prog), boutC = p.couvre > 0 ? lisse(0, PIED_C, prog - Math.max(dd + p.retrait - BORD_C, 0) * COIN_C) * haut : 0;
    const bouts = (p.couvre > 0 ? lisse(0, PIED, prog - Math.max(dd, 0) * COIN) : lisse(0, 0.004, prog)) * haut;
    al *= bouts * p.intensite;
    if (vie) al = Math.min(1, al * (1 + (vie[1] - 1) * lisse(vie[0] - 0.012, vie[0] + 0.012, prog)) * vie[3]);
    const q = eau && eau[3] > 0 ? eauA(eau, prog) : null;
    if (q) al *= q.force;
    // 260 : opaque sur l'orange, sans changer la lumiere de la bande.
    let couv = dd > 0 ? p.couvre * boutC * lisse(ANNEAU[0], ANNEAU[1], dd + p.retrait) * (1 - lisse(ANNEAU[2], ANNEAU[3], dd + p.retrait)) : 0;
    for (const e of t.ell) {
        const r = Math.hypot((px - e[0]) / e[2], (py - e[1]) / e[3]), k = 1 - p.protect * (1 - lisse(0.9, 1.4, r));
        al *= k;
        // Couverture au plus pres du chiffre : pas de reste d'orange autour.
        couv *= lisse(0.95, 1.2, r);
    }
    const total = Math.max(al, couv);
    if (total < SEUIL) return 0;
    if (sortie) { sortie.prog = prog; sortie.lum = al / total; sortie.blanc = q ? q.blanc : 0; }
    return total;
}

/* ---------- decoupage ---------- */
// Cellules de PAS px qui peuvent contenir un pixel de bande (majorant).
// Cote centre : jusqu'a la portee. Cote exterieur : DEHORS seulement.
function masque(g, p, arc) {
    const P = g.arcs[arc].pts, c = g.arcs[arc].c, portee = p.portee + PAS * 0.71, dehors = DEHORS + PAS * 0.71;
    const xs = P.map(q => q[0]), ys = P.map(q => q[1]);
    const x0 = Math.max(0, Math.floor((Math.min(...xs) - portee) / PAS) * PAS);
    const y0 = Math.max(0, Math.floor((Math.min(...ys) - portee) / PAS) * PAS);
    const w = Math.max(0, Math.ceil((Math.min(PANEL.w, Math.max(...xs) + portee) - x0) / PAS));
    const h = Math.max(0, Math.ceil((Math.min(PANEL.h, Math.max(...ys) + portee) - y0) / PAS));
    const m = new Uint8Array(w * h);
    for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1];
        const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - portee - x0) / PAS));
        const i1 = Math.min(w, Math.ceil((Math.max(a[0], b[0]) + portee - x0) / PAS));
        const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - portee - y0) / PAS));
        const j1 = Math.min(h, Math.ceil((Math.max(a[1], b[1]) + portee - y0) / PAS));
        const abx = b[0] - a[0], aby = b[1] - a[1], sens = Math.sign(abx * (c[1] - a[1]) - aby * (c[0] - a[0]));
        for (let j = j0; j < j1; j++) for (let k = i0; k < i1; k++) {
            if (m[j * w + k]) continue;
            const q = [x0 + (k + 0.5) * PAS, y0 + (j + 0.5) * PAS];
            const versCentre = Math.sign(abx * (q[1] - a[1]) - aby * (q[0] - a[0])) * sens >= 0;
            if (ecartAuSegment(q, a, b) < (versCentre ? portee : dehors)) m[j * w + k] = 1;
        }
    }
    return { arc, x0, y0, w, h, m };
}
function boite(M, c) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let y = c.y0; y < c.y1; y++) for (let x = c.x0; x < c.x1; x++) if (M.m[y * M.w + x]) {
        if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1;
    }
    return x1 > x0 ? { x0, y0, x1, y1 } : null;
}
// Meilleure coupe droite d'un rectangle : celle qui libere le plus de surface vide.
function meilleureCoupe(M, b) {
    let meilleur = null;
    for (const axe of ['x', 'y']) {
        const long = axe === 'x' ? b.x1 - b.x0 : b.y1 - b.y0;
        if (long < 2) continue;
        const mn = new Array(long).fill(Infinity), mx = new Array(long).fill(-Infinity);
        for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) if (M.m[y * M.w + x]) {
            const i = axe === 'x' ? x - b.x0 : y - b.y0, v = axe === 'x' ? y : x;
            if (v < mn[i]) mn[i] = v; if (v > mx[i]) mx[i] = v;
        }
        const cumul = sens => {
            const res = new Array(long);
            let lo = Infinity, hi = -Infinity, premier = -1, dernier = -1;
            for (let k = 0; k < long; k++) {
                const i = sens > 0 ? k : long - 1 - k;
                if (mx[i] >= mn[i]) { if (premier < 0) premier = i; dernier = i; lo = Math.min(lo, mn[i]); hi = Math.max(hi, mx[i]); }
                res[i] = premier < 0 ? 0 : (Math.abs(dernier - premier) + 1) * (hi - lo + 1);
            }
            return res;
        };
        const g = cumul(1), d = cumul(-1);
        for (let c = 1; c < long; c++) {
            const total = g[c - 1] + d[c];
            if (!meilleur || total < meilleur.total) meilleur = { axe, pos: (axe === 'x' ? b.x0 : b.y0) + c, total };
        }
    }
    if (meilleur) meilleur.gain = (b.x1 - b.x0) * (b.y1 - b.y0) - meilleur.total;
    return meilleur;
}
function couper(M, b, coupe) {
    const k = coupe.axe === 'x' ? ['x0', 'x1'] : ['y0', 'y1'];
    return [Object.assign({}, b, { [k[1]]: coupe.pos }), Object.assign({}, b, { [k[0]]: coupe.pos })]
        .map(c => boite(M, c)).filter(Boolean).map(c => ({ M, b: c }));
}
function mediane(b) {
    const axe = b.x1 - b.x0 >= b.y1 - b.y0 ? 'x' : 'y';
    return { axe, pos: axe === 'x' ? (b.x0 + b.x1) >> 1 : (b.y0 + b.y1) >> 1 };
}
function evaluer(M, b) {
    const directe = meilleureCoupe(M, b);
    if (!directe) return null;
    directe.score = directe.gain;
    if (Math.max(b.x1 - b.x0, b.y1 - b.y0) >= 4) {
        const milieu = mediane(b), moities = couper(M, b, milieu);
        const aire = r => (r.x1 - r.x0) * (r.y1 - r.y0);
        let gain = aire(b) - moities.reduce((s, n) => s + aire(n.b), 0), suite = 0;
        for (const n of moities) { const c = meilleureCoupe(n.M, n.b); if (c) suite = Math.max(suite, c.gain); }
        const score = (gain + suite) / 2;   // deux rectangles de plus : gain moyen par rectangle
        if (score > directe.score) return Object.assign(milieu, { score });
    }
    return directe;
}
function coupeLeRectangle(t, a, b) {
    let u0 = 0, u1 = 1;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    for (const [p, q] of [[-dx, a[0] - t.x], [dx, t.x + t.w - a[0]], [-dy, a[1] - t.y], [dy, t.y + t.h - a[1]]]) {
        if (p === 0) { if (q < 0) return false; continue; }
        const r = q / p;
        if (p < 0) u0 = Math.max(u0, r); else u1 = Math.min(u1, r);
    }
    return u0 <= u1;
}
// Segments a moins de "portee" du rectangle, et zones de chiffres qui le touchent.
function habiller(g, p, t) {
    const P = g.arcs[t.arc].pts;
    const horsRect = q => Math.hypot(Math.max(t.x - q[0], 0, q[0] - t.x - t.w), Math.max(t.y - q[1], 0, q[1] - t.y - t.h));
    const coins = [[t.x, t.y], [t.x + t.w, t.y], [t.x, t.y + t.h], [t.x + t.w, t.y + t.h]];
    let premier = -1, dernier = -1;
    for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1];
        if (coupeLeRectangle(t, a, b) || horsRect(a) < p.portee || horsRect(b) < p.portee ||
                coins.some(c => ecartAuSegment(c, a, b) < p.portee)) {
            if (premier < 0) premier = i;
            dernier = i;
        }
    }
    t.premier = Math.max(0, premier);
    t.n = premier < 0 ? 0 : dernier - premier + 1;
    t.ell = g.ell.filter(e => e[0] + 1.4 * e[2] >= t.x && e[0] - 1.4 * e[2] <= t.x + t.w &&
                              e[1] + 1.4 * e[3] >= t.y && e[1] - 1.4 * e[3] <= t.y + t.h);
    return t;
}
// max : nombre de rectangles vise. lim : un rectangle trop charge pour les tableaux
// du shader est recoupe (null pour le repli image).
function decouper(g, p, max, lim = FIN) {
    let liste = g.arcs.map((_, i) => masque(g, p, i))
        .map(M => ({ M, b: boite(M, { x0: 0, y0: 0, x1: M.w, y1: M.h }) })).filter(n => n.b);
    while (liste.length < max) {
        // Gain d'une coupe, avec un coup d'avance : une coupe mediane ne rapporte parfois
        // rien seule mais ouvre deux coupes tres rentables.
        let choix = null;
        for (const n of liste) {
            if (n.coupe === undefined) n.coupe = evaluer(n.M, n.b);
            if (n.coupe && (!choix || n.coupe.score > choix.coupe.score)) choix = n;
        }
        if (!choix || choix.coupe.score < 4) break;
        liste.splice(liste.indexOf(choix), 1, ...couper(choix.M, choix.b, choix.coupe));
    }
    const tuiles = [], pile = liste.slice();
    while (pile.length) {
        const { M, b } = pile.pop();
        const x = M.x0 + b.x0 * PAS, y = M.y0 + b.y0 * PAS;
        const t = habiller(g, p, { arc: M.arc, x, y, w: Math.min(PANEL.w, M.x0 + b.x1 * PAS) - x,
                                   h: Math.min(PANEL.h, M.y0 + b.y1 * PAS) - y });
        if (t.w <= 0 || t.h <= 0 || !t.n) continue;
        if (!lim || (t.n <= lim.seg && t.ell.length <= lim.ell)) { tuiles.push(t); continue; }
        if (Math.max(b.x1 - b.x0, b.y1 - b.y0) < 2) throw new Error('decoupage impossible');
        pile.push(...couper(M, b, mediane(b)));
    }
    return tuiles.sort((a, b) => a.arc - b.arc || a.premier - b.premier || a.y - b.y || a.x - b.x);
}

/* ---------- repli image : pixels calcules puis rognes au plus juste ---------- */
function rasteriser(g, p, t) {
    const a = Buffer.alloc(t.w * t.h), pr = Buffer.alloc(t.w * t.h), lu = Buffer.alloc(t.w * t.h), s = { prog: 0, lum: 1 };
    let x0 = t.w, y0 = t.h, x1 = 0, y1 = 0;
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
        const v = Math.round(255 * alphaPixel(g, p, t, t.x + x + 0.5, t.y + y + 0.5, s));
        if (!v) continue;
        a[y * t.w + x] = v; pr[y * t.w + x] = Math.round(255 * s.prog); lu[y * t.w + x] = Math.round(255 * s.lum);
        if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1;
    }
    return { a, pr, lu, x0, y0, x1, y1 };
}
function tuilesImage(g, p, max) {
    const res = [];
    for (const t of decouper(g, p, max, null)) {
        const r = rasteriser(g, p, t);
        if (r.x1 <= r.x0) continue;
        const w = r.x1 - r.x0, h = r.y1 - r.y0, a = Buffer.alloc(w * h), pr = Buffer.alloc(w * h), lu = Buffer.alloc(w * h);
        for (let y = 0; y < h; y++) {
            const src = (r.y0 + y) * t.w + r.x0;
            r.a.copy(a, y * w, src, src + w); r.pr.copy(pr, y * w, src, src + w); r.lu.copy(lu, y * w, src, src + w);
        }
        // premier / n / ell conserves : la tuile peut etre recalculee (intensite).
        res.push(Object.assign({}, t, { x: t.x + r.x0, y: t.y + r.y0, w, h, a, pr, lu }));
    }
    return res;
}
// lut256 : table de couleurs.makeLUT (valeurs 0..255). Alpha non premultiplie.
function colorer(t, lut256) {
    const out = Buffer.alloc(t.w * t.h * 4);
    for (let i = 0; i < t.a.length; i++) {
        if (!t.a[i]) continue;
        const c = lut256[t.pr[i]], l = t.lu[i] / 255;
        out[4 * i] = Math.round(c[0] * l); out[4 * i + 1] = Math.round(c[1] * l); out[4 * i + 2] = Math.round(c[2] * l); out[4 * i + 3] = t.a[i];
    }
    return out;
}
const octets = tuiles => tuiles.reduce((s, t) => s + t.w * t.h * 8, 0);

/* ---------- uniforms ---------- */
const UNI_GEOMETRIE = ['uTaille', 'uCentre', 'uInfo', 'uPt', 'uEll'];
function uniforme(nom, g, p, t, lut256, lim = FIN, ouvert = 1) {
    switch (nom) {
    case 'uOuvert': return [ouvert];
    case 'uTaille': return [t.w, t.h];
    case 'uCentre': return [g.arcs[t.arc].c[0] - t.x, g.arcs[t.arc].c[1] - t.y];
    case 'uInfo': return [t.n, t.ell.length];
    case 'uPt': {
        const v = [], P = g.arcs[t.arc].pts;
        for (let i = 0; i <= lim.seg; i++) {
            const q = P[t.premier + Math.min(i, t.n)];
            v.push(q[0] - t.x, q[1] - t.y, q[2], 0);
        }
        return v;
    }
    case 'uEll': {
        const v = [];
        for (let i = 0; i < lim.ell; i++) {
            const e = t.ell[i];
            if (e) v.push(e[0] - t.x, e[1] - t.y, e[2], e[3]); else v.push(0, 0, 1, 1);
        }
        return v;
    }
    case 'uParam': return [p.th, p.halo, p.intensite, p.protect];
    case 'uStyle': return [p.pente, p.couvre, p.retrait];
    case 'uLut': {
        const v = [];
        for (let i = 0; i < 16; i++) v.push(...lut256[Math.round(i * 255 / 15)].map(c => c / 255));
        return v;
    }
    default: throw new Error('uniform inconnu : ' + nom);
    }
}
// Type obligatoire pour les tableaux : sans lui, le service ne garde que les
// 4 premiers nombres, sans erreur, et la bande est invisible (0.5.0 en voiture).
const TYPES = { uTaille: 'vec2', uCentre: 'vec2', uInfo: 'vec2', uPt: 'vec4', uEll: 'vec4', uParam: 'vec4', uStyle: 'vec3', uOuvert: 'float', uLut: 'vec3', uVie: 'vec4', uEau: 'vec4', uTeinteV: 'vec3', uNaissance: 'float', uVivant: 'float' };
const texte = valeurs => valeurs.map(v => Math.round(v * 10000) / 10000).join(' ');

/* ---------- shader GLSL ES 1.00 ---------- */
/* Interrupteur de securite (0.22.0). u_time vient du service qui dessine, pas d'ARCANA : il avance
 * meme si elle est figee. uVivant est l'heure limite qu'elle repousse sans cesse (overlay.js).
 * Heure passee : plus un pixel, et le compteur BMW est la. */
const VEILLE_DECL = `uniform float u_time;
uniform float uNaissance;
uniform float uVivant;
`;
const VEILLE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
  if (u_time + uNaissance > uVivant) discard;
#else
  if (u_time + uNaissance + uVivant < -1.0) discard;
#endif
`;
const shader = lim => `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform vec2 uTaille;
uniform vec2 uCentre;
uniform vec2 uInfo;
uniform vec4 uPt[${lim.seg + 1}];
uniform vec4 uEll[${lim.ell}];
uniform vec4 uParam;
uniform vec3 uStyle;
uniform float uOuvert;
uniform vec4 uVie;
uniform vec4 uEau;
uniform vec3 uTeinteV;
uniform vec3 uLut[16];
${VEILLE_DECL}void main() {
${VEILLE}  vec2 p = v_uv * uTaille;
  float best = 1.0e4;
  float prog = 0.0;
  float cote = 1.0;
  for (int i = 0; i < ${lim.seg}; i++) {
    if (float(i) < uInfo.x) {
      vec4 A = uPt[i];
      vec4 B = uPt[i + 1];
      // Unites de 16 px : les produits restent dans la plage mediump (2^14).
      vec2 ap = (p - A.xy) * 0.0625;
      vec2 ab = (B.xy - A.xy) * 0.0625;
      float t = clamp(dot(ap, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
      vec2 w = ap - ab * t;
      float d = dot(w, w);
      if (d < best) {
        best = d;
        prog = mix(A.z, B.z, t);
        vec2 ac = (uCentre - A.xy) * 0.0625;
        cote = sign(ab.x * ap.y - ab.y * ap.x) * sign(ab.x * ac.y - ab.y * ac.x);
      }
    }
  }
  float d = sqrt(best) * 16.0;
  float th = uParam.x;
  float portee = uParam.x + uParam.y;
  if (uStyle.y > 0.0) portee = max(portee, ${ANNEAU[3]}.0 - uStyle.z);
  if (d >= portee) discard;
  float dd = cote >= 0.0 ? d : -d;
  float al;
  if (dd < 0.0) al = 1.0 - smoothstep(0.0, 3.0, -dd);
  else if (dd < th) al = 1.0 - uStyle.x * smoothstep(0.0, th, dd);
  else al = (1.0 - uStyle.x) * (1.0 - smoothstep(th, th + max(uParam.y, 0.001), dd));
  float bas = uStyle.y > 0.0 ? smoothstep(0.0, ${PIED}, prog - max(dd, 0.0) * ${COIN}) : smoothstep(0.0, 0.004, prog);
  float haut = (1.0 - smoothstep(0.998, 1.0, prog));
  float bouts = bas * haut;
  float boutC = smoothstep(0.0, ${PIED_C}, prog - max(dd + uStyle.z - ${BORD_C}.0, 0.0) * ${COIN_C}) * haut;
  // Apparition du bas vers le haut : 0 = rien, 1 = bande entiere.
  bouts *= 1.0 - smoothstep(uOuvert * 1.1 - 0.1, uOuvert * 1.1, prog);
  al *= bouts * uParam.z;
  // vie.js : allumee jusqu'a l'aiguille, plus faible apres ; plus forte au passage de rapport.
  al = min(1.0, al * mix(1.0, uVie.y, smoothstep(uVie.x - 0.012, uVie.x + 0.012, prog)) * uVie.w);
  // liquide.js : pleine sous la surface, sombre au-dessus, plus claire a la surface.
  float blanc = 0.0;
  if (uEau.w > 0.0) {
    float h = uEau.x + uEau.y * sin(18.0 * prog + 3.0 * uEau.z) - prog;
    float corps = 1.0 / (1.0 + exp(clamp(-h / ${SURFACE}, -10.0, 10.0)));
    float crete = h / ${CRETE};
    float f = ${SOMBRE} + corps * (${(1 - SOMBRE - 0.09).toFixed(2)} + 0.07 * sin(24.0 * prog - 4.0 * uEau.z) + 0.04 * sin(41.0 * prog + 3.0 * uEau.z)) + 0.7 * exp(-min(crete * crete, 10.0));
    al *= mix(1.0, min(1.0, f), uEau.w);
    blanc = clamp(f - 1.0, 0.0, 0.55) * uEau.w;
  }
  // 260 : opaque sur l'anneau orange, sans changer la lumiere de la bande.
  float dl = dd + uStyle.z;
  float couv = uStyle.y * boutC * smoothstep(${ANNEAU[0]}.0, ${ANNEAU[1]}.0, dl) * (1.0 - smoothstep(${ANNEAU[2]}.0, ${ANNEAU[3]}.0, dl));
  for (int i = 0; i < ${lim.ell}; i++) {
    if (float(i) < uInfo.y) {
      float r = length((p - uEll[i].xy) / uEll[i].zw);
      float k = 1.0 - uParam.w * (1.0 - smoothstep(0.9, 1.4, r));
      al *= k;
      couv *= smoothstep(0.95, 1.2, r);
    }
  }
  float total = max(al, couv);
  if (total < ${SEUIL}) discard;
  float x = prog * 15.0;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 16; i++) c += uLut[i] * max(0.0, 1.0 - abs(x - float(i)));
  c = mix(c, uTeinteV, uVie.z);
  c = mix(c, vec3(1.0), blanc);
  gl_FragColor = vec4(c * al / total, total);
}
`;
/* ---------- pages : une image posee telle quelle ---------- */
/* Un shader plutot qu'un calque image : lui seul peut porter l'interrupteur de securite. */
const SHADER_PAGE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform sampler2D uPage;
${VEILLE_DECL}void main() {
${VEILLE}  gl_FragColor = texture2D(uPage, v_uv);
}
`;
/* Un morceau d'une image partagee (jauges.js) : uCadre = coin et taille, de 0 a 1. */
const SHADER_PLANCHE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform sampler2D uPage;
uniform vec4 uCadre;
${VEILLE_DECL}void main() {
${VEILLE}  gl_FragColor = texture2D(uPage, uCadre.xy + v_uv * uCadre.zw);
}
`;
/* ---------- chiffres du 260 ---------- */
/* Un petit rectangle par chiffre, en melange "min" : le blanc prend la teinte,
 * l'orange autour s'eteint. Rien n'est redessine : ce sont les chiffres BMW. */
const SHADER_CHIFFRE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform vec3 uTeinte;
${VEILLE_DECL}void main() {
${VEILLE}  vec2 q = abs(v_uv - 0.5) * 2.0;
  float f = (1.0 - smoothstep(0.8, 1.0, q.x)) * (1.0 - smoothstep(0.8, 1.0, q.y));
  gl_FragColor = vec4(mix(vec3(1.0), uTeinte, f), 1.0);
}
`;
function chiffres(cset) {
    const k = couleurs.normalize(cset);
    if (!couleurs.estSerie(k.cadran) || !k.couvre) return [];
    const g = geometrie(cset), res = [];
    const mots = couleurs.CADRANS[k.cadran].chiffres;
    for (const [n, e] of g.ell.entries()) {
        if (mots[n][4]) continue;                   // un mot BMW garde sa couleur
        const arc = g.arcs[e[0] < 960 ? 0 : 1], P = arc.pts;
        let best = Infinity, prog = 0;
        for (let i = 0; i < P.length - 1; i++) {
            const a = P[i], b = P[i + 1], x = b[0] - a[0], y = b[1] - a[1];
            const u = Math.max(0, Math.min(1, ((e[0] - a[0]) * x + (e[1] - a[1]) * y) / Math.max(x * x + y * y, 0.001)));
            const d = Math.hypot(e[0] - a[0] - x * u, e[1] - a[1] - y * u);
            if (d < best) { best = d; prog = a[2] + (b[2] - a[2]) * u; }
        }
        if (prog < 0.03) continue;                  // le 0 : l'aiguille au repos passe dessus
        const w = Math.round(e[2] * 3.6), h = Math.round(e[3] * 3.5);
        res.push({ x: Math.round(e[0] - w / 2), y: Math.round(e[1] - h / 2), w, h, prog });
    }
    return res;
}
/* Teinte d'un chiffre : celle de la bande, toujours assez claire pour etre lue. */
function teinte(lut256, prog, ouvert) {
    const c = lut256[Math.round(Math.max(0, Math.min(1, prog)) * 255)].map(v => v / 255), M = Math.max(...c, 0.01);
    const d = c.map(v => v / M), clarte = 0.3 * d[0] + 0.59 * d[1] + 0.11 * d[2];
    const k = clarte < 0.58 ? (0.58 - clarte) / (1 - clarte) : 0, vu = 1 - lisse(ouvert * 1.1 - 0.1, ouvert * 1.1, prog);
    return d.map(v => 1 - vu * (1 - v - (1 - v) * k));
}
const SHADER = shader(FIN);
const SHADER_COMPACT = shader(COMPACT);

module.exports = {
    LIGNES, PANEL, TOL, MAXSEG, MAXELL, SEUIL, FIN, COMPACT, SHADER, SHADER_COMPACT, SHADER_CHIFFRE, SHADER_PAGE, SHADER_PLANCHE, VEILLE, VEILLE_DECL, ANNEAU, chiffres, teinte, ARCS, CADRANS, UNI_GEOMETRIE,
    geometrie, parametres, cleGeometrie, alphaPixel, eauA, decouper, rasteriser,
    tuilesImage, colorer, octets, uniforme, texte, TYPES
};
