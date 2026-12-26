// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * station.js - nom de la station en cours, donne par le tuner de la voiture (0.16.2).
 *
 * Signal trouve dans le catalogue de la voiture : TunerFmAmDab / currentStation...
 * Vu en voiture : { stationListEntry: { stationShortName, stationLongName,
 * stationIconPicture: { format, data } ... } }. On prend un texte seulement si sa cle
 * dit que c'est le nom de la station, une image seulement si c'est un PNG ou un JPEG.
 */
const INTERFACES = ['de.bmw.infotainment.tuner.fmamdab.tunerfmamdab.TunerFmAmDab', 'de.bmw.tuner.fmamdab.tunerfmamdab.TunerFmAmDab'];
const FICHES = INTERFACES.map(i => i + 'Metadata');     // meme station, images comprises
const { vignette, TAILLE } = require('./media');
const CHAMPS = ['currentStationFmDabAm', 'currentStationFmDab'];
const FRAIS_MS = 30000;
const AUTRE = /artist|title|radiotext|pty|genre|ensemble|region|language|country|logo|image|url|path|type|state|status/i;
const SUR = /station_?(long_?|short_?)?name|program(me)?_?service|service_?(name|label)|ps_?name/i, SIMPLE = /^(name|ps|label|short_?name|long_?name|display_?name)$/i;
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
const octetsDe = x => (Buffer.isBuffer(x) ? x : ArrayBuffer.isView(x) || Array.isArray(x) ? Buffer.from(x) : x && Array.isArray(x.data) ? Buffer.from(x.data) : null);
/* Octets de l'image de la station (jamais la pochette du morceau), ou null. */
function octetsLogo(v, prof) {
    if (!v || typeof v !== 'object' || (prof || 0) > 4) return null;
    for (const k of Object.keys(v).slice(0, 60)) {
        if (/station_?(icon|logo)/i.test(k)) { const x = v[k], b = octetsDe(x && x.data !== undefined && !Buffer.isBuffer(x) && x.type !== 'Buffer' ? x.data : x); if (b && b.length) return b; }
        else if (!Buffer.isBuffer(v[k]) && !ArrayBuffer.isView(v[k]) && !Array.isArray(v[k])) { const b = octetsLogo(v[k], (prof || 0) + 1); if (b) return b; }
    }
    return null;
}
/* Le message tel quel, court : pour une photo du Diagnostic. */
function brut(v) {
    try { return propre(JSON.stringify(v, (k, x) => x && x.type === 'Buffer' && Array.isArray(x.data) ? '[' + x.data.length + ' octets]' : (Array.isArray(x) && x.length > 12) ? '[...]' : typeof x === 'string' && x.length > 40 ? x.slice(0, 40) + '...' : x) || ''); } catch (e) { return ''; }
}
function creerStation() {
    let fiche2 = '', nom = '', recuA = -1e12, dernier = '', logo = null, octets = null, numero = 0, etat = 'aucune image reçue';
    return {
        /* fiche : message Metadata, il complete l'image mais ne retire jamais le nom. */
        recevoir(v, t, fiche) {
            const n = nomStation(v);
            if (fiche) fiche2 = brut(v) || fiche2; else dernier = brut(v) || dernier;
            if (n || !fiche) { if (n !== nom) { logo = null; octets = null; etat = 'aucune image reçue'; } nom = n; recuA = t; }
            const b = octetsLogo(v);
            if (!b || (octets && octets.equals(b))) return;
            const copie = octets = Buffer.from(b);
            etat = copie.length + ' octets, début ' + copie.slice(0, 8).toString('hex');
            // Hors du signal : le decodage ne retarde ni la vitesse ni le bouton BC.
            setImmediate(() => {
                if (octets !== copie) return;
                try { logo = { id: 'station' + (++numero), rgba: vignette(copie, true), n: TAILLE }; etat = 'OUI, ' + etat; } catch (e) { logo = null; etat = 'non lue : ' + etat; }
            });
        },
        logo(t) { return this.nom(t) ? logo : null; },
        nom: t => (nom && t - recuA < FRAIS_MS ? nom : ''),
        lignes(t) {
            const l = [['Station', this.nom(t) || (dernier ? 'reçue, nom non reconnu' : 'en attente')]];
            l.push(['Image', etat]);
            const bout = (titre, s, max) => { for (let i = 0; i < Math.min(s.length, max); i += 100) l.push([i ? '' : titre, s.slice(i, i + 100)]); };
            // Nom trouve : seule la fiche des images reste a comprendre.
            if (!this.nom(t)) bout('Message', dernier, 300);
            bout('Fiche', fiche2 || 'en attente', 300);
            return l;
        }
    };
}
module.exports = { FICHES, octetsLogo, INTERFACES, CHAMPS, nomStation, creerStation, FRAIS_MS };
