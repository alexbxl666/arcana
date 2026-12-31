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
 * Le fichier peut peser 2,5 Mo : il n'est ecrit que si un logo a change, et au plus toutes les
 * dix minutes (0.26.1). Avant, une radio a diaporama ecrivait 280 Mo par heure pour rien.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { vignette, TAILLE } = require('./media');
const { sur } = require('./horloge');

const STATIONS = 12, IMAGES = 12, OCTETS = 160 * 1024, SUR = 2, ICONE = 1000, AVANCE = 3, ECART_MS = 10 * 60000, FICHIER_MAX = 4 * 1024 * 1024;

/* opts : { dossier, log, delai, ecart, chrono }. Sans dossier : la memoire dure le temps d'un trajet. */
function creerLogos(opts) {
    opts = opts || {};
    const log = opts.log || { warn() {} }, fichier = opts.dossier ? path.join(opts.dossier, 'logos.json') : null, delai = opts.delai === undefined ? 8000 : opts.delai, ecart = opts.ecart === undefined ? ECART_MS : opts.ecart, chrono = opts.chrono || sur;
    let l = [], numero = 0, attente = null, ecritA = -1e12, enCours = false, compte = false;     // compte : des images comptees, pas encore gardees
    // { cle, vues: { empreinte: fois }, best, octets, img }
    try {
        if (fichier && fs.statSync(fichier).size <= FICHIER_MAX) {
            const v = JSON.parse(fs.readFileSync(fichier, 'utf8'));
            if (v && v.v === 1 && Array.isArray(v.stations)) l = v.stations.filter(s => s && typeof s.cle === 'string' && s.vues && typeof s.vues === 'object').slice(-STATIONS)
                .map(s => ({ cle: s.cle, vues: s.vues, best: typeof s.best === 'string' ? s.best : '', octets: typeof s.octets === 'string' ? Buffer.from(s.octets, 'base64') : null, img: undefined }));
        }
    } catch (e) { if (e.code !== 'ENOENT') log.warn('logos : ' + (e && e.message || e)); l = []; }
    function ecrire(toutDeSuite) {
        attente = null; ecritA = chrono(); compte = false;
        const texte = JSON.stringify({ v: 1, stations: l.map(s => ({ cle: s.cle, vues: s.vues, best: s.best, octets: s.octets ? s.octets.toString('base64') : null })) });
        // A cote, puis renomme : une coupure de courant ne laisse jamais un fichier a moitie ecrit.
        if (toutDeSuite === true) { try { fs.writeFileSync(fichier + '.fin', texte); fs.renameSync(fichier + '.fin', fichier); } catch (e) { log.warn('logos : ' + e.message); } return; }
        const fini = e => { enCours = false; if (e) log.warn('logos : ' + e.message); };
        enCours = true;
        fs.writeFile(fichier + '.tmp', texte, e => { if (e) fini(e); else fs.rename(fichier + '.tmp', fichier, fini); });
    }
    const plusTard = () => { if (fichier && !attente) { attente = setTimeout(() => { attente = null; if (enCours) plusTard(); else ecrire(); }, Math.max(delai, ecritA + ecart - chrono())); if (attente.unref) attente.unref(); } };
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
            compte = true;
            // Images qui tournent, vues aussi souvent l'une que l'autre : la premiere reste. Une icone, elle, gagne toujours.
            const tete = Number(s.vues[s.best]) || 0;
            if (n >= SUR && h !== s.best && (sorte === 'icone' ? n >= tete : !tete || n >= tete + AVANCE)) { s.best = h; s.octets = Buffer.from(octets); s.img = undefined; plusTard(); }
        },
        /* L'image gardee, ou null. Le premier appel la prepare : elle est la un instant plus tard. */
        lire(cle) {
            const s = l.find(q => q.cle === cle);
            if (!s || !s.octets) return null;
            if (s.img === undefined) {
                const o = s.octets; s.img = null;
                vignette(o, true).then(rgba => { if (s.octets === o) s.img = { id: 'logo' + (++numero), rgba, n: TAILLE }; })
                    .catch(() => { if (s.octets === o) { s.octets = null; s.best = ''; } });
            }
            return s.img;
        },
        fermer() { clearTimeout(attente); if (fichier && (attente || compte)) ecrire(true); }
    };
}
module.exports = { creerLogos, STATIONS, SUR, ECART_MS };
