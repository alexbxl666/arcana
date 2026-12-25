'use strict';
/**
 * couleurs.js - mode Couleurs (0.8.1) : bande degradee seule, posee
 * sur les arceaux du compteur d'origine (geometrie 330 / 8 mesuree
 * sur photo redressee 1920x720, a calibrer gare). Aucun chiffre
 * redessine, centre/bas/voyants BMW intacts : le calque est 100 %
 * transparent hors bande. Degrade OKLab, zones chiffres attenuees,
 * cache borne a 3 rendus (palettes des modes pre-rendues garees).
 */
/* Palettes echantillonnees sur captures reelles du rendu vise :
 * 8 stops du bas (0) vers le haut (1), epaisseur/halo/intensite
 * par defaut 27/20/0.75 (Mono 0.65). Chiffres d'origine lisibles :
 * zones attenuees plus bas (KEEP_CLEAR). */
var PALETTES = [
    { id: 'sunset', name: 'Sunset', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#dc9554'], [0.15, '#e39756'], [0.3, '#d78e48'], [0.45, '#c66751'],
              [0.6, '#d14467'], [0.75, '#a8348d'], [0.9, '#7626c3'], [1, '#7526cb']] },
    { id: 'ice', name: 'Ice', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#bddbe6'], [0.15, '#a6c7d2'], [0.3, '#b9dbe5'], [0.45, '#91bfe4'],
              [0.6, '#58a1e2'], [0.75, '#3c76d8'], [0.9, '#1c39d6'], [1, '#1c39cf']] },
    { id: 'aurora', name: 'Aurora', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#84d892'], [0.15, '#6fd487'], [0.3, '#76dc90'], [0.45, '#6abba0'],
              [0.6, '#5bb0bf'], [0.75, '#527dce'], [0.9, '#7f42e4'], [1, '#843ee0']] },
    { id: 'toxic', name: 'Toxic', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#d2e768'], [0.15, '#cde95f'], [0.3, '#caea61'], [0.45, '#b3ee72'],
              [0.6, '#76db54'], [0.75, '#62c05a'], [0.9, '#4ba06f'], [1, '#4aa06f']] },
    { id: 'm', name: 'M', thickness: 27, halo: 20, intensity: 0.75,
      stops: [[0, '#6b9ae0'], [0.15, '#5a95e0'], [0.3, '#5a8fdb'], [0.45, '#536fcd'],
              [0.6, '#3031bf'], [0.75, '#5f2676'], [0.9, '#bc2c24'], [1, '#c12c23']] },
    { id: 'mono', name: 'Mono', thickness: 27, halo: 20, intensity: 0.65,
      stops: [[0, '#ffe0b8'], [0.15, '#ffe0b8'], [0.3, '#ffe2bc'], [0.45, '#ffe4c1'],
              [0.6, '#ffe6c6'], [0.75, '#ffe9cc'], [0.9, '#ffecd2'], [1, '#ffedd5']] }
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
    { id: 'solid', name: 'Une couleur' },
    { id: 'fade', name: 'Degrade' },
    { id: 'preset', name: 'Presets' }
];
var DEFAULTS = {
    mode: 'preset', palette: 'sunset', from: 2, to: 17,
    thickness: 27, halo: 20, intensity: 0.75,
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
/* Cache borne a 3 entrees LRU (0.9.0) : les 3 palettes liees
 * aux modes de conduite peuvent etre pre-rendues garees, donc
 * une bascule Comfort/Sport/Eco en roulant ne fait aucun calcul
 * lourd (simple envoi du rendu deja pret). Jamais plus de 3
 * rendus en RAM (~5,5 Mo chacun), le plus ancien sort. */
var CACHE_MAX = 3;
var cache = [];   /* [{key, cal, data, width, height}], recent en fin */
function cacheGet(key) {
    for (var i = 0; i < cache.length; i++) {
        if (cache[i].key === key) {
            var hit = cache.splice(i, 1)[0];
            cache.push(hit);
            return hit;
        }
    }
    return null;
}
function isCached(settings) {
    var key = keyOf(normalize(settings));
    return cache.some(function (e) { return e.key === key; });
}
function render(settings) {
    var cal = normalize(settings), key = keyOf(cal);
    var hit = cacheGet(key);
    if (hit) return hit;
    var data = new Uint8ClampedArray(W * H * 4);
    var lut = makeLUT(stopsFor(cal));
    ARCS.forEach(function (arc) {
        paintBand(data, catmullRom(arc.points).map(function (p) { return tx(p, cal); }),
                  tx(arc.center, cal), lut, cal);
    });
    protectDigits(data, cal);
    var entry = { key: key, cal: cal, data: data, width: W, height: H };
    cache.push(entry);
    while (cache.length > CACHE_MAX) cache.shift();
    return entry;
}
/* Pre-rendu borne (gare seulement, appele par main.js un rendu
 * par tick) : retourne true si tout est deja en cache. */
function preRender(settingsList) {
    var pending = (settingsList || []).filter(function (st) {
        return !isCached(st);
    });
    if (pending.length) render(pending[0]);
    return pending.length <= 1;
}
function cacheSize() { return cache.length; }
function clearCache() { cache = []; }
/* Palette suivante (appui long BC en mode Couleurs, gare). */
function nextPalette(id) {
    var i = 0;
    PALETTES.forEach(function (pal, j) { if (pal.id === id) i = j; });
    return PALETTES[(i + 1) % PALETTES.length];
}
/* Palette liee au mode de conduite reel : mapping reglable
 * ecran central, repli palette courante si mode inconnu.
 * ADAPTIVE suit COMFORT. Aucun mode invente : l'appelant ne
 * passe que le mode signale par la voiture. */
var MODE_PALETTE_DEFAULTS = { SPORT: 'm', COMFORT: 'ice', 'ECO PRO': 'toxic' };
function paletteForMode(mode, mapping) {
    var m = mode === 'ADAPTIVE' ? 'COMFORT' : mode;
    if (!MODE_PALETTE_DEFAULTS[m]) return null;
    var id = mapping && mapping[m];
    return paletteById(id || MODE_PALETTE_DEFAULTS[m]).id;
}
/* Segments colores pour apercus (galerie / ecran central / SVG) :
 * memes arceaux et memes couleurs que le rendu compteur. */
function previewSegments(settings) {
    var cal = typeof settings === 'string' || !settings
        ? normalize({ palette: settings }) : normalize(settings);
    var lut = makeLUT(stopsFor(cal)), out = [];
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

/* ---------- ecran central : logique roulette / De-Vers / modes ----------
 * Pure et testable. ui = { focus, row, cursor } ; action 'next'
 * (Suivant : focus suivant, ou tourne la roulette quand elle a le
 * focus) / 'press' (Appliquer : valider, couleur suivante sur la
 * roulette validee avance au focus suivant). locked = en roulant
 * ou vitesse inconnue : aucun changement, sauf Retour. */
var PARAM_KEYS = ['thickness', 'halo', 'intensity', 'offsetX', 'offsetY', 'scale'];
function focusIds(cal) {
    cal = normalize(cal);
    var ids = ['retour', 'mode:solid', 'mode:fade', 'mode:preset'];
    if (cal.mode === 'preset') {
        PALETTES.forEach(function (pal) { ids.push('palette:' + pal.id); });
    } else {
        ids.push('wheel', 'row:from');
        if (cal.mode === 'fade') ids.push('row:to');
    }
    PARAM_KEYS.forEach(function (k) { ids.push('param:' + k); });
    return ids;
}
function defaultUi(cal) {
    cal = normalize(cal);
    return { focus: cal.mode === 'preset' ? 'palette:' + cal.palette : 'wheel',
             row: 'from', cursor: cal.from };
}
function inputUi(ui, cal, action, locked) {
    cal = normalize(cal);
    ui = { focus: ui.focus, row: ui.row === 'to' ? 'to' : 'from',
           cursor: wheelIndex(ui.cursor, cal.from) };
    var ids = focusIds(cal);
    if (ids.indexOf(ui.focus) < 0) ui.focus = ids[1];
    var out = { ui: ui, patch: null, exit: false, param: null };
    if (locked && ui.focus !== 'retour') return out;
    function advance() {
        var l = focusIds(cal);
        ui.focus = l[(l.indexOf(ui.focus) + 1) % l.length];
        ui.cursor = cal[ui.row];
    }
    if (action === 'next') {
        if (ui.focus === 'wheel') {
            ui.cursor = wheelIndex(ui.cursor + 1, 0);
            out.patch = {}; out.patch[ui.row] = ui.cursor;
        } else advance();
        return out;
    }
    if (action !== 'press') return out;
    var parts = ui.focus.split(':'), kind = parts[0], v = parts[1];
    if (kind === 'retour') { out.exit = true; return out; }
    if (kind === 'mode') {
        out.patch = { mode: v };
        ui.row = 'from'; ui.cursor = cal.from;
        ui.focus = v === 'preset' ? 'palette:' + cal.palette : 'wheel';
    } else if (kind === 'palette') {
        var pal = paletteById(v);
        out.patch = { mode: 'preset', palette: pal.id, thickness: pal.thickness,
                      halo: pal.halo, intensity: pal.intensity };
    } else if (kind === 'row') {
        ui.row = v; ui.cursor = cal[v]; ui.focus = 'wheel';
    } else if (kind === 'wheel') {
        out.patch = {}; out.patch[ui.row] = ui.cursor;
        advance();
    } else if (kind === 'param') {
        out.param = v;
    }
    return out;
}
module.exports = {
    PALETTES: PALETTES, WHEEL: WHEEL, MODES: MODES, DEFAULTS: DEFAULTS,
    ARCS: ARCS, KEEP_CLEAR: KEEP_CLEAR, W: W, H: H,
    paletteById: paletteById, modeById: modeById, wheelIndex: wheelIndex,
    normalize: normalize, stopsFor: stopsFor, themeName: themeName, keyOf: keyOf,
    focusIds: focusIds, defaultUi: defaultUi, inputUi: inputUi,
    render: render, cacheSize: cacheSize, clearCache: clearCache,
    CACHE_MAX: CACHE_MAX, isCached: isCached, preRender: preRender,
    nextPalette: nextPalette, paletteForMode: paletteForMode,
    MODE_PALETTE_DEFAULTS: MODE_PALETTE_DEFAULTS,
    previewSegments: previewSegments, makeLUT: makeLUT, lutHex: lutHex
};
