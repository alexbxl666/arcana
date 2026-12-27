// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * conduite.js - deux choses que la voiture sait deja, montrees sur l'arc (0.21.0).
 *
 *  - la limitation : celle du panneau que BMW affiche, un trait blanc a sa place sur
 *    l'arc de gauche. Un trait seulement, jamais de
 *    rouge : la voiture lit parfois mal un panneau ;
 *  - les clignotants : le cote et le rythme, pour la vague orange (vie.js).
 *
 * Lecture seule. Rien n'est devine : sans message recent, rien ne s'affiche.
 * C'est un rappel, pas une alarme : le panneau de la route fait toujours foi.
 */
const bande = require('./bande');
const draw = require('./draw');
const { KM } = require('./unites');

const dedans = (v, champ) => (!v || typeof v !== 'object' ? null : v[champ] !== undefined ? v : Object.keys(v).map(k => v[k]).find(x => x && typeof x === 'object' && x[champ] !== undefined) || null);
const brut = v => (v && typeof v === 'object' ? (v.name !== undefined ? v.name : v.value) : v);
const entier = v => { const x = brut(v), n = typeof x === 'number' ? x : /^\s*\d+\s*$/.test(String(x)) ? Number(x) : NaN; return isFinite(n) ? n : null; };
const court = v => { const x = brut(v); return x === undefined || x === null ? '-' : String(x).slice(0, 26); };

/* ---------- limitation ---------- */
const LIMITE_MS = 6000;        // la voiture la redit deux fois par seconde : au-dela, plus rien
/* TrafficSignRecognition (fusion camera et carte) : la limite par pas de 5, dans l'unite du
 * panneau. -> { n, unite }, null = pas de limite, undefined = message sans rapport.
 * 0 et 253 a 255 : aucune ; 29 : un signal sonore, pas une vitesse. */
function decodeLimite(v, uniteVoiture) {
    const h = dedans(v, 'presentClassLimitSpeed');
    if (!h) return undefined;
    const c = entier(h.presentClassLimitSpeed), u = brut(h.unitOfMeasurementSpeedLimit);
    if (c === null || c < 1 || c > 30 || c === 29 || c % 1 || entier(h.presentWithdrawalLimitSpeed) === 2) return null;
    // Unite absente du message : celle de la voiture.
    const unite = u === 1 || u === '1' || /MPH|MILE/i.test(String(u)) ? 'mi' : u === 0 || u === '0' || /KM/i.test(String(u)) ? 'km' : uniteVoiture === 'mi' ? 'mi' : 'km';
    return { n: c * 5, unite };
}
function creerLimite() {
    let cur = null, at = -1e12, recus = 0, vu = '';
    const valeur = t => (cur && t - at < LIMITE_MS ? Object.assign({ kmh: cur.unite === 'mi' ? cur.n * KM : cur.n }, cur) : null);
    return {
        recu(v, t, uniteVoiture) {
            const d = decodeLimite(v, uniteVoiture);
            if (d === undefined) return;
            const h = dedans(v, 'presentClassLimitSpeed');
            recus++; at = t; cur = d;
            vu = [h.presentClassLimitSpeed, h.unitOfMeasurementSpeedLimit, h.presentWithdrawalLimitSpeed].map(court).join('/');
        },
        valeur,
        /* La voiture a deja parle de limitation, meme pour dire qu'il n'y en a pas. */
        connue: () => recus > 0,
        texte(t) {
            if (!recus) return 'jamais';
            const l = valeur(t);
            return (l ? l.n + (l.unite === 'mi' ? ' mph' : ' km/h') : t - at < LIMITE_MS ? 'aucune' : 'perdue') + ' (' + vu + ')';
        }
    };
}

/* ---------- clignotants ---------- */
const PERIODE_MS = 660;        // 90 eclats par minute, tant que la voiture ne donne pas son rythme
const LONG_MS = 20 * 60000;    // un cote allume depuis plus longtemps : message perdu, on n'y croit plus
const COTES = { 1: 'deux', 6: 'deux', 7: 'g', 8: 'd', 9: 'g', 10: 'd', 12: 'deux', 13: 'deux', 16: 'deux', 18: 'g', 19: 'd', 20: 'g', 21: 'd', 22: 'g', 23: 'd', 24: 'deux', 25: 'deux' };
const LEVIER = { 1: 'g', 2: 'd', 3: 'g', 4: 'd', 8: 'deux' };
const coteDe = s => (/BEIDSEITIG/.test(s) ? 'deux' : /RECHT/.test(s) ? 'd' : /(^|_)LINK/.test(s) ? 'g' : null);
/* body.Light.StatusFunctionsIndicators -> 'g', 'd', 'deux' (feux de detresse), null = eteints,
 * undefined = message sans rapport. Les eclats de verrouillage et d'alarme ne comptent pas. */
function decodeClignotant(v) {
    const h = dedans(v, 'activeFunctionIndicateDirection');
    if (!h) return undefined;
    const n = entier(h.activeFunctionIndicateDirection);
    if (n !== null) return COTES[n] || null;
    const s = String(brut(h.activeFunctionIndicateDirection)).toUpperCase();
    if (/AUS$|^BLINKEN$|ANKUEND|QUITT|DWA|REVERS|UEBERFALL|UNBEFUELLT|UNGUELTIG|INVALID|UNFILLED/.test(s)) return null;
    if (/WARN|CRASH/.test(s)) return 'deux';
    const c = entier(h.controlIndicateDirection);
    return (c !== null ? LEVIER[c] : coteDe(String(brut(h.controlIndicateDirection)).toUpperCase())) || coteDe(s);
}
function creerClignotants() {
    let cote = null, debut = 0, allumeA = 0, coups = [], periode = PERIODE_MS, recus = 0, vu = '';
    /* La voiture redit parfois son message a chaque eclat : on se cale dessus. Des messages
     * trop rapproches ou trop espaces ne sont pas des eclats. Un message peut arriver en
     * retard, jamais en avance : le moins en retard des derniers donne le bon instant. */
    function battement(t) {
        const dernier = coups[coups.length - 1], ecart = t - dernier[1];
        if (ecart < 450) return;
        if (ecart > 1100) { coups = [[0, t]]; return; }
        const n = dernier[0] + 1, ici = debut + Math.round((t - debut) / periode) * periode;
        coups.push([n, t]); if (coups.length > 8) coups.shift();
        if (n - coups[0][0] >= 2) periode = Math.max(500, Math.min(1000, (t - coups[0][1]) / (n - coups[0][0])));
        const origine = Math.min(...coups.map(c => c[1] + (n - c[0]) * periode)), e = origine - ici - Math.round((origine - ici) / periode) * periode;
        // Le calage glisse : la vague ne saute que si elle etait vraiment ailleurs.
        debut = ici + (Math.abs(e) > periode * 0.25 ? e : e * 0.5);
    }
    return {
        /* true si le cote vient de changer. */
        recu(v, t) {
            const c = decodeClignotant(v);
            if (c === undefined) return false;
            const h = dedans(v, 'activeFunctionIndicateDirection');
            recus++; vu = [h.activeFunctionIndicateDirection, h.controlIndicateDirection].map(court).join('/');
            if (c === cote) { if (c) battement(t); return false; }
            cote = c; debut = allumeA = t; coups = [[0, t]]; periode = PERIODE_MS;
            return true;
        },
        /* { cote, phase } : phase 0 a 1 dans l'eclat en cours. null = rien. */
        etat(t) {
            if (!cote || t - allumeA > LONG_MS) return null;
            const p = (t - debut) / periode;
            return { cote, phase: Math.max(0, p - Math.floor(p)) };
        },
        texte() { return recus ? (cote === 'g' ? 'gauche' : cote === 'd' ? 'droite' : cote ? 'les deux' : 'éteints') + ' (' + vu + ')' : 'jamais'; }
    };
}

/* Position (0 a 1) sur l'arc du point le plus proche de (x, y). */
function position(arc, x, y) {
    let best = Infinity, p = 0;
    for (let i = 0; i < arc.pts.length - 1; i++) {
        const A = arc.pts[i], B = arc.pts[i + 1], dx = B[0] - A[0], dy = B[1] - A[1];
        const k = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - A[0] - dx * k, y - A[1] - dy * k);
        if (d < best) { best = d; p = A[2] + (B[2] - A[2]) * k; }
    }
    return p;
}

/* ---------- le trait de la limitation ---------- */
/* Point de l'arc a la position p (0 a 1), et la direction de l'interieur du compteur. */
function surArc(arc, p) {
    const P = arc.pts, en = q => {
        q = Math.max(0, Math.min(1, q));
        let i = 0; while (i < P.length - 2 && P[i + 1][2] < q) i++;
        const a = P[i], b = P[i + 1], k = Math.max(0, Math.min(1, (q - a[2]) / ((b[2] - a[2]) || 1)));
        return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    };
    const m = en(p), a = en(p - 0.014), b = en(p + 0.014);
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1, sens = nx * (arc.c[0] - m[0]) + ny * (arc.c[1] - m[1]) >= 0 ? 1 : -1;
    nx *= sens / l; ny *= sens / l;
    return { x: m[0], y: m[1], nx, ny };
}
/* Du bord exterieur de la ligne blanche au bout de la bande, sans jamais toucher un chiffre BMW. */
function trait(cset, position) {
    const g = bande.geometrie(cset), p = bande.parametres(cset), q = surArc(g.arcs[0], position);
    let dedansPx = Math.max(34, Math.min(56, p.th + p.halo * 0.6 + 14));
    const touche = d => { const x = q.x + q.nx * d, y = q.y + q.ny * d; return g.ell.some(e => Math.abs(x - e[0]) < e[2] + 7 && Math.abs(y - e[1]) < e[3] * 0.85 + 7); };
    for (let d = 8; d <= dedansPx; d += 1) if (touche(d)) { dedansPx = Math.max(8, d - 1); break; }
    const dehors = dedansPx < 26 ? 11 : 7;
    return { x1: q.x - q.nx * dehors, y1: q.y - q.ny * dehors, x2: q.x + q.nx * dedansPx, y2: q.y + q.ny * dedansPx };
}
const MARGE = 12;
/* Le petit rectangle du calque : rien autour n'est touche. */
function placeRepere(cset, position) {
    const s = trait(cset, position), x0 = Math.max(0, Math.floor(Math.min(s.x1, s.x2)) - MARGE), y0 = Math.max(0, Math.floor(Math.min(s.y1, s.y2)) - MARGE);
    return { x: x0, y: y0, w: Math.min(1920, Math.ceil(Math.max(s.x1, s.x2)) + MARGE) - x0, h: Math.min(720, Math.ceil(Math.max(s.y1, s.y2)) + MARGE) - y0 };
}
function repereOps(cset, position) {
    const s = trait(cset, position), o = draw.ops();
    // Un liseré sombre : le trait se lit aussi sur une bande tres claire (Mono, Ice).
    o.line(s.x1, s.y1, s.x2, s.y2, 16, '#00000066');
    o.line(s.x1, s.y1, s.x2, s.y2, 13, '#000000a6');
    o.line(s.x1, s.y1, s.x2, s.y2, 9, '#ffffff');
    return o.list;
}

module.exports = { LIMITE_MS, PERIODE_MS, decodeLimite, creerLimite, decodeClignotant, creerClignotants, position, surArc, trait, placeRepere, repereOps };
