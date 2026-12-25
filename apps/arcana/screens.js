'use strict';
/**
 * screens.js - ecran central ARCANA : fond violet profond degrade,
 * menu vertical gauche (Themes, Couleurs selectionne pilule rose,
 * Carte, Reglages), grande roulette pastilles jointives avec disque
 * central couleur + nom, onglets pilules One colour / Hue / Presets
 * (actif rose), rangees From/To, grand apercu deux arcs 0 a gauche
 * et N a droite (manuelle, jamais P), presets pilules 3 points + nom
 * (selection rose pleine, application immediate sans bouton
 * Appliquer), texte explicatif bas, boutons haut droite Cluster
 * off / Settings. Calibration derriere Reglages/Settings, bloque
 * en roulant, controleur + tactile. Page Diagnostic conservee.
 * Meme systeme d'operations que draw.js. 1600x520, canvas reel du kit.
 * Zone sure (0.4.3, constate en voiture : boutons haut droite coupes
 * et bord droit colle) : le kit plein ecran n'affiche que la zone
 * x 12..1588, y 38..520 du canvas, agrandie, sous la barre de statut
 * BMW en haut a droite. Tout le contenu reste donc dans
 * x 24..1540, y 46..506, boutons compris.
 */
var draw = require('./draw');
var couleursMod = require('./couleurs');

var W = 1600, H = 520;
var BG = '#1b0f3d', TEXT = '#ffffff', DIM = '#b9aede', ACCENT = '#d9ccff',
    ROSE = '#f43f9e', ROSE_D = '#d81b7f', PANEL = '#2a1660',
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

var COL_PARAMS = [
    { key: 'thickness', label: 'Epaisseur', unit: ' px', steps: [12, 16, 20, 24, 27, 30, 36, 44], min: 10, max: 44 },
    { key: 'halo', label: 'Halo', unit: ' px', steps: [0, 10, 20, 26, 36, 48], min: 0, max: 48 },
    { key: 'intensity', label: 'Intensite', unit: ' %', steps: [40, 55, 65, 75, 85, 100], min: 20, max: 100 },
    { key: 'offsetX', label: 'Horizontal', unit: ' px', steps: [-40, -24, -12, -6, 0, 6, 12, 24, 40], min: -60, max: 60 },
    { key: 'offsetY', label: 'Vertical', unit: ' px', steps: [-30, -18, -9, 0, 9, 18, 30], min: -60, max: 60 },
    { key: 'scale', label: 'Echelle', unit: ' %', steps: [94, 97, 100, 103, 106, 110], min: 90, max: 110 }
];
/* Geometrie 1600x520 */
var MENU = [
    { id: 'themes', label: 'Themes', icon: '#ffb02e', sub: 'Presets' },
    { id: 'couleurs', label: 'Couleurs', icon: '#f43f9e', sub: 'One colour / Hue' },
    { id: 'carte', label: 'Carte', icon: '#2fd9a8', sub: 'Diagnostic' },
    { id: 'reglages', label: 'Reglages', icon: '#8a7fe0', sub: 'Calibration' }
];
function menuRect(i) { return { x: 24, y: 98 + i * 82, w: 196, h: 68 }; }
var COLOUR_RETOUR = { x: 24, y: 46, w: 44, h: 44 }; /* maison / diagnostic */
var CLUSTER_OFF = { x: 1092, y: 46, w: 208, h: 42 };
var SETTINGS_BTN = { x: 1316, y: 46, w: 208, h: 42 };
var COLOUR_CAL = SETTINGS_BTN;
var WHEEL_C = { x: 432, y: 300, r: 140 };
function colourModeRect(i) { return { x: 648 + i * 160, y: 102, w: 148, h: 44 }; }
function colourPaletteRect(i) {
    return { x: 648 + (i % 4) * 224, y: 158 + Math.floor(i / 4) * 58, w: 212, h: 48 };
}
function colourParamRect(i) { return { x: 648 + i * 300, y: 440, w: 288, h: 62 }; }
function colourWheelDot(i) {
    var a = i / couleursMod.WHEEL.length * Math.PI * 2 - Math.PI / 2;
    return { x: WHEEL_C.x + WHEEL_C.r * Math.cos(a),
             y: WHEEL_C.y + WHEEL_C.r * Math.sin(a) };
}
function colourRowRect(row) {
    return { x: 648, y: row === 'from' ? 160 : 216, w: 76, h: 44 };
}
function colourRowDot(row, i) {
    return { x: 748 + i * 33, y: (row === 'from' ? 160 : 216) + 22 };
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
function pill(o, r, fill) { o.rrect(r.x, r.y, r.w, r.h, r.h / 2, fill); }
function focusHalo(o, r, radius) {
    o.srrect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, radius + 4, 3, '#ffffff');
}
/* Pastille pleine, jointive sur la roulette ; anneau blanc si choisie. */
function orb(o, x, y, r, c, selected) {
    if (selected) o.arc(x, y, r + 2, r + 6, 0, 360, '#ffffff');
    o.circle(x, y, r, c);
}
function menuIcon(o, id, x, y, c) {
    o.rrect(x, y, 34, 34, 9, c);
    if (id === 'themes') { o.circle(x + 17, y + 17, 8, '#ffffff'); }
    else if (id === 'couleurs') {
        o.circle(x + 12, y + 13, 5, '#ffffff'); o.circle(x + 23, y + 13, 5, '#ffe03a');
        o.circle(x + 17, y + 24, 5, '#4fe4ff');
    } else if (id === 'carte') {
        o.line(x + 8, y + 25, x + 15, y + 10, 3, '#ffffff');
        o.line(x + 15, y + 10, x + 21, y + 19, 3, '#ffffff');
        o.line(x + 21, y + 19, x + 27, y + 9, 3, '#ffffff');
    } else {
        o.arc(x + 17, y + 17, 6, 10, 0, 360, '#ffffff');
        o.circle(x + 17, y + 17, 3, c);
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
    /* fond violet profond degrade (bandes + lueurs, kit sans degrade) */
    o.rect(0, 0, W, H, BG);
    for (var bi = 0; bi < 10; bi++) {
        o.rect(0, bi * 52, W, 52, draw.alpha(bi < 5 ? '#4b2a9e' : '#12082e',
               0.10 + Math.abs(bi - 3) * 0.035));
    }
    [520, 380].forEach(function (r, i) {
        o.circle(1120, 240, r, draw.alpha('#6d3df0', 0.04 + i * 0.02));
    });
    o.rect(228, 0, 2, H, draw.alpha('#ffffff', 0.10));
    /* en-tete : maison, titre ARCANA, boutons haut droite */
    o.poly([[32,66],[44,54],[56,66]], '#ffffff'); o.rect(36,66,16,14,'#ffffff');
    o.text('ARCANA', 80, 76, 30, '#ffffff', { font: 'bold', spacing: 2 });
    o.text(state.active ? 'ACTIF' : 'BMW d\'origine (off)', 240, 76, 19,
           state.active ? GREEN : AMBER);
    pill(o, CLUSTER_OFF, draw.alpha('#ffffff', state.active ? 0.14 : 0.4));
    o.srrect(CLUSTER_OFF.x, CLUSTER_OFF.y, CLUSTER_OFF.w, CLUSTER_OFF.h, 21, 1.5,
             draw.alpha('#ffffff', 0.45));
    o.text(state.active ? 'CLUSTER OFF' : 'CLUSTER ON', CLUSTER_OFF.x + CLUSTER_OFF.w / 2, CLUSTER_OFF.y + 28, 19,
           '#ffffff', { align: 'center', font: 'bold' });
    pill(o, SETTINGS_BTN, ui.calib ? ROSE : draw.alpha('#ffffff', 0.14));
    o.srrect(SETTINGS_BTN.x, SETTINGS_BTN.y, SETTINGS_BTN.w, SETTINGS_BTN.h, 21, 1.5,
             draw.alpha('#ffffff', 0.45));
    o.text('Settings', SETTINGS_BTN.x + SETTINGS_BTN.w / 2, SETTINGS_BTN.y + 29, 20, '#ffffff',
           { align: 'center', font: 'bold' });
    if (ui.focus === 'cal') focusHalo(o, SETTINGS_BTN, 21);
    /* menu vertical gauche, Couleurs selectionne pilule rose */
    MENU.forEach(function (m, i) {
        var r = menuRect(i);
        var selected = m.id === 'couleurs' ||
            (m.id === 'reglages' && ui.calib) ||
            (m.id === 'themes' && cal.mode === 'preset');
        if (m.id === 'couleurs') pill(o, r, ROSE);
        else if (selected) pill(o, r, draw.alpha('#ffffff', 0.14));
        menuIcon(o, m.id, r.x + 14, r.y + 19, m.icon);
        o.text(m.label, r.x + 60, r.y + 32, 23, '#ffffff',
               { font: m.id === 'couleurs' ? 'bold' : 'label' });
        o.text(m.sub, r.x + 60, r.y + 56, 16,
               m.id === 'couleurs' ? '#ffd7ec' : DIM);
    });
    o.text(state.statusLine || '', 24, H - 14, 16, DIM);
    /* grande roulette pastilles jointives, disque central nomme */
    var wheelOff = cal.mode === 'preset';
    couleursMod.WHEEL.forEach(function (wc, i) {
        var d = colourWheelDot(i);
        orb(o, d.x, d.y, 26, wc[1],
            i === ui.cursor && !wheelOff);
    });
    var selColour = wheelOff ? couleursMod.paletteById(cal.palette).stops[4][1]
        : couleursMod.WHEEL[ui.cursor][1];
    o.circle(WHEEL_C.x, WHEEL_C.y, 92, draw.alpha('#12082e', 0.55));
    o.circle(WHEEL_C.x, WHEEL_C.y, 84, selColour);
    o.circle(WHEEL_C.x, WHEEL_C.y, 84, draw.alpha('#ffffff', 0.12));
    o.text(wheelOff ? couleursMod.paletteById(cal.palette).name
           : couleursMod.WHEEL[ui.cursor][0], WHEEL_C.x, WHEEL_C.y + 2, 27,
           '#1b0f3d', { align: 'center', font: 'bold' });
    o.text(cal.mode === 'solid' ? 'Toute la bande'
           : wheelOff ? 'Preset actif'
           : ui.row === 'from' ? 'From - en bas' : 'To - en haut',
           WHEEL_C.x, WHEEL_C.y + 30, 17, '#2a1660', { align: 'center' });
    if (ui.focus === 'wheel' && !wheelOff) {
        o.arc(WHEEL_C.x, WHEEL_C.y, WHEEL_C.r + 34, WHEEL_C.r + 38, 0, 360,
              draw.alpha('#ffffff', 0.85));
    }
    /* onglets pilules, actif rose plein */
    couleursMod.MODES.forEach(function (m, i) {
        var r = colourModeRect(i);
        pill(o, r, cal.mode === m.id ? ROSE : draw.alpha('#ffffff', 0.13));
        o.text(m.name, r.x + r.w / 2, r.y + 31, 21, '#ffffff',
               { align: 'center', font: cal.mode === m.id ? 'bold' : 'label' });
        if (ui.focus === 'mode:' + m.id) focusHalo(o, r, 23);
    });
    if (cal.mode === 'preset') {
        /* presets pilules 3 points + nom, selection rose pleine */
        couleursMod.PALETTES.forEach(function (pal, i) {
            var r = colourPaletteRect(i);
            var selected = pal.id === cal.palette;
            pill(o, r, selected ? ROSE : draw.alpha('#ffffff', 0.12));
            pal.colors.forEach(function (c, j) {
                o.circle(r.x + 26 + j * 20, r.y + 25, 8, c);
            });
            o.text(pal.name, r.x + 92, r.y + 32, 21, '#ffffff',
                   { font: selected ? 'bold' : 'label' });
            if (ui.focus === 'palette:' + pal.id) focusHalo(o, r, 25);
        });
    } else {
        /* rangees From / To pastilles synchronisees roulette */
        (cal.mode === 'fade' ? ['from', 'to'] : ['from']).forEach(function (row) {
            var r = colourRowRect(row);
            o.text(row === 'from' ? 'From' : 'To', r.x + 4, r.y + 30, 20,
                   ui.row === row ? '#ffffff' : DIM,
                   { font: ui.row === row ? 'bold' : 'label' });
            if (ui.focus === 'row:' + row) focusHalo(o, r, 22);
            couleursMod.WHEEL.forEach(function (wc, i) {
                var d = colourRowDot(row, i);
                orb(o, d.x, d.y, 13, wc[1], eff[row] === i);
            });
        });
    }
    /* grand apercu deux arcs, 0 a gauche, N a droite (manuelle) */
    var px = 648, py = cal.mode === 'preset' ? 282 : 268, pw = 888, ph = 132;
    o.rrect(px, py, pw, ph, 24, draw.alpha('#12082e', 0.45));
    var lut = couleursMod.makeLUT(couleursMod.stopsFor(eff));
    [0, 1].forEach(function (side) {
        var cx = px + (side ? pw - 230 : 230), cy = py + ph / 2 + 6;
        for (var i = 0; i < 44; i++) {
            var t0 = i / 44, t1 = (i + 1) / 44;
            function pt(t) {
                var a = (50 + t * 260) * Math.PI / 180;
                var x = cx + 122 * Math.cos(a) * (side ? -1 : 1);
                return [x, cy + 66 * Math.sin(a)];
            }
            var a0 = pt(t0), a1 = pt(t1);
            var c = couleursMod.lutHex(lut, (t0 + t1) / 2);
            o.line(a0[0], a0[1], a1[0], a1[1], 20, draw.alpha(c, 0.22 * eff.intensity));
            o.line(a0[0], a0[1], a1[0], a1[1], 11, draw.alpha(c, 0.45 + 0.55 * eff.intensity));
        }
    });
    o.text('0', px + 230, py + ph / 2 + 18, 40, '#ffffff',
           { align: 'center', font: 'bold' });
    o.text('N', px + pw - 230, py + ph / 2 + 18, 40, '#ffffff',
           { align: 'center', font: 'bold' });
    o.text(couleursMod.themeName(eff), px + pw / 2, py + 30, 21,
           DIM, { align: 'center' });
    /* curseurs calibration / reglages, compacts en bas a droite */
    var params = ui.calib ? COL_PARAMS.slice(3) : COL_PARAMS.slice(0, 3);
    params.forEach(function (param, i) {
        var r = colourParamRect(i);
        var focused = ui.focus === 'param:' + param.key;
        if (focused) pill(o, r, draw.alpha('#ffffff', 0.16));
        o.text(param.label, r.x + 14, r.y + 24, 18, DIM);
        o.text(colourParamText(param, cal[param.key]), r.x + r.w - 14,
               r.y + 26, 26, '#ffffff', { align: 'right' });
        var v = colourParamValue(param, cal);
        var f = Math.max(0, Math.min(1, (v - param.min) / (param.max - param.min)));
        var tx = r.x + 14, tw = r.w - 28, ty = r.y + 46;
        o.rrect(tx, ty, tw, 5, 2, draw.alpha('#ffffff', 0.2));
        o.rrect(tx, ty, Math.max(5, tw * f), 5, 2, ROSE);
        o.circle(tx + tw * f, ty + 2, 10, '#ffffff');
        if (focused) focusHalo(o, r, 32);
    });
    /* texte explicatif bas, comme la reference */
    o.text(state.message || (cal.mode === 'preset'
        ? 'Presets : un appui, le halo et les graduations suivent la palette.'
        : 'Hue : un halo dans chaque cadran, de ta premiere couleur a ta seconde.'),
        648, 430, 18, state.message ? AMBER : DIM);
    if (state.moving) {
        o.rect(230, 60, W - 230, H - 60, draw.alpha('#12082e', 0.9));
        o.arc(915, 228, 26, 30, -90, 90, '#ffffff');
        o.srrect(877, 228, 76, 58, 12, 3, '#ffffff');
        o.circle(915, 252, 7, '#ffffff');
        o.text('Reglages en pause', 915, 346, 44, '#ffffff',
               { align: 'center', font: 'bold' });
        o.text('Arrete la voiture pour regler les couleurs.', 915, 388, 24,
               DIM, { align: 'center' });
    }
    return o.list;
}

/* ---------- page Diagnostic ecran central ----------
 * d : { version, model, diag, overlay, settingsLine, colourLine }
 * Pressions pneus / exterieur / g / boost : signaux optionnels
 * 0.4.0, frais seulement ; absent/perime = en attente, jamais
 * invente. Musique : titre/artiste si le signal media est frais. */
function diagOps(d) {
    var o = draw.ops();
    o.rect(0, 0, W, H, BG);
    o.text('Diagnostic ARCANA ' + (d.version || ''), 28, 76, 36, TEXT, { font: 'bold' });
    o.text(clip(d.colourLine || '', 34), 1524, 76, 24, ACCENT, { align: 'right' });
    var m = d.model, g = d.diag, ov = d.overlay || {};
    function bar1(v) { return v === null || v === undefined ? '--' : Number(v).toFixed(1); }
    var tp = m.tpms && m.tpms.p ? m.tpms.p : null;
    var tt = m.tpms && m.tpms.temp ? m.tpms.temp : null;
    var left = [
        ['Musique', m.media && (m.media.title || m.media.artist)
            ? (m.media.title || '') + (m.media.artist ? ' - ' + m.media.artist : '') +
              ' (' + (m.media.source || '?') + ')'
            : 'non disponible (signal absent ou rien en lecture)',
         'age ' + ageText(g.ages.media) + ' · n=' +
         ((g.counts.mediaHmi || 0) + (g.counts.mediaCarplay || 0))],
        ['Regime', m.rpm === null ? 'non disponible' : Math.round(m.rpm) + ' tr/min',
         'age ' + ageText(g.ages.rpm) + ' · n=' + (g.counts.rpm || 0)],
        ['Temperatures', 'huile ' + (m.oilC == null ? '--' : Math.round(m.oilC) + '°C') +
              ' · refroid. ' + (m.coolantC == null ? '--' : Math.round(m.coolantC) + '°C') +
              ' · ext. ' + (m.outsideC == null ? '-- (en attente)' : Math.round(m.outsideC) + '°C'),
         'age ' + ageText(g.ages.temps) + ' · ext. age ' + ageText(g.ages.outside) +
         ' · boost ' + (m.boost == null ? '-- (en attente)' : Number(m.boost).toFixed(2) + ' bar') +
         ' · g ' + (m.gforce ? Number(m.gforce.total).toFixed(2) : '-- (en attente)')],
        ['Pressions pneus', tp
            ? 'AV ' + bar1(tp.fl) + '/' + bar1(tp.fr) + ' · AR ' +
              bar1(tp.rl) + '/' + bar1(tp.rr) + ' bar' +
              (tt ? ' · temp. ' + [tt.fl, tt.fr, tt.rl, tt.rr].map(function (v) {
                  return v === null || v === undefined ? '--' : Math.round(v);
              }).join('/') + '°C' : '')
            : 'en attente du signal TPMS (non prouve, rien invente)',
         'age ' + ageText(g.ages.tpms) + ' · n=' +
         ((g.counts.tpmsP || 0) + (g.counts.tpmsTgt || 0) + (g.counts.tpmsTemp || 0)) +
         ' ; voyant natif BMW seul en cas d\'alerte'],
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
         'court = natif jamais intercepte ; long = menu droit (reglage) ; tres long gare = palette'],
        ['Palette affichee', clip(d.colourLine || '--', 54),
         'source overlay : ' + (ov.colourSource || 'manuel') +
         ' · page BC : ' + (ov.bcPage || 'aucune')]
    ];
    var y = 122;
    left.forEach(function (row) {
        o.text(row[0], 28, y, 23, DIM, { font: 'bold' });
        o.text(clip(row[1], 42), 262, y, 23, TEXT);
        o.text(clip(row[2], 48), 262, y + 23, 18, DIM);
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
    y = 122;
    right.slice(0, 14).forEach(function (line) {
        o.text(clip(line, 52), 852, y, 21, /PAS PRET|erreur : [^a]/.test(line) ? RED : TEXT);
        y += 26;
    });
    o.text('Photo de cet ecran = tout ce qu\'il faut pour corriger un signal. Aucun VIN, rien n\'est envoye.',
           28, H - 16, 21, DIM);
    return o.list;
}

module.exports = {
    W: W, H: H, clip: clip, ageText: ageText,
    couleursOps: couleursOps, diagOps: diagOps, COL_PARAMS: COL_PARAMS,
    colourModeRect: colourModeRect, colourPaletteRect: colourPaletteRect,
    colourParamRect: colourParamRect, colourWheelDot: colourWheelDot,
    colourRowRect: colourRowRect, colourRowDot: colourRowDot,
    COLOUR_RETOUR: COLOUR_RETOUR, COLOUR_CAL: COLOUR_CAL, WHEEL_C: WHEEL_C,
    MENU: MENU, menuRect: menuRect, CLUSTER_OFF: CLUSTER_OFF,
    SETTINGS_BTN: SETTINGS_BTN
};
