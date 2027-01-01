// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * efface.js - ARCANA s'efface quand BMW a quelque chose a montrer (0.22.0) :
 *  - un appel qui sonne, puis 2 s ;
 *  - une porte ouverte, jusqu'a 2 s apres sa fermeture. Toujours « ouverte » apres une minute au-dessus
 *    de 20 km/h : le message « fermee » s'est perdu, ARCANA revient (0.26.3) ;
 *  - une alerte affichee au compteur, tant qu'elle est affichee (30 s au plus).
 *
 * Lecture seule. Un message inconnu ne cache rien. La premiere liste d'alertes lue au
 * demarrage est ce qui etait deja la : ce n'est pas une nouvelle alerte.
 */
const { sur } = require('./horloge');
const APRES_MS = 2000, SONNERIE_MS = 90000, ALERTE_MS = 30000, LISTE_MS = 12000, PORTE_MS = 60000, PORTE_KMH = 20;
const PORTES = ['statusDoorSwitchDRD', 'statusDoorSwitchPSD', 'statusDoorSwitchDRDR', 'statusDoorSwitchPSDR'];

const brut = v => (v && typeof v === 'object' ? (v.name !== undefined ? v.name : v.value) : v);
const porteur = (v, champ) => (!v || typeof v !== 'object' ? null : v[champ] !== undefined ? v : Object.keys(v).map(k => v[k]).find(x => x && typeof x === 'object' && x[champ] !== undefined) || null);
const nombre = v => { const x = brut(v), n = typeof x === 'number' ? x : /^\s*\d+\s*$/.test(String(x)) ? Number(x) : NaN; return isFinite(n) ? n : null; };

/* -> true (sonne), false (ne sonne pas), null (illisible). */
function decodeAppel(v) {
    const h = porteur(v, 'aggregatedCallState'), x = h ? h.aggregatedCallState : v, n = nombre(x);
    if (n !== null) return n >= 0 && n <= 4 ? n === 1 : null;
    const s = String(brut(x)).toUpperCase();
    return s === 'INCOMING' ? true : /^(DISCONNECTED|ACTIVE|DIALING|HELD)$/.test(s) ? false : null;
}
/* -> nombre de portes ouvertes, null si le message n'en parle pas. */
function decodePortes(v) {
    const h = porteur(v, PORTES[0]) || porteur(v, PORTES[1]);
    if (!h) return null;
    // Seul « ouverte » compte : une valeur inconnue ne doit jamais garder ARCANA cachee.
    return PORTES.filter(c => nombre(h[c]) === 1 || /(^|_)OFFEN$/.test(String(brut(h[c])).toUpperCase())).length;
}
const alerte = n => n !== null && n > 0 && n < 65534;
/* -> numero de l'alerte affichee, 0 = aucune, null = la voiture ne sait pas. */
function decodeAffichee(v) {
    const h = porteur(v, 'statusNumberCheckControlMessageDisplay'), n = nombre(h ? h.statusNumberCheckControlMessageDisplay : v);
    return n === 0 || alerte(n) ? n : null;
}
function decodeListe(v) {
    const h = porteur(v, 'numberCheckControlMessage1');
    return h ? [1, 2, 3].map(i => nombre(h['numberCheckControlMessage' + i])).filter(alerte) : null;
}

function creerEfface(opts) {
    const chrono = (opts && opts.chrono) || sur;
    let sonne = false, sonneA = 0, finAppel = -1e12, appels = 0;
    let ouvertes = 0, fermeA = -1e12, portesVues = false, rouleA = null, ignoree = false;
    let affichee = null, afficheeA = 0, base = false, finAlerte = -1e12, dit = false, vues = 0;
    let liste = null, listeA = -1e12;
    return {
        appel(v) {
            const s = decodeAppel(v), t = chrono();
            if (s === null) return;
            appels++;
            if (s && !sonne) sonneA = t;
            if (!s && sonne) finAppel = t;
            sonne = s;
        },
        portes(v) {
            const n = decodePortes(v);
            if (n === null) return;
            if (!n && ouvertes) fermeA = chrono();
            ouvertes = n; portesVues = true; rouleA = null; ignoree = false;
        },
        /* La vitesse, plusieurs fois par seconde : on ne roule pas une minute porte ouverte. */
        roule(kmh) {
            if (!ouvertes || !(kmh > PORTE_KMH)) { rouleA = null; return; }
            if (rouleA === null) rouleA = chrono();
            else if (chrono() - rouleA >= PORTE_MS) { ouvertes = 0; rouleA = null; ignoree = true; }
        },
        /* Ce que BMW dit afficher maintenant : le plus sur des deux. */
        alerteAffichee(v) {
            const n = decodeAffichee(v), t = chrono();
            vues++;
            if (n === null) return;
            if (!dit) { dit = true; base = n > 0; affichee = n; return; }
            if (n === affichee) return;
            if (!n && affichee && !base && t - afficheeA < ALERTE_MS) finAlerte = t;
            base = false; affichee = n; afficheeA = t;
        },
        /* La liste des alertes : une nouvelle entree = une alerte qui s'affiche. */
        alerteListe(v) {
            const l = decodeListe(v);
            if (!l) return;
            vues++;
            if (liste && l.some(n => liste.indexOf(n) < 0)) listeA = chrono();
            else if (liste && !l.length) listeA = -1e12;
            liste = l;
        },
        /* La raison en clair, ou null. */
        raison() {
            const t = chrono();
            if (sonne ? t - sonneA < SONNERIE_MS : t - finAppel < APRES_MS) return 'appel entrant';
            if (ouvertes || t - fermeA < APRES_MS) return 'porte ouverte';
            if (dit) return (affichee && !base && t - afficheeA < ALERTE_MS) || t - finAlerte < APRES_MS ? 'alerte BMW' : null;
            return t - listeA < LISTE_MS ? 'alerte BMW' : null;
        },
        texteAppel: () => (sonne ? 'sonne' : 'aucun'),
        textePortes: () => (!portesVues ? 'illisible' : ignoree ? 'ouverte, ignorée' : ouvertes ? ouvertes + ' ouverte' + (ouvertes > 1 ? 's' : '') : 'fermées'),
        texteAlerte: () => (dit ? (affichee ? 'n° ' + affichee : 'aucune') : liste ? (liste.length ? 'liste ' + liste.join(', ') : 'aucune') : 'illisible')
    };
}
module.exports = { decodeAppel, decodePortes, decodeAffichee, decodeListe, creerEfface, APRES_MS, SONNERIE_MS, ALERTE_MS, LISTE_MS, PORTE_MS, PORTE_KMH };
