'use strict';
/**
 * presets.js - designs du compteur. Galerie propre (2026-12-22) : les 35
 * designs rejetes par Alex sont remplaces par l'ID8 Road valide (v10)
 * et le mode Couleurs (0.8.0). ID8 M en pause : code conserve dans
 * id8.js mais retire du selecteur, inaccessible.
 * La premiere carte de galerie reste BMW d'origine (off).
 */
var PRESETS = [{
    id: 'id8_road', kind: 'id8', variant: 'road',
    name: 'ID8 Road',
    desc: 'Hexagone bleu/rouge, carte Waze au centre, manuelle. Gratuit pour tous.',
    center: 'waze_big', signs: 'top', signScale: 0.9, light: 'signs',
    lane: 'off', shift: 'bar', data: false, bg: 0.55, radius: 14,
    palette: { accent: '#57b6ff', text: '#f2f5f9', dim: '#9fb0c3',
               card: '#0b0f16', warn: '#ffb02e', ok: '#2fd27a' }
}, {
    id: 'couleurs', kind: 'couleurs',
    name: 'Couleurs',
    desc: 'Bande coloree sur les arceaux d\'origine, compteur BMW intact.',
    center: 'orig', signs: 'off', signScale: 0.9, light: 'off',
    lane: 'off', shift: 'off', data: false, bg: 0, radius: 14,
    palette: { accent: '#ff3d8b', text: '#f2f5f9', dim: '#9fb0c3',
               card: '#0b0f16', warn: '#ffb02e', ok: '#2fd27a' }
}];
var OFF_ID = 'bmw_off';
function byId(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
}
module.exports = { PRESETS: PRESETS, byId: byId, OFF_ID: OFF_ID, DEFAULT_ID: 'id8_road' };
