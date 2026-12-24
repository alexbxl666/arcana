'use strict';
/**
 * bc.js - menu BC droit ARCANA 0.4.0, logique pure et testable.
 *
 * Bouton BC du commodo gauche : bit 0x40 de
 * body.Light/IndicatorSteeringColumn, tenu tant que presse
 * (core.decodeStalk). Regles :
 *  - appui court (< 600 ms) : JAMAIS intercepte, le BC natif BMW
 *    garde son comportement (pages ordinateur de bord d'origine) ;
 *  - appui long (600 ms a 2 s, action au relachement) : page
 *    suivante du menu droit (musique, rapport, pneus,
 *    temperatures, mode conduite), si le reglage bcMenu est on
 *    (defaut off, a activer gare apres lecture de la limite :
 *    un appui long peut aussi reinitialiser la valeur BC native
 *    affichee selon le compteur, cette app ne peut ni l'empecher
 *    ni le masquer) ;
 *  - appui tres long (>= 2 s, action au relachement) : palette
 *    Presets suivante, gare uniquement (ancien cycle BC, conserve,
 *    reglage bcCycle) ;
 *  - bouton bloque tenu > 10 s : aucun declenchement ;
 *  - page temporaire ~8 s, auto-effacee, carte semi-transparente
 *    dans la zone interieure droite du compte-tours, sans couvrir
 *    les chiffres 8..0 ni la strip basse/voyants (PAGE_RECT) ;
 *  - en roulant : page temporaire seulement, aucun reglage ;
 *  - aucune donnee inventee : signal absent/perime = '--' ou
 *    mention d'attente, progression musique seulement si position
 *    ET duree reelles recues, rapport toujours MANUELLE (jamais
 *    de rapport automatique invente).
 * Accents = palette choisie (stops effectifs couleurs.js).
 */
var couleurs = require('./couleurs');
var draw = require('./draw');

var SHORT_MS = 600;
var VERY_LONG_MS = 2000;
var STUCK_MS = 10000;
var PAGE_MS = 8000;          /* page temporaire, auto-effacee */
var MOVING_KMH = 3;
var PAGES = ['musique', 'rapport', 'gforce', 'moteur', 'pneus', 'temperatures', 'mode'];
var PAGE_TITLES = {
    musique: 'Musique', rapport: 'Rapport', gforce: 'G-force',
    moteur: 'Huile / boost', pneus: 'Pneus',
    temperatures: 'Temperatures', mode: 'Mode conduite',
    palette: 'Palette'
};
/* Carte menu : zone interieure droite du compte-tours (panel
 * 1920x720, geometrie 330/8). Chiffres droits mesures
 * (couleurs.KEEP_CLEAR) : 8 (1059,119), 7 (1170,128), 6 (1279,145),
 * 5 (1378,190), 4 (1461,264), 3 (1508,361), 2 (1468,473),
 * 1 (1407,580), 0 (1304,599). La carte (x 1075..1425,
 * y 215..515) reste sous 5, a gauche de 4/3/2, au-dessus de 1/0
 * et de la strip basse : aucun chiffre, aucun voyant couvert.
 * Dans la tuile droite de l'overlay (x 1000..1720, y 40..680). */
var PAGE_RECT = { x: 1075, y: 215, w: 350, h: 300 };

function createDetector() {
    var downAt = null;
    return {
        /* feed(held, now) -> 'short' | 'long' | 'veryLong' |
         * 'stuck' | null. Polling 100 ms par main.js avec l'etat
         * tenu du modele ; action au relachement, donc un tres
         * long ne declenche pas aussi le long. */
        feed: function (held, now) {
            if (held) {
                if (downAt === null) downAt = now;
                return null;
            }
            if (downAt === null) return null;
            var heldMs = now - downAt;
            downAt = null;
            if (heldMs < 0 || heldMs > STUCK_MS) return 'stuck';
            if (heldMs < SHORT_MS) return 'short';
            if (heldMs < VERY_LONG_MS) return 'long';
            return 'veryLong';
        },
        heldMs: function (now) {
            return downAt === null ? null : Math.max(0, now - downAt);
        },
        reset: function () { downAt = null; }
    };
}

function parked(speedKmh) {
    return speedKmh !== null && speedKmh !== undefined &&
        isFinite(speedKmh) && speedKmh <= MOVING_KMH;
}

/**
 * decide(event, ctx) -> action.
 * ctx : { menuEnabled, cycleEnabled, show, speedKmh }
 * 'none' (court/stuck/desactive/off : natif intact),
 * 'page-next' (long, menu on : autorise en roulant, page
 * temporaire seulement), 'palette-next' (tres long gare),
 * 'blocked' (tres long en roulant ou vitesse inconnue : rien
 * ne change, message ecran central seulement).
 */
function decide(event, ctx) {
    ctx = ctx || {};
    if (!ctx.show) return 'none';
    if (event === 'long') return ctx.menuEnabled ? 'page-next' : 'none';
    if (event === 'veryLong') {
        if (!ctx.cycleEnabled) return 'none';
        return parked(ctx.speedKmh) ? 'palette-next' : 'blocked';
    }
    return 'none';
}

function nextPage(current) {
    var i = PAGES.indexOf(current);
    return PAGES[(i + 1) % PAGES.length];
}

function clip(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
function numOrNull(v) {
    return (v === null || v === undefined || !isFinite(v)) ? null : Number(v);
}
function clamp01(v) { return Math.max(0, Math.min(1, v)); }

/**
 * pageData(page, model, extra) -> donnees structurees de la page.
 * model : modele core (media{title,artist,progress}, rpm, oilC,
 * coolantC, outsideC, tpms{p,tgt,temp}, mode). extra :
 * { paletteName, modePaletteOn }. Valeur absente/perimee = null,
 * jamais remplacee par une valeur devinee.
 */
function pageData(page, model, extra) {
    model = model || {};
    extra = extra || {};
    var d = { id: page, title: PAGE_TITLES[page] || page };
    if (page === 'musique') {
        var m = model.media || null;
        d.mediaTitle = m && m.title ? clip(m.title, 26) : null;
        d.mediaArtist = m && m.artist ? clip(m.artist, 30) : null;
        /* Progression seulement si position/duree reelles recues
         * (core.decodeMedia) : sinon null, barre sans remplissage
         * ni pourcentage invente. */
        d.progress = m ? numOrNull(m.progress) : null;
        if (d.progress !== null) d.progress = clamp01(d.progress);
    } else if (page === 'rapport') {
        d.gear = 'MANUELLE';            /* jamais de rapport invente */
        d.rpm = numOrNull(model.rpm);
        d.rpmFrac = d.rpm === null ? null : clamp01(d.rpm / 8000);
    } else if (page === 'gforce') {
        var g = model.gforce || null;
        d.gLong = g ? numOrNull(g.long) : null;
        d.gLat = g ? numOrNull(g.lat) : null;
        d.gTotal = g ? numOrNull(g.total) : null;
    } else if (page === 'moteur') {
        d.oilC = numOrNull(model.oilC);
        d.oilFrac = d.oilC === null ? null : clamp01(d.oilC / 150);
        d.boost = numOrNull(model.boost);
        d.boostFrac = d.boost === null ? null : clamp01(d.boost / 2);
    } else if (page === 'pneus') {
        var t = model.tpms || null;
        d.tpms = (t && t.p && (t.p.fl !== null || t.p.fr !== null ||
                               t.p.rl !== null || t.p.rr !== null)) ? t : null;
    } else if (page === 'temperatures') {
        d.rows = [
            { label: 'HUILE', valueC: numOrNull(model.oilC),
              frac: model.oilC == null ? null : clamp01(model.oilC / 150) },
            { label: 'REFROID.', valueC: numOrNull(model.coolantC),
              frac: model.coolantC == null ? null : clamp01(model.coolantC / 130) },
            { label: 'EXTERIEUR', valueC: numOrNull(model.outsideC),
              frac: model.outsideC == null ? null
                  : clamp01((model.outsideC + 20) / 60) }
        ];
    } else if (page === 'palette') {
        d.paletteName = clip(extra.paletteName || '--', 26);
    } else { /* mode */
        d.mode = model.mode || null;
        d.paletteName = clip(extra.paletteName || '--', 26);
        d.modePaletteOn = !!extra.modePaletteOn;
    }
    return d;
}

/* Signature de la page affichee (overlay : redessin seulement si
 * elle change, rafraichie au plus 1 fois/s par main.js). */
function pageSig(d) {
    if (!d) return '';
    return JSON.stringify(d);
}

/* ---------- dessin carte droite (operations draw.js) ---------- */
function accentLut(colourSettings) {
    return couleurs.makeLUT(couleurs.stopsFor(colourSettings || {}));
}
function accentAt(lut, p) { return couleurs.lutHex(lut, p); }

/* Barre accent palette : piste sombre + remplissage degrade
 * (segments LUT). frac null = piste seule, rien d'invente. */
function bar(o, lut, x, y, w, frac) {
    o.rrect(x, y, w, 7, 3, draw.alpha('#ffffff', 0.16));
    if (frac === null || frac === undefined) return;
    var fw = Math.max(7, w * clamp01(frac)), seg = 24, i;
    for (i = 0; i < seg; i++) {
        var sx = x + fw * i / seg, sw = fw / seg + 1;
        o.rect(sx, y, sw, 7, accentAt(lut, (i + 0.5) / seg * clamp01(frac)));
    }
    o.circle(x + fw, y + 3.5, 6, '#ffffff');
}
function fmtC(v) {
    return v === null || v === undefined ? '-- °C' : Math.round(v) + ' °C';
}
function fmtBar(v) {
    return v === null || v === undefined ? '--' : Number(v).toFixed(1);
}

/**
 * pageOps(data, colourSettings) -> liste d'operations panel
 * 1920x720, carte semi-transparente PAGE_RECT, accents palette.
 * Rejouee sur le Canvas du kit par overlay.js, convertie en SVG
 * pour l'apercu : meme code des deux cotes.
 */
function pageOps(d, colourSettings) {
    if (!d) return [];
    var o = draw.ops(), r = PAGE_RECT, lut = accentLut(colourSettings);
    var accent = accentAt(lut, 0.65), accentHi = accentAt(lut, 0.9);
    o.rrect(r.x, r.y, r.w, r.h, 22, draw.alpha('#0a0d16', 0.78));
    o.srrect(r.x, r.y, r.w, r.h, 22, 2, draw.alpha(accent, 0.75));
    o.text(String(d.title || '').toUpperCase(), r.x + 26, r.y + 44, 23,
           accentHi, { font: 'bold', spacing: 2 });
    var cx = r.x + r.w / 2;
    if (d.id === 'musique') {
        /* icone musique : carre arrondi accent + note dessinee */
        var ix = cx - 42, iy = r.y + 62;
        o.srrect(ix, iy, 84, 84, 16, 2.5, draw.alpha(accent, 0.9));
        o.circle(ix + 30, iy + 62, 9, accentHi);
        o.circle(ix + 58, iy + 56, 9, accentHi);
        o.line(ix + 39, iy + 62, ix + 39, iy + 24, 4, accentHi);
        o.line(ix + 67, iy + 56, ix + 67, iy + 18, 4, accentHi);
        o.line(ix + 39, iy + 24, ix + 67, iy + 18, 5, accentHi);
        if (d.mediaTitle || d.mediaArtist) {
            o.text(d.mediaTitle || d.mediaArtist, cx, r.y + 190, 30,
                   '#ffffff', { align: 'center', font: 'bold' });
            if (d.mediaTitle && d.mediaArtist) {
                o.text(d.mediaArtist, cx, r.y + 220, 24, '#c3d2e6',
                       { align: 'center' });
            }
        } else {
            o.text('Aucun titre recu', cx, r.y + 190, 27, '#ffffff',
                   { align: 'center', font: 'bold' });
            o.text('en attente du signal media', cx, r.y + 220, 20,
                   '#8f9db2', { align: 'center' });
        }
        bar(o, lut, r.x + 36, r.y + 244, r.w - 72, d.progress);
        if (d.progress === null) {
            o.text('progression non recue', cx, r.y + 266, 17,
                   '#8f9db2', { align: 'center' });
        }
    } else if (d.id === 'rapport') {
        o.text('N', cx, r.y + 150, 96, '#ffffff',
               { align: 'center', font: 'bold' });
        o.text(d.gear, cx, r.y + 192, 30, accentHi,
               { align: 'center', font: 'bold', spacing: 3 });
        o.text(d.rpm === null ? 'regime -- tr/min'
               : 'regime ' + Math.round(d.rpm) + ' tr/min',
               cx, r.y + 230, 24, '#c3d2e6', { align: 'center' });
        bar(o, lut, r.x + 36, r.y + 252, r.w - 72, d.rpmFrac);
    } else if (d.id === 'gforce') {
        if (d.gLong === null && d.gLat === null) {
            o.text('Aucune mesure recue', cx, r.y + 130, 27, '#ffffff',
                   { align: 'center', font: 'bold' });
            o.text('signal acceleration en attente', cx, r.y + 166, 20,
                   '#8f9db2', { align: 'center' });
        } else {
            /* cible : point = (lat, -long) borne a 1 g, accent palette */
            var gy = r.y + 150;
            [86, 58, 30].forEach(function (rr) {
                o.arc(cx, gy, rr - 2, rr, 0, 360, draw.alpha('#ffffff', 0.22));
            });
            o.line(cx - 86, gy, cx + 86, gy, 2, draw.alpha('#ffffff', 0.22));
            o.line(cx, gy - 86, cx, gy + 86, 2, draw.alpha('#ffffff', 0.22));
            var px = cx + Math.max(-1, Math.min(1, d.gLat || 0)) * 86;
            var py = gy - Math.max(-1, Math.min(1, d.gLong || 0)) * 86;
            o.circle(px, py, 11, accentHi);
            o.circle(px, py, 5, '#ffffff');
            o.text((d.gTotal === null ? '--' : d.gTotal.toFixed(2)) + ' g',
                   cx, r.y + 264, 28, '#ffffff',
                   { align: 'center', font: 'bold' });
        }
    } else if (d.id === 'moteur') {
        o.text('HUILE', r.x + 30, r.y + 104, 23, '#c3d2e6', { font: 'bold' });
        o.text(fmtC(d.oilC), r.x + r.w - 30, r.y + 104, 34, '#ffffff',
               { align: 'right', font: 'bold' });
        bar(o, lut, r.x + 30, r.y + 122, r.w - 60, d.oilFrac);
        o.text('BOOST', r.x + 30, r.y + 196, 23, '#c3d2e6', { font: 'bold' });
        o.text(d.boost === null ? '-- bar' : d.boost.toFixed(2) + ' bar',
               r.x + r.w - 30, r.y + 196, 34, '#ffffff',
               { align: 'right', font: 'bold' });
        bar(o, lut, r.x + 30, r.y + 214, r.w - 60, d.boostFrac);
        if (d.boost === null) {
            o.text('boost en attente du signal', cx, r.y + 258, 18,
                   '#8f9db2', { align: 'center' });
        }
    } else if (d.id === 'pneus') {
        if (!d.tpms) {
            o.text('Aucune pression recue', cx, r.y + 130, 27, '#ffffff',
                   { align: 'center', font: 'bold' });
            o.text('signal TPMS en attente', cx, r.y + 166, 21,
                   '#8f9db2', { align: 'center' });
            o.text('rien invente, voyant natif seul', cx, r.y + 196, 19,
                   '#8f9db2', { align: 'center' });
        } else {
            var t = d.tpms;
            /* silhouette voiture centrale + 4 coins pression/temp */
            o.srrect(cx - 34, r.y + 70, 68, 170, 26, 2,
                     draw.alpha('#ffffff', 0.45));
            o.line(cx - 34, r.y + 128, cx + 34, r.y + 128, 2,
                   draw.alpha('#ffffff', 0.3));
            o.line(cx - 34, r.y + 196, cx + 34, r.y + 196, 2,
                   draw.alpha('#ffffff', 0.3));
            [['fl', r.x + 92, r.y + 104, 'right'],
             ['fr', r.x + r.w - 92, r.y + 104, 'left'],
             ['rl', r.x + 92, r.y + 222, 'right'],
             ['rr', r.x + r.w - 92, r.y + 222, 'left']].forEach(function (c) {
                var p = t.p ? t.p[c[0]] : null;
                var temp = t.temp ? t.temp[c[0]] : null;
                o.text(fmtBar(p), c[1], c[2], 34, '#ffffff',
                       { align: c[3], font: 'bold' });
                o.text(temp === null || temp === undefined ? '-- °C'
                       : Math.round(temp) + ' °C',
                       c[1], c[2] + 28, 20, accentHi, { align: c[3] });
                var bx = c[3] === 'right' ? cx - 52 : cx + 46;
                o.rrect(bx, c[2] - 26, 6, 52, 3, draw.alpha(accent, 0.9));
            });
            o.text('bar', cx, r.y + 262, 19, '#8f9db2', { align: 'center' });
        }
    } else if (d.id === 'temperatures') {
        (d.rows || []).forEach(function (row, i) {
            var y = r.y + 96 + i * 72;
            o.text(row.label, r.x + 30, y, 23, '#c3d2e6', { font: 'bold' });
            o.text(fmtC(row.valueC), r.x + r.w - 30, y, 30, '#ffffff',
                   { align: 'right', font: 'bold' });
            bar(o, lut, r.x + 30, y + 16, r.w - 60, row.frac);
        });
    } else if (d.id === 'palette') {
        o.text(d.paletteName, cx, r.y + 150, 40, '#ffffff',
               { align: 'center', font: 'bold' });
        bar(o, lut, r.x + 36, r.y + 190, r.w - 72, 1);
        o.text('palette suivante : tres long BC, gare', cx, r.y + 240, 19,
               '#8f9db2', { align: 'center' });
    } else { /* mode */
        o.text(d.mode || '--', cx, r.y + 140, 52, '#ffffff',
               { align: 'center', font: 'bold' });
        if (!d.mode) {
            o.text('mode en attente du signal', cx, r.y + 176, 20,
                   '#8f9db2', { align: 'center' });
        }
        o.text('Palette ' + d.paletteName, cx, r.y + 216, 26, accentHi,
               { align: 'center', font: 'bold' });
        o.text(d.modePaletteOn ? 'palette selon mode : on (reglage)'
               : 'palette selon mode : off (reglage)',
               cx, r.y + 250, 19, '#8f9db2', { align: 'center' });
    }
    /* points de page (menu seulement) + rappel discret */
    if (PAGES.indexOf(d.id) >= 0) {
        var totalW = PAGES.length * 22, sx = cx - totalW / 2 + 11;
        PAGES.forEach(function (p, i) {
            o.circle(sx + i * 22, r.y + r.h - 18, p === d.id ? 6 : 4,
                     p === d.id ? accentHi : draw.alpha('#ffffff', 0.3));
        });
    }
    return o.list;
}

module.exports = {
    SHORT_MS: SHORT_MS, VERY_LONG_MS: VERY_LONG_MS, STUCK_MS: STUCK_MS,
    PAGE_MS: PAGE_MS, MOVING_KMH: MOVING_KMH,
    PAGES: PAGES, PAGE_TITLES: PAGE_TITLES, PAGE_RECT: PAGE_RECT,
    createDetector: createDetector, parked: parked, decide: decide,
    nextPage: nextPage, pageData: pageData, pageSig: pageSig,
    pageOps: pageOps
};
