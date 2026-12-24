'use strict';
/**
 * couleurs.js - mode Couleurs (0.8.0) : bande degradee seule, posee
 * sur les arceaux du compteur d'origine (geometrie 330 / 8 mesuree
 * sur photo redressee 1920x720, a calibrer gare). Aucun chiffre
 * redessine, centre/bas/voyants BMW intacts : le calque est 100 %
 * transparent hors bande. Degrade OKLab, zones chiffres attenuees,
 * une seule palette pre-rendue a la fois (cache a 1 entree).
 */
var PALETTES = [
    { id: 'sunset', name: 'Sunset', colors: ['#ff7a18', '#ff3d8b', '#8b3dff'] },
    { id: 'ice', name: 'Ice', colors: ['#7df9ff', '#22b8ff', '#2145ff'] },
    { id: 'aurora', name: 'Aurora', colors: ['#32ff8f', '#14d9c4', '#8a4dff'] },
    { id: 'toxic', name: 'Toxic', colors: ['#39ff14', '#aaff00', '#ffe600'] },
    { id: 'm', name: 'M', colors: ['#5ec8ff', '#173c9e', '#ff1f2d'] },
    { id: 'mono', name: 'Mono', colors: ['#ffe2bd', '#ffd6a0', '#fff0dc'] }
];
var DEFAULTS = {
    palette: 'sunset', thickness: 22, halo: 26, intensity: 0.85,
    offsetX: 0, offsetY: 0, scale: 1, protect: 0.9
};
/* Du 0 (bas) vers le maximum (haut), repere panel 1920x720. */
var ARCS = [
    { center: [420, 340], points: [
        [330, 666], [277, 661], [244, 656], [211, 636], [178, 603], [142, 554],
        [112, 501], [86, 435], [69, 376], [69, 323], [86, 283], [112, 244],
        [152, 198], [211, 145], [277, 102], [330, 82], [409, 71], [494, 64],
        [606, 58]] },
    { center: [1340, 340], points: [
        [1356, 659], [1409, 658], [1442, 649], [1468, 623], [1508, 574],
        [1547, 514], [1567, 468], [1590, 422], [1603, 369], [1603, 330],
        [1580, 290], [1537, 236], [1488, 191], [1435, 145], [1389, 107],
        [1316, 92], [1218, 77], [1132, 69], [1058, 64]] }
];
/* Zones des chiffres d'origine [cx, cy, rx, ry] : bande attenuee. */
var KEEP_CLEAR = [
    [391, 603, 17, 23], [301, 605, 27, 18], [239, 536, 27, 18], [188, 450, 27, 18],
    [153, 363, 33, 18], [191, 281, 33, 18], [250, 221, 33, 18], [303, 171, 33, 18],
    [373, 144, 35, 17], [453, 128, 33, 17], [531, 121, 33, 17], [608, 117, 33, 17],
    [1059, 119, 17, 23], [1170, 128, 17, 23], [1279, 145, 17, 23], [1378, 190, 17, 23],
    [1461, 264, 17, 23], [1508, 361, 17, 23], [1468, 473, 17, 23], [1407, 580, 15, 23],
    [1304, 599, 17, 23]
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
    return PALETTES[0];
}
function normalize(s) {
    s = s || {};
    return {
        palette: paletteById(s.palette).id,
        thickness: clamp(s.thickness === undefined ? DEFAULTS.thickness : s.thickness, 8, 40),
        halo: clamp(s.halo === undefined ? DEFAULTS.halo : s.halo, 0, 56),
        intensity: clamp(s.intensity === undefined ? DEFAULTS.intensity : s.intensity, 0.15, 1),
        offsetX: clamp(s.offsetX || 0, -80, 80),
        offsetY: clamp(s.offsetY || 0, -60, 60),
        scale: clamp(s.scale === undefined ? 1 : s.scale, 0.9, 1.12),
        protect: 0.9
    };
}
function keyOf(cal) {
    return [cal.palette, cal.thickness, cal.halo, cal.intensity,
            cal.offsetX, cal.offsetY, cal.scale].join('|');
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
function makeLUT(colors) {
    var lab = colors.map(hexToOklab), out = [];
    for (var i = 0; i < 256; i++) {
        var p = i / 255 * (lab.length - 1);
        var k = Math.min(Math.floor(p), lab.length - 2), f = p - k;
        out.push(oklabToRgb(lab[k].map(function (v, j) {
            return v + (lab[k + 1][j] - v) * f;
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
function tx(pt, cal) {
    return [960 + (pt[0] - 960) * cal.scale + cal.offsetX,
            360 + (pt[1] - 360) * cal.scale + cal.offsetY];
}
function blend(data, i, rgb, a) {
    var under = data[i + 3] / 255 * (1 - a), out = a + under;
    if (out <= 0) return;
    for (var j = 0; j < 3; j++) {
        data[i + j] = (rgb[j] * a + data[i + j] * under) / out;
    }
    data[i + 3] = 255 * out;
}
function paintBand(data, pts, center, lut, cal) {
    var reach = cal.thickness + cal.halo;
    var lens = [], total = 0, i;
    for (i = 1; i < pts.length; i++) {
        var d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        lens.push(d); total += d;
    }
    var best = new Float32Array(W * H).fill(Infinity);
    var prog = new Float32Array(W * H);
    var side = new Int8Array(W * H);
    var run = 0;
    for (i = 0; i < lens.length; i++) {
        var ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0], by = pts[i + 1][1];
        var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
        var inward = Math.sign(dx * (center[1] - ay) - dy * (center[0] - ax));
        var x0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach));
        var x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + reach));
        var y0 = Math.max(0, Math.floor(Math.min(ay, by) - reach));
        var y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + reach));
        for (var y = y0; y <= y1; y++) {
            for (var x = x0; x <= x1; x++) {
                var u = ((x - ax) * dx + (y - ay) * dy) / l2;
                var t = clamp(u, 0, 1);
                var dist = Math.hypot(x - ax - t * dx, y - ay - t * dy);
                var k = y * W + x;
                if (dist < best[k]) {
                    best[k] = dist;
                    prog[k] = (run + t * lens[i]) / total;
                    var beyond = (i === 0 && u < 0) || (i === lens.length - 1 && u > 1);
                    side[k] = beyond ? 0
                        : (Math.sign(dx * (y - ay) - dy * (x - ax)) === inward ? 1 : -1);
                }
            }
        }
        run += lens[i];
    }
    for (var k2 = 0; k2 < best.length; k2++) {
        if (!side[k2] || best[k2] > reach) continue;
        var dd = best[k2] * side[k2], th = cal.thickness, a;
        if (dd < 0) a = 1 - smooth(0, 3, -dd);
        else if (dd < th) a = 1 - 0.55 * smooth(0, th, dd);
        else a = 0.45 * (1 - smooth(th, reach, dd));
        a *= smooth(0, 0.03, prog[k2]) * (1 - smooth(0.97, 1, prog[k2])) * cal.intensity;
        if (a <= 0) continue;
        blend(data, 4 * k2, lut[Math.round(prog[k2] * 255)], clamp(a, 0, 1));
    }
}
function protectDigits(data, cal) {
    KEEP_CLEAR.forEach(function (z) {
        var c = tx([z[0], z[1]], cal), rx = z[2] * cal.scale, ry = z[3] * cal.scale;
        var y0 = Math.max(0, Math.floor(c[1] - ry * 1.4));
        var y1 = Math.min(H, Math.ceil(c[1] + ry * 1.4));
        var x0 = Math.max(0, Math.floor(c[0] - rx * 1.4));
        var x1 = Math.min(W, Math.ceil(c[0] + rx * 1.4));
        for (var py = y0; py < y1; py++) {
            for (var px = x0; px < x1; px++) {
                var r = Math.hypot((px - c[0]) / rx, (py - c[1]) / ry);
                data[4 * (py * W + px) + 3] *= 1 - cal.protect * (1 - smooth(0.9, 1.4, r));
            }
        }
    });
}
/* Cache a une seule entree : changer de palette/calibration libere
 * l'ancien rendu (memoire bornee, jamais 6 palettes en RAM). */
var cache = null;
function render(settings) {
    var cal = normalize(settings), key = keyOf(cal);
    if (cache && cache.key === key) return cache;
    var data = new Uint8ClampedArray(W * H * 4);
    var lut = makeLUT(paletteById(cal.palette).colors);
    ARCS.forEach(function (arc) {
        paintBand(data, catmullRom(arc.points).map(function (p) { return tx(p, cal); }),
                  tx(arc.center, cal), lut, cal);
    });
    protectDigits(data, cal);
    cache = { key: key, cal: cal, data: data, width: W, height: H };
    return cache;
}
function cacheSize() { return cache ? 1 : 0; }
function clearCache() { cache = null; }
/* Segments colores pour apercus (galerie / ecran central / SVG) :
 * memes arceaux et memes couleurs que le rendu compteur. */
function previewSegments(paletteId) {
    var lut = makeLUT(paletteById(paletteId).colors), out = [];
    ARCS.forEach(function (arc) {
        var pts = catmullRom(arc.points, 4), lens = [], total = 0, i;
        for (i = 1; i < pts.length; i++) {
            var d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
            lens.push(d); total += d;
        }
        var run = 0;
        for (i = 0; i < lens.length; i++) {
            out.push({ x1: pts[i][0], y1: pts[i][1], x2: pts[i + 1][0],
                       y2: pts[i + 1][1], c: lutHex(lut, (run + lens[i] / 2) / total) });
            run += lens[i];
        }
    });
    return out;
}
module.exports = {
    PALETTES: PALETTES, DEFAULTS: DEFAULTS, ARCS: ARCS, KEEP_CLEAR: KEEP_CLEAR,
    W: W, H: H, paletteById: paletteById, normalize: normalize, keyOf: keyOf,
    render: render, cacheSize: cacheSize, clearCache: clearCache,
    previewSegments: previewSegments, makeLUT: makeLUT, lutHex: lutHex
};
