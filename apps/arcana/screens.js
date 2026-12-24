'use strict';
/**
 * screens.js - ecran central ARCANA premium : fond bleu nuit,
 * roulette de couleurs a reflet, onglets en capsule, rangees
 * De/Vers, cartes Presets a bande degradee, apercu arceaux,
 * curseurs fins, bouton Calage, focus lisere bleu pale, voile
 * "Reglages en pause" en roulant. Page Diagnostic conservee.
 * Meme systeme d'operations que draw.js (rejeu kit dans la
 * voiture, SVG/PNG hors voiture). 1600x520, taille canvas du kit :
 * le design 1920x720 de reference est adapte a cette taille reelle.
 * Aucun menu au compteur : tout se regle ici, a l'arret.
 */
var draw = require('./draw');
var couleursMod = require('./couleurs');

var W = 1600, H = 520;
var BG = '#05070f', TEXT = '#eef2ff', DIM = '#8b96ba', ACCENT = '#b9c8ff',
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

/* ---------- reglages couleurs premium : ecran central ---------- */
var COL_PARAMS = [
    { key: 'thickness', label: 'Epaisseur', unit: ' px', steps: [12, 16, 20, 24, 27, 30, 36, 44], min: 10, max: 44 },
    { key: 'halo', label: 'Halo', unit: ' px', steps: [0, 10, 20, 26, 36, 48], min: 0, max: 48 },
    { key: 'intensity', label: 'Intensite', unit: ' %', steps: [40, 55, 65, 75, 85, 100], min: 20, max: 100 },
    { key: 'offsetX', label: 'Horizontal', unit: ' px', steps: [-40, -24, -12, -6, 0, 6, 12, 24, 40], min: -60, max: 60 },
    { key: 'offsetY', label: 'Vertical', unit: ' px', steps: [-30, -18, -9, 0, 9, 18, 30], min: -60, max: 60 },
    { key: 'scale', label: 'Echelle', unit: ' %', steps: [94, 97, 100, 103, 106, 110], min: 90, max: 110 }
];
var COLOUR_RETOUR = { x: 28, y: 18, w: 60, h: 60 };
var COLOUR_CAL = { x: 404, y: 24, w: 142, h: 48 };
var WHEEL_C = { x: 290, y: 292, r: 148 };
function colourModeRect(i) { return { x: 572 + i * 334, y: 18, w: 326, h: 60 }; }
function colourPaletteRect(i) {
    return { x: 566 + (i % 3) * 340, y: 96 + Math.floor(i / 3) * 88, w: 324, h: 76 };
}
function colourParamRect(i) { return { x: 566 + i * 340, y: 424, w: 324, h: 76 }; }
function colourWheelDot(i) {
    var a = i / couleursMod.WHEEL.length * Math.PI * 2 - Math.PI / 2;
    return { x: WHEEL_C.x + WHEEL_C.r * Math.cos(a),
             y: WHEEL_C.y + WHEEL_C.r * Math.sin(a) };
}
function colourRowRect(row) {
    return { x: 566, y: row === 'from' ? 96 : 164, w: 104, h: 56 };
}
function colourRowDot(row, i) {
    return { x: 712 + i * 36.4, y: (row === 'from' ? 96 : 164) + 28 };
}
function colourParamText(param, value) {
    if (param.key === 'intensity' || param.key === 'scale') {
        return Math.round(value * 100) + param.unit;
    }
    return Math.round(value) + param.unit;
}
function colourParamValue(param, cal) {
    return (param.key === 'intensity' || param.key === 'scale')
        ? cal[param.key] * 100 : cal[param.key];
}
/* Surface premium : voile bleu pale translucide + liseré fin. */
function surface(o, r, radius, strong) {
    o.rrect(r.x, r.y, r.w, r.h, radius,
            draw.alpha('#96aaff', strong ? 0.2 : 0.07));
    o.srrect(r.x, r.y, r.w, r.h, radius, 1.5,
             draw.alpha('#96aaff', strong ? 0.45 : 0.18));
}
/* Focus : lisere bleu pale lumineux, jamais un cadre grossier. */
function focusHalo(o, r, radius) {
    o.srrect(r.x - 5, r.y - 5, r.w + 10, r.h + 10, radius + 5, 5,
             draw.alpha('#7f9cff', 0.35));
    o.srrect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, radius + 3, 2.5,
             draw.alpha('#c9d5ff', 0.95));
}
/* Pastille a reflet : sphere douce, reflet blanc en haut a gauche. */
function orb(o, x, y, r, c, selected) {
    if (selected) {
        o.circle(x, y, r + 9, draw.alpha(c, 0.35));
        o.arc(x, y, r + 4, r + 7, 0, 360, '#ffffff');
    }
    o.circle(x, y, r, c);
    o.circle(x - r * 0.35, y - r * 0.42, r * 0.38,
             draw.alpha('#ffffff', 0.4));
}
/* Bande degradee d'une carte preset, segments fins. */
function gradientBand(o, x, y, w, h, pal) {
    var lut = couleursMod.makeLUT(pal.stops), n = 36;
    for (var i = 0; i < n; i++) {
        o.rect(x + w * i / n, y, w / n + 1, h,
               couleursMod.lutHex(lut, (i + 0.5) / n));
    }
}
/* state : { colour, ui:{focus,row,cursor,calib}, moving, message,
 *           active, statusLine } */
function couleursOps(state) {
    var o = draw.ops();
    var cal = couleursMod.normalize(state.colour);
    var ui = state.ui || couleursMod.defaultUi(cal);
    var eff = Object.assign({}, cal);
    if (ui.focus === 'wheel') eff[ui.row] = ui.cursor;
    /* fond bleu nuit + lueur radiale douce haut-gauche (cercles
     * translucides concentriques, le kit n'a pas de degrade) */
    o.rect(0, 0, W, H, BG);
    [560, 440, 330, 230, 140].forEach(function (r, i) {
        o.circle(430, 210, r, draw.alpha('#1a2450', 0.05 + i * 0.035));
    });
    var selColour = couleursMod.WHEEL[ui.cursor][1];
    o.circle(WHEEL_C.x, WHEEL_C.y, 205, draw.alpha(selColour, 0.1));
    o.circle(WHEEL_C.x, WHEEL_C.y, 180, draw.alpha(selColour, 0.08));
    /* en-tete : retour rond (Diagnostic), titre, Calage, onglets */
    surface(o, COLOUR_RETOUR, 30, false);
    o.line(66, 38, 52, 48, 3, '#dbe3ff');
    o.line(52, 48, 66, 58, 3, '#dbe3ff');
    if (ui.focus === 'retour') focusHalo(o, COLOUR_RETOUR, 30);
    o.text('ARCANA', 106, 46, 40, '#ffffff', { spacing: 3 });
    o.text((state.active ? 'ACTIF' : 'BMW d\'origine (off)') +
           (state.statusLine ? ' · ' + state.statusLine : ''), 108, 74, 19,
           state.active ? GREEN : AMBER);
    surface(o, COLOUR_CAL, 24, !!ui.calib);
    o.text(ui.calib ? 'Termine' : 'Calage', COLOUR_CAL.x + COLOUR_CAL.w / 2,
           COLOUR_CAL.y + 32, 23, ui.calib ? '#ffffff' : DIM,
           { align: 'center' });
    if (ui.focus === 'cal') focusHalo(o, COLOUR_CAL, 24);
    surface(o, { x: 566, y: 18, w: 1006, h: 60 }, 30, false);
    couleursMod.MODES.forEach(function (m, i) {
        var r = colourModeRect(i);
        if (cal.mode === m.id) {
            o.rrect(r.x + 5, r.y + 5, r.w - 10, r.h - 10, 25,
                    draw.alpha('#96aaff', 0.3));
        }
        o.text(m.name, r.x + r.w / 2, r.y + 40, 27,
               cal.mode === m.id ? '#ffffff' : DIM,
               { align: 'center', font: cal.mode === m.id ? 'bold' : 'label' });
        if (ui.focus === 'mode:' + m.id) focusHalo(o, r, 30);
    });
    /* roulette gauche : anneau, 24 pastilles, centre nomme */
    var wheelOff = cal.mode === 'preset';
    o.arc(WHEEL_C.x, WHEEL_C.y, WHEEL_C.r - 26, WHEEL_C.r + 26, 0, 360,
          draw.alpha('#96aaff', wheelOff ? 0.04 : 0.07));
    couleursMod.WHEEL.forEach(function (wc, i) {
        var d = colourWheelDot(i);
        var c = wheelOff ? draw.alpha(wc[1], 0.3) : wc[1];
        orb(o, d.x, d.y, i === ui.cursor && !wheelOff ? 28 : 21, c,
            i === ui.cursor && !wheelOff);
    });
    if (ui.focus === 'wheel' && !wheelOff) {
        o.arc(WHEEL_C.x, WHEEL_C.y, WHEEL_C.r + 38, WHEEL_C.r + 41, 0, 360,
              draw.alpha('#c9d5ff', 0.9));
    }
    orb(o, WHEEL_C.x, WHEEL_C.y - 24, 56,
        wheelOff ? draw.alpha(selColour, 0.35) : selColour, false);
    o.text(couleursMod.WHEEL[ui.cursor][0], WHEEL_C.x, WHEEL_C.y + 62, 32,
           '#ffffff', { align: 'center', spacing: 1 });
    o.text(cal.mode === 'solid' ? 'Toute la bande'
           : ui.row === 'from' ? 'Depart, en bas' : 'Arrivee, en haut',
           WHEEL_C.x, WHEEL_C.y + 94, 20, DIM, { align: 'center' });
    o.text('Diagnostic : bouton retour', WHEEL_C.x, H - 16, 19, DIM,
           { align: 'center' });
    if (cal.mode === 'preset') {
        /* cartes presets : nom + bande degradee, choisie soulevee */
        couleursMod.PALETTES.forEach(function (pal, i) {
            var r = colourPaletteRect(i);
            var selected = pal.id === cal.palette;
            var lift = selected ? 4 : 0;
            var rr2 = { x: r.x - lift, y: r.y - lift,
                        w: r.w + 2 * lift, h: r.h + 2 * lift };
            surface(o, rr2, 20, selected);
            o.text(pal.name, rr2.x + 24, rr2.y + 47, 26,
                   selected ? '#ffffff' : '#a5b0d2',
                   { font: selected ? 'bold' : 'label' });
            if (selected) {
                o.rrect(rr2.x + 128, rr2.y + 24, 176, 16, 8,
                        draw.alpha(pal.stops[4][1], 0.45));
            }
            gradientBand(o, rr2.x + 132, rr2.y + 28, 168, 9, pal);
            if (ui.focus === 'palette:' + pal.id) focusHalo(o, r, 20);
        });
    } else {
        /* rangees De / Vers synchronisees avec la roulette */
        (cal.mode === 'fade' ? ['from', 'to'] : ['from']).forEach(function (row) {
            var r = colourRowRect(row);
            surface(o, r, 28, ui.row === row);
            o.text(cal.mode === 'solid' ? 'Teinte' : row === 'from' ? 'De' : 'Vers',
                   r.x + r.w / 2, r.y + 37, 24,
                   ui.row === row ? '#ffffff' : DIM, { align: 'center' });
            if (ui.focus === 'row:' + row) focusHalo(o, r, 28);
            couleursMod.WHEEL.forEach(function (wc, i) {
                var d = colourRowDot(row, i);
                orb(o, d.x, d.y, eff[row] === i ? 16 : 12, wc[1],
                    eff[row] === i);
            });
        });
    }
    /* apercu miniature deux arceaux, halo + coeur, nom au centre */
    var px = 566, py = 252, pw = 1006, ph = 156;
    surface(o, { x: px, y: py, w: pw, h: ph }, 28, false);
    var sx = pw / 1920, sy = ph / 720;
    var segs = couleursMod.previewSegments(eff);
    segs.forEach(function (s) {
        o.line(px + s.x1 * sx, py + s.y1 * sy, px + s.x2 * sx, py + s.y2 * sy,
               Math.max(6, (eff.thickness + eff.halo) * sx),
               draw.alpha(s.c, 0.16 * eff.intensity));
    });
    segs.forEach(function (s) {
        o.line(px + s.x1 * sx, py + s.y1 * sy, px + s.x2 * sx, py + s.y2 * sy,
               Math.max(3, eff.thickness * sx),
               draw.alpha(s.c, 0.35 + 0.65 * eff.intensity));
    });
    o.text('330', px + 560 * sx, py + 120 * sy, 22, '#aeb9c8',
           { align: 'center' });
    o.text('8', px + 1330 * sx, py + 120 * sy, 22, '#aeb9c8',
           { align: 'center' });
    o.text('0', px + 430 * sx, py + 400 * sy, 38, TEXT,
           { align: 'center', font: 'bold' });
    o.text(couleursMod.themeName(eff), px + pw / 2, py + ph / 2 + 12, 30,
           '#ffffff', { align: 'center', spacing: 1 });
    /* curseurs fins : 3 visibles, Calage bascule le jeu */
    var params = ui.calib ? COL_PARAMS.slice(3) : COL_PARAMS.slice(0, 3);
    params.forEach(function (param, i) {
        var r = colourParamRect(i);
        var focused = ui.focus === 'param:' + param.key;
        if (focused) surface(o, r, 20, true);
        o.text(param.label, r.x + 6, r.y + 26, 20, DIM);
        o.text(colourParamText(param, cal[param.key]), r.x + r.w - 6,
               r.y + 30, 34, '#ffffff', { align: 'right' });
        var v = colourParamValue(param, cal);
        var f = Math.max(0, Math.min(1, (v - param.min) / (param.max - param.min)));
        var tx = r.x + 6, tw = r.w - 12, ty = r.y + 58;
        o.rrect(tx, ty, tw, 4, 2, draw.alpha('#96aaff', 0.18));
        o.rrect(tx, ty, Math.max(4, tw * f), 4, 2, '#b9c8ff');
        orb(o, tx + tw * f, ty + 2, 11, '#ffffff', focused);
        if (focused) focusHalo(o, r, 20);
    });
    if (state.message) {
        o.text(state.message, 566, H - 8, 20, AMBER);
    }
    /* voile en roulant : reglages en pause, retour accessible */
    if (state.moving) {
        o.rect(0, 90, W, H - 90, draw.alpha('#03040a', 0.88));
        o.arc(800, 238, 26, 30, -90, 90, '#c9d5ff');
        o.srrect(762, 238, 76, 58, 12, 3, '#c9d5ff');
        o.circle(800, 262, 7, '#c9d5ff');
        o.text('Reglages en pause', 800, 356, 44, '#ffffff',
               { align: 'center', spacing: 2 });
        o.text('Arrete la voiture pour regler les couleurs.', 800, 398, 24,
               DIM, { align: 'center' });
    }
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
    o.text('Diagnostic ARCANA ' + (d.version || ''), 28, 50, 38, TEXT, { font: 'bold' });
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
    COLOUR_RETOUR: COLOUR_RETOUR, COLOUR_CAL: COLOUR_CAL, WHEEL_C: WHEEL_C
};
