'use strict';
/**
 * presets.js - les designs du compteur. Un preset n'est que des parametres :
 * le meme noyau (core.js) et le meme dessin (draw.js) servent pour tous.
 *
 * Base imposee par la photo du compteur d'Alex (M code, 2026-12-22) :
 * arc vitesse a gauche jusqu'a 330, compte-tours inverse a droite, logo M en
 * haut au centre, limitation en bas a gauche, N + temperature en bas a droite.
 * Aucun preset ne dessine sur les arcs ni sur la bande basse des voyants :
 * tout vit dans la zone centrale libre (x 560..1360 sur le panel 1920x720).
 *
 * Champs :
 *   center   'waze_big' | 'waze_small' | 'orig' | 'data'
 *            ce que le preset suppose au centre (Waze grand/petit, zone
 *            d'origine voiture/radio, ou donnees). L'app ne deplace pas Waze :
 *            c'est Maps on cluster qui le place ; le preset choisit seulement
 *            ou poser les widgets pour ne pas le couvrir.
 *   signs    'top' | 'left' | 'right' | 'bottom' | 'off'  (panneaux)
 *   signScale  taille des panneaux (1 = 92 px)
 *   light    'signs' | 'top' | 'off'   (petit feu)
 *   lane     'full' | 'strip' | 'icons' | 'off'  (voie + voiture devant)
 *   shift    'bar' | 'dots' | 'arc' | 'off'      (shift lights manuelle)
 *   data     true = ligne vitesse/regime/distance en plus
 *   bg       opacite des fonds de widgets (0..1)
 *   radius   arrondi des cartes
 *   palette  { accent, text, dim, card, warn, ok }
 */
function P(id, name, desc, o) {
    return Object.assign({
        id: id, name: name, desc: desc, center: 'waze_small', signs: 'top',
        signScale: 1, light: 'signs', lane: 'strip', shift: 'bar',
        data: false, bg: 0.55, radius: 18,
        palette: { accent: '#4da3ff', text: '#f2f5f9', dim: '#9fb0c3', card: '#0b0f16', warn: '#ffb02e', ok: '#2fd27a' }
    }, o || {});
}
function pal(accent, extra) {
    return Object.assign({ accent: accent, text: '#f2f5f9', dim: '#9fb0c3', card: '#0b0f16', warn: '#ffb02e', ok: '#2fd27a' }, extra || {});
}

var PRESETS = [
    P('b_complet', 'B complet — M + Waze grand', 'Design phare : arcs M, Waze en grand au centre, panneaux, feu, voie, voiture devant, shift lights.', { center: 'waze_big' }),
    P('m_waze_geant', 'M + Waze geant', 'Waze au maximum entre les arcs M, widgets en bordure.', { center: 'waze_big', signScale: 0.8, lane: 'icons', shift: 'dots', bg: 0.45 }),
    P('m_waze_moyen', 'M + Waze moyen', 'Waze moyen, panneaux et voie bien visibles.', { center: 'waze_small', signScale: 1.05, lane: 'strip' }),
    P('m_waze_petit', 'M + Waze petit', 'Petit Waze central, place pour la voie en grand.', { center: 'waze_small', lane: 'full', signScale: 0.95 }),
    P('oem_discret', 'OEM discret', 'Presque d\'origine : petits panneaux en haut, rien d\'autre.', {
        signs: 'top', signScale: 0.72, lane: 'off', shift: 'off', bg: 0.35, radius: 12,
        palette: pal('#d7dee8') }),
    P('oem_plus', 'OEM plus', 'Discret, avec le feu et la distance en icones.', {
        signScale: 0.8, lane: 'icons', shift: 'off', bg: 0.4, radius: 12, palette: pal('#d7dee8') }),
    P('origine_voiture', 'Origine voiture', 'Zone centrale d\'origine gardee, widgets en pochettes laterales.', {
        center: 'orig', signs: 'left', signScale: 0.85, light: 'top', lane: 'icons', shift: 'dots', bg: 0.45 }),
    P('origine_radio', 'Origine radio', 'Centre libre pour la radio, panneaux a droite, voie en bandeau bas.', {
        center: 'orig', signs: 'right', signScale: 0.85, light: 'top', lane: 'strip', shift: 'off', bg: 0.45 }),
    P('waze_grand', 'Waze grand format', 'Centre degage pour Waze en grand, widgets sur les bords du centre.', {
        center: 'waze_big', signs: 'top', signScale: 0.9, lane: 'strip', shift: 'bar' }),
    P('waze_grand_mini', 'Waze grand mini', 'Waze en grand, panneaux minuscules, shift en points.', {
        center: 'waze_big', signScale: 0.66, lane: 'icons', shift: 'dots', bg: 0.35 }),
    P('waze_panneaux', 'Waze + panneaux XL', 'Waze au centre, panneaux tres lisibles en haut.', {
        center: 'waze_big', signScale: 1.3, lane: 'off', shift: 'dots' }),
    P('m_sport', 'M sport', 'Bleu M, shift lights en barre, panneaux nets.', {
        palette: pal('#1c69d4'), shift: 'bar', radius: 10, bg: 0.65 }),
    P('m_sport_rouge', 'M sport rouge', 'Accent rouge M, compte-tours mis en avant par les shift lights.', {
        palette: pal('#e22739'), shift: 'arc', radius: 10, bg: 0.65 }),
    P('m_nuit', 'M nuit', 'Tres sombre, lisible sans ebouir, pour la nuit.', {
        palette: pal('#7fb2e8', { text: '#c9d6e6', dim: '#6d7f95', card: '#05070b' }), bg: 0.8, signScale: 0.9 }),
    P('minimal', 'Minimal', 'Juste les panneaux et le feu.', {
        lane: 'off', shift: 'off', bg: 0.25, radius: 24, palette: pal('#ffffff') }),
    P('minimal_voie', 'Minimal voie', 'Panneaux + voie, sans fond de carte.', {
        bg: 0.12, radius: 24, shift: 'off', palette: pal('#ffffff') }),
    P('nuit_ambre', 'Nuit ambre', 'Ambre doux, aucun blanc agressif.', {
        palette: pal('#ffb02e', { text: '#ffd9a0', dim: '#a97f45', card: '#120b03' }), bg: 0.75 }),
    P('neon_cyan', 'Neon cyan', 'Cyan electrique sur fond noir profond.', {
        palette: pal('#00e5ff', { card: '#02141a' }), bg: 0.7, radius: 8 }),
    P('neon_violet', 'Neon violet', 'Violet neon, shift lights en arc.', {
        palette: pal('#b26bff', { card: '#12041f' }), bg: 0.7, radius: 8, shift: 'arc' }),
    P('retro', 'Retro', 'Creme et orange, coins peu arrondis, esprit annees 80.', {
        palette: pal('#ff8c42', { text: '#fff3e0', dim: '#c9a87c', card: '#171006' }), radius: 4, bg: 0.7, shift: 'dots' }),
    P('retro_vert', 'Retro vert', 'Vert phosphore facon terminal.', {
        palette: pal('#39ff6a', { text: '#d8ffe2', dim: '#5da873', card: '#021207' }), radius: 4, bg: 0.7, data: true }),
    P('rallye', 'Rallye', 'Shift lights geants, panneaux XL, rien d\'inutile.', {
        signScale: 1.25, lane: 'icons', shift: 'bar', palette: pal('#ffd400'), bg: 0.6, radius: 6 }),
    P('rallye_nuit', 'Rallye nuit', 'Rallye en version sombre.', {
        signScale: 1.15, lane: 'icons', shift: 'bar', bg: 0.85, radius: 6,
        palette: pal('#ffd400', { text: '#e8e2c8', dim: '#8f8a70', card: '#0a0a05' }) }),
    P('shift_only', 'Shift lights seuls', 'Que la barre de regime, pour conduire a la boite manuelle.', {
        signs: 'off', light: 'off', lane: 'off', shift: 'bar', bg: 0.3 }),
    P('data', 'Data', 'Vitesse, regime, distance et panneaux en chiffres.', {
        center: 'data', data: true, lane: 'full', palette: pal('#4da3ff'), bg: 0.7, radius: 10 }),
    P('data_compact', 'Data compact', 'Chiffres en bas du centre, Waze garde sa place.', {
        data: true, lane: 'icons', signScale: 0.85, bg: 0.6 }),
    P('panneaux_xl', 'Panneaux XL', 'Les panneaux en tres grand, le reste minimal.', {
        signScale: 1.55, lane: 'off', shift: 'off', bg: 0.5 }),
    P('panneaux_bas', 'Panneaux en bas', 'Panneaux au-dessus de la bande des voyants, centre libre.', {
        signs: 'bottom', signScale: 1.1, lane: 'icons', shift: 'dots' }),
    P('voie_adas', 'Voie ADAS', 'Voie et voiture devant en grand, panneaux discrets.', {
        lane: 'full', signScale: 0.8, shift: 'off', palette: pal('#2fd27a') }),
    P('voie_large', 'Voie large', 'Vue voie large en bas du centre.', {
        lane: 'full', signs: 'left', signScale: 0.85, light: 'top', shift: 'dots' }),
    P('distance', 'Distance', 'Accent sur la voiture devant et le temps de suivi.', {
        lane: 'full', data: true, signScale: 0.8, palette: pal('#ffb02e') }),
    P('feu_ville', 'Feu de ville', 'Feu en grand en haut, panneaux de ville, voie courte.', {
        light: 'top', signScale: 1.15, lane: 'strip', shift: 'off', palette: pal('#2fd27a') }),
    P('jour_contraste', 'Jour contraste', 'Fonds pleins et textes forts pour le plein soleil.', {
        bg: 0.92, palette: pal('#0057ff', { text: '#ffffff', dim: '#c7d6ee', card: '#101820' }), radius: 12 }),
    P('glace', 'Glace', 'Blanc glace, tres epure.', {
        palette: pal('#bfe8ff', { text: '#ffffff', dim: '#a8c4d8', card: '#0a141c' }), bg: 0.55, radius: 22 }),
    P('carbone', 'Carbone', 'Noir carbone, accent gris, look M Performance.', {
        palette: pal('#c0c8d4', { card: '#060708' }), bg: 0.85, radius: 6, shift: 'arc' })
];

var OFF_ID = 'bmw_off';

function byId(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
}

module.exports = { PRESETS: PRESETS, byId: byId, OFF_ID: OFF_ID, DEFAULT_ID: 'b_complet' };
