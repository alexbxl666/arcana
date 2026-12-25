'use strict';
/**
 * bc.js - menu BC droit ARCANA, logique pure et testable.
 * 0.5.0 : plus aucun "N" affiche en dur (ce n'etait pas le rapport reel),
 * textes ajustes a la largeur de la page.
 *
 * Bouton BC du commodo gauche : bit 0x40 de
 * body.Light/IndicatorSteeringColumn, tenu tant que presse
 * (core.decodeStalk). Regles :
 *  - appui court (< 600 ms) : JAMAIS intercepte, le BC natif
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
 *  - page temporaire ~8 s, auto-effacee, dans la zone interieure
 *    droite du compte-tours, sans couvrir les chiffres 8..0 ni la
 *    strip basse/voyants (PAGE_RECT) ;
 *  - en roulant : page temporaire seulement, aucun reglage ;
 *  - aucune donnee inventee : signal absent/perime = '--' ou
 *    mention d'attente, progression musique seulement si position
 *    ET duree reelles recues, rapport toujours MANUELLE (jamais
 *    de rapport automatique invente).
 * Design natif d'origine (0.4.2) : aucun redesign, aucune
 * carte, aucun fond, aucune bordure, textes blanc/gris comme les
 * pages d'origine. Seuls accents colores palette par-dessus :
 * barre de progression musique, barres temperatures, points
 * pneus, icone musique teintee (et l'apercu de la page Palette,
 * dont c'est le contenu). Tout le reste est neutre. Limite : la
 * page BC native affichee et ses positions ne sont pas lisibles,
 * ces pages temporaires restent donc dessinees par ARCANA dans le
 * style d'origine ; l'appui court garde les vraies pages natives.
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
/* Zone menu : zone interieure droite du compte-tours (panel
 * 1920x720, geometrie 330/8). Chiffres droits mesures
 * (couleurs.KEEP_CLEAR) : 8 (1059,119), 7 (1170,128), 6 (1279,145),
 * 5 (1378,190), 4 (1461,264), 3 (1508,361), 2 (1468,473),
 * 1 (1407,580), 0 (1304,599). La carte (x 1075..1425,
 * y 215..515) reste sous 5, a gauche de 4/3/2, au-dessus de 1/0
 * et de la strip basse : aucun chiffre, aucun voyant couvert.
 * Aucun fond dessine : le compteur d'origine reste visible dessous.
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

/* Reduit la taille puis tronque pour que le texte tienne dans la page
 * (largeur moyenne d'un caractere estimee a 0,56 x la taille). */
function ajuste(s, taille, largeur) {
    var t = Math.max(18, Math.min(taille, Math.floor(largeur / (String(s).length * 0.56))));
    return { s: clip(s, Math.floor(largeur / (t * 0.56))), t: t };
}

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
        d.mediaTitle = m && m.title ? clip(m.title, 40) : null;
        d.mediaArtist = m && m.artist ? clip(m.artist, 40) : null;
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

/* Couleurs natives d'origine : blanc et gris, rien d'autre
 * pour les textes, labels, valeurs et silhouettes. */
var NATIF = { blanc: '#ffffff', label: '#aeb9c8', gris: '#8f9db2' };

/* Barre native : piste grise fine. accent=true seulement pour la
 * progression musique et les temperatures (remplissage degrade
 * palette) ; sinon remplissage blanc/gris d'origine. frac null =
 * piste seule, rien d'invente. */
function bar(o, lut, x, y, w, frac, accent, knob) {
    o.rrect(x, y, w, 5, 2, draw.alpha('#ffffff', 0.18));
    if (frac === null || frac === undefined) return;
    var f = clamp01(frac), fw = Math.max(5, w * f);
    if (!accent) {
        o.rrect(x, y, fw, 5, 2, draw.alpha('#ffffff', 0.85));
    } else {
        var seg = 24, i;
        for (i = 0; i < seg; i++) {
            var sx = x + fw * i / seg, sw = fw / seg + 1;
            o.rect(sx, y, sw, 5, accentAt(lut, (i + 0.5) / seg * f));
        }
    }
    if (knob) o.circle(x + fw, y + 2.5, 5, NATIF.blanc);
}
function fmtC(v) {
    return v === null || v === undefined ? '-- °C' : Math.round(v) + ' °C';
}
function fmtBar(v) {
    return v === null || v === undefined ? '--' : Number(v).toFixed(1);
}

/**
 * pageOps(data, colourSettings) -> liste d'operations panel
 * 1920x720, zone PAGE_RECT, design natif d'origine : aucun
 * fond, aucune carte, aucune bordure, textes blanc/gris. Seuls
 * accents palette : progression musique, barres temperatures,
 * points pneus, icone musique teintee (+ apercu page Palette).
 * Rejouee sur le Canvas du kit par overlay.js, convertie en SVG
 * pour l'apercu : meme code des deux cotes.
 */
function pageOps(d, colourSettings) {
    if (!d) return [];
    var o = draw.ops(), r = PAGE_RECT, lut = accentLut(colourSettings);
    var accentHi = accentAt(lut, 0.9);
    var cx = r.x + r.w / 2;
    /* Titre natif : petit label gris centre, comme d'origine. */
    o.text(String(d.title || ''), cx, r.y + 34, 21, NATIF.label,
           { align: 'center' });
    if (d.id === 'musique') {
        /* icone musique teintee palette, sans cadre ni fond */
        var ix = cx - 30, iy = r.y + 58;
        o.circle(ix + 12, iy + 52, 9, accentHi);
        o.circle(ix + 44, iy + 46, 9, accentHi);
        o.line(ix + 21, iy + 52, ix + 21, iy + 12, 4, accentHi);
        o.line(ix + 53, iy + 46, ix + 53, iy + 6, 4, accentHi);
        o.line(ix + 21, iy + 12, ix + 53, iy + 6, 5, accentHi);
        if (d.mediaTitle || d.mediaArtist) {
            var titre = ajuste(d.mediaTitle || d.mediaArtist, 29, r.w - 24);
            o.text(titre.s, cx, r.y + 168, titre.t,
                   NATIF.blanc, { align: 'center', font: 'bold' });
            if (d.mediaTitle && d.mediaArtist) {
                var artiste = ajuste(d.mediaArtist, 23, r.w - 24);
                o.text(artiste.s, cx, r.y + 198, artiste.t, NATIF.label,
                       { align: 'center' });
            }
        } else {
            o.text('Aucun titre recu', cx, r.y + 168, 26, NATIF.blanc,
                   { align: 'center', font: 'bold' });
            o.text('en attente du signal media', cx, r.y + 198, 19,
                   NATIF.gris, { align: 'center' });
        }
        /* barre de progression : accent palette */
        bar(o, lut, r.x + 36, r.y + 226, r.w - 72, d.progress, true, true);
        if (d.progress === null) {
            o.text('progression non recue', cx, r.y + 252, 16,
                   NATIF.gris, { align: 'center' });
        }
    } else if (d.id === 'rapport') {
        /* boite manuelle : le rapport engage n'est pas lu, donc rien
         * n'est affiche a sa place ; seul le regime reel est montre. */
        o.text('BOITE ' + d.gear, cx, r.y + 96, 24, NATIF.label,
               { align: 'center', font: 'bold', spacing: 2 });
        o.text(d.rpm === null ? '--' : String(Math.round(d.rpm)), cx, r.y + 180, 72,
               NATIF.blanc, { align: 'center', font: 'bold' });
        o.text('tr/min', cx, r.y + 212, 23, NATIF.label, { align: 'center' });
        bar(o, lut, r.x + 36, r.y + 240, r.w - 72, d.rpmFrac, false, false);
    } else if (d.id === 'gforce') {
        if (d.gLong === null && d.gLat === null) {
            o.text('Aucune mesure recue', cx, r.y + 130, 26, NATIF.blanc,
                   { align: 'center', font: 'bold' });
            o.text('signal acceleration en attente', cx, r.y + 164, 19,
                   NATIF.gris, { align: 'center' });
        } else {
            /* cible native grise, point blanc : aucun accent */
            var gy = r.y + 148;
            [84, 56, 28].forEach(function (rr) {
                o.arc(cx, gy, rr - 2, rr, 0, 360, draw.alpha('#ffffff', 0.22));
            });
            o.line(cx - 84, gy, cx + 84, gy, 2, draw.alpha('#ffffff', 0.22));
            o.line(cx, gy - 84, cx, gy + 84, 2, draw.alpha('#ffffff', 0.22));
            var px = cx + Math.max(-1, Math.min(1, d.gLat || 0)) * 84;
            var py = gy - Math.max(-1, Math.min(1, d.gLong || 0)) * 84;
            o.circle(px, py, 10, NATIF.blanc);
            o.text((d.gTotal === null ? '--' : d.gTotal.toFixed(2)) + ' g',
                   cx, r.y + 262, 27, NATIF.blanc,
                   { align: 'center', font: 'bold' });
        }
    } else if (d.id === 'moteur') {
        o.text('HUILE', r.x + 30, r.y + 100, 22, NATIF.label, { font: 'bold' });
        o.text(fmtC(d.oilC), r.x + r.w - 30, r.y + 100, 32, NATIF.blanc,
               { align: 'right', font: 'bold' });
        bar(o, lut, r.x + 30, r.y + 118, r.w - 60, d.oilFrac, false, false);
        o.text('BOOST', r.x + 30, r.y + 188, 22, NATIF.label, { font: 'bold' });
        o.text(d.boost === null ? '-- bar' : d.boost.toFixed(2) + ' bar',
               r.x + r.w - 30, r.y + 188, 32, NATIF.blanc,
               { align: 'right', font: 'bold' });
        bar(o, lut, r.x + 30, r.y + 206, r.w - 60, d.boostFrac, false, false);
        if (d.boost === null) {
            o.text('boost en attente du signal', cx, r.y + 250, 17,
                   NATIF.gris, { align: 'center' });
        }
    } else if (d.id === 'pneus') {
        if (!d.tpms) {
            o.text('Aucune pression recue', cx, r.y + 130, 26, NATIF.blanc,
                   { align: 'center', font: 'bold' });
            o.text('signal TPMS en attente', cx, r.y + 164, 20,
                   NATIF.gris, { align: 'center' });
            o.text('rien invente, voyant natif seul', cx, r.y + 194, 18,
                   NATIF.gris, { align: 'center' });
        } else {
            var t = d.tpms;
            /* silhouette voiture native grise + 4 coins : pressions
             * blanches, temperatures grises, seuls les points aux
             * roues sont colores palette (gris si pression absente) */
            o.srrect(cx - 34, r.y + 66, 68, 168, 26, 2,
                     draw.alpha('#ffffff', 0.45));
            o.line(cx - 34, r.y + 124, cx + 34, r.y + 124, 2,
                   draw.alpha('#ffffff', 0.3));
            o.line(cx - 34, r.y + 192, cx + 34, r.y + 192, 2,
                   draw.alpha('#ffffff', 0.3));
            [['fl', r.x + 92, r.y + 100, 'right', 0.85],
             ['fr', r.x + r.w - 92, r.y + 100, 'left', 0.6],
             ['rl', r.x + 92, r.y + 218, 'right', 0.35],
             ['rr', r.x + r.w - 92, r.y + 218, 'left', 0.12]].forEach(function (c) {
                var p = t.p ? t.p[c[0]] : null;
                var temp = t.temp ? t.temp[c[0]] : null;
                o.text(fmtBar(p), c[1], c[2], 33, NATIF.blanc,
                       { align: c[3], font: 'bold' });
                o.text(temp === null || temp === undefined ? '-- °C'
                       : Math.round(temp) + ' °C',
                       c[1], c[2] + 27, 19, NATIF.label, { align: c[3] });
                var dotX = c[3] === 'right' ? cx - 50 : cx + 50;
                o.circle(dotX, c[2] - 12, 7,
                         p === null || p === undefined
                             ? draw.alpha('#ffffff', 0.3)
                             : accentAt(lut, c[4]));
            });
            o.text('bar', cx, r.y + 260, 18, NATIF.gris, { align: 'center' });
        }
    } else if (d.id === 'temperatures') {
        /* labels/valeurs natifs, barres accent palette */
        (d.rows || []).forEach(function (row, i) {
            var y = r.y + 92 + i * 70;
            o.text(row.label, r.x + 30, y, 22, NATIF.label, { font: 'bold' });
            o.text(fmtC(row.valueC), r.x + r.w - 30, y, 29, NATIF.blanc,
                   { align: 'right', font: 'bold' });
            bar(o, lut, r.x + 30, y + 15, r.w - 60, row.frac, true, false);
        });
    } else if (d.id === 'palette') {
        var nom = ajuste(d.paletteName, 38, r.w - 24);
        o.text(nom.s, cx, r.y + 146, nom.t, NATIF.blanc,
               { align: 'center', font: 'bold' });
        /* apercu de la palette elle-meme : degrade conserve */
        bar(o, lut, r.x + 36, r.y + 184, r.w - 72, 1, true, false);
        o.text('palette suivante : tres long BC, gare', cx, r.y + 234, 18,
               NATIF.gris, { align: 'center' });
    } else { /* mode */
        o.text(d.mode || '--', cx, r.y + 136, 50, NATIF.blanc,
               { align: 'center', font: 'bold' });
        if (!d.mode) {
            o.text('mode en attente du signal', cx, r.y + 172, 19,
                   NATIF.gris, { align: 'center' });
        }
        var ligne = ajuste('Palette ' + d.paletteName, 25, r.w - 24);
        o.text(ligne.s, cx, r.y + 212, ligne.t, NATIF.label,
               { align: 'center', font: 'bold' });
        o.text(d.modePaletteOn ? 'palette selon mode : on (reglage)'
               : 'palette selon mode : off (reglage)',
               cx, r.y + 246, 18, NATIF.gris, { align: 'center' });
    }
    /* points de page natifs : actif blanc, inactifs gris */
    if (PAGES.indexOf(d.id) >= 0) {
        var totalW = PAGES.length * 22, sx = cx - totalW / 2 + 11;
        PAGES.forEach(function (p, i) {
            o.circle(sx + i * 22, r.y + r.h - 16, p === d.id ? 5 : 3.5,
                     p === d.id ? NATIF.blanc : draw.alpha('#ffffff', 0.3));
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
    pageOps: pageOps, NATIF: NATIF
};
