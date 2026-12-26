// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * station.js - nom de la station en cours, donne par le tuner de la voiture (0.16.2).
 *
 * Signal trouve dans le catalogue de la voiture : TunerFmAmDab / currentStation...
 * La forme exacte du message n'est pas documentee : on y prend un texte seulement
 * si sa cle dit que c'est le nom de la station. Sinon rien : jamais devine.
 */
const INTERFACES = ['de.bmw.infotainment.tuner.fmamdab.tunerfmamdab.TunerFmAmDab', 'de.bmw.tuner.fmamdab.tunerfmamdab.TunerFmAmDab'];
const CHAMPS = ['currentStationFmDabAm', 'currentStationFmDab'];
const FRAIS_MS = 30000;
const AUTRE = /artist|title|radiotext|pty|genre|ensemble|region|language|country|logo|image|url|path|type|state|status/i;
const SUR = /station_?name|program(me)?_?service|service_?(name|label)|ps_?name/i, SIMPLE = /^(name|ps|label|short_?name|long_?name|display_?name)$/i;
const propre = s => s.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
const valable = s => s.length >= 2 && s.length <= 32 && /[A-Za-zÀ-ÿ]/.test(s) && !/^[A-Z0-9]+_[A-Z0-9_]+$/.test(s) && !/^\W*(FM|AM|DAB\+?)?\W*[\d.,]+\W*(MHz|kHz)?\W*$/i.test(s);

/* Nom de la station dans un message, ou ''. */
function nomStation(v) {
    let note = 0, nom = '';
    (function voir(x, cle, prof) {
        if (typeof x === 'string') {
            const s = propre(x), n = SUR.test(cle) ? (/short/i.test(cle) ? 2 : 3) : SIMPLE.test(cle) ? 1 : 0;
            if (n > note && valable(s)) { note = n; nom = s; }
            return;
        }
        if (!x || typeof x !== 'object' || Buffer.isBuffer(x) || prof > 5) return;
        // Texte enveloppe : { stationName: { value: 'X' } } garde la cle du dessus.
        for (const k of Object.keys(x).slice(0, 60)) if (!AUTRE.test(k)) voir(x[k], /^(value|text|string|_value|\d+)$/i.test(k) ? cle : k, prof + 1);
    })(v, '', 0);
    return nom;
}
/* Le message tel quel, court : pour une photo du Diagnostic. */
function brut(v) {
    try { return propre(JSON.stringify(v, (k, x) => (x && x.type === 'Buffer') || (Array.isArray(x) && x.length > 12) ? '[...]' : typeof x === 'string' && x.length > 40 ? x.slice(0, 40) + '...' : x) || ''); } catch (e) { return ''; }
}
function creerStation() {
    let nom = '', recuA = -1e12, dernier = '';
    return {
        recevoir(v, t) { dernier = brut(v) || dernier; const n = nomStation(v); nom = n; recuA = t; },
        nom: t => (nom && t - recuA < FRAIS_MS ? nom : ''),
        lignes(t) {
            const l = [['Station', this.nom(t) || (dernier ? 'reçue, nom non reconnu' : 'en attente')]];
            for (let i = 0; i < Math.min(dernier.length, 500); i += 100) l.push([i ? '' : 'Message', dernier.slice(i, i + 100)]);
            return l;
        }
    };
}
module.exports = { INTERFACES, CHAMPS, nomStation, creerStation, FRAIS_MS };
