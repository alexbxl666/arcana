// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * conduite.js - les clignotants que la voiture annonce, pour la vague orange (vie.js).
 *
 * Quatre signaux disent la meme chose, aucun n'est sur toutes les voitures. Un message
 * « eteint » perdu ne doit jamais laisser la vague : des que la voiture bat la mesure
 * (elle redit le clignotant, ou sa lampe, a chaque eclat), deux secondes sans eclat
 * suffisent a l'eteindre. Lecture seule, rien n'est devine.
 */

const dedans = (v, champ) => (!v || typeof v !== 'object' ? null : v[champ] !== undefined ? v : Object.keys(v).map(k => v[k]).find(x => x && typeof x === 'object' && x[champ] !== undefined) || null);
const brut = v => (v && typeof v === 'object' ? (v.name !== undefined ? v.name : v.value) : v);
const entier = v => { const x = brut(v), n = typeof x === 'number' ? x : /^\s*\d+\s*$/.test(String(x)) ? Number(x) : NaN; return isFinite(n) ? n : null; };
const court = v => { const x = brut(v); return x === undefined || x === null ? '-' : String(x).slice(0, 26); };

/* ---------- clignotants ---------- */
const PERIODE_MS = 660;        // 90 eclats par minute, tant que la voiture ne donne pas son rythme
const SILENCE_MS = 2000;       // la voiture battait la mesure et s'est tue : eteint
const SEUL_MS = 60000, DETRESSE_MS = 5 * 60000;   // voiture qui ne bat jamais la mesure : duree maximale
const ECHO_MS = 700;           // apres « eteint », une lampe en retard ne rallume rien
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
/* Une lampe : Light.Indicators ou CDS2.statusIndicate. Meme retour que decodeClignotant ;
 * null = lampe noire, ce qui arrive entre deux eclats. */
const LAMPE = { 1: 'g', 2: 'd', 3: 'deux' };
function decodeLampe(v) {
    const h = dedans(v, 'statusIndicateDirection');
    if (!h) return undefined;
    const n = entier(h.statusIndicateDirection);
    if (n !== null) return LAMPE[n] || null;
    const s = String(brut(h.statusIndicateDirection)).toUpperCase();
    return !/_EIN$|^(LEFT|RIGHT|BOTH)$/.test(s) ? null : /BEIDE|BOTH/.test(s) ? 'deux' : /LINKS|LEFT/.test(s) ? 'g' : /RECHT|RIGHT/.test(s) ? 'd' : null;
}
function creerClignotants() {
    let cote = null, debut = 0, allumeA = 0, coups = [], periode = PERIODE_MS, recus = 0, vu = '', eteintA = -1e12;
    let bat = false, eclats = 0, dernierEclat = 0;      // bat : cette voiture redit chaque eclat
    const lampes = {}, sources = {};
    /* La voiture redit parfois son message a chaque eclat : on se cale dessus. Des messages
     * trop rapproches ou trop espaces ne sont pas des eclats. Un message peut arriver en
     * retard, jamais en avance : le moins en retard des derniers donne le bon instant. */
    function battement(t) {
        const dernier = coups[coups.length - 1], ecart = t - dernier[1];
        dernierEclat = t;
        if (ecart < 450) return;
        if (ecart > 1100) { coups = [[0, t]]; return; }
        if (++eclats >= 3) bat = true;
        const n = dernier[0] + 1, ici = debut + Math.round((t - debut) / periode) * periode;
        coups.push([n, t]); if (coups.length > 8) coups.shift();
        if (n - coups[0][0] >= 2) periode = Math.max(500, Math.min(1000, (t - coups[0][1]) / (n - coups[0][0])));
        const origine = Math.min(...coups.map(c => c[1] + (n - c[0]) * periode)), e = origine - ici - Math.round((origine - ici) / periode) * periode;
        // Le calage glisse : la vague ne saute que si elle etait vraiment ailleurs.
        debut = ici + (Math.abs(e) > periode * 0.25 ? e : e * 0.5);
    }
    function allumer(c, t) { cote = c; debut = allumeA = dernierEclat = t; coups = [[0, t]]; periode = PERIODE_MS; eclats = 0; }
    function eteindre(t) { cote = null; eteintA = t; Object.keys(lampes).forEach(k => { lampes[k] = null; }); }
    /* Encore allume ? Le silence d'une voiture qui battait la mesure compte comme « eteint ». */
    const vivant = t => !!cote && (bat ? t - dernierEclat <= SILENCE_MS : t - allumeA <= (cote === 'deux' ? DETRESSE_MS : SEUL_MS));
    return {
        /* La commande : StatusFunctionsIndicators et StatusFunctionsIndicators2.
         * true si le cote vient de changer. */
        recu(v, t, source) {
            const c = decodeClignotant(v);
            if (c === undefined) return false;
            const h = dedans(v, 'activeFunctionIndicateDirection');
            recus++; sources[source || 'commande'] = true; vu = [h.activeFunctionIndicateDirection, h.controlIndicateDirection].map(court).join('/');
            if (c === cote) {
                if (!c) return false;
                const mort = !vivant(t); battement(t);
                if (mort) { allumer(c, t); return true; }
                return false;
            }
            if (c) allumer(c, t); else eteindre(t);
            return true;
        },
        /* La lampe elle-meme : chaque allumage est un eclat, « noire » n'eteint rien seule. */
        lampe(v, t, source) {
            const c = decodeLampe(v), k = source || 'lampe', avant = lampes[k];
            if (c === undefined) return false;
            recus++; sources[k] = true; lampes[k] = c;
            if (!c || c === avant) return false;
            if (!vu) vu = 'lampe ' + court(dedans(v, 'statusIndicateDirection').statusIndicateDirection);
            if (cote && vivant(t)) {
                // La commande a dit le cote : la lampe ne donne que le rythme.
                if (c === cote || sources.commande || sources.rappel) { battement(t); return false; }
                        // Eteint : seule une voiture sans commande lisible laisse la lampe allumer la vague
            // (la lampe s'allume aussi au verrouillage).
            } else if (!cote && (sources.commande || sources.rappel || t - eteintA < ECHO_MS)) return false;
            allumer(c, t);
            return true;
        },
        /* Relecture : elle peut seulement eteindre, et ne compte pas comme un eclat. */
        relu(v, t) {
            if (decodeClignotant(v) !== null || !cote || t - allumeA < 500) return false;
            eteindre(t);
            return true;
        },
        /* { cote, phase } : phase 0 a 1 dans l'eclat en cours. null = rien. */
        etat(t) {
            if (!vivant(t)) return null;
            const p = (t - debut) / periode;
            return { cote, phase: Math.max(0, p - Math.floor(p)) };
        },
        /* Dans combien de ms la lampe s'allume ou s'eteint, pour la vue live. null = rien. */
        prochain(t) { if (!vivant(t)) return null; const p = (t - debut) / (periode / 2); return Math.max(10, (Math.floor(p) + 1 - p) * periode / 2); },
        connus: () => recus > 0,
        texte(t) { return recus ? (!vivant(t) ? 'éteints' : cote === 'g' ? 'gauche' : cote === 'd' ? 'droite' : 'les deux') + ' (' + vu + ')' + (bat ? ', rythme OK' : '') : 'jamais'; }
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

module.exports = { PERIODE_MS, SILENCE_MS, SEUL_MS, DETRESSE_MS, decodeClignotant, decodeLampe, creerClignotants, position };
