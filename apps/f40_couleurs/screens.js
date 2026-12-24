'use strict';
/**
 * screens.js - ecran central F40 Couleurs : reglages couleurs
 * (Presets / Une couleur / Degrade De-Vers, roulette 24, calibration)
 * et page Diagnostic (musique titre/artiste, regime, temperatures,
 * mode conduite, bouton BC, pressions pneus non disponibles).
 * Meme systeme d'operations que draw.js (rejeu kit dans la voiture,
 * SVG hors voiture). 1600x520, la taille canvas du kit.
 * Aucun menu au compteur : tout se regle ici, a l'arret.
 */
var draw = require('./draw');
var couleursMod = require('./couleurs');

var W = 1600, H = 520;
var BG = '#0b0f16', TEXT = '#f2f5f9', DIM = '#9fb0c3', ACCENT = '#4da3ff',
    AMBER = '#ffb02e', GREEN = '#2fd27a', RED = '#e22739';

function clip(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
function ageText(ms) {
    if (ms === null || ms === undefined || !isFinite(ms)) return 'jamais';
    if (ms < 1000) return ms + ' ms';
    return (ms / 1000).toFixed(1) + ' s';
}

/* ---------- reglages couleurs : ecran central ----------
 * Presets + roulette de couleurs tournable + rangees De/Vers
 * synchronisees + apercu deux arceaux en direct (memes couleurs que
 * le compteur, chiffres 330/8 d'origine seulement en apercu).
 * Controleur : Suivant = focus suivant (tourne la roulette quand
 * elle a le focus), Appliquer = valider. Tactile direct partout.
 * Le bouton Diagnostic (focus retour) ouvre la page Diagnostic. */
var COL_PARAMS = [
    { key: 'thickness', label: 'Epaisseur', unit: ' px', steps: [12, 16, 20, 24, 27, 30, 36, 44] },
    { key: 'halo', label: 'Halo', unit: ' px', steps: [0, 10, 20, 26, 36, 48] },
    { key: 'intensity', label: 'Intensite', unit: ' %', steps: [40, 55, 65, 75, 85, 100] },
    { key: 'offsetX', label: 'Decal. X', unit: ' px', steps: [-40, -24, -12, -6, 0, 6, 12, 24, 40] },
    { key: 'offsetY', label: 'Decal. Y', unit: ' px', steps: [-30, -18, -9, 0, 9, 18, 30] },
    { key: 'scale', label: 'Echelle', unit: ' %', steps: [94, 97, 100, 103, 106, 110] }
];
var COLOUR_RETOUR = { x: 28, y: 14, w: 170, h: 52 };
var WHEEL_C = { x: 288, y: 248, r: 128 };
function colourModeRect(i) { return { x: 560 + i * 340, y: 14, w: 324, h: 52 }; }
function colourPaletteRect(i) {
    return { x: 28 + (i % 2) * 264, y: 92 + Math.floor(i / 2) * 104, w: 252, h: 92 };
}
function colourParamRect(i) { return { x: 28 + i * 260, y: 404, w: 244, h: 72 }; }
function colourWheelDot(i) {
    var a = i / couleursMod.WHEEL.length * Math.PI * 2 - Math.PI / 2;
    return { x: WHEEL_C.x + WHEEL_C.r * Math.cos(a),
             y: WHEEL_C.y + WHEEL_C.r * Math.sin(a) };
}
function colourRowRect(row) {
    return { x: 576, y: row === 'from' ? 92 : 164, w: 150, h: 60 };
}
function colourRowDot(row, i) {
    return { x: 762 + i * 33, y: (row === 'from' ? 92 : 164) + 30 };
}
function colourParamText(param, value) {
    if (param.key === 'intensity' || param.key === 'scale') {
        return Math.round(value * 100) + param.unit;
    }
    return Math.round(value) + param.unit;
}
function focusBox(o, r, focused, selected) {
    o.rrect(r.x, r.y, r.w, r.h, 14, selected ? '#1b2740' : '#121926');
    o.srrect(r.x, r.y, r.w, r.h, 14, focused ? 6 : selected ? 4 : 2,
             focused ? ACCENT : selected ? GREEN : draw.alpha('#5a6572', 0.6));
}
function dotRing(o, x, y, r, c, ring) {
    o.circle(x, y, r, c);
    if (ring) o.arc(x, y, r + 3, r + 7, 0, 360, '#ffffff');
}
/* state : { colour, ui:{focus,row,cursor}, moving, message, active } */
function couleursOps(state) {
    var o = draw.ops();
    var cal = couleursMod.normalize(state.colour);
    var ui = state.ui || couleursMod.defaultUi(cal);
    var eff = Object.assign({}, cal);
    if (ui.focus === 'wheel') eff[ui.row] = ui.cursor;
    o.rect(0, 0, W, H, BG);
    focusBox(o, COLOUR_RETOUR, ui.focus === 'retour', false);
    o.text('Diagnostic', COLOUR_RETOUR.x + COLOUR_RETOUR.w / 2, 50, 30, TEXT,
           { align: 'center', font: 'bold' });
    o.text('F40 Couleurs', 218, 44, 38, TEXT, { font: 'bold' });
    o.text((state.active ? 'ACTIF' : 'BMW d\'origine (off)') +
           (state.statusLine ? ' · ' + state.statusLine : ''), 218, 72, 20,
           state.active ? GREEN : AMBER, { font: 'bold' });
    couleursMod.MODES.forEach(function (m, i) {
        var r = colourModeRect(i);
        focusBox(o, r, ui.focus === 'mode:' + m.id, cal.mode === m.id);
        o.text(m.name, r.x + r.w / 2, r.y + 38, 32, TEXT,
               { align: 'center', font: 'bold' });
    });
    if (state.moving) {
        o.rrect(430, 72, 740, 40, 12, draw.alpha(AMBER, 0.92));
        o.text('En roulant : reglages bloques', 800, 100, 26, '#111111',
               { align: 'center', font: 'bold' });
    }
    if (cal.mode === 'preset') {
        couleursMod.PALETTES.forEach(function (pal, i) {
            var r = colourPaletteRect(i);
            var selected = pal.id === cal.palette;
            focusBox(o, r, ui.focus === 'palette:' + pal.id, selected);
            o.text(pal.name, r.x + r.w / 2, r.y + 38, 32, TEXT,
                   { align: 'center', font: 'bold' });
            [0, 2, 4, 5, 7].forEach(function (si, j) {
                o.circle(r.x + 56 + j * 36, r.y + 68, 14, pal.stops[si][1]);
            });
            if (selected) o.text('OK', r.x + r.w - 20, r.y + 34, 24, GREEN,
                                 { align: 'right', font: 'bold' });
        });
    } else {
        /* roulette : 24 pastilles, curseur gros + anneau, centre nomme */
        if (ui.focus === 'wheel') {
            o.arc(WHEEL_C.x, WHEEL_C.y, WHEEL_C.r + 34, WHEEL_C.r + 40, 0, 360, ACCENT);
        }
        couleursMod.WHEEL.forEach(function (wc, i) {
            var d = colourWheelDot(i);
            dotRing(o, d.x, d.y, i === ui.cursor ? 27 : 21, wc[1], i === ui.cursor);
        });
        o.circle(WHEEL_C.x, WHEEL_C.y, 78, couleursMod.WHEEL[ui.cursor][1]);
        o.rrect(WHEEL_C.x - 105, WHEEL_C.y - 23, 210, 46, 12, draw.alpha('#0b0f16', 0.88));
        o.text(couleursMod.WHEEL[ui.cursor][0], WHEEL_C.x, WHEEL_C.y + 11, 28,
               '#ffffff', { align: 'center', font: 'bold' });
        o.text(ui.row === 'from' ? 'Couleur de depart (bas)' : 'Couleur d\'arrivee (haut)',
               WHEEL_C.x, 404 - 14, 24, DIM, { align: 'center' });
        /* rangees De / Vers synchronisees avec la roulette */
        (cal.mode === 'fade' ? ['from', 'to'] : ['from']).forEach(function (row) {
            var r = colourRowRect(row);
            focusBox(o, r, ui.focus === 'row:' + row, ui.row === row);
            o.text(row === 'from' ? 'De' : 'Vers', r.x + r.w / 2, r.y + 40, 32, TEXT,
                   { align: 'center', font: 'bold' });
            couleursMod.WHEEL.forEach(function (wc, i) {
                var d = colourRowDot(row, i);
                dotRing(o, d.x, d.y, 13, wc[1], eff[row] === i);
            });
        });
    }
    /* apercu miniature deux arceaux, memes couleurs que le compteur */
    var px = 576, py = cal.mode === 'preset' ? 92 : 244;
    var pw = 996, ph = cal.mode === 'preset' ? 296 : 144;
    o.rrect(px, py, pw, ph, 18, '#05070a');
    o.srrect(px, py, pw, ph, 18, 2, draw.alpha('#5a6572', 0.6));
    var sx = pw / 1920, sy = ph / 720;
    o.arc(px + 420 * sx, py + 360 * sy, 300 * sx, 322 * sx, -168, -12, '#39424f');
    o.arc(px + 1340 * sx, py + 360 * sy, 300 * sx, 322 * sx, 12, 168, '#39424f');
    couleursMod.previewSegments(eff).forEach(function (s) {
        o.line(px + s.x1 * sx, py + s.y1 * sy, px + s.x2 * sx, py + s.y2 * sy,
               Math.max(3, eff.thickness * sx), draw.alpha(s.c, 0.35 + 0.65 * eff.intensity));
    });
    o.text('330', px + 560 * sx, py + 120 * sy, 24, '#aeb9c8', { align: 'center' });
    o.text('8', px + 1330 * sx, py + 120 * sy, 24, '#aeb9c8', { align: 'center' });
    o.text('0', px + 430 * sx, py + 390 * sy, 44, TEXT, { align: 'center', font: 'bold' });
    o.text(couleursMod.themeName(eff), px + pw / 2, py + ph - 16, 30,
           TEXT, { align: 'center', font: 'bold' });
    /* reglages : valeur au centre, - a gauche, + a droite (tactile) */
    COL_PARAMS.forEach(function (param, i) {
        var r = colourParamRect(i);
        focusBox(o, r, ui.focus === 'param:' + param.key, false);
        o.text('-', r.x + 30, r.y + 50, 40, DIM, { align: 'center', font: 'bold' });
        o.text('+', r.x + r.w - 30, r.y + 50, 40, DIM, { align: 'center', font: 'bold' });
        o.text(param.label, r.x + r.w / 2, r.y + 30, 24, DIM, { align: 'center' });
        o.text(colourParamText(param, cal[param.key]), r.x + r.w / 2, r.y + 62, 30,
               TEXT, { align: 'center', font: 'bold' });
    });
    o.text(state.message ||
           'Suivant : focus / tourne la roulette · Appliquer : valider · tactile direct.',
           28, H - 14, 25, state.message ? AMBER : DIM);
    return o.list;
}


/* ---------- page Diagnostic ecran central ----------
 * d : { version, model, diag, overlay, settingsLine, colourLine }
 * Pressions pneus : aucun signal TPMS declare dans app.json (non
 * prouve sur cette voiture) : « non disponible », jamais invente.
 * Musique : titre/artiste seulement si le signal media est frais. */
function diagOps(d) {
    var o = draw.ops();
    o.rect(0, 0, W, H, BG);
    o.text('Diagnostic F40 Couleurs ' + (d.version || ''), 28, 50, 38, TEXT, { font: 'bold' });
    o.text(clip(d.colourLine || '', 44), W - 28, 50, 26, ACCENT, { align: 'right' });
    var m = d.model, g = d.diag, ov = d.overlay || {};
    var left = [
        ['Musique', m.media && (m.media.title || m.media.artist)
            ? (m.media.title || '') + (m.media.artist ? ' - ' + m.media.artist : '') +
              ' (' + (m.media.source || '?') + ')'
            : 'non disponible (signal absent ou rien en lecture)',
         'age ' + ageText(g.ages.media) + ' · n=' +
         ((g.counts.mediaHmi || 0) + (g.counts.mediaCarplay || 0))],
        ['Regime', m.rpm === null ? 'non disponible' : Math.round(m.rpm) + ' tr/min',
         'age ' + ageText(g.ages.rpm) + ' · n=' + (g.counts.rpm || 0)],
        ['Temperatures', (m.oilC === null && m.coolantC === null)
            ? 'non disponible (aucune donnee CDS)'
            : 'huile ' + (m.oilC === null ? '--' : Math.round(m.oilC) + '°C') +
              ' · refroid. ' + (m.coolantC === null ? '--' : Math.round(m.coolantC) + '°C'),
         'age ' + ageText(g.ages.temps) + ' · n=' + (g.counts.temps || 0) +
         ' · brut ' + clip(g.raw.temps || 'jamais recu', 34)],
        ['Pressions pneus', 'non disponible (signal TPMS non branche, non prouve)',
         'aucune valeur inventee ; voyant natif BMW seul'],
        ['Vitesse', m.speedKmh === null ? 'non disponible' : m.speedKmh.toFixed(1) + ' km/h',
         'age ' + ageText(g.ages.speed) + ' · n=' + (g.counts.speed || 0) +
         (m.moving ? ' · en roulant : reglages bloques' : ' · a l\'arret ou inconnue')],
        ['Mode conduite', m.mode ? m.mode + ' (signal voiture frais)'
            : 'non disponible (signal absent ou perime, choix manuel garde)',
         'age ' + ageText(g.ages.mode) + ' · n=' + (g.counts.mode || 0) +
         ' · brut ' + clip(g.raw.mode || 'jamais recu', 34)],
        ['Bouton BC', 'appuis ' + (g.bc ? g.bc.count : 0) +
            (g.bc && g.bc.held ? ' · TENU' : '') +
            ' · octet commodo ' + (g.bc && g.bc.byte !== null && g.bc.byte !== undefined ? g.bc.byte : '--'),
         'cycle palettes a l\'arret seulement ; pages BC natives BMW inchangées'],
        ['Palette affichee', clip(d.colourLine || '--', 54),
         'source overlay : ' + (ov.colourSource || 'manuel')]
    ];
    var y = 104;
    left.forEach(function (row) {
        o.text(row[0], 28, y, 24, DIM, { font: 'bold' });
        o.text(clip(row[1], 56), 300, y, 24, TEXT);
        o.text(clip(row[2], 62), 300, y + 23, 19, DIM);
        y += 44;
    });
    var right = [
        'cluster-render : ' + (ov.ready ? 'pret' : 'PAS PRET') +
            ' · calque ' + (ov.shown ? 'affiche' : 'cache (BMW seul)') +
            (ov.layersTotal ? ' tuiles ' +
                (ov.layersTotal - (ov.layersFailed || 0)) + '/' + ov.layersTotal : ''),
        'cibles : ' + (ov.targets || '?') + ' · backend ' + (ov.backend || '?'),
        'reconnexions : ' + (ov.connects || 0) +
            ' · frames ' + (ov.framesSent || 0) + ' · derniere ' + ageText(ov.lastFrameAgeMs),
        'masquages : ' + (ov.hideCount || 0) + ' · affichages ' + (ov.showCount || 0) +
            (ov.hideReason ? ' · dernier : ' + clip(ov.hideReason, 40) : ''),
        'erreur : ' + clip(ov.lastError || 'aucune', 58),
        'file : ' + (ov.pendingMessages || 0) + ' msg · ' +
            Math.round((ov.pendingBytes || 0) / 1024) + ' Ko' +
            (ov.blocked ? ' · BLOQUEE' : ''),
        'reglages : ' + clip(d.settingsLine || '', 58),
        'Abonnements signaux :'
    ];
    Object.keys(g.sub || {}).sort().forEach(function (k) {
        right.push('  ' + k + ' : ' + g.sub[k]);
    });
    y = 104;
    right.slice(0, 15).forEach(function (line) {
        o.text(clip(line, 62), 880, y, 23, /PAS PRET|erreur : [^a]/.test(line) ? RED : TEXT);
        y += 27;
    });
    o.text('Photo de cet ecran = tout ce qu\'il faut pour corriger un signal. Aucun VIN, rien n\'est envoye.',
           28, H - 16, 23, DIM);
    return o.list;
}

module.exports = {
    W: W, H: H, clip: clip, ageText: ageText,
    couleursOps: couleursOps, diagOps: diagOps, COL_PARAMS: COL_PARAMS,
    colourModeRect: colourModeRect, colourPaletteRect: colourPaletteRect,
    colourParamRect: colourParamRect, colourWheelDot: colourWheelDot,
    colourRowRect: colourRowRect, colourRowDot: colourRowDot,
    COLOUR_RETOUR: COLOUR_RETOUR, WHEEL_C: WHEEL_C
};
