// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * liquide.js - la lumiere liquide (0.25.0). La couleur est un liquide dans les deux arcs :
 * il monte quand la voiture accelere, redescend quand elle freine, et passe du cote oppose
 * au virage. Seules les forces mesurees par la voiture le poussent ; sans aucune mesure,
 * la bande redevient normale.
 *
 * Chaque arc est une masse au bout d'un ressort : elle suit la force, depasse un peu, se calme.
 * Calculs purs : le dessin est dans bande.js.
 */
const REPOS = 0.42;                    // hauteur au calme (part de l'arc)
const BAS = 0.16, HAUT = 0.94;         // jamais vide, jamais plein : le mouvement reste visible
const MONTE = 0.95, BAISSE = 0.5, COTE = 0.38;     // hauteur gagnee ou perdue par g
const RAIDEUR = 26, FREIN = 4.4;       // le ressort
const CALME = 0.011, AGITE = 0.05;     // hauteur des vaguelettes, au repos et en mouvement
const PAS = 1 / 120;                   // pas du calcul, en secondes
const ENTREE_MS = 260;                 // apparition et disparition de l'effet
const TOUR = 2 * Math.PI;

const nombre = v => (typeof v === 'number' && isFinite(v) ? v : null);
const borne = (v, a, b) => Math.max(a, Math.min(b, v));

/* long : en g, positif quand la voiture accelere. lat : en g, positif quand elle tourne a gauche. */
function but(long, lat, arc) {
    const a = borne(long || 0, -1.2, 1.2), c = borne(lat || 0, -1.2, 1.2);
    return borne(REPOS + a * (a > 0 ? MONTE : BAISSE) + c * COTE * (arc ? 1 : -1), BAS, HAUT);
}
function creerLiquide() {
    let t0 = null, phase = 0;
    const h = [0, 0], v = [0, 0], poids = [0, 0];
    /* -> [[hauteur, vaguelettes, phase, poids], ...] pour les deux arcs, ou null : rien a dessiner.
     * libre : 0 a 1 par arc, la place que lui laissent le clignotant et le passage de rapport. */
    return function liquide(actif, long, lat, libre, t) {
        const ici = actif && (nombre(long) !== null || nombre(lat) !== null), eteint = !poids[0] && !poids[1];
        const dt = t0 === null ? 0 : borne(t - t0, 0, 250) / 1000; t0 = t;
        if (!ici && eteint) return null;
        // A chaque allumage, l'arc se remplit depuis le bas : on voit tout de suite ce que c'est.
        if (ici && eteint) { h[0] = h[1] = 0.02; v[0] = v[1] = 0; }
        for (let reste = dt; reste > 1e-6; reste -= PAS) {
            const p = Math.min(PAS, reste);
            for (const a of [0, 1]) { v[a] += (RAIDEUR * (but(long, lat, a) - h[a]) - FREIN * v[a]) * p; h[a] += v[a] * p; }
        }
        const vif = Math.min(1, Math.max(Math.abs(v[0]), Math.abs(v[1])));
        phase = (phase + dt * (0.8 + 1.4 * vif)) % TOUR;
        return [0, 1].map(a => {
            poids[a] = borne(poids[a] + (ici ? dt : -dt) * 1000 / ENTREE_MS, 0, 1);
            return [Math.round(h[a] * 1000) / 1000, Math.round((CALME + AGITE * Math.min(1, Math.abs(v[a]))) * 1000) / 1000, Math.round(phase * 100) / 100, Math.round(poids[a] * libre[a] * 50) / 50];
        });
    };
}
module.exports = { REPOS, BAS, HAUT, but, creerLiquide };
