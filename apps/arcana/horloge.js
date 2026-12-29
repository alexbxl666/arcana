// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * horloge.js - des millisecondes qui ne reculent jamais. L'heure de la voiture, elle, peut
 * etre corrigee d'un coup apres le demarrage : elle ne sert jamais a mesurer une duree de securite.
 *
 *  - sur() : la duree depuis le demarrage de l'ecran, pour l'interrupteur de securite ;
 *  - maintenant() : tout le reste (0.24.1). Part de l'heure de la voiture, puis avance avec
 *    sur(). Heure reculee : rien ne se passe. Avancee de plus de 2 s (ou ecran sorti de veille) :
 *    le saut est suivi, donc les valeurs d'avant sont perimees ;
 *  - surSaut(fn) : previent qu'un tel saut a eu lieu, pour l'horloge affichee.
 */
const SAUT_MS = 2000;
const sur = () => { const h = process.hrtime(); return h[0] * 1000 + h[1] / 1e6; };
function creerHorloge(opts) {
    const mur = opts && opts.mur || (() => Date.now()), chrono = opts && opts.sur || sur, abonnes = [];
    let m0 = mur(), s0 = chrono(), t = m0;
    return {
        maintenant() {
            const m = mur(), s = chrono(), ds = Math.max(0, s - s0), dm = m - m0;
            m0 = m; s0 = s; t += dm - ds > SAUT_MS ? dm : ds;
            if (Math.abs(dm - ds) > SAUT_MS) abonnes.forEach(f => { try { f(); } catch (e) { /* l'heure passe avant tout */ } });
            return Math.round(t);
        },
        surSaut(fn) { abonnes.push(fn); }
    };
}
const commune = creerHorloge();
module.exports = { sur, creerHorloge, SAUT_MS, maintenant: commune.maintenant, surSaut: commune.surSaut };
