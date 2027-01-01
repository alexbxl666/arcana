// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * couleurs.js - donnees et calculs de couleur ARCANA (sans dessin).
 * PALETTES et WHEEL sont repris a l'identique de la
 * version 0.4.5. Le rendu de la bande est dans bande.js, la logique
 * d'ecran dans main.js et screens.js.
 */
/* Palettes echantillonnees sur captures reelles du rendu vise :
 * 8 stops du bas (0) vers le haut (1), epaisseur/halo/intensite
 * par defaut 27/20/0.75 (Mono 0.65). Chiffres d'origine lisibles :
 * zones attenuees plus bas (KEEP_CLEAR). */
var PALETTES = [
    { id: 'mfade', name: 'M fade', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#f2a541'], [0.15, '#ee8f3a'], [0.3, '#e97a35'], [0.45, '#e36432'],
              [0.6, '#dd4c31'], [0.75, '#d63830'], [0.9, '#cf272e'], [1, '#c81f2c']] },
    { id: 'm', name: 'M stripes', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#6b9ae0'], [0.15, '#5a95e0'], [0.3, '#5a8fdb'], [0.45, '#536fcd'],
              [0.6, '#3031bf'], [0.75, '#5f2676'], [0.9, '#bc2c24'], [1, '#c12c23']] },
    { id: 'ice', name: 'Glacier', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#bddbe6'], [0.15, '#a6c7d2'], [0.3, '#b9dbe5'], [0.45, '#91bfe4'],
              [0.6, '#58a1e2'], [0.75, '#3c76d8'], [0.9, '#1c39d6'], [1, '#1c39cf']] },
    { id: 'sunset', name: 'Horizon', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#dc9554'], [0.15, '#e39756'], [0.3, '#d78e48'], [0.45, '#c66751'],
              [0.6, '#d14467'], [0.75, '#a8348d'], [0.9, '#7626c3'], [1, '#7526cb']] },
    { id: 'aurora', name: 'Boréal', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#84d892'], [0.15, '#6fd487'], [0.3, '#76dc90'], [0.45, '#6abba0'],
              [0.6, '#5bb0bf'], [0.75, '#527dce'], [0.9, '#7f42e4'], [1, '#843ee0']] },
    { id: 'toxic', name: 'Volt', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#d2e768'], [0.15, '#cde95f'], [0.3, '#caea61'], [0.45, '#b3ee72'],
              [0.6, '#76db54'], [0.75, '#62c05a'], [0.9, '#4ba06f'], [1, '#4aa06f']] },
    { id: 'mono', name: 'Mono', thickness: 27, halo: 20, intensity: 0.65,
      stops: [[0, '#ffe0b8'], [0.15, '#ffe0b8'], [0.3, '#ffe2bc'], [0.45, '#ffe4c1'],
              [0.6, '#ffe6c6'], [0.75, '#ffe9cc'], [0.9, '#ffecd2'], [1, '#ffedd5']] },
    { id: 'nuit', name: 'Nuit', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#2b62e8'], [0.15, '#3355dd'], [0.3, '#3f47d4'], [0.45, '#5138d8'],
              [0.6, '#6a2fd9'], [0.75, '#8a2fd4'], [0.9, '#b52fc6'], [1, '#e23aa8']] },
    /* L'ambre des instruments BMW, demande par un conducteur de 330e (0.23.0). */
    { id: 'ambre', name: 'Ambre BMW', thickness: 27, halo: 20, intensity: 0.9,
      stops: [[0, '#ff9826'], [0.15, '#ff9220'], [0.3, '#ff8c1a'], [0.45, '#ff8615'],
              [0.6, '#ff8011'], [0.75, '#ff7a0d'], [0.9, '#ff740a'], [1, '#ff7008']] }
];
PALETTES.forEach(function (pal) {
    pal.colors = [pal.stops[0][1], pal.stops[4][1], pal.stops[7][1]];
});
/* Roulette de couleurs (ecran central) : 24 pastilles nommees. */
var WHEEL = [
    ['Rouge', '#e5322d'], ['Corail', '#ff5a3c'], ['Orange', '#ff8a24'], ['Ambre', '#ffb020'],
    ['Jaune', '#ffe03a'], ['Citron', '#d2f04a'], ['Anis', '#a6e83c'], ['Vert', '#4fd655'],
    ['Émeraude', '#27c47a'], ['Menthe', '#5ee6b0'], ['Turquoise', '#2fd9cf'], ['Cyan', '#4fe4ff'],
    ['Ciel', '#48bdff'], ['Azur', '#3290f5'], ['Bleu', '#2b62e8'], ['Nuit', '#2334c4'],
    ['Indigo', '#5138d8'], ['Violet', '#7b2fe0'], ['Pourpre', '#a636d6'], ['Magenta', '#d93ad0'],
    ['Fuchsia', '#f23ea6'], ['Rose', '#ff5c8a'], ['Framboise', '#d92a56'], ['Blanc chaud', '#ffe0b8']
];
var MODES = [
    { id: 'solid', name: 'One colour' },
    { id: 'fade', name: 'Hue' },
    { id: 'preset', name: 'Presets' }
];
var DEFAULTS = {
    mode: 'preset', palette: 'sunset', from: 2, to: 17,
    thickness: 27, halo: 20, intensity: 0.75,
    offsetX: 0, offsetY: 0, scale: 1, protect: 0.9
};
/* Un cadran = deux arcs, du 0 (bas) vers le maximum (haut), repere panel
 * 1920x720, et les zones des chiffres [cx, cy, rx, ry] ou la bande s'attenue.
 *  m330   : compteur 330 / 8 (style M), remesure en 0.26.2 sur quatre photos redressees. La couleur nait
 *  sur le bord interieur du contour gris BMW, jamais au-dela. blanche : la ligne blanche, 4 px plus loin.
 *  Tous les autres : la presentation de serie BMW (0.24.0). Dix-neuf photos de voitures differentes
 *  (Series 1, 3, 5, X5, iX3) redressees : la ligne blanche, les huit places de chiffres de gauche et
 *  les graduations y sont les memes, a 1 ou 2 px pres. Seuls changent les nombres ecrits, et le
 *  cadran de droite. La place exacte sur l'ecran vient de photos ou ARCANA etait affichee.
 *  retrait : la bande commence 17 px a l'interieur de la ligne blanche, pile sur l'anneau de
 *  couleur BMW. La ligne et les graduations restent visibles.
 *  5e nombre d'une zone a 1 : un mot BMW, jamais teinte. */
var CADRANS = {
    m330: { nom: '330 / 8 (style M)', blanche: 4, arcs: [
        { center: [420, 345], points: [
            [380.1, 647], [341, 646.8], [306.2, 645.4], [277.4, 638.3], [252.6, 623.3], [227.6, 599.9],
            [202.8, 572.5], [180.7, 543.2], [159.8, 510.2], [138.2, 473], [118.9, 437.3], [103.3, 403.8],
            [93, 372.5], [89.3, 342.5], [92.8, 313.8], [104.6, 286.6], [123.2, 259.4], [147.2, 232.3],
            [175.2, 204.8], [205, 178.3], [235.8, 153.7], [267.7, 131.1], [299.6, 111.4], [330.8, 96.1],
            [363.5, 85.5], [400.8, 77.6], [443.5, 70.6], [487.1, 64.2], [530.4, 58.7], [573.9, 54.3],
            [619.5, 50.4], [666.7, 46.7], [710.9, 42.6]] },
        { center: [1500, 345], points: [
            [1538.4, 644.6], [1572, 643.7], [1607, 643.5], [1636.1, 638.3], [1661.3, 626.3], [1685.3, 606.6],
            [1709.2, 581.7], [1731.7, 553.4], [1752.9, 522.2], [1773.3, 488.3], [1792.7, 453.5], [1810, 418.9],
            [1823.5, 386.7], [1830.7, 357.2], [1831, 328.8], [1824.4, 300.9], [1811.1, 274.5], [1790.8, 248.6],
            [1765.3, 221.7], [1737.5, 195.3], [1708.2, 170.5], [1677.2, 147], [1644.7, 124.4], [1613.8, 105.4],
            [1583.9, 91.5], [1551.7, 82], [1514.2, 74.6], [1472.4, 67.9], [1430.2, 62], [1388, 57],
            [1345.3, 52.9], [1300.5, 49.3], [1254.1, 45.8], [1210.4, 42]] }
    ], chiffres: [
        [446, 583, 20, 20], [343, 583, 28, 20], [276, 514, 28, 20], [220, 429, 28, 20], [187, 343, 36, 20],
        [232, 263, 36, 20], [302, 202, 36, 20], [360, 153, 36, 20], [439, 127, 36, 20], [528, 110, 36, 20],
        [615, 103, 36, 20], [701, 98, 36, 20], [1211, 98, 20, 20], [1340, 105, 20, 20], [1463, 122, 20, 20],
        [1579, 166, 20, 20], [1675, 239, 20, 20], [1729, 335, 20, 20], [1686, 449, 20, 20], [1612, 559, 20, 20],
        [1493, 580, 20, 20]
    ] }
};
/* La ligne blanche de serie, du 0 vers le maximum. */
var SERIE_G = [
    [372.5, 645.7], [332.9, 647.2], [299.3, 644.1], [263.8, 629.9], [231.2, 604], [191.3, 556.5], [167.4, 520.5], [145.3, 484.7], [124.4, 447.3],
    [106.2, 408.9], [92.7, 368.4], [90.1, 326.5], [101.9, 286], [124.7, 250.4], [152.7, 218.7], [183.3, 189.1], [215.6, 161.3], [249.6, 135.1],
    [285.3, 111.4], [323.2, 92.1], [363.4, 77.9], [405, 68.3], [447.3, 61.4], [489.8, 56], [532.4, 51.6], [575, 47.8], [617.7, 44.2],
    [660.4, 40.5], [698.8, 37.8]
], SERIE_D = [
    [1591.2, 646.8], [1614.6, 643.6], [1651.1, 627.9], [1676.6, 609.1], [1702, 585.4], [1728.2, 551], [1752.1, 514.7], [1773.7, 477.7],
    [1793.7, 439.3], [1810.5, 399.8], [1821.3, 358.1], [1820.2, 315.9], [1804.9, 275.8], [1779.6, 241.4], [1749.5, 210.5], [1717.9, 181.5], [1684.7, 153.6],
    [1649.9, 127.5], [1613.2, 104.5], [1574.1, 86.7], [1532.8, 74.2], [1490.3, 65.4], [1447.7, 58.8], [1404.6, 53.5], [1361.5, 49.2], [1318.3, 45.5],
    [1275.1, 41.9], [1231.9, 38.3], [1212.1, 35.9]
];
/* Chiffres de gauche : huit places fixes, quatre echelles. Les zones conviennent aux deux polices BMW
 * (fine, et large sur les M Sport). */
var GAUCHE = {
    260: [[386, 591, 20, 21, 1], [284, 561, 40, 20], [204, 458, 40, 20], [155, 340, 40, 20], [243, 225, 50, 20], [362, 138, 50, 20], [516, 102, 54, 20], [688, 89, 54, 20]],
    330: [[386, 591, 20, 21, 1], [285, 561, 40, 20], [206, 456, 40, 20], [170, 341, 51, 20], [250, 228, 50, 20], [362, 139, 50, 20], [516, 102, 54, 20], [686, 89, 54, 20]],
    160: [[386, 591, 20, 21, 1], [282, 561, 35, 20], [204, 458, 40, 20], [155, 340, 40, 20], [242, 225, 40, 20], [359, 138, 40, 20], [515, 102, 51, 20], [688, 89, 51, 20]],
    200: [[386, 591, 20, 21, 1], [284, 561, 31, 20], [204, 458, 31, 20], [156, 341, 31, 20], [242, 225, 31, 20], [361, 138, 42, 20], [516, 102, 42, 20], [688, 89, 42, 20]]
};
/* Chiffres et mots de droite, nommes d'apres ce qu'on lit tout en haut de l'arc :
 *  std : 7 au bout (4 cylindres) ; six : 7 un peu avant le bout (6 cylindres) ; die : 6 (diesel) ;
 *  doux : 100, cadran « Power » sans BOOST (hybride leger, iX3) ; hyb : BOOST (hybride rechargeable). */
var DROITE = {
    std: [[1211, 86, 25, 23], [1391, 99, 25, 23], [1560, 136, 25, 23], [1690, 219, 26, 23], [1776, 341, 25, 23], [1724, 456, 25, 23], [1649, 564, 20, 23],
        [1528, 590, 25, 23, 1]],
    six: [[1286, 94, 25, 23], [1440, 106, 25, 23], [1577, 143, 25, 23], [1700, 232, 26, 23], [1769, 339, 25, 23], [1720, 454, 25, 23], [1645, 560, 20, 23],
        [1525, 590, 25, 23, 1]],
    die: [[1219, 87, 25, 23], [1391, 102, 25, 23], [1552, 133, 25, 23], [1686, 215, 26, 23], [1765, 339, 25, 23], [1683, 508, 20, 23], [1525, 590, 25, 23, 1]],
    doux: [[1224, 89, 39, 20], [1355, 98, 28, 20], [1493, 116, 28, 20], [1604, 167, 28, 20], [1698, 240, 28, 20], [1756, 339, 15, 21, 1], [1734, 379, 55, 15, 1],
        [1702, 534, 20, 17, 1], [1572, 599, 24, 14, 1]],
    hyb: [[1284, 68, 51, 13, 1], [1347, 103, 37, 20], [1447, 111, 28, 20], [1544, 136, 28, 20], [1630, 189, 28, 20], [1707, 256, 28, 20], [1756, 339, 15, 21, 1],
        [1738, 379, 55, 15, 1], [1761, 441, 15, 15, 1], [1750, 461, 15, 15, 1], [1738, 483, 15, 15, 1], [1724, 504, 15, 15, 1], [1572, 599, 24, 14, 1]]
};
/* Le mot ecrit en biais sous READY : CHARGE sur l'hybride rechargeable, le mode de recuperation sur l'iX3. */
var BIAIS = DROITE.hyb.slice(8, 12);
/* Un compteur de serie = un cadran de gauche et un cadran de droite. En bas a droite, la bande part un
 * peu plus loin qu'a gauche : BMW y ecrit READY, OFF ou « Power % ». */
Object.keys(GAUCHE).forEach(function (g) {
    Object.keys(DROITE).forEach(function (d) {
        if (g === '200' && d !== 'doux') return;           // l'iX3 n'a que celui-la
        CADRANS[d + g] = { nom: g + ' / ' + { std: '7', six: '7', die: '6', doux: '100', hyb: 'BOOST' }[d], serie: true, retrait: 17, arcs: [
            { center: [420, 345], points: SERIE_G }, { center: [1500, 345], points: SERIE_D }
        ], chiffres: GAUCHE[g].concat(DROITE[d], g === '200' ? BIAIS : []) };
    });
});
/* Vraies M en miles : le dessin du 330 / 8, gradue de 20 en 20 jusqu'a 200. */
CADRANS.m200 = { nom: '200 mph / 8 (M)', blanche: 4, arcs: CADRANS.m330.arcs, chiffres: [
    [440, 588, 22, 20], [340, 588, 30, 20], [272, 521, 30, 20], [217, 434, 30, 20], [181, 349, 30, 20], [228, 264, 38, 20],
    [294, 201, 38, 20], [371, 151, 38, 20], [483, 118, 38, 20], [583, 103, 38, 20], [684, 96, 41, 20]
].concat(CADRANS.m330.chiffres.slice(12)) };
var ARCS = CADRANS.m330.arcs, KEEP_CLEAR = CADRANS.m330.chiffres;
var W = 1920, H = 720;
function clamp(v, a, b) {
    v = Number(v);
    if (!isFinite(v)) return a;
    return Math.max(a, Math.min(b, v));
}
function smooth(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
}
function paletteById(id) {
    for (var i = 0; i < PALETTES.length; i++) if (PALETTES[i].id === id) return PALETTES[i];
    for (var j = 0; j < PALETTES.length; j++) if (PALETTES[j].id === 'sunset') return PALETTES[j];
    return PALETTES[0];
}
function modeById(id) {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i];
    return MODES[2];
}
function wheelIndex(v, fallback) {
    v = Math.round(Number(v));
    if (!isFinite(v)) return fallback;
    return ((v % WHEEL.length) + WHEEL.length) % WHEEL.length;
}
/* Deux couleurs tirees d'une image RGBA (pochette) : la plus presente parmi
 * les couleurs vives, et une seconde bien differente. Image grise ou noire :
 * null, la couleur choisie par l'utilisateur reste. [bas, haut] du compteur. */
function couleursImage(rgba) {
    var CASES = 24, t = [], i, k, vif = 0, n = rgba.length / 4;
    for (i = 0; i < CASES; i++) t.push({ p: 0, r: 0, v: 0, b: 0 });
    for (i = 0; i < rgba.length; i += 4) {
        var R = rgba[i], V = rgba[i + 1], B = rgba[i + 2], max = Math.max(R, V, B), d = max - Math.min(R, V, B);
        if (max < 40 || d < 24) continue;
        var h = max === R ? ((V - B) / d + 6) % 6 : max === V ? (B - R) / d + 2 : (R - V) / d + 4;
        var poids = d / max * (max / 255), q = t[Math.floor(h * 4) % CASES];
        q.p += poids; q.r += R * poids; q.v += V * poids; q.b += B * poids; vif += poids;
    }
    if (vif < n * 0.02) return null;
    // Voisines regroupees, pour ne pas couper une teinte entre deux cases.
    var somme = function (j) { return t[j].p + 0.5 * (t[(j + 1) % CASES].p + t[(j + CASES - 1) % CASES].p); };
    var a = 0, b = -1;
    for (i = 1; i < CASES; i++) if (somme(i) > somme(a)) a = i;
    for (i = 0; i < CASES; i++) {
        var e = Math.abs(i - a); e = Math.min(e, CASES - e);
        if (e >= 3 && t[i].p > 0 && somme(i) >= 0.12 * somme(a) && (b < 0 || somme(i) > somme(b))) b = i;
    }
    // Rendue lumineuse et coloree : une teinte sombre ne se verrait pas.
    var vive = function (j, lum) {
        var q = t[j], x = [q.r / q.p, q.v / q.p, q.b / q.p], M = Math.max.apply(null, x);
        x = x.map(function (v) { return v / M; });
        var m = Math.min.apply(null, x);
        if (m > 0.5) x = x.map(function (v) { return 1 - (1 - v) * 0.5 / (1 - m); });
        return '#' + x.map(function (v) { return ('0' + Math.round(255 * lum * v).toString(16)).slice(-2); }).join('');
    };
    if (t[a].p <= 0) return null;
    var un = vive(a, 0.94), deux = b < 0 ? vive(a, 0.62) : vive(b, 0.94);
    var L = function (x) { return 0.3 * parseInt(x.slice(1, 3), 16) + 0.59 * parseInt(x.slice(3, 5), 16) + 0.11 * parseInt(x.slice(5, 7), 16); };
    return L(un) >= L(deux) ? [un, deux] : [deux, un];           // la plus claire en bas, comme les presets
}
function normalize(s) {
    s = s || {};
    var pal = paletteById(s.palette);
    var duo = s.mode === 'duo' && Array.isArray(s.duo) && s.duo.length === 2 &&
        s.duo.every(function (h) { return /^#[0-9a-f]{6}$/.test(h); }) ? s.duo.slice() : null;
    return {
        mode: duo ? 'duo' : modeById(s.mode).id,
        duo: duo,
        palette: pal.id,
        cadran: Object.prototype.hasOwnProperty.call(CADRANS, s.cadran) ? s.cadran : 'm330',
        from: wheelIndex(s.from === undefined ? DEFAULTS.from : s.from, DEFAULTS.from),
        to: wheelIndex(s.to === undefined ? DEFAULTS.to : s.to, DEFAULTS.to),
        thickness: clamp(s.thickness === undefined ? pal.thickness : s.thickness, 8, 44),
        halo: clamp(s.halo === undefined ? pal.halo : s.halo, 0, 56),
        intensity: clamp(s.intensity === undefined ? pal.intensity : s.intensity, 0.15, 1),
        offsetX: clamp(s.offsetX || 0, -80, 80),
        offsetY: clamp(s.offsetY || 0, -60, 60),
        scale: clamp(s.scale === undefined ? 1 : s.scale, 0.9, 1.12),
        protect: 0.9,
        style: s.style === 'flash' ? 'flash' : 'doux',
        couvre: s.couvre !== false                 // 260 : anneau orange d'origine recouvert
    };
}
/* Stops effectifs selon le mode : preset echantillonne, couleur
 * unie (roulette De), ou degrade De -> Vers le long de l'arceau. */
/* Style flash : la meme teinte, saturee et lumineuse. Gris et blanc chaud (Mono)
 * inchanges : satures, ils deviendraient orange. */
function vive(hex) {
    var c = [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) / 255; });
    var M = Math.max.apply(null, c), m = Math.min.apply(null, c), s = M ? (M - m) / M : 0;
    if (s < 0.12 || (s < 0.36 && c[0] === M && c[1] >= c[2])) return hex;
    var S = 1 - Math.pow(1 - s, 2.2), V = Math.max(M, 0.96);
    return '#' + c.map(function (v) { return ('0' + Math.round(255 * V * (1 - S * (M - v) / (M - m))).toString(16)).slice(-2); }).join('');
}
function stopsFor(cal) {
    var st = stopsBruts(cal);
    return cal && cal.style === 'flash' ? st.map(function (q) { return [q[0], vive(q[1])]; }) : st;
}
function stopsBruts(cal) {
    cal = normalize(cal);
    if (cal.mode === 'duo') return [[0, cal.duo[0]], [1, cal.duo[1]]];
    if (cal.mode === 'preset') return paletteById(cal.palette).stops;
    if (cal.mode === 'solid') {
        return [[0, WHEEL[cal.from][1]], [1, WHEEL[cal.from][1]]];
    }
    return [[0, WHEEL[cal.from][1]], [1, WHEEL[cal.to][1]]];
}
function themeName(cal) {
    cal = normalize(cal);
    if (cal.mode === 'duo') return 'Pochette';
    if (cal.mode === 'preset') return paletteById(cal.palette).name;
    if (cal.mode === 'solid') return WHEEL[cal.from][0];
    return WHEEL[cal.from][0] + ' > ' + WHEEL[cal.to][0];
}
/* Couleurs seules : change quand un fondu est utile. */
function cleCouleurs(cal) { return JSON.stringify(stopsFor(cal)); }
/* Melange de deux tables de couleurs, k de 0 a 1. */
function melangeLUT(a, b, k) {
    return a.map(function (c, i) { return [0, 1, 2].map(function (j) { return c[j] + (b[i][j] - c[j]) * k; }); });
}
/* Presentation de serie : un anneau de couleur BMW a couvrir. Les M n'en ont pas. */
function estSerie(cadran) { return !!(CADRANS[cadran] && CADRANS[cadran].serie); }
/* Gradue en miles : 160 (serie) ou 200 (M). */
function enMiles(cadran) { return cadran === 'm200' || /160$/.test(cadran); }
/* Le compteur se choisit en lisant le dernier nombre de chaque arc : [cle, nombre, precision]. */
var BOUTS_G = [['330', '330', 'km/h'], ['260', '260', 'km/h'], ['200', '200', 'km/h'], ['m200', '200', 'mph'], ['160', '160', 'mph']];
var BOUTS_D = [['m', '8', 'M'], ['std', '7', 'au bout'], ['six', '7', 'avant le bout'], ['die', '6', 'Diesel'], ['doux', '100', 'Power'], ['hyb', 'BOOST', 'Power']];
function cadranDe(g, d) {
    if (d === 'm') return g === '330' ? 'm330' : g === 'm200' ? 'm200' : null;
    return g && d && estSerie(d + g) ? d + g : null;
}
function boutsDe(cadran) {
    return cadran === 'm330' ? ['330', 'm'] : cadran === 'm200' ? ['m200', 'm'] : estSerie(cadran) ? [cadran.slice(-3), cadran.slice(0, -3)] : [null, null];
}
/* Ce que BMW ecrit dans chaque zone, pour dessiner le compteur au menu. */
function ecrits(cadran) {
    var b = boutsDe(cadran), suite = function (de, a, pas) { var l = []; for (var v = de; pas > 0 ? v <= a : v >= a; v += pas) l.push(String(v)); return l; };
    var g = { m330: suite(0, 330, 30), m200: suite(0, 200, 20) }[cadran] || { 260: ['0', '20', '40', '60', '100', '140', '200', '260'], 330: ['0', '30', '60', '100', '150', '210', '270', '330'],
        160: ['0', '10', '20', '40', '60', '80', '120', '160'], 200: ['0', '20', '40', '60', '80', '120', '160', '200'] }[b[0]];
    var l = g.concat({ m: suite(8, 0, -1), std: suite(7, 0, -1), six: suite(7, 0, -1), die: suite(6, 0, -1), doux: ['100', '80', '60', '40', '20', '0', 'READY'], hyb: ['BOOST', '100', '80', '60', '40', '20', '0', 'READY'] }[b[1]]);
    l.gauche = g.length;
    return l;
}
/* Une zone relevee sur la F40 de serie en 0.11.0, ramenee a la mesure plus fine de la 0.24.0. */
function surSerie(p) { return [Math.round(0.9932 * p[0] - 2.4), Math.round(p[1] - 3)]; }
function keyOf(cal) {
    cal = normalize(cal);
    return [cal.mode, cal.palette, cal.from, cal.to, cal.thickness, cal.halo,
            cal.intensity, cal.offsetX, cal.offsetY, cal.scale, cal.cadran, cal.duo, cal.style, cal.couvre].join('|');
}
/* ---------- OKLab (borne, aucun NaN) ---------- */
function toLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function toSrgb(c) {
    c = clamp(c, 0, 1);
    return 255 * clamp(c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055, 0, 1);
}
function hexToOklab(hex) { return rgbToOklab([1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) / 255; })); }
function rgbToOklab(c) {                                 // c : rouge, vert, bleu de 0 a 1
    var rgb = c.map(toLin), r = rgb[0], g = rgb[1], b = rgb[2];
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function oklabToRgb(lab) {
    function safe(v, lo, hi) { return isFinite(v) ? clamp(v, lo, hi) : 0; }
    var L = safe(lab[0], 0, 1), a = safe(lab[1], -0.4, 0.4), b = safe(lab[2], -0.4, 0.4);
    var l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    var m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    var s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
        .map(function (v) { return toSrgb(safe(v, 0, 1)); });
}
/* stops : [[position 0..1, '#rrggbb'], ...] tries. */
function makeLUT(stops) {
    var lab = stops.map(function (st) { return [st[0], hexToOklab(st[1])]; });
    var out = [];
    for (var i = 0; i < 256; i++) {
        var x = i / 255, k = 0;
        while (k < lab.length - 2 && x > lab[k + 1][0]) k++;
        var p0 = lab[k][0], p1 = lab[k + 1][0];
        var f = clamp((x - p0) / ((p1 - p0) || 1), 0, 1);
        out.push(oklabToRgb(lab[k][1].map(function (v, j) {
            return v + (lab[k + 1][1][j] - v) * f;
        })));
    }
    return out;
}
function lutHex(lut, p) {
    var c = lut[Math.round(clamp(p, 0, 1) * 255)];
    return '#' + c.map(function (v) {
        var s = Math.round(v).toString(16);
        return s.length < 2 ? '0' + s : s;
    }).join('');
}
/* ---------- geometrie ---------- */
function catmullRom(pts, steps) {
    steps = steps || 8;
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
        var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1],
            p3 = pts[i + 2] || p2;
        for (var s = 0; s < steps; s++) {
            var t = s / steps, pt = [];
            for (var j = 0; j < 2; j++) {
                pt.push(0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t +
                    (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t +
                    (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t));
            }
            out.push(pt);
        }
    }
    out.push(pts[pts.length - 1].slice());
    return out;
}
module.exports = {
    estSerie: estSerie, BOUTS_G: BOUTS_G, BOUTS_D: BOUTS_D, cadranDe: cadranDe, boutsDe: boutsDe, ecrits: ecrits, enMiles: enMiles, surSerie: surSerie,
    PALETTES: PALETTES, WHEEL: WHEEL, MODES: MODES, DEFAULTS: DEFAULTS,
    CADRANS: CADRANS, ARCS: ARCS, KEEP_CLEAR: KEEP_CLEAR, W: W, H: H,
    paletteById: paletteById, modeById: modeById, wheelIndex: wheelIndex,
    normalize: normalize, stopsFor: stopsFor, themeName: themeName, keyOf: keyOf, cleCouleurs: cleCouleurs, couleursImage: couleursImage, melangeLUT: melangeLUT, vive: vive,
    catmullRom: catmullRom, makeLUT: makeLUT, lutHex: lutHex, rgbToOklab: rgbToOklab
};
