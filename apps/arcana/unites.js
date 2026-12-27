// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * unites.js - les unites de la voiture (0.21.0).
 *
 * La voiture dit elle-meme comment elle affiche ses valeurs : km/h ou mph, °C ou °F,
 * bar, kPa ou psi. ARCANA fait pareil, sans rien demander. A l'interieur tout reste en
 * km/h, km, °C, bar et Nm : la conversion se fait seulement au moment d'ecrire.
 * Unite inconnue : km/h, °C et bar, comme avant.
 */
const KM = 1.609344, PSI = 14.5038, LBFT = 0.737562;
const METRIQUE = { distance: 'km', temp: 'C', pression: 'bar' };
/* Choix a la main, pour une voiture qui ne dirait pas ses unites. */
const JEUX = {
    metrique: METRIQUE,
    uk: { distance: 'mi', temp: 'C', pression: 'psi' },
    us: { distance: 'mi', temp: 'F', pression: 'psi' }
};
const CHOIX = ['auto', 'metrique', 'uk', 'us'];

/* Un enum arrive en nombre, en nom, ou en { name, value } selon le service. */
const brut = v => (v && typeof v === 'object' ? (v.name !== undefined ? v.name : v.value) : v);
function lire(v, noms) {
    const x = brut(v);
    if (x === undefined || x === null) return null;
    const s = String(x).toUpperCase();
    for (const [code, motif, unite] of noms) if (x === code || s === String(code) || motif.test(s)) return unite;
    return null;
}
const dedans = (v, champ) => (!v || typeof v !== 'object' ? null : v[champ] !== undefined ? v : Object.keys(v).map(k => v[k]).find(x => x && typeof x === 'object' && x[champ] !== undefined) || null);
const champ = (v, nom) => { const h = dedans(v, nom); return h ? h[nom] : undefined; };

const TEMP = [[1, /CELS|^(DEG_|GRAD_)?C$/, 'C'], [2, /FAHR|^(DEG_|GRAD_)?F$/, 'F']];
const PRESSION = [[1, /(^|_)BAR$/, 'bar'], [2, /KPA/, 'kPa'], [3, /PSI/, 'psi']];
const DISTANCE = [[1, /KM|KILO/, 'km'], [2, /MPH|MLS|MILE|^MI$/, 'mi']];
/* Un des trois messages de la voiture -> ce qu'il dit, et rien de plus. */
function decoder(v) {
    const u = {};
    const t = lire(champ(v, 'unitOfMeasurementTemperature'), TEMP), p = lire(champ(v, 'unitOfMeasurementAirPressure'), PRESSION);
    const d = lire(champ(v, 'statusUnitOfMeasurementSpeedBC'), DISTANCE) || lire(champ(v, 'unitOfMeasurementDistance'), DISTANCE);
    if (t) u.temp = t;
    if (p) u.pression = p;
    if (d) u.distance = d;
    return u;
}
/* reglage : auto, metrique, uk ou us. vues : ce que la voiture a dit jusqu'ici. */
function choisir(reglage, vues) {
    if (JEUX[reglage]) return Object.assign({}, JEUX[reglage]);
    const v = vues || {}, ok = (k, l) => (l.indexOf(v[k]) >= 0 ? v[k] : METRIQUE[k]);
    return { distance: ok('distance', ['km', 'mi']), temp: ok('temp', ['C', 'F']), pression: ok('pression', ['bar', 'kPa', 'psi']) };
}

const absent = v => v === null || v === undefined || !isFinite(v);
const U = u => u || METRIQUE;
const temp = (c, u) => (absent(c) ? '--' : String(Math.round(U(u).temp === 'F' ? c * 9 / 5 + 32 : c))) + ' °' + U(u).temp;
/* Pneus : au dixieme de bar, au psi ou au kPa, comme le compteur BMW. */
const pression = (b, u) => (absent(b) ? '--' : U(u).pression === 'psi' ? String(Math.round(b * PSI)) : U(u).pression === 'kPa' ? String(Math.round(b * 10) * 10) : Number(b).toFixed(1));
const boost = (b, u) => { const p = U(u).pression; return (absent(b) ? '--' : p === 'psi' ? (b * PSI).toFixed(1) : p === 'kPa' ? String(Math.round(b * 100)) : Number(b).toFixed(2)) + ' ' + p; };
const longueur = (km, u) => (absent(km) ? null : U(u).distance === 'mi' ? km / KM : km);
const nomVitesse = u => (U(u).distance === 'mi' ? 'mph' : 'km/h');
/* Une voiture reglee en °F affiche son couple en lb-ft. */
const couple = (nm, u) => (absent(nm) ? null : Math.round(U(u).temp === 'F' ? nm * LBFT : nm));
const nomCouple = u => (U(u).temp === 'F' ? 'lb-ft' : 'Nm');
const resume = u => nomVitesse(u) + ' °' + U(u).temp + ' ' + U(u).pression;

/* ---------- valeurs que la voiture envoie dans SON unite ---------- */
/* Pneus : 0,1 x brut. Sans unite connue, on la devine a la valeur : les plages
 * normales ne se recouvrent pas. Unite connue : un pneu presque a plat (4 psi) reste
 * 4 psi, il n'est plus pris pour 4 bar. */
function pneuEnBar(n, unite) {
    const v = n * 0.1, k = { bar: 1, kPa: 0.01, psi: 1 / PSI }[unite];
    const b = k ? v * k : v >= 0.5 && v <= 6 ? v : v > 6 && v <= 60 ? v / PSI : v > 60 && v <= 600 ? v * 0.01 : null;
    return b !== null && b > 0 && b <= 6 ? b : null;
}
/* Boost : 0,01 bar ou 1 kPa par pas ; 0,1 psi par pas sur une voiture en psi. */
const boostEnBar = (n, unite) => (unite === 'psi' ? n * 0.1 / PSI : n * 0.01);
/* Temperature des pneus : degres de la voiture + 40. */
const pneuEnC = (n, unite) => (unite === 'F' ? (n - 40 - 32) * 5 / 9 : n - 40);

module.exports = { KM, METRIQUE, JEUX, CHOIX, decoder, choisir, temp, pression, boost, longueur, nomVitesse, couple, nomCouple, resume, pneuEnBar, boostEnBar, pneuEnC };
