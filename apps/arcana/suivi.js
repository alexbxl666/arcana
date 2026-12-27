// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * suivi.js - ou en est chaque signal, pour une page Diagnostic qui se lit sur une photo (0.22.0).
 *
 *   recu    : la voiture l'a donne, et c'est recent (ou il ne parle que s'il se passe quelque chose)
 *   attente : abonne, rien recu pour l'instant
 *   perime  : donne, mais trop ancien : ARCANA ne s'en sert plus
 *   refuse  : la voiture a dit non
 *   absent  : cette voiture n'a pas ce signal
 */
const { sur } = require('./horloge');
function creerSuivi(opts) {
    const chrono = (opts && opts.chrono) || sur, l = {};
    const fiche = nom => (l[nom] = l[nom] || { at: null, erreur: null, abonnement: null });
    const at = noms => noms.reduce((m, n) => (l[n] && l[n].at !== null && (m === null || l[n].at > m) ? l[n].at : m), null);
    return {
        ouvrir(nom) { fiche(nom); },
        recu(nom) { fiche(nom).at = chrono(); },
        reponse(nom, s) { const f = fiche(nom); f.abonnement = s || {}; f.erreur = s && s.error ? String(s.error) : null; },
        /* noms : plusieurs abonnements peuvent servir la meme ligne, le meilleur compte. */
        etat(noms, max, connu) {
            const t = at(noms);
            if (connu) return 'recu';
            if (t !== null) return max && chrono() - t > max ? 'perime' : 'recu';
            const f = noms.map(n => l[n]).filter(Boolean);
            if (f.some(q => !q.erreur && !(q.abonnement && q.abonnement.available === false))) return 'attente';
            // Interface inconnue de la voiture : absente. Autre erreur : refusee.
            return f.length && f.some(q => q.erreur && !/no SOME\/IP config|not found|unknown|no such|introuvable|inconnu|not in|missing/i.test(q.erreur)) ? 'refuse' : 'absent';
        },
        motif(noms) { const q = noms.map(n => l[n]).find(x => x && x.erreur); return q ? q.erreur.replace(/\s+/g, ' ').slice(0, 48) : ''; },
        age(noms) { const t = at(noms); return t === null ? null : Math.max(0, chrono() - t); }
    };
}
module.exports = { creerSuivi };
