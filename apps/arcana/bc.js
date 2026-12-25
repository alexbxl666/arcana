'use strict';
/**
 * bc.js - menu BC droit ARCANA, logique pure et testable.
 * 0.5.0 : plus aucun "N" affiche en dur (ce n'etait pas le rapport reel),
 * textes ajustes a la largeur de la page.
 *
 * Pourquoi ces pages : des qu'un calque couvre le compteur, la voiture retire
 * son propre widget de droite (documentation cluster-render, "Preloading").
 * ARCANA dessine donc ce menu tant que la bande est affichee.
 *
 * Bouton BC (bit 0x40 de body.Light/IndicatorSteeringColumn, lecture seule) :
 *  - court (< 600 ms) : page suivante, la page reste affichee ;
 *  - long : rien (peut remettre a zero une valeur du compteur d'origine) ;
 *  - tres long (>= 2 s) : palette suivante, gare seulement ;
 *  - tenu plus de 10 s : ignore.
 * La derniere page est vide. Aucune donnee inventee : signal absent = '--'.
 */
var couleurs = require('./couleurs');
var draw = require('./draw');
var traduire = require('./langue').traduire;

var SHORT_MS = 600;
var VERY_LONG_MS = 2000;
var STUCK_MS = 10000;
var PAGE_MS = 4000;          /* page Palette seulement, puis retour a la page choisie */
var MOVING_KMH = 3;
var PAGES = ['musique', 'moteur', 'temperatures', 'pneus', 'gforce', 'mode', 'vide'];
var PAGE_TITLES = {
    musique: 'Musique', gforce: 'G-force',
    moteur: 'Huile / boost', pneus: 'Pneus',
    temperatures: 'Temperatures', mode: 'Mode conduite',
    palette: 'Palette', vide: 'Aucune'
};
/* Zone menu : interieur gris du compte-tours, position mesuree en voiture
 * (0.5.2). Entre la carte et les chiffres 4/3/2, au-dessus de 0/1 et de la
 * strip basse. Aucun fond dessine. */
var PAGE_RECT = { x: 1372, y: 215, w: 306, h: 300 };

/* Calque droit : toute la plage du compte-tours, pour le fond de la page
 * Musique. Les autres pages n'en utilisent que PAGE_RECT. */
var CALQUE = { x: 1160, y: 96, w: 564, h: 490 };
/* Contour de cette plage, releve sur photos redressees du compteur. */
var PLAGE = [[1166, 108], [1262, 113], [1380, 120], [1470, 132], [1540, 152], [1600, 190], [1662, 250], [1706, 312],
    [1712, 372], [1694, 432], [1660, 498], [1628, 548], [1600, 570], [1566, 577], [1336, 577], [1364, 512], [1392, 438],
    [1407, 392], [1408, 342], [1392, 298], [1352, 236], [1310, 172], [1282, 144], [1250, 132], [1166, 116]];
var MUSIQUE = { cx: 1524, image: 189, titre: 372, artiste: 407, temps: 463, barre: 476, x0: 1404, x1: 1626 };

/* Masque du fond, calcule une fois : bord adouci, chiffres d'origine
 * degages, centre assombri sous la pochette et les textes. */
var masque = null;
function masqueFond() {
    if (masque) return masque;
    var w = CALQUE.w, h = CALQUE.h, a = new Float32Array(w * h), ombre = new Float32Array(w * h), n = PLAGE.length;
    var ZONES = couleurs.KEEP_CLEAR.filter(function (z) { return z[0] > 1150; });
    var doux = function (t) { t = clamp01(t); return t * t * (3 - 2 * t); };
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var px = x + CALQUE.x + 0.5, py = y + CALQUE.y + 0.5, dedans = false, d2 = 1e9;
        for (var i = 0, j = n - 1; i < n; j = i++) {
            var A = PLAGE[i], B = PLAGE[j], ex = B[0] - A[0], ey = B[1] - A[1];
            if ((A[1] > py) !== (B[1] > py) && px < ex * (py - A[1]) / ey + A[0]) dedans = !dedans;
            var t = clamp01(((px - A[0]) * ex + (py - A[1]) * ey) / (ex * ex + ey * ey));
            var qx = px - A[0] - t * ex, qy = py - A[1] - t * ey;
            d2 = Math.min(d2, qx * qx + qy * qy);
        }
        if (!dedans) continue;
        var v = doux(Math.sqrt(d2) / 9);
        /* Bas droit : le halo rouge du regime d'origine reste visible. */
        v *= 1 - 0.75 * doux((px + py - 2085) / 90);
        for (var z = 0; z < ZONES.length; z++) v *= doux((Math.hypot((px - ZONES[z][0]) / 34, (py - ZONES[z][1]) / 27) - 0.8) / 0.55);
        a[y * w + x] = v;
        ombre[y * w + x] = 1 - doux((Math.hypot((px - (MUSIQUE.cx - 24)) / 185, (py - 350) / 215) - 0.45) / 0.75);
    }
    masque = { a: a, ombre: ombre };
    return masque;
}
/* Fond facon constructeur : la pochette elle-meme, tres floue et assombrie.
 * Calcule une seule fois par image. */
var fondCache = { id: 0, rgba: null };
function fondPochette(img) {
    if (fondCache.id === img.id && fondCache.rgba) return fondCache.rgba;
    var N = 12, g = new Float32Array(N * N * 3), n = img.n, c = new Float32Array(N * N), x, y, k, p;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
        var q = Math.floor(y * N / n) * N + Math.floor(x * N / n);
        c[q]++;
        for (k = 0; k < 3; k++) g[q * 3 + k] += img.rgba[(y * n + x) * 4 + k];
    }
    for (p = 0; p < N * N; p++) for (k = 0; k < 3; k++) g[p * 3 + k] /= c[p] || 1;
    for (var passe = 0; passe < 2; passe++) {              /* flou 3 x 3 */
        var f = new Float32Array(g.length);
        for (y = 0; y < N; y++) for (x = 0; x < N; x++) for (k = 0; k < 3; k++) {
            var s = 0;
            for (var dy = -1; dy < 2; dy++) for (var dx = -1; dx < 2; dx++) s += g[(Math.max(0, Math.min(N - 1, y + dy)) * N + Math.max(0, Math.min(N - 1, x + dx))) * 3 + k];
            f[(y * N + x) * 3 + k] = s / 9;
        }
        g = f;
    }
    /* Pochette sombre : fond releve, sinon il disparait dans le noir. */
    var vif = 1, gain;
    for (p = 0; p < g.length; p++) vif = Math.max(vif, g[p]);
    gain = Math.max(1, Math.min(2.2, 190 / vif));
    var m = masqueFond(), w = CALQUE.w, h = CALQUE.h, out = Buffer.alloc(w * h * 4);
    for (y = 0; y < h; y++) {
        var gy = Math.max(0, Math.min(N - 1.001, y / h * N - 0.5)), y0 = Math.floor(gy), ty = gy - y0;
        for (x = 0; x < w; x++) {
            var i = y * w + x, al = m.a[i];
            if (al <= 0.004) continue;
            var gx = Math.max(0, Math.min(N - 1.001, x / w * N - 0.5)), x0 = Math.floor(gx), tx = gx - x0, o = (y0 * N + x0) * 3;
            var lum = 0.62 * gain * (1 - 0.9 * m.ombre[i]);
            for (k = 0; k < 3; k++) {
                var hx = g[o + k] * (1 - tx) + g[o + 3 + k] * tx, bx = g[o + N * 3 + k] * (1 - tx) + g[o + N * 3 + 3 + k] * tx;
                out[i * 4 + k] = Math.round((hx * (1 - ty) + bx * ty) * lum);
            }
            out[i * 4 + 3] = Math.round(255 * al * 0.9);
        }
    }
    fondCache = { id: img.id, rgba: out };
    return out;
}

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

/* Decision pure : 'none', 'page-next', 'palette-next' ou 'blocked'. */
function decide(event, ctx) {
    ctx = ctx || {};
    if (!ctx.show) return 'none';
    if (event === 'short') return ctx.menuEnabled ? 'page-next' : 'none';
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

/* La police du kit n'a pas les lettres accentuees : sans ceci, un titre
 * accentue s'afficherait avec des "?". */
function lisible(s) {
    return String(s || '').replace(/[\u0153\u0152]/g, 'oe').replace(/[\u00e6\u00c6]/g, 'ae').replace(/\u00df/g, 'ss')
        .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d\u00ab\u00bb]/g, '"')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[\ud800-\udfff\ufe0f\u2600-\u27bf]/g, '').replace(/\s+/g, ' ').trim();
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
function ajuste(s, taille, largeur, mini, k) {
    k = k || 0.56;
    var t = Math.max(mini || 18, Math.min(taille, Math.floor(largeur / (String(s).length * k))));
    return { s: clip(s, Math.floor(largeur / (t * k))), t: t };
}

/* Deux lignes au plus, coupees entre les mots. */
function couper(s, n) {
    if (!s) return [];
    if (s.length <= n) return [s];
    var i = s.lastIndexOf(' ', n);
    if (i < n * 0.4) i = n;
    return [s.slice(0, i).trim(), clip(s.slice(i).trim(), n)];
}
/* Secondes -> 3:07 */
function minutes(s) {
    s = Math.max(0, Math.floor(s));
    return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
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
    var d = { id: page, title: PAGE_TITLES[page] || page, langue: extra.langue === 'en' ? 'en' : 'fr' };
    if (page === 'musique') {
        var m = model.media || null;
        d.mediaTitle = m && m.title ? clip(lisible(m.title), 40) : null;
        d.mediaArtist = m && m.artist ? clip(lisible(m.artist), m.radio ? 90 : 40) : null;
        d.radio = !!(m && m.radio);
        d.freq = d.radio && m.freq ? lisible(m.freq) : '';
        /* Progression seulement si position/duree reelles recues
         * (core.decodeMedia) : sinon null, barre sans remplissage
         * ni pourcentage invente. */
        var tps = extra.temps || null;
        d.progress = tps ? clamp01(tps.part) : null;
        d.ecoule = tps ? minutes(tps.ecoule) : null;
        d.total = tps ? minutes(tps.total) : null;
        d.pochette = extra.pochette ? extra.pochette.id : 0;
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
            { label: 'EAU', valueC: numOrNull(model.coolantC),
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
function pageOps(d, colourSettings, pochette) {
    if (!d) return [];
    var o = draw.ops(), texte = o.text, r = PAGE_RECT, lut = accentLut(colourSettings);
    // Titre et artiste ne sont jamais traduits (page musique).
    if (d.langue === 'en') o.text = function (s, x, y, t, c, opt) { texte(d.id === 'musique' && s !== 'Aucun titre' ? s : traduire(s, 'en'), x, y, t, c, opt); };
    var cx = r.x + r.w / 2;
    /* Titre natif : petit label gris centre. La musique n'en a pas. */
    if (d.id !== 'musique') o.text(String(d.title || ''), cx, r.y + 34, 21, NATIF.label, { align: 'center' });
    if (d.id === 'musique') {
        /* Disposition du widget d'origine : pochette nette sur son propre flou,
         * titre, artiste, temps ecoule au bout d'une barre a coupe en biais.
         * Jamais une fausse pochette : sans image, une note sur fond sombre. */
        var u = MUSIQUE, c = 144, px0 = u.cx - c / 2, py0 = u.image, large = 234;
        var vraie = !!(pochette && pochette.id === d.pochette && pochette.n === c);
        cx = u.cx;
        if (vraie) {
            o.fond(CALQUE, fondPochette(pochette));
            o.image(px0, py0, c, pochette.rgba);
        } else {
            o.rrect(px0, py0, c, c, 3, '#20242c');
            o.srrect(px0, py0, c, c, 3, 1, draw.alpha('#ffffff', 0.16));
            var ix = cx - 35, iy = py0 + 42;
            o.circle(ix + 13, iy + 52, 10, NATIF.label);
            o.circle(ix + 49, iy + 46, 10, NATIF.label);
            o.line(ix + 21, iy + 52, ix + 21, iy + 10, 4, NATIF.label);
            o.line(ix + 57, iy + 46, ix + 57, iy + 4, 4, NATIF.label);
            o.line(ix + 21, iy + 10, ix + 57, iy + 4, 6, NATIF.label);
        }
        var haut = d.mediaTitle || d.mediaArtist;
        var titre = ajuste(haut || 'Aucun titre', 32, large, 23, 0.46);
        o.text(titre.s, cx, u.titre, titre.t, haut ? NATIF.blanc : NATIF.gris, { align: 'center', font: 'bold' });
        if (d.radio) {
            /* Station, puis ce qu'elle annonce (titre en cours) sur deux lignes au plus. */
            couper(d.mediaArtist || '', 23).forEach(function (l, i) {
                o.text(l, cx, u.artiste + i * 29, 23, '#e6eaf0', { align: 'center' });
            });
            o.text('RADIO' + (d.freq ? '  ' + d.freq : ''), cx, u.barre + 14, 19, NATIF.label, { align: 'center' });
        } else if (d.mediaTitle && d.mediaArtist) {
            var artiste = ajuste(d.mediaArtist, 26, large, 21, 0.46);
            o.text(artiste.s, cx, u.artiste, artiste.t, '#e6eaf0', { align: 'center' });
        }
        /* Barre seulement si la voiture donne position ET duree. */
        if (d.progress !== null) {
            var L = u.x1 - u.x0, fin = Math.max(8, Math.round(L * d.progress)), hb = 15, y;
            o.rect(u.x0, u.barre + hb - 6, L, 6, draw.alpha('#ffffff', 0.32));
            for (y = 0; y < hb; y++) {                     /* coupe en biais, une ligne a la fois */
                var bout = fin - Math.round(y * 0.6);
                if (bout > 0) o.degrade(u.x0, u.barre + y, bout, 1, L, lut);
            }
            o.text(d.ecoule, u.x1, u.temps, 23, NATIF.blanc, { align: 'right' });
        }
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
    }
    return o.list;
}

module.exports = {
    SHORT_MS: SHORT_MS, VERY_LONG_MS: VERY_LONG_MS, STUCK_MS: STUCK_MS,
    PAGE_MS: PAGE_MS, MOVING_KMH: MOVING_KMH,
    PAGES: PAGES, PAGE_TITLES: PAGE_TITLES, PAGE_RECT: PAGE_RECT, CALQUE: CALQUE, PLAGE: PLAGE,
    createDetector: createDetector, parked: parked, decide: decide,
    nextPage: nextPage, pageData: pageData, pageSig: pageSig,
    pageOps: pageOps, lisible: lisible, NATIF: NATIF
};
