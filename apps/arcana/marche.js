// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * marche.js - quand ARCANA a le droit de poser une question a la voiture (0.22.0).
 *
 * Voiture eteinte = zero question : lui parler l'empeche de s'endormir et vide la batterie.
 * L'etat vient d'elle (VehicleCondition, voir kit/awake.js) :
 *  - contact mis, moteur, conduite : oui ;
 *  - garee, verrouillee, vide : jamais ;
 *  - contact coupe, quelqu'un a bord : seulement la vitesse, et seulement dans la minute qui
 *    suit un appui sur l'ecran d'ARCANA (sans vitesse, les reglages restent bloques) ;
 *  - etat jamais recu : trois minutes apres le demarrage, le dernier mouvement ou le dernier appui.
 */
const { sur } = require('./horloge');
const { ON, PARKED } = require('./kit/awake');
const SANS_NOUVELLE_MS = 3 * 60000, APPUI_MS = 60000;

function creerMarche(opts) {
    opts = opts || {};
    // Un code que le kit ne connait pas (4, 6, 9, 11) vaut « jamais dit » : on ne devine pas.
    const chrono = opts.chrono || sur, lu = opts.etat || (() => undefined), etat = () => { const e = lu(); return e === 5 || ON.indexOf(e) >= 0 || PARKED.indexOf(e) >= 0 ? e : undefined; }, mesure = opts.mesure || (() => ({}));
    let vieA = chrono(), appuiA = -1e12;
    const bouge = () => { const m = mesure() || {}; return m.speed > 1 || m.rpm > 400; };
    /* Allumee ? Ce que l'on mesure la, tout de suite, passe avant un etat ancien. */
    function allumee() {
        const e = etat();
        if (bouge()) { vieA = chrono(); return true; }
        return e !== undefined && e !== null ? ON.indexOf(e) >= 0 : chrono() - vieA < SANS_NOUVELLE_MS;
    }
    return {
        allumee,
        appui() { appuiA = chrono(); if (etat() === undefined) vieA = chrono(); },
        /* quoi : 'vitesse', ou n'importe quelle autre question. */
        permis(quoi) {
            if (allumee()) return true;
            return quoi === 'vitesse' && PARKED.indexOf(etat()) < 0 && chrono() - appuiA < APPUI_MS;
        },
        texte() {
            return (allumee() ? 'allumée' : 'éteinte, aucune question') + (lu() === undefined || lu() === null ? ', état jamais reçu' : ', état ' + lu());
        }
    };
}
/* Une question au plus tous les ms() ; 0 = pas maintenant. */
function cadence(chrono, ms) {
    let derniere = -1e12;
    return () => { const p = ms(), t = chrono(); if (!p || t - derniere < p - 20) return false; derniere = t; return true; };
}
module.exports = { creerMarche, cadence, SANS_NOUVELLE_MS, APPUI_MS };
