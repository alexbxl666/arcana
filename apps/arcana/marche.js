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
 *
 * Un « voiture eteinte » peut se perdre (0.26.1) : l'ecran central dit aussi lui-meme qu'il
 * s'endort (Lifecycle.powerStateDetailed). Endormi depuis une minute, plus aucune question,
 * meme si le dernier etat recu disait « allumee ». Une voiture qui roule passe toujours devant.
 */
const { sur } = require('./horloge');
const { ON, PARKED } = require('./kit/awake');
const SANS_NOUVELLE_MS = 3 * 60000, APPUI_MS = 60000, SOMMEIL_MS = 60000;
/* Sommeil, extinction differee, coupure : l'ecran n'est plus a personne. Les autres modes (ecran coupe a la
 * main, par exemple) ne comptent pas : ils existent aussi en roulant. */
const DORT = { SLEEP_MODE_ALL_OFF: 0, POWERDOWN_MODE_USER_OFF: 7, SLEEPDELAY_MODE_USER_OFF: 9, SHUTDOWN_MODE_USER_OFF: 34, TEMPSHUTDOWN_USER_OFF: 47 };
/* -> true : il s'endort ; false : il est la ; null : illisible. */
function decodeSommeil(v) {
    let x = v && typeof v === 'object' && v.powerStateDetailed !== undefined ? v.powerStateDetailed : v;
    if (x && typeof x === 'object') x = x.name !== undefined ? x.name : x.value;
    if (typeof x === 'number') return x === 255 || !isFinite(x) ? null : Object.keys(DORT).some(k => DORT[k] === x);
    return typeof x === 'string' && /^[A-Z][A-Z_]+$/.test(x) ? Object.prototype.hasOwnProperty.call(DORT, x) : null;
}

function creerMarche(opts) {
    opts = opts || {};
    // Un code que le kit ne connait pas (4, 6, 9, 11) vaut « jamais dit » : on ne devine pas.
    const chrono = opts.chrono || sur, lu = opts.etat || (() => undefined), etat = () => { const e = lu(); return e === 5 || ON.indexOf(e) >= 0 || PARKED.indexOf(e) >= 0 ? e : undefined; }, mesure = opts.mesure || (() => ({}));
    let vieA = chrono(), appuiA = -1e12, sommeilA = null;
    const endormi = () => sommeilA !== null && chrono() - sommeilA >= SOMMEIL_MS;
    const bouge = () => { const m = mesure() || {}; return m.speed > 1 || m.rpm > 400; };
    /* Allumee ? Ce que l'on mesure la, tout de suite, passe avant un etat ancien. */
    function allumee() {
        const e = etat();
        if (bouge()) { vieA = chrono(); return true; }
        if (endormi()) return false;
        return e !== undefined && e !== null ? ON.indexOf(e) >= 0 : chrono() - vieA < SANS_NOUVELLE_MS;
    }
    return {
        allumee,
        /* Ce que l'ecran central dit de lui-meme. */
        ecran(v) { const d = decodeSommeil(v); if (d !== null) sommeilA = d ? (sommeilA === null ? chrono() : sommeilA) : null; },
        appui() { appuiA = chrono(); if (etat() === undefined) vieA = chrono(); },
        /* quoi : 'vitesse', ou n'importe quelle autre question. */
        permis(quoi) {
            if (allumee()) return true;
            return quoi === 'vitesse' && !endormi() && PARKED.indexOf(etat()) < 0 && chrono() - appuiA < APPUI_MS;
        },
        texte() {
            return (allumee() ? 'allumée' : 'éteinte, aucune question') + (lu() === undefined || lu() === null ? ', état jamais reçu' : ', état ' + lu()) + (endormi() ? ', écran en veille' : '');
        }
    };
}
/* Une question au plus tous les ms() ; 0 = pas maintenant. */
function cadence(chrono, ms) {
    let derniere = -1e12;
    return () => { const p = ms(), t = chrono(); if (!p || t - derniere < p - 20) return false; derniere = t; return true; };
}
module.exports = { creerMarche, cadence, decodeSommeil, SANS_NOUVELLE_MS, APPUI_MS, SOMMEIL_MS };
