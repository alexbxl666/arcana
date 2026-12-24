'use strict';
/**
 * screens.js - ecran central : galerie de designs + diagnostic.
 * Meme systeme d'operations que draw.js (rejeu kit dans la voiture, SVG hors
 * voiture). 1600x520, la taille canvas du kit.
 */
var draw = require('./draw');
var presets = require('./presets');

var W = 1600, H = 520;
var BG = '#0b0f16', TEXT = '#f2f5f9', DIM = '#9fb0c3', ACCENT = '#4da3ff',
    AMBER = '#ffb02e', GREEN = '#2fd27a', RED = '#e22739';
var PER_PAGE = 8, COLS = 4;

/* Liste galerie : retour BMW/off en premier, puis favoris, puis le reste. */
function galleryList(favourites) {
    var fav = favourites || [];
    var items = [{ id: presets.OFF_ID, name: 'BMW d\'origine (off)',
                   desc: 'Aucun widget : le compteur BMW seul.', off: true }];
    var seen = {};
    fav.forEach(function (id) {
        var p = presets.byId(id);
        if (p && !seen[id]) { items.push(p); seen[id] = true; }
    });
    presets.PRESETS.forEach(function (p) { if (!seen[p.id]) items.push(p); });
    return items;
}
function pageCount(items) { return Math.ceil(items.length / PER_PAGE); }
function cardRect(i) {
    var col = i % COLS, row = Math.floor(i / COLS);
    return { x: 28 + col * 392, y: 86 + row * 196, w: 376, h: 184 };
}

/**
 * state : { items, page, selectedId, activeId, favourites, moving, speedKmh,
 *           message, demoOn }
 */
function galleryOps(state, demo) {
    var o = draw.ops();
    o.rect(0, 0, W, H, BG);
    o.text('Designs compteur F40', 28, 52, 40, TEXT, { font: 'bold' });
    o.text('Page ' + (state.page + 1) + '/' + pageCount(state.items) +
           '  ·  actif : ' + nameOf(state.activeId), W - 28, 52, 28, DIM, { align: 'right' });
    if (state.moving) {
        o.rrect(430, 14, 740, 46, 12, draw.alpha(AMBER, 0.92));
        o.text('En roulant : changement bloque (off reste possible)', 800, 46, 27, '#111111',
               { align: 'center', font: 'bold' });
    }
    var start = state.page * PER_PAGE;
    for (var i = 0; i < PER_PAGE; i++) {
        var item = state.items[start + i];
        if (!item) break;
        var r = cardRect(i);
        var selected = item.id === state.selectedId;
        var active = item.id === state.activeId;
        o.rrect(r.x, r.y, r.w, r.h, 16, '#121926');
        o.srrect(r.x, r.y, r.w, r.h, 16, selected ? 5 : 2,
                 selected ? ACCENT : draw.alpha('#5a6572', 0.6));
        if (item.off) {
            draw.clusterPreview(o, r.x + 14, r.y + 12, r.w - 28, 104,
                                presets.byId(presets.DEFAULT_ID),
                                { demo: false, now: 0, signs: [], light: null, lane: null,
                                  gap: null, shift: null, speedKmh: null, rpm: null });
            o.text('OFF', r.x + r.w / 2, r.y + 74, 40, AMBER, { align: 'center', font: 'bold' });
        } else {
            draw.clusterPreview(o, r.x + 14, r.y + 12, r.w - 28, 104, item,
                                item.kind === 'couleurs'
                                    ? Object.assign({}, demo, { colourPalette: state.colourPalette })
                                    : demo);
        }
        o.text(clip(item.name, 26), r.x + 16, r.y + 146, 26, TEXT, { font: 'bold' });
        o.text(clip(item.desc, active ? 30 : 40), r.x + (active ? 116 : 16), r.y + 172, 20, DIM);
        if (active) {
            o.rrect(r.x + 14, r.y + 122, 90, 32, 9, GREEN);
            o.text('ACTIF', r.x + 59, r.y + 146, 23, '#0b0f16',
                   { align: 'center', font: 'bold' });
        }
        if ((state.favourites || []).indexOf(item.id) >= 0) {
            o.text('★', r.x + r.w - 34, r.y + 44, 32, AMBER, { align: 'center' });
        }
    }
    var foot = state.message ||
        'Touche une carte ou « Suivant », puis « Appliquer » : le compteur change tout de suite.';
    o.text(foot, 28, H - 18, 25, state.message ? AMBER : DIM);
    if (state.demoOn) {
        o.rrect(W - 210, H - 52, 182, 40, 10, draw.alpha(AMBER, 0.92));
        o.text('DEMO garé', W - 119, H - 24, 26, '#111111', { align: 'center', font: 'bold' });
    }
    return o.list;
}
function nameOf(id) {
    if (id === presets.OFF_ID) return 'BMW d\'origine (off)';
    var p = presets.byId(id);
    return p ? p.name : String(id || '?');
}
function clip(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
function ageText(ms) {
    if (ms === null || ms === undefined || !isFinite(ms)) return 'jamais';
    if (ms < 1000) return ms + ' ms';
    return (ms / 1000).toFixed(1) + ' s';
}

/**
 * Diagnostic lisible en photo. d : { model, diag, overlay, presetName,
 * waze, settingsLine, version }
 */
function diagOps(d) {
    var o = draw.ops();
    o.rect(0, 0, W, H, BG);
    o.text('Diagnostic F40 Widgets ' + (d.version || ''), 28, 50, 38, TEXT, { font: 'bold' });
    o.text('Design : ' + d.presetName, W - 28, 50, 28, ACCENT, { align: 'right' });
    var m = d.model, g = d.diag, ov = d.overlay || {};
    var left = [
        ['Vitesse', m.speedKmh === null ? '--' : m.speedKmh.toFixed(1) + ' km/h',
         'age ' + ageText(g.ages.speed) + ' · n=' + (g.counts.speed || 0)],
        ['Regime', m.rpm === null ? '--' : Math.round(m.rpm) + ' tr/min',
         'age ' + ageText(g.ages.rpm) + ' · n=' + (g.counts.rpm || 0)],
        ['Mode conduite', m.mode + (g.mode ? ' (signal voiture)' : ' (repli manuel)'),
         'age ' + ageText(g.ages.mode) + ' · n=' + (g.counts.mode || 0) +
         ' · brut ' + clip(g.raw.mode || 'jamais recu', 34)],
        ['Panneaux camera', m.signs.length ? m.signs.map(function (s) {
            return s.kind + (s.value ? ' ' + s.value : '') +
                   (s.distM ? ' @' + Math.round(s.distM) + 'm' : '');
        }).join(', ') : 'aucun',
         'age ' + ageText(g.ages.signs) + ' · n=' + (g.counts.signs || 0)],
        ['Fusion limitation', g.fused
            ? 'present ' + g.fused.limit + ' · suivant ' + g.fused.nextLimit +
              ' · fin ' + g.fused.limitEnd + ' · depass. interdit ' + g.fused.noPassing
            : 'aucune donnee',
         'age ' + ageText(g.ages.fused) + ' · n=' + (g.counts.fused || 0)],
        ['Feu BMW (prevision)', g.foresight || 'aucun',
         'age ' + ageText(g.ages.foresight) + ' · n=' + (g.counts.foresight || 0)],
        ['Feu camera', g.lightCam
            ? 'code ' + g.lightCam.code + ' · id ' + g.lightCam.id +
              ' · present ' + g.lightCam.present +
              (g.lightCam.distM ? ' · ' + Math.round(g.lightCam.distM) + ' m' : '')
            : 'aucun',
         'age ' + ageText(g.ages.lightCam) + ' · n=' + (g.counts.lightCam || 0) +
         ' · appris vert=' + g.learned.green + ' rouge=' + (g.learned.red || []).join('/')],
        ['Voie / lane assist', (g.lane
            ? 'g ' + fmtLine(g.lane.left) + ' · d ' + fmtLine(g.lane.right)
            : 'lignes aucune donnee') +
            ' · assist ' + (m.laneAssist ? m.laneAssist.state + ' (' + m.laneAssist.source + ')' : 'aucun'),
         'age voie ' + ageText(g.ages.lane) + ' · volant ' + ageText(g.ages.laneAssist) +
         ' · n=' + (g.counts.lane || 0) + '/' + (g.counts.laneAssist || 0) +
         ' · brut ' + clip(g.raw.laneAssist || 'jamais recu', 30)],
        ['Voiture devant', m.gap
            ? Math.round(m.gap.gapM) + ' m' +
              (m.gap.sec !== null ? ' · ' + m.gap.sec.toFixed(1) + ' s' : '')
            : 'aucune',
         'brut ' + JSON.stringify(g.gapRaw)],
        ['Carburant', m.fuel === null || m.fuel === undefined
            ? 'aucune donnee KombiIF (jauge vide, autonomie native en bas)'
            : Math.round(m.fuel * 100) + ' %' +
              (m.fuelLitres !== null && m.fuelLitres !== undefined
                  ? ' · ' + m.fuelLitres.toFixed(1) + ' L' : '') +
              (m.rangeKm !== null && m.rangeKm !== undefined
                  ? ' · autonomie ' + Math.round(m.rangeKm) + ' km' : ''),
         'age ' + ageText(g.ages.tank) + ' · n=' + (g.counts.tank || 0) +
         ' · brut ' + clip(g.raw.tank || 'jamais recu', 34)],
        ['Regulateur/limiteur', m.assist && (m.assist.cruise || m.assist.limiter)
            ? (m.assist.limiter ? 'LIM ' + m.assist.limiter : m.assist.cruise +
               (m.assist.active ? ' actif' : ' standby')) +
              (m.assist.setSpeed !== null && m.assist.setSpeed !== undefined
                  ? ' · SET ' + Math.round(m.assist.setSpeed) + ' km/h' : ' · SET --')
            : 'aucun (ou signal absent)',
         'age ' + ageText(g.ages.assist) + ' · n=' + ((g.counts.assist || 0) + (g.counts.assistFasus || 0)) +
         ' · brut ' + clip(g.raw.assist || g.raw.assistFasus || 'jamais recu', 34)],
        ['Media', m.media && (m.media.title || m.media.artist)
            ? (m.media.title || '') + (m.media.artist ? ' - ' + m.media.artist : '') +
              ' (' + (m.media.source || '?') + ')'
            : 'aucun titre/chanteur (signal absent ou rien en lecture)',
         'age ' + ageText(g.ages.media) + ' · n=' +
         ((g.counts.mediaHmi || 0) + (g.counts.mediaCarplay || 0)) +
         ' · brut ' + clip(g.raw.mediaHmi || g.raw.mediaCarplay || 'jamais recu', 34)],
        ['Huile / refroid.', (m.oilC === null || m.oilC === undefined)
            && (m.coolantC === null || m.coolantC === undefined)
            ? 'aucune donnee CDS (jauge vide)'
            : 'huile ' + (m.oilC === null || m.oilC === undefined ? '--' : Math.round(m.oilC) + '°C') +
              ' · refroid. ' + (m.coolantC === null || m.coolantC === undefined ? '--' : Math.round(m.coolantC) + '°C'),
         'age ' + ageText(g.ages.temps) + ' · n=' + (g.counts.temps || 0) +
         ' · brut ' + clip(g.raw.temps || 'jamais recu', 34)]
    ];
    var y = 104;
    left.forEach(function (row) {
        o.text(row[0], 28, y, 24, DIM, { font: 'bold' });
        o.text(clip(row[1], 54), 330, y, 24, TEXT);
        o.text(clip(row[2], 60), 330, y + 23, 19, DIM);
        y += 36;
    });
    var right = [
        'cluster-render : ' + (ov.ready ? 'pret' : 'PAS PRET') +
            ' · layer ' + (ov.shown ? 'affiche' : 'cache') +
            (ov.layersTotal ? ' tuiles ' +
                (ov.layersTotal - (ov.layersFailed || 0)) + '/' + ov.layersTotal : '') +
            (ov.layerState ? ' (' + ov.layerState + ')' : ''),
        'cibles : ' + (ov.targets || '?') + ' · backend ' + (ov.backend || '?'),
        'reconnexions : ' + (ov.connects || 0) +
            ' · frames ' + (ov.framesSent || 0) + ' · derniere ' + ageText(ov.lastFrameAgeMs),
        'fx ' + (ov.fxStage || 0) + ' · maj ' + (ov.fxSent || 0) + ' · ' + ageText(ov.lastFxAgeMs) +
            ' · tick max ' + (ov.tickMaxMs || 0) + ' ms · retard ' + (ov.lagMaxMs || 0) +
            ' · ech. regime ' + (ov.sampleMsRpm == null ? '?' : ov.sampleMsRpm) +
            ' · vitesse ' + (ov.sampleMsSpeed == null ? '?' : ov.sampleMsSpeed) + ' ms',
        'complets ' + (ov.fullResends || 0) + ' · fonds ' + (ov.staticRedraws || 0) +
            ' · RSS max ' + (ov.rssMaxMB || 0) + ' Mo · plafond ' +
            (ov.budget && (ov.budget.cap_kb_per_s) || '?'),
        'masquages : ' + (ov.hideCount || 0) + ' · affichages ' + (ov.showCount || 0) +
            (ov.hideReason ? ' · dernier : ' + clip(ov.hideReason, 42) : ''),
        'erreur : ' + clip(ov.lastError || 'aucune', 60),
        'file : ' + (ov.pendingMessages || 0) + ' msg · ' +
            Math.round((ov.pendingBytes || 0) / 1024) + ' Ko' +
            (ov.blocked ? ' · BLOQUEE' : ''),
        'host : ' + (ov.hostSent ? 'envoye' : 'non envoye') +
            ' · ' + (ov.hosting ? ov.hosting.state +
                (ov.hosting.reason ? ' ' + ov.hosting.reason : '') : 'hosting ?') +
            ' · layout ' + (ov.hostLayout ? 'oui' : 'non') +
            (ov.hostEvent ? ' · servi ' + (ov.hostEvent.layout || 'defaut') +
                ' ' + (ov.hostEvent.w || '?') + 'x' + (ov.hostEvent.h || '?') +
                ' dans ' + (ov.hostEvent.into || 'aucun') : ' · servi ?'),
        'Waze on cluster : ' + clip(d.waze || 'inconnu', 60),
        'reglages : ' + clip(d.settingsLine || '', 60),
        'Check Control : ' + (g.ccIds && g.ccIds.length ? 'messages ' + g.ccIds.join(',') +
            (g.ccOpen ? ' (fenetre native ouverte)' : '') : 'aucun') +
            ' · age ' + ageText(g.ages.checkControl),
        'Bouton BC : appuis ' + (g.bc ? g.bc.count : 0) +
            (g.bc && g.bc.held ? ' · TENU' : '') +
            ' · octet commodo ' + (g.bc && g.bc.byte !== null && g.bc.byte !== undefined ? g.bc.byte : '--'),
        'Abonnements signaux :'
    ];
    Object.keys(g.sub || {}).sort().forEach(function (k) {
        right.push('  ' + k + ' : ' + g.sub[k]);
    });
    y = 104;
    right.slice(0, 16).forEach(function (line) {
        o.text(clip(line, 62), 880, y, 23, /PAS PRET|erreur : [^a]/.test(line) ? RED : TEXT);
        y += 27;
    });
    o.text('Photo de cet ecran = tout ce qu\'il faut pour corriger un signal. Aucun VIN, rien n\'est envoye.',
           28, H - 16, 23, DIM);
    return o.list;
}
function fmtLine(l) {
    if (!l) return '--';
    return l.y.toFixed(2) + ' m' + (l.prob !== null && l.prob !== undefined
        ? ' (' + Math.round(l.prob * 100) + '%)' : '');
}


/* ---------- mode Couleurs : ecran central facile (0.8.0) ----------
 * Apercu deux arceaux aux memes couleurs a gauche, 6 palettes en
 * grosses pastilles a droite, reglages en bas. Controlable au
 * controleur (Suivant = focus, Appliquer = choisir/augmenter) et
 * au tactile. Aucune copie d'interface tierce : principe simple,
 * mise en page propre F40 Widgets. */
var couleursMod = require('./couleurs');
var COL_PARAMS = [
    { key: 'thickness', label: 'Epaisseur', unit: ' px', steps: [12, 16, 20, 22, 26, 30, 36] },
    { key: 'halo', label: 'Halo', unit: ' px', steps: [0, 10, 18, 26, 36, 48] },
    { key: 'intensity', label: 'Intensite', unit: ' %', steps: [40, 55, 70, 85, 100] },
    { key: 'offsetX', label: 'Decal. X', unit: ' px', steps: [-40, -24, -12, -6, 0, 6, 12, 24, 40] },
    { key: 'offsetY', label: 'Decal. Y', unit: ' px', steps: [-30, -18, -9, 0, 9, 18, 30] },
    { key: 'scale', label: 'Echelle', unit: ' %', steps: [94, 97, 100, 103, 106, 110] }
];
function colourPaletteRect(i) {
    return { x: 852 + (i % 2) * 368, y: 92 + Math.floor(i / 2) * 82, w: 352, h: 70 };
}
function colourParamRect(i) {
    return { x: 28 + i * 260, y: 404, w: 244, h: 72 };
}
var COLOUR_RETOUR = { x: 28, y: 14, w: 190, h: 52 };
function colourParamText(param, value) {
    if (param.key === 'intensity' || param.key === 'scale') {
        return Math.round(value * 100) + param.unit;
    }
    return Math.round(value) + param.unit;
}
/* state : { colour:{palette,thickness,halo,intensity,offsetX,offsetY,scale},
 *           focus:0..11, moving, message, active } */
function couleursOps(state) {
    var o = draw.ops();
    var cal = couleursMod.normalize(state.colour);
    o.rect(0, 0, W, H, BG);
    o.rrect(COLOUR_RETOUR.x, COLOUR_RETOUR.y, COLOUR_RETOUR.w, COLOUR_RETOUR.h, 12, '#121926');
    o.text('< Retour', COLOUR_RETOUR.x + COLOUR_RETOUR.w / 2, 50, 30, TEXT,
           { align: 'center', font: 'bold' });
    o.text('Couleurs — arceaux d\'origine', 244, 52, 40, TEXT, { font: 'bold' });
    o.text(state.active ? 'ACTIF' : 'non actif', W - 28, 52, 28,
           state.active ? GREEN : DIM, { align: 'right', font: 'bold' });
    if (state.moving) {
        o.rrect(430, 66, 740, 42, 12, draw.alpha(AMBER, 0.92));
        o.text('En roulant : reglages bloques', 800, 96, 26, '#111111',
               { align: 'center', font: 'bold' });
    }
    /* apercu miniature deux arceaux, memes couleurs que le compteur */
    var px = 28, py = 92, pw = 792, ph = 296;
    o.rrect(px, py, pw, ph, 18, '#05070a');
    o.srrect(px, py, pw, ph, 18, 2, draw.alpha('#5a6572', 0.6));
    var sx = pw / 1920, sy = ph / 720;
    o.arc(px + 420 * sx, py + 360 * sy, 300 * sx, 322 * sx, -168, -12, '#39424f');
    o.arc(px + 1340 * sx, py + 360 * sy, 300 * sx, 322 * sx, 12, 168, '#39424f');
    couleursMod.previewSegments(cal.palette).forEach(function (s) {
        o.line(px + s.x1 * sx, py + s.y1 * sy, px + s.x2 * sx, py + s.y2 * sy,
               Math.max(3, cal.thickness * sx), draw.alpha(s.c, 0.35 + 0.65 * cal.intensity));
    });
    o.text('330', px + 560 * sx, py + 120 * sy, 24, '#aeb9c8', { align: 'center' });
    o.text('8', px + 1330 * sx, py + 120 * sy, 24, '#aeb9c8', { align: 'center' });
    o.text('0', px + 430 * sx, py + 390 * sy, 44, TEXT, { align: 'center', font: 'bold' });
    o.text(couleursMod.paletteById(cal.palette).name, px + pw / 2, py + ph - 18, 30,
           TEXT, { align: 'center', font: 'bold' });
    /* palettes : grosses pastilles From -> To, lisibles au controleur */
    couleursMod.PALETTES.forEach(function (pal, i) {
        var r = colourPaletteRect(i);
        var selected = pal.id === cal.palette;
        o.rrect(r.x, r.y, r.w, r.h, 16, selected ? '#1b2740' : '#121926');
        o.srrect(r.x, r.y, r.w, r.h, 16, state.focus === i ? 6 : selected ? 4 : 2,
                 state.focus === i ? ACCENT : selected ? GREEN : draw.alpha('#5a6572', 0.6));
        pal.colors.forEach(function (c, j) {
            o.circle(r.x + 44 + j * 52, r.y + r.h / 2, 21, c);
        });
        o.text(pal.name, r.x + 196, r.y + 46, 34, TEXT, { font: 'bold' });
        if (selected) o.text('OK', r.x + r.w - 24, r.y + 46, 28, GREEN,
                             { align: 'right', font: 'bold' });
    });
    /* reglages : valeur au centre, - a gauche, + a droite (tactile) */
    COL_PARAMS.forEach(function (param, i) {
        var r = colourParamRect(i);
        o.rrect(r.x, r.y, r.w, r.h, 14, '#121926');
        o.srrect(r.x, r.y, r.w, r.h, 14, state.focus === 6 + i ? 6 : 2,
                 state.focus === 6 + i ? ACCENT : draw.alpha('#5a6572', 0.6));
        o.text('-', r.x + 30, r.y + 50, 40, DIM, { align: 'center', font: 'bold' });
        o.text('+', r.x + r.w - 30, r.y + 50, 40, DIM, { align: 'center', font: 'bold' });
        o.text(param.label, r.x + r.w / 2, r.y + 30, 24, DIM, { align: 'center' });
        o.text(colourParamText(param, cal[param.key]), r.x + r.w / 2, r.y + 62, 30,
               TEXT, { align: 'center', font: 'bold' });
    });
    o.text(state.message || 'Suivant : choisir · Appliquer : valider / augmenter · tactile direct.',
           28, H - 14, 25, state.message ? AMBER : DIM);
    return o.list;
}

module.exports = {
    W: W, H: H, PER_PAGE: PER_PAGE, galleryList: galleryList,
    pageCount: pageCount, cardRect: cardRect, galleryOps: galleryOps,
    diagOps: diagOps, nameOf: nameOf, ageText: ageText,
    couleursOps: couleursOps, COL_PARAMS: COL_PARAMS,
    colourPaletteRect: colourPaletteRect, colourParamRect: colourParamRect,
    COLOUR_RETOUR: COLOUR_RETOUR
};
