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
    { id: 'ice', name: 'Ice', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#bddbe6'], [0.15, '#a6c7d2'], [0.3, '#b9dbe5'], [0.45, '#91bfe4'],
              [0.6, '#58a1e2'], [0.75, '#3c76d8'], [0.9, '#1c39d6'], [1, '#1c39cf']] },
    { id: 'sunset', name: 'Sunset', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#dc9554'], [0.15, '#e39756'], [0.3, '#d78e48'], [0.45, '#c66751'],
              [0.6, '#d14467'], [0.75, '#a8348d'], [0.9, '#7626c3'], [1, '#7526cb']] },
    { id: 'aurora', name: 'Aurora', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#84d892'], [0.15, '#6fd487'], [0.3, '#76dc90'], [0.45, '#6abba0'],
              [0.6, '#5bb0bf'], [0.75, '#527dce'], [0.9, '#7f42e4'], [1, '#843ee0']] },
    { id: 'toxic', name: 'Toxic', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#d2e768'], [0.15, '#cde95f'], [0.3, '#caea61'], [0.45, '#b3ee72'],
              [0.6, '#76db54'], [0.75, '#62c05a'], [0.9, '#4ba06f'], [1, '#4aa06f']] },
    { id: 'mono', name: 'Mono', thickness: 27, halo: 20, intensity: 0.65,
      stops: [[0, '#ffe0b8'], [0.15, '#ffe0b8'], [0.3, '#ffe2bc'], [0.45, '#ffe4c1'],
              [0.6, '#ffe6c6'], [0.75, '#ffe9cc'], [0.9, '#ffecd2'], [1, '#ffedd5']] },
    { id: 'nuit', name: 'Nuit', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#2b62e8'], [0.15, '#3355dd'], [0.3, '#3f47d4'], [0.45, '#5138d8'],
              [0.6, '#6a2fd9'], [0.75, '#8a2fd4'], [0.9, '#b52fc6'], [1, '#e23aa8']] }
];
PALETTES.forEach(function (pal) {
    pal.colors = [pal.stops[0][1], pal.stops[4][1], pal.stops[7][1]];
});
/* Roulette de couleurs (ecran central) : 24 pastilles nommees. */
var WHEEL = [
    ['Rouge', '#e5322d'], ['Corail', '#ff5a3c'], ['Orange', '#ff8a24'], ['Ambre', '#ffb020'],
    ['Jaune', '#ffe03a'], ['Citron', '#d2f04a'], ['Anis', '#a6e83c'], ['Vert', '#4fd655'],
    ['Emeraude', '#27c47a'], ['Menthe', '#5ee6b0'], ['Turquoise', '#2fd9cf'], ['Cyan', '#4fe4ff'],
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
/* Du 0 (bas) vers le maximum (haut), repere panel 1920x720.
 * 0.5.2 : mesure en voiture. La bande 0.5.1, dont la position est connue, a
 * servi de mire sur la photo ; les arcs sont ceux du compteur 330/8 reel. */
var ARCS = [
    { center: [420, 345], points: [
        [380, 649], [305, 647], [291, 643], [267, 634], [259, 626], [234, 602],
        [189, 549], [150, 493], [122, 448], [95, 383], [88, 345], [89, 330],
        [97, 300], [114, 270], [140, 239], [189, 189], [236, 149], [287, 115],
        [325, 100], [353, 88], [428, 73], [513, 60], [604, 51], [701, 44]] },
    { center: [1500, 345], points: [
        [1552, 644], [1623, 643], [1635, 641], [1662, 631], [1669, 626], [1700, 598],
        [1748, 537], [1793, 464], [1821, 406], [1840, 356], [1843, 333], [1843, 319],
        [1833, 289], [1827, 277], [1784, 224], [1763, 202], [1713, 166], [1652, 123],
        [1595, 90], [1553, 76], [1490, 65], [1401, 54], [1311, 47], [1212, 40]] }
];
/* Zones des chiffres d'origine [cx, cy, rx, ry] : bande attenuee. */
var KEEP_CLEAR = [
    [446, 583, 20, 20], [343, 583, 28, 20], [276, 514, 28, 20], [220, 429, 28, 20], [187, 343, 36, 20],
    [232, 263, 36, 20], [302, 202, 36, 20], [360, 153, 36, 20], [439, 127, 36, 20], [528, 110, 36, 20],
    [615, 103, 36, 20], [701, 98, 36, 20], [1211, 98, 20, 20], [1340, 105, 20, 20], [1463, 122, 20, 20],
    [1579, 166, 20, 20], [1675, 239, 20, 20], [1729, 335, 20, 20], [1686, 449, 20, 20], [1612, 559, 20, 20],
    [1493, 580, 20, 20]
];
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
function normalize(s) {
    s = s || {};
    var pal = paletteById(s.palette);
    return {
        mode: modeById(s.mode).id,
        palette: pal.id,
        from: wheelIndex(s.from === undefined ? DEFAULTS.from : s.from, DEFAULTS.from),
        to: wheelIndex(s.to === undefined ? DEFAULTS.to : s.to, DEFAULTS.to),
        thickness: clamp(s.thickness === undefined ? pal.thickness : s.thickness, 8, 44),
        halo: clamp(s.halo === undefined ? pal.halo : s.halo, 0, 56),
        intensity: clamp(s.intensity === undefined ? pal.intensity : s.intensity, 0.15, 1),
        offsetX: clamp(s.offsetX || 0, -80, 80),
        offsetY: clamp(s.offsetY || 0, -60, 60),
        scale: clamp(s.scale === undefined ? 1 : s.scale, 0.9, 1.12),
        protect: 0.9
    };
}
/* Stops effectifs selon le mode : preset echantillonne, couleur
 * unie (roulette De), ou degrade De -> Vers le long de l'arceau. */
function stopsFor(cal) {
    cal = normalize(cal);
    if (cal.mode === 'preset') return paletteById(cal.palette).stops;
    if (cal.mode === 'solid') {
        return [[0, WHEEL[cal.from][1]], [1, WHEEL[cal.from][1]]];
    }
    return [[0, WHEEL[cal.from][1]], [1, WHEEL[cal.to][1]]];
}
function themeName(cal) {
    cal = normalize(cal);
    if (cal.mode === 'preset') return paletteById(cal.palette).name;
    if (cal.mode === 'solid') return WHEEL[cal.from][0];
    return WHEEL[cal.from][0] + ' > ' + WHEEL[cal.to][0];
}
function keyOf(cal) {
    cal = normalize(cal);
    return [cal.mode, cal.palette, cal.from, cal.to, cal.thickness, cal.halo,
            cal.intensity, cal.offsetX, cal.offsetY, cal.scale].join('|');
}
/* ---------- OKLab (borne, aucun NaN) ---------- */
function toLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function toSrgb(c) {
    c = clamp(c, 0, 1);
    return 255 * clamp(c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055, 0, 1);
}
function hexToOklab(hex) {
    var rgb = [1, 3, 5].map(function (i) {
        return toLin(parseInt(hex.slice(i, i + 2), 16) / 255);
    });
    var r = rgb[0], g = rgb[1], b = rgb[2];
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
    PALETTES: PALETTES, WHEEL: WHEEL, MODES: MODES, DEFAULTS: DEFAULTS,
    ARCS: ARCS, KEEP_CLEAR: KEEP_CLEAR, W: W, H: H,
    paletteById: paletteById, modeById: modeById, wheelIndex: wheelIndex,
    normalize: normalize, stopsFor: stopsFor, themeName: themeName, keyOf: keyOf,
    catmullRom: catmullRom, makeLUT: makeLUT, lutHex: lutHex
};
