// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * live.js - la vue live (0.25.0) : ta voiture vue de derriere, sur la route que la camera voit.
 *
 * La route est dessinee par la carte graphique (SHADER_LIVE) : elle ne recoit que quelques
 * nombres, vingt fois par seconde. Les voitures sont une petite image posee par-dessus,
 * refaite seulement quand elles bougent.
 *
 * Jour ou nuit : c'est la voiture qui le dit. Le jour, chaussee et voiture claires ; la nuit, tout
 * s'assombrit et la voiture prend un reflet de la couleur de la bande. Le passage se fait en douceur.
 *
 * Rien n'est invente : une ligne que la camera ne voit pas est grise ; seule la voiture de devant est
 * dessinee, si elle est mesuree ; ses feux sont gris, car rien ne dit si elle freine. Le defilement
 * des pointilles suit la vraie vitesse, mais pas leur place exacte sur la chaussee.
 */
const VUE = { x: 322, y: 166, w: 208, h: 158 };            // la place de l'element (gauche.js)
/* La camera du dessin : a 3 m de haut, AVANT metres derriere les roues avant (l'origine des mesures). */
const CX = 426, HORIZON = 166, FO = 322, HC = 3, AVANT = 10.2;
const HAUT = FO * HC, PRES = -4.2, LOIN = 60;              // metres devant les roues avant
const PERIODE = 9, TIRET = 4;                              // pointilles, en metres
const DEMI = 0.075, LUEUR = 1.8;                           // demi-largeur d'une ligne, portee de la lueur
const MOI = 6.9;                                           // l'arriere de ma voiture, depuis la camera
const NEZ = 0.8;                                           // des roues avant au pare-chocs, d'ou part la distance mesuree
const LARGE_MIN = 13;                                      // une voiture lointaine reste lisible

const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ecartA = (l, z) => l.y + z * (l.a + z * (l.c / 2 + z * l.k / 6));
const droite = c => ({ y: c * 1.75, a: 0, c: 0, k: 0, l: 60, tirets: false, f: 0 });
const lignes = d => [d.g || droite(1), d.d || droite(-1)];

/* ---------- les voitures : un volume simple, eclaire d'en haut a gauche ---------- */
/* Par tranche, de l'arriere vers l'avant : z, demi-largeur, bas des vitres, toit, demi-toit (metres). */
const COUPES = [[0, .82, .84, .86, .72], [.05, .9, .97, 1.0, .74], [.5, .91, .97, 1.36, .66], [.95, .91, .96, 1.44, .64], [1.6, .91, .95, 1.46, .64], [2.35, .91, .93, 1.42, .64], [3.1, .9, .9, .99, .72], [3.55, .88, .84, .87, .72], [4.15, .8, .7, .72, .62]];
const VOLUME = (() => {
    const R = COUPES.map(([z, w, hb, hr, wr]) => { const d = [[.9 * w, .2], [w, .42], [w, .66], [.95 * w, hb], [wr, hr], [wr / 2, hr + .02], [0, hr + .03]].map(q => [q[0], q[1], z]); return d.concat(d.slice(0, -1).reverse().map(q => [-q[0], q[1], z])); });
    const Q = [];
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j + 1 < R[i].length; j++) {
        const k = Math.min(j, 11 - j), z = (COUPES[i][0] + COUPES[i + 1][0]) / 2, vitre = (k === 3 && z > .4 && z < 3.2) || (k >= 4 && ((z > .05 && z < .6) || (z > 2.35 && z < 3.1)));
        Q.push([[R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j]], vitre]);
    }
    Q.push([R[0], false]);
    return Q;
})();
const LUMIERE = (l => l.map(v => v / Math.hypot(...l)))([-.35, .85, -.42]);
const melange = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// [la nuit, le jour]
const MOI_TEINTE = [[.2, .22, .275], [.57, .6, .66]], AUTRE_TEINTE = [[.2, .22, .26], [.45, .48, .54]];
const SOL = [[.05, .056, .075], [.27, .29, .33]], SOL_FORCE = [.5, .8], BLANC = [.86, 1], LUEUR_FORCE = [.74, .42];
const jourDe = d => (typeof d.jour === 'number' ? d.jour : 0.5);      // 0 nuit, 1 jour, au milieu si la voiture n'a rien dit
const entre = (q, j) => q[0] + (q[1] - q[0]) * j;
const projeter = p => [CX + FO * p[0] / p[2], HORIZON + FO * (HC - p[1]) / p[2]];
/* -> [[points a l'ecran, couleur 0..1, alpha], ...] de l'arriere-plan vers l'avant. */
function formesAuto(x0, z0, lacet, moi, jour, reflet) {
    const peinture = melange(...(moi ? MOI_TEINTE : AUTRE_TEINTE), jour), force = reflet ? (1 - jour) * 0.6 : 0;
    const cs = Math.cos(lacet), sn = Math.sin(lacet), T = p => [x0 + p[0] * cs + (p[2] - 1.4) * sn, p[1], z0 + 1.4 + (p[2] - 1.4) * cs - p[0] * sn];
    const res = [], plat = (pts, c, a) => res.push([pts.map(p => projeter(T(p))), c, a === undefined ? 1 : a]);
    for (const [m, a] of [[.3, .16], [.18, .22], [.06, .3]]) plat([[-.9 - m, 0, -m], [.9 + m, 0, -m], [.9 + m, 0, 4.1], [-.9 - m, 0, 4.1]], [0, 0, 0], a);
    for (const c of [-1, 1]) for (const z of [3.35, .75]) for (const e of [.62, .87]) plat(Array.from({ length: 12 }, (_, i) => [c * e, .33 + .32 * Math.cos(i * Math.PI / 6), z + .32 * Math.sin(i * Math.PI / 6)]), [.04, .045, .06]);
    const milieu = T([0, .7, 2]), oeil = [0, HC, 0], tri = [];
    for (const [pts, vitre] of VOLUME) {
        const t = pts.map(T), u = [0, 1, 2].map(i => t[1][i] - t[0][i]), v = [0, 1, 2].map(i => t[t.length - 1][i] - t[0][i]), m = [0, 1, 2].map(i => t.reduce((s, p) => s + p[i], 0) / t.length);
        let n = pts.length > 4 ? [-sn, 0, -cs] : [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = Math.hypot(...n) || 1; n = n.map(q => q / l);
        if (n.reduce((s, q, i) => s + q * (m[i] - milieu[i]), 0) < 0) n = n.map(q => -q);
        if (n.reduce((s, q, i) => s + q * (m[i] - oeil[i]), 0) > 0) continue;            // face cachee
        const clarte = Math.max(0, n.reduce((s, q, i) => s + q * LUMIERE[i], 0)), ciel = Math.pow(Math.max(0, n[1]), 3);
        const c = vitre ? [.05, .06, .08].map((q, i) => q * (.6 + .8 * jour) + .1 * ciel * (.4 + 1.2 * jour) + (i > 1 ? .06 : .04) * clarte) : peinture.map((q, i) => q * (.32 + .85 * clarte) + (.05 + .16 * jour) * ciel + (force ? reflet[i] * force * (.55 * Math.abs(n[0]) + .4 * Math.max(0, 1 - m[1] / 1.1)) : 0));
        tri.push([Math.hypot(...m.map((q, i) => q - oeil[i])), t.map(projeter), c]);
    }
    tri.sort((a, b) => b[0] - a[0]).forEach(q => res.push([q[1], q[2].map(x => Math.min(1, x)), 1]));
    // Ma voiture : des feux rouges, eteints. Celle de devant : gris, ARCANA ne sait pas si elle freine.
    const feu = moi ? [.62, .1, .13] : melange([.4, .43, .48], [.7, .73, .78], jour), clair = moi ? [.85, .3, .3] : melange([.5, .54, .6], [.84, .87, .91], jour);
    for (const c of [-1, 1]) {
        plat([[c * .86, .84, -.01], [c * .42, .81, -.01], [c * .42, .71, -.01], [c * .86, .67, -.01]], feu);
        plat([[c * .82, .785, -.02], [c * .46, .77, -.02], [c * .46, .752, -.02], [c * .82, .75, -.02]], clair);
    }
    plat([[-.72, .37, -.01], [.72, .37, -.01], [.66, .24, -.01], [-.66, .24, -.01]], [.045, .05, .065]);
    if (moi) plat([[-.26, .6, -.01], [.26, .6, -.01], [.26, .49, -.01], [-.26, .49, -.01]], [.72, .75, .79]);
    return res;
}
/* Ou sont les voitures, arrondi : l'image n'est refaite que si cela se voit. */
function scene(d, lut) {
    const [g, r] = lignes(d), vues = [g, r].filter(l => l.f > 0), courbe = vues.length ? vues.reduce((s, l) => s + l.c, 0) / vues.length : 0;
    const q = { moi: Math.round(borne(-courbe * 7, -0.12, 0.12) / 0.02) * 0.02, clig: d.clig || null, autre: null, jour: Math.round(jourDe(d) * 10) / 10, reflet: lut ? lut[30].map(v => Math.round(v / 16) / 16) : null };
    if (typeof d.devant === 'number') {
        const z = Math.min(AVANT + NEZ + d.devant, FO * 1.82 / LARGE_MIN), zr = z - AVANT, zg = Math.min(zr, g.l), zd = Math.min(zr, r.l);
        const m = -(ecartA(g, zg) + ecartA(r, zd)) / 2, pente = -(g.a + r.a) / 2 - courbe * zr;
        q.autre = [Math.round(FO * m / z) / FO * z, Math.round(z * (z < 20 ? 8 : 4)) / (z < 20 ? 8 : 4), Math.round(borne(Math.atan(pente), -0.5, 0.5) / 0.05) * 0.05].map(v => Math.round(v * 1000) / 1000);
    }
    return q;
}

/* ---------- l'image des voitures, aux bords lisses ---------- */
const SS = 3;                                                // points par pixel, dans chaque sens
const memoire = new Map();
function image(x0, z0, lacet, moi, jour, reflet) {
    const cle = [x0, z0, lacet, moi, jour, reflet].join('|');
    let r = memoire.get(cle);
    if (r) return r;
    const F = formesAuto(x0, z0, lacet, moi, jour, reflet), X = [].concat(...F.map(f => f[0].map(p => p[0]))), Y = [].concat(...F.map(f => f[0].map(p => p[1])));
    const bx = Math.max(VUE.x, Math.floor(Math.min(...X))), by = Math.max(VUE.y, Math.floor(Math.min(...Y))), w = Math.min(VUE.x + VUE.w, Math.ceil(Math.max(...X))) - bx, h = Math.min(VUE.y + VUE.h, Math.ceil(Math.max(...Y))) - by;
    r = { x: bx, y: by, w: Math.max(0, w), h: Math.max(0, h), px: null };
    if (w > 0 && h > 0) {
        const W = w * SS, H = h * SS, T = new Float32Array(W * H * 4);       // couleur deja multipliee par l'alpha
        for (const [pts, c, a] of F) {
            const P = pts.map(p => [(p[0] - bx) * SS, (p[1] - by) * SS]), y0 = Math.max(0, Math.ceil(Math.min(...P.map(p => p[1])) - .5)), y1 = Math.min(H - 1, Math.floor(Math.max(...P.map(p => p[1])) - .5));
            for (let y = y0; y <= y1; y++) {
                let g = Infinity, d = -Infinity; const yy = y + .5;
                for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length]; if ((A[1] <= yy) !== (B[1] <= yy)) { const x = A[0] + (B[0] - A[0]) * (yy - A[1]) / (B[1] - A[1]); if (x < g) g = x; if (x > d) d = x; } }
                // Un quart de point de debord : deux faces voisines ne laissent pas de fente.
                for (let x = Math.max(0, Math.ceil(g - .75)), fin = Math.min(W - 1, Math.floor(d - .25)); x <= fin; x++) {
                    const i = (y * W + x) * 4; for (let k = 0; k < 3; k++) T[i + k] = c[k] * a + T[i + k] * (1 - a); T[i + 3] = a + T[i + 3] * (1 - a);
                }
            }
        }
        r.px = new Float32Array(w * h * 4);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, n = (Math.floor(y / SS) * w + Math.floor(x / SS)) * 4; for (let k = 0; k < 4; k++) r.px[n + k] += T[i + k] / (SS * SS); }
    }
    if (memoire.size > 40) memoire.delete(memoire.keys().next().value);
    memoire.set(cle, r);
    return r;
}
/* Lueur orange du clignotant, au bout du feu. */
const COTE = { g: [-1], d: [1], deux: [-1, 1] };
const eclats = q => (COTE[q.clig] || []).map(c => { const cs = Math.cos(q.moi), sn = Math.sin(q.moi), x = c * .82; return projeter([x * cs - 1.4 * sn, .76, MOI + 1.4 - 1.4 * cs - x * sn]); });
/* Les voitures seules, sur fond transparent, a la taille de la vue. Alpha non premultiplie. */
function pixelsAutos(q, fond) {
    const W = VUE.w, H = VUE.h, T = fond || new Float32Array(W * H * 4);
    const poser = r => { for (let y = 0; r.px && y < r.h; y++) for (let x = 0; x < r.w; x++) { const s = (y * r.w + x) * 4, a = r.px[s + 3]; if (!a) continue; const n = ((y + r.y - VUE.y) * W + x + r.x - VUE.x) * 4; for (let k = 0; k < 4; k++) T[n + k] = r.px[s + k] + T[n + k] * (1 - a); } };
    if (q.autre) poser(image(q.autre[0], q.autre[1], q.autre[2], false, q.jour, q.reflet));
    poser(image(0, MOI, q.moi, true, q.jour, q.reflet));
    for (const [cx, cy] of eclats(q)) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const r = Math.hypot(x + .5 + VUE.x - cx, (y + .5 + VUE.y - cy) * 1.15) / 27; if (r >= 1) continue;
        const a = r < .24 ? 1 : .8 * Math.pow(1 - (r - .24) / .76, 2.2), n = (y * W + x) * 4, c = r < .24 ? [1, .74, .3] : [1, .53, .06];
        for (let k = 0; k < 3; k++) T[n + k] = c[k] * a + T[n + k] * (1 - a); T[n + 3] = a + T[n + 3] * (1 - a);
    }
    const out = Buffer.alloc(W * H * 4);
    for (let i = 0; i < T.length; i += 4) { const a = T[i + 3]; if (a < .004) continue; for (let k = 0; k < 3; k++) out[i + k] = Math.round(255 * Math.min(1, T[i + k] / a)); out[i + 3] = Math.round(255 * Math.min(1, a)); }
    return out;
}

/* ---------- la route : le meme calcul ici (repli, essais) et dans le shader ---------- */
const dash = (z, p) => { const u = (z + p) / PERIODE, n = Math.floor(u); return n * TIRET + Math.min((u - n) * PERIODE, TIRET); };
/* Un point de l'ecran -> [r, v, b, alpha], couleurs deja multipliees par l'alpha. */
function pointRoute(L, phase, lut, x, y, jour) {
    const v = y - HORIZON;
    if (v <= 1) return null;
    const z = HAUT / v - AVANT;
    if (z > LOIN) return null;
    const s = v / HC, zp = HAUT / (v + .5) - AVANT, zl = HAUT / Math.max(v - .5, .6) - AVANT, p = Math.pow(borne(1 - (z - PRES) / (LOIN - PRES), 0, 1), 1.5);
    const bas = borne((VUE.y + VUE.h - y) / 18, 0, 1), cote = Math.min(x - VUE.x, VUE.x + VUE.w - x), bord = borne(cote / 10, 0, 1);
    let vide = 1, blanc = 0, decor = 0; const e = [];
    L.forEach((l, i) => {
        const sens = i ? -1 : 1, xl = CX - ecartA(l, z) * s, pente = ((CX - ecartA(l, zl) * (v - .5) / HC) - (CX - ecartA(l, zp) * (v + .5) / HC)), cos = 1 / Math.sqrt(1 + pente * pente);
        const plein = z > l.l ? 0 : l.tirets ? borne((dash(zl, phase) - dash(zp, phase)) / (zl - zp), 0, 1) : 1, couvre = borne(Math.max(.6, DEMI * s * cos) - Math.abs(x - xl) * cos + .5, 0, 1), m = (x - xl) * sens / s;
        e.push(m);
        if (m > -DEMI && m < LUEUR) vide *= 1 - entre(LUEUR_FORCE, jour) * Math.exp(-Math.pow(Math.max(0, m) / .42, 1.15)) * (1 - Math.pow(Math.max(0, m) / LUEUR, 3)) * l.f * p;
        blanc = Math.max(blanc, couvre * l.f * plein * (.3 + .7 * p) * entre(BLANC, jour)); decor = Math.max(decor, couvre * (1 - l.f) * .42 * (.35 + .65 * p));
    });
    // La chaussee entre les deux lignes, a peine plus claire que le noir.
    const sol = entre(SOL_FORCE, jour) * p * lisse(-.05, .1, Math.min(e[0], e[1])), lu = 1 - vide, t = lut[Math.round(borne((z - PRES) / (LOIN - PRES), 0, 1) * 190)];
    const c = [[...melange(...SOL, jour).map(v => v * 255), sol], [t[0], t[1], t[2], lu], [174, 185, 200, decor], [255, 255, 255, blanc]], r = [0, 0, 0, 0], k = bas * bord;
    for (const [a, b, d, q] of c) { r[0] = a / 255 * q + r[0] * (1 - q); r[1] = b / 255 * q + r[1] * (1 - q); r[2] = d / 255 * q + r[2] * (1 - q); r[3] = q + r[3] * (1 - q); }
    return r.map(q => q * k);
}
/* Route et voitures en une seule image : le repli, si la voiture refuse le shader. */
function pixels(d, lut) {
    const T = new Float32Array(VUE.w * VUE.h * 4), L = lignes(d);
    for (let y = 0; y < VUE.h; y++) for (let x = 0; x < VUE.w; x++) { const r = pointRoute(L, d.phase || 0, lut, VUE.x + x + .5, VUE.y + y + .5, jourDe(d)); if (r) T.set(r, (y * VUE.w + x) * 4); }
    return pixelsAutos(scene(d, lut), T);
}

/* ---------- ce que recoit le shader ---------- */
const TYPES = { uG: 'vec4', uD: 'vec4', uTraits: 'vec4', uFin: 'vec4', uLut: 'vec3' };
/* Les courbures sont minuscules : agrandies pour l'envoi, a cause de l'arrondi des textes. */
const coef = l => [l.y, l.a * 10, l.c * 1000, l.k * 1e5];
function uniformes(d) {
    const [g, r] = lignes(d);
    return { uG: coef(g), uD: coef(r), uTraits: [g.f, r.f, g.tirets ? 1 : 0, r.tirets ? 1 : 0], uFin: [g.l, r.l, d.phase || 0, Math.round(jourDe(d) * 100) / 100] };
}
const n1 = v => (Number.isInteger(v) ? v + '.0' : String(v));
const shader = (decl, veille) => `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform sampler2D uPage;
uniform vec4 uG;
uniform vec4 uD;
uniform vec4 uTraits;
uniform vec4 uFin;
uniform vec3 uLut[16];
${decl}float ecart(vec4 l, float z) {
  return l.x + z * (l.y * 0.1 + z * (l.z * 0.0005 + z * l.w * 0.0000016667));
}
float tirets(float z) {
  float u = (z + uFin.z) / ${n1(PERIODE)};
  float n = floor(u);
  return n * ${n1(TIRET)} + min((u - n) * ${n1(PERIODE)}, ${n1(TIRET)});
}
void main() {
${veille}  vec4 page = texture2D(uPage, v_uv);
  vec2 q = v_uv * vec2(${n1(VUE.w)}, ${n1(VUE.h)});
  float x = q.x - ${n1(CX - VUE.x)};
  float v = q.y - ${n1(HORIZON - VUE.y)};
  vec4 r = vec4(0.0);
  float z = ${n1(HAUT)} / max(v, 1.0) - ${n1(AVANT)};
  if (v > 1.0 && z <= ${n1(LOIN)}) {
    float s = v / ${n1(HC)};
    float zp = ${n1(HAUT)} / (v + 0.5) - ${n1(AVANT)};
    float zl = ${n1(HAUT)} / max(v - 0.5, 0.6) - ${n1(AVANT)};
    float loin = clamp((z - ${n1(PRES)}) / ${n1(LOIN - PRES)}, 0.0, 1.0);
    float p = pow(1.0 - loin, 1.5);
    float passe = clamp((tirets(zl) - tirets(zp)) / (zl - zp), 0.0, 1.0);
    float vide = 1.0;
    float blanc = 0.0;
    float decor = 0.0;
    float sol = 10.0;
    for (int i = 0; i < 2; i++) {
      vec4 l = i == 0 ? uG : uD;
      float f = i == 0 ? uTraits.x : uTraits.y;
      float t = i == 0 ? uTraits.z : uTraits.w;
      float fin = i == 0 ? uFin.x : uFin.y;
      float sens = i == 0 ? 1.0 : -1.0;
      float dx = x + ecart(l, z) * s;
      float pente = (ecart(l, zp) * (v + 0.5) - ecart(l, zl) * (v - 0.5)) / ${n1(HC)};
      float co = 1.0 / sqrt(1.0 + pente * pente);
      float plein = z > fin ? 0.0 : mix(1.0, passe, t);
      float couvre = clamp(max(0.6, ${DEMI} * s * co) - abs(dx) * co + 0.5, 0.0, 1.0);
      float m = dx * sens / s;
      float mm = max(m, 0.0);
      if (m > -${DEMI} && m < ${LUEUR}) vide *= 1.0 - mix(${LUEUR_FORCE.map(n1)}, uFin.w) * exp(-pow(mm / 0.42 + 0.0001, 1.15)) * (1.0 - pow(mm / ${LUEUR} + 0.0001, 3.0)) * f * p;
      blanc = max(blanc, couvre * f * plein * (0.3 + 0.7 * p) * mix(${BLANC.map(n1)}, uFin.w));
      decor = max(decor, couvre * (1.0 - f) * 0.42 * (0.35 + 0.65 * p));
      sol = min(sol, m);
    }
    float k = loin * 11.176;
    vec3 c = vec3(0.0);
    for (int i = 0; i < 16; i++) c += uLut[i] * max(0.0, 1.0 - abs(k - float(i)));
    r = vec4(mix(vec3(${SOL[0].map(n1)}), vec3(${SOL[1].map(n1)}), uFin.w), 1.0) * mix(${SOL_FORCE.map(n1)}, uFin.w) * p * smoothstep(-0.05, 0.1, sol);
    r = vec4(c, 1.0) * (1.0 - vide) + r * vide;
    r = vec4(0.6824, 0.7255, 0.7843, 1.0) * decor + r * (1.0 - decor);
    r = vec4(1.0) * blanc + r * (1.0 - blanc);
    r *= clamp((${n1(VUE.h)} - q.y) / 18.0, 0.0, 1.0) * clamp(min(q.x, ${n1(VUE.w)} - q.x) / 10.0, 0.0, 1.0);
  }
  r = vec4(page.rgb, 1.0) * page.a + r * (1.0 - page.a);
  if (r.a < 0.004) discard;
  gl_FragColor = vec4(r.rgb / r.a, r.a);
}
`;

/* ---------- la meme vue en formes simples, pour l'ecran central ---------- */
function formes(o, d, lut, hexa) {
    const L = lignes(d), pt = (e, z) => [CX - e * FO / (z + AVANT), HORIZON + HAUT / (z + AVANT)], N = 18, u0 = (VUE.h - 2) / HAUT, u1 = 1 / (LOIN + AVANT), zi = i => 1 / (u0 + (u1 - u0) * i / N) - AVANT;
    const tenu = q => q.every(p => p[0] > VUE.x + 2 && p[0] < VUE.x + VUE.w - 2);
    L.forEach((l, c) => {
        const vers = c ? 1 : -1, bout = (a, b, w0, w1, col) => { const q = [pt(ecartA(l, a) + vers * w0, a), pt(ecartA(l, a) + vers * w1, a), pt(ecartA(l, b) + vers * w1, b), pt(ecartA(l, b) + vers * w0, b)]; if (tenu(q)) o.poly(q, col); };
        for (let i = 0; i < N; i++) {
            const a = zi(i), b = zi(i + 1), p = Math.pow(1 - (i + .5) / N * .55, 1.5) * (i > N - 4 ? .6 : 1);
            if (l.f > 0) for (const [e0, e1, k] of [[0, .2, .5], [.2, .45, .33], [.45, .8, .2], [.8, 1.2, .1]]) bout(a, b, e0, e1, hexa(lut[Math.round(190 * i / N)], k * l.f * p));
            if (l.f < 1) bout(a, b, -DEMI, DEMI, hexa([174, 185, 200], .42 * (1 - l.f) * p));
            if (l.f > 0 && !l.tirets && b <= l.l) bout(a, b, -DEMI, DEMI, hexa([255, 255, 255], l.f * (.3 + .7 * p)));
        }
        if (l.f > 0 && l.tirets) for (let z = PRES + 1; z < Math.min(l.l, 45); z += PERIODE) bout(z, z + TIRET, -DEMI, DEMI, hexa([255, 255, 255], l.f * .8));
    });
    const q = scene(d, lut), poser = F => { for (const [brut, c, a] of F) {
        // Chaque face deborde d'un demi-pixel : l'ecran central laisserait une fente entre deux voisines.
        const mx = brut.reduce((s, p) => s + p[0], 0) / brut.length, my = brut.reduce((s, p) => s + p[1], 0) / brut.length, large = a === 1 && brut.length === 4 ? 0.6 : 0;
        const pts = brut.map(p => { const l = Math.hypot(p[0] - mx, p[1] - my) || 1; return [p[0] + (p[0] - mx) / l * large, p[1] + (p[1] - my) / l * large]; }), t = hexa(c.map(v => v * 255), a); if (pts.length === 4) o.poly(pts, t); else for (let i = 0; i < pts.length / 2 - 1; i++) { const n = pts.length - 1; o.poly([pts[i], pts[i + 1], pts[n - i - 1], pts[n - i]], t); } } };
    if (q.autre) poser(formesAuto(q.autre[0], q.autre[1], q.autre[2], false, q.jour, q.reflet));
    poser(formesAuto(0, MOI, q.moi, true, q.jour, q.reflet));
    for (const [x, y] of eclats(q)) { o.circle(x, y, 12, hexa([255, 135, 15], .4)); o.circle(x, y, 6, hexa([255, 189, 77], 1)); }
}
module.exports = { VUE, PERIODE, TYPES, scene, pixelsAutos, pixels, pointRoute, uniformes, shader, formes };
