// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * calage.js - regler la position de la bande sans aucun chiffre (0.22.0).
 *
 * Des traits verts sont dessines la ou ARCANA croit que se trouve la ligne blanche du
 * compteur. S'ils la couvrent, c'est cale. Sinon l'ecran central demande de quel cote ils
 * debordent, et chaque appui les deplace d'un cran. A l'arret seulement.
 */
const bande = require('./bande');
const draw = require('./draw');

/* [arc, position 0..1 du milieu] : les cotes (la ligne y est verticale), puis les hauts. */
const REPERES = [[0, 0.42], [1, 0.42], [0, 0.86], [1, 0.86]];
const DEMI = 0.045, VERT = '#2bff88', MARGE = 8;
/* montre : les traits utiles a la question. Chaque reponse : son texte, le reglage, le sens. */
const ETAPES = [
    { cle: 'cotes', montre: [0, 1], question: 'Les deux traits verts sont décalés :', aide: 'Regarde les côtés du compteur. Chaque trait vert doit couvrir la ligne blanche.', reponses: [['Vers la gauche', 'colourOffsetX', 1], ['Vers la droite', 'colourOffsetX', -1]] },
    { cle: 'taille', montre: [0, 1], question: 'Les traits verts sont :', aide: 'Un trait à l\'intérieur de la ligne blanche : trop petit. À l\'extérieur : trop grand.', reponses: [['Trop à l\'intérieur', 'colourScale', 1], ['Trop à l\'extérieur', 'colourScale', -1]] },
    { cle: 'hauts', montre: [2, 3], question: 'En haut, les traits verts sont :', aide: 'Regarde le haut du compteur. Chaque trait vert doit couvrir la ligne blanche.', reponses: [['Trop haut', 'colourOffsetY', 1], ['Trop bas', 'colourOffsetY', -1]] }
];

/* Les points de l'arc autour du repere, sur la ligne blanche. */
function points(cset, i) {
    const [a, p] = REPERES[i], P = bande.geometrie(cset).lignes[a].pts, l = [];
    const en = q => {
        let j = 0; while (j < P.length - 2 && P[j + 1][2] < q) j++;
        const u = P[j], v = P[j + 1], k = Math.max(0, Math.min(1, (q - u[2]) / ((v[2] - u[2]) || 1)));
        return [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k];
    };
    for (let k = 0; k <= 8; k++) l.push(en(p - DEMI + DEMI * 2 * k / 8));
    return l;
}
function place(cset, i) {
    const l = points(cset, i), xs = l.map(q => q[0]), ys = l.map(q => q[1]);
    const x = Math.max(0, Math.floor(Math.min(...xs)) - MARGE), y = Math.max(0, Math.floor(Math.min(...ys)) - MARGE);
    return { x, y, w: Math.min(1920, Math.ceil(Math.max(...xs)) + MARGE) - x, h: Math.min(720, Math.ceil(Math.max(...ys)) + MARGE) - y };
}
function traitOps(cset, i) {
    const l = points(cset, i), o = draw.ops();
    for (let k = 1; k < l.length; k++) o.line(l[k - 1][0], l[k - 1][1] - 1.5, l[k][0], l[k][1] - 1.5, 6, VERT);
    return o.list;
}
module.exports = { REPERES, ETAPES, VERT, points, place, traitOps };
