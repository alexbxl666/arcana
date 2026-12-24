'use strict';
/**
 * bc.js - bouton BC du commodo (0.9.0), logique pure et testable.
 *
 * Le signal est deja prouve : body.Light/IndicatorSteeringColumn,
 * bit 0x40, tenu tant que le bouton est presse (core.decodeStalk).
 * Regles de securite :
 *  - appui court (< 600 ms) : JAMAIS intercepte, le BC natif BMW
 *    garde son comportement (pages ordinateur de bord d'origine) ;
 *  - appui long (600 ms a 2 s, action au relachement) : en mode
 *    Couleurs, palette suivante (gare uniquement) ; en ID8 Road,
 *    page d'info temporaire suivante (carte droite, auto-effacee) ;
 *  - appui tres long (>= 2 s, action au relachement) : bascule
 *    ID8 Road <-> Couleurs, gare uniquement (vitesse connue
 *    <= 3 km/h), comme tout changement de design ;
 *  - rien ne se declenche si le reglage bcActions est off
 *    (defaut : off, a activer apres validation garee, car un
 *    appui long BC peut aussi reinitialiser la valeur BC native
 *    affichee selon le compteur) ;
 *  - bouton bloque tenu > 10 s : aucun declenchement.
 * Aucune donnee inventee dans les pages : valeur absente = '--'
 * ou mention explicite d'attente du signal.
 */
var SHORT_MS = 600;
var VERY_LONG_MS = 2000;
var STUCK_MS = 10000;
var PAGE_MS = 8000;          /* page temporaire, auto-effacee */
var MOVING_KMH = 3;
var PAGES = ['musique', 'moteur', 'gforce', 'boost', 'pneus', 'mode'];
var PAGE_TITLES = {
    musique: 'Musique', moteur: 'Moteur', gforce: 'G-force',
    boost: 'Boost', pneus: 'Pneus (TPMS)',
    mode: 'Mode / palette', palette: 'Palette'
};
/* Carte page ID8 Road : droite epuree, dans la tuile droite,
 * sous le digital regime, au-dessus de la strip native (y<640).
 * Vitesse, panneaux, Waze centre et voyants restent visibles. */
var PAGE_RECT = { x: 1340, y: 424, w: 420, h: 176 };
/* Carte page mode Couleurs : temporaire, haut-droite dans la
 * tuile droite, jamais centre/bas/voyants durablement. */
var PAGE_RECT_COULEURS = { x: 1020, y: 84, w: 400, h: 156 };

function createDetector() {
    var downAt = null;
    return {
        /* feed(held, now) -> 'short' | 'long' | 'veryLong' |
         * 'stuck' | null. Appele en polling (100 ms) par main.js
         * avec l'etat tenu du modele ; l'action part au
         * relachement, donc un tres long ne declenche pas aussi
         * le long. */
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
        /* Duree tenue en cours (feedback Diagnostic), ou null. */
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
 * ctx : { enabled, presetKind ('id8'|'couleurs'|null si off),
 *         speedKmh }
 * actions : 'none' (court/stuck/desactive/off : natif intact),
 * 'palette-next', 'page-next', 'theme-toggle', 'blocked'
 * (changement de design demande en roulant ou vitesse inconnue :
 * rien ne change, message ecran central seulement).
 */
function decide(event, ctx) {
    ctx = ctx || {};
    if (!ctx.enabled || !ctx.presetKind) return 'none';
    if (event === 'long') {
        if (ctx.presetKind === 'couleurs') {
            return parked(ctx.speedKmh) ? 'palette-next' : 'blocked';
        }
        return 'page-next';   /* info temporaire, autorisee en roulant */
    }
    if (event === 'veryLong') {
        return parked(ctx.speedKmh) ? 'theme-toggle' : 'blocked';
    }
    return 'none';
}

function nextPage(current) {
    var i = PAGES.indexOf(current);
    return PAGES[(i + 1) % PAGES.length];
}

function fmt(v, unit, dec) {
    if (v === null || v === undefined || !isFinite(v)) return '--';
    return (dec ? Number(v).toFixed(dec) : String(Math.round(v))) +
        (unit ? ' ' + unit : '');
}
function fmtSigned(v, unit, dec) {
    if (v === null || v === undefined || !isFinite(v)) return '--';
    return (v > 0 ? '+' : '') + fmt(v, unit, dec);
}
function clip(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

/**
 * pageLines(page, model, extra) -> { title, lines[<=4] }
 * model : modele core (media, rpm, oilC, coolantC, fuelLitres,
 * rangeKm, tpms, mode, gearLabel auto). extra : { paletteName,
 * modePaletteOn }. Manuelle : 'MANUELLE', aucun rapport invente.
 * Automatique : gearLabel reel seulement s'il est recu.
 */
function pageLines(page, model, extra) {
    model = model || {};
    extra = extra || {};
    var lines = [];
    if (page === 'musique') {
        if (model.media && (model.media.title || model.media.artist)) {
            lines.push(clip(model.media.title || model.media.artist, 30));
            if (model.media.title && model.media.artist) {
                lines.push(clip(model.media.artist, 34));
            }
        } else {
            lines.push('Aucun titre recu');
            lines.push('Titre/artiste seulement,');
            lines.push('aucune parole affichee');
        }
    } else if (page === 'moteur') {
        lines.push('Regime ' + fmt(model.rpm, 'tr/min'));
        lines.push(model.gearLabel ? 'Rapport ' + model.gearLabel
                                   : 'Boite MANUELLE');
        lines.push('Huile ' + fmt(model.oilC, '°C') +
                   ' · refroid. ' + fmt(model.coolantC, '°C'));
        lines.push('Carburant ' + fmt(model.fuelLitres, 'L', 1) +
                   ' · autonomie ' + fmt(model.rangeKm, 'km'));
    } else if (page === 'gforce') {
        var gf = model.gforce;
        if (gf && (gf.long !== null && gf.long !== undefined ||
                   gf.lat !== null && gf.lat !== undefined)) {
            lines.push('Long. ' + fmtSigned(gf.long, 'g', 2));
            lines.push('Lat. ' + fmtSigned(gf.lat, 'g', 2));
            if (gf.combined !== null && gf.combined !== undefined) {
                lines.push('Combine ' + fmt(gf.combined, 'g', 2));
            }
            lines.push('Sens signe a confirmer');
        } else {
            lines.push('Aucune G recue');
            lines.push('Signal CDS2 en Diagnostic');
            lines.push('d abord, rien invente');
        }
    } else if (page === 'boost') {
        var bo = model.boost;
        if (bo && bo.bar !== null && bo.bar !== undefined) {
            lines.push(fmt(bo.bar, 'bar', 2));
            lines.push('Echelle a calibrer');
            if (bo.maxBar !== null && bo.maxBar !== undefined) {
                lines.push('Fin echelle ' + fmt(bo.maxBar, 'bar', 2));
            }
            lines.push('Brut recu ' + fmt(bo.raw, '', 0) +
                       ' · Diagnostic');
        } else {
            lines.push('Aucun boost plausible recu');
            lines.push('Signal FES en Diagnostic');
            lines.push('d abord, rien invente');
        }
    } else if (page === 'pneus') {
        var t = model.tpms;
        if (t && t.p && (t.p.fl !== null || t.p.fr !== null ||
                         t.p.rl !== null || t.p.rr !== null)) {
            lines.push('AV ' + fmt(t.p.fl, '', 1) + ' · ' +
                       fmt(t.p.fr, 'bar', 1));
            lines.push('AR ' + fmt(t.p.rl, '', 1) + ' · ' +
                       fmt(t.p.rr, 'bar', 1));
            if (t.tgt && t.tgt.fl !== null) {
                lines.push('Cible AV ' + fmt(t.tgt.fl, '', 1) +
                           ' · AR ' + fmt(t.tgt.rl, 'bar', 1));
            }
            if (t.temp && t.temp.fl !== null) {
                lines.push('Temp. ' + fmt(t.temp.fl, '', 0) + '/' +
                           fmt(t.temp.fr, '', 0) + '/' +
                           fmt(t.temp.rl, '', 0) + '/' +
                           fmt(t.temp.rr, '°C', 0));
            }
        } else {
            lines.push('Aucune pression recue');
            lines.push('Signal TPMS en Diagnostic');
            lines.push('d abord, rien invente');
        }
    } else if (page === 'palette') {
        lines.push(clip(extra.paletteName || '--', 30));
        lines.push('Appui long BC : suivante');
        lines.push('Tres long : retour Road');
    } else { /* mode */
        lines.push('Mode ' + (model.mode || '--'));
        lines.push('Palette ' + clip(extra.paletteName || '--', 24));
        lines.push(extra.modePaletteOn
            ? 'Palette suit le mode (reglage)'
            : 'Palette par mode : off (reglage)');
        lines.push('Tres long BC gare : Couleurs');
    }
    return { title: PAGE_TITLES[page] || page, lines: lines.slice(0, 4) };
}

module.exports = {
    SHORT_MS: SHORT_MS, VERY_LONG_MS: VERY_LONG_MS, STUCK_MS: STUCK_MS,
    PAGE_MS: PAGE_MS, MOVING_KMH: MOVING_KMH,
    PAGES: PAGES, PAGE_TITLES: PAGE_TITLES,
    PAGE_RECT: PAGE_RECT, PAGE_RECT_COULEURS: PAGE_RECT_COULEURS,
    createDetector: createDetector, parked: parked, decide: decide,
    nextPage: nextPage, pageLines: pageLines
};
