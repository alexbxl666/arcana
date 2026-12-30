// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * logos.js - le logo d'une station deja ecoutee, pour le remontrer tout de suite (0.26.0).
 *
 * La radio envoie ses images quand elle veut : parfois vite, parfois 20 s apres, parfois
 * jamais. ARCANA garde celle qui revient : l'icone de la station, ou l'image du diaporama
 * vue au moins deux fois (une pochette ou une publicite ne passe en general qu'une fois).
 * Une image recue maintenant passe toujours devant.
 *
 * Garde dans le dossier d'ARCANA, dans la voiture, et nulle part ailleurs. Douze stations.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { vignette, TAILLE } = require('./media');

const STATIONS = 12, IMAGES = 12, OCTETS = 160 * 1024, SUR = 2, ICONE = 1000, FICHIER_MAX = 4 * 1024 * 1024;

/* opts : { dossier, log, delai }. Sans dossier : la memoire dure le temps d'un trajet. */
function creerLogos(opts) {
    opts = opts || {};
    const log = opts.log || { warn() {} }, fichier = opts.dossier ? path.join(opts.dossier, 'logos.json') : null, delai = opts.delai === undefined ? 8000 : opts.delai;
    let l = [], numero = 0, attente = null;
    // { cle, vues: { empreinte: fois }, best, octets, img }
    try {
        if (fichier && fs.statSync(fichier).size <= FICHIER_MAX) {
            const v = JSON.parse(fs.readFileSync(fichier, 'utf8'));
            if (v && v.v === 1 && Array.isArray(v.stations)) l = v.stations.filter(s => s && typeof s.cle === 'string' && s.vues && typeof s.vues === 'object').slice(-STATIONS)
                .map(s => ({ cle: s.cle, vues: s.vues, best: typeof s.best === 'string' ? s.best : '', octets: typeof s.octets === 'string' ? Buffer.from(s.octets, 'base64') : null, img: undefined }));
        }
    } catch (e) { if (e.code !== 'ENOENT') log.warn('logos : ' + (e && e.message || e)); l = []; }
    function ecrire(toutDeSuite) {
        attente = null;
        const texte = JSON.stringify({ v: 1, stations: l.map(s => ({ cle: s.cle, vues: s.vues, best: s.best, octets: s.octets ? s.octets.toString('base64') : null })) });
        // A cote, puis renomme : une coupure de courant ne laisse jamais un fichier a moitie ecrit.
        if (toutDeSuite === true) { try { fs.writeFileSync(fichier + '.tmp', texte); fs.renameSync(fichier + '.tmp', fichier); } catch (e) { log.warn('logos : ' + e.message); } return; }
        fs.writeFile(fichier + '.tmp', texte, e => { if (e) { log.warn('logos : ' + e.message); return; } fs.rename(fichier + '.tmp', fichier, x => { if (x) log.warn('logos : ' + x.message); }); });
    }
    const plusTard = () => { if (fichier && !attente) { attente = setTimeout(() => ecrire(), delai); if (attente.unref) attente.unref(); } };
    return {
        /* Une image vient d'arriver pour cette station. */
        vu(cle, sorte, octets) {
            if (!cle || sorte === 'pochette' || !octets || octets.length > OCTETS) return;
            let s = l.find(q => q.cle === cle);
            if (s) { l = l.filter(q => q !== s); l.push(s); } else { s = { cle, vues: {}, best: '', octets: null, img: null }; l.push(s); if (l.length > STATIONS) l.shift(); }
            const h = crypto.createHash('md5').update(octets).digest('hex').slice(0, 12), n = Math.min(ICONE * 2, (Number(s.vues[h]) || 0) + (sorte === 'icone' ? ICONE : 1));
            s.vues[h] = n;
            const tri = Object.keys(s.vues).sort((a, b) => s.vues[b] - s.vues[a]);
            // La nouvelle venue garde sa place : sinon elle ne serait jamais comptee deux fois.
            if (tri.length > IMAGES) tri.filter(k => k !== h && k !== s.best).slice(IMAGES - 2).forEach(k => { delete s.vues[k]; });
            if (n >= SUR && h !== s.best && n >= (Number(s.vues[s.best]) || 0)) { s.best = h; s.octets = Buffer.from(octets); s.img = undefined; }
            plusTard();
        },
        /* L'image gardee, ou null. */
        lire(cle) {
            const s = l.find(q => q.cle === cle);
            if (!s || !s.octets) return null;
            if (s.img === undefined) { try { s.img = { id: 'logo' + (++numero), rgba: vignette(s.octets, true), n: TAILLE }; } catch (e) { s.img = null; s.octets = null; s.best = ''; } }
            return s.img;
        },
        fermer() { if (attente) { clearTimeout(attente); ecrire(true); } }
    };
}
module.exports = { creerLogos, STATIONS, SUR };
