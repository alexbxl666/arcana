'use strict';
/* Apercu ID8 M 1920x720, scene ville de la maquette Perplexity validee
 * par Alex (54 km/h, 2,8 MANUELLE, panneau 50, musique, feu vert),
 * carte Waze simulee en fond (etiquettee), strip native simulee.
 * Rendu avec le vrai Canvas du kit + ops id8 variant m (repli image,
 * fxStage 0 : bandes/digitaux dessines comme si fx refuse).
 * Usage : node tools/render_id8_m_preview.js */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = path.join(root, 'apps', 'f40_widgets');
var draw = require(path.join(app, 'draw'));
var presets = require(path.join(app, 'presets'));
var Canvas = require(path.join(root, 'kit', 'runtime', 'canvas')).Canvas;

function mapOps() {
    var o = draw.ops();
    o.rect(0, 0, 1920, 720, '#02040a');
    o.rect(288, 86, 1344, 530, '#14243e');
    o.poly([[1100, 86], [1632, 86], [1632, 300], [1150, 300]], '#12291c');
    var road = '#46586e';
    o.line(760, 86, 800, 616, 5, road);
    o.line(1180, 86, 1260, 616, 5, road);
    o.line(288, 250, 1632, 230, 5, road);
    o.line(288, 470, 1632, 430, 5, road);
    o.line(288, 560, 1100, 616, 4, road);
    o.line(680, 262, 960, 250, 13, '#63c7ee');
    o.line(960, 250, 960, 560, 13, '#63c7ee');
    o.poly([[960, 420], [938, 462], [982, 462]], '#ffffff');
    o.text('Av. de Geneve', 1020, 232, 24, '#aebdd2');
    o.text('Rue Royale', 820, 520, 24, '#aebdd2');
    o.text('(carte Waze simulee)', 1010, 545, 20, '#7e90a8');
    /* strip native simulee sous y640 */
    o.text('12:34', 250, 685, 30, '#c7d2e0');
    o.text('+8,5 °C', 430, 685, 30, '#c7d2e0');
    o.text('zone native BMW (simulee)', 960, 690, 18, '#5a6b80', { align: 'center' });
    o.text('48 213 km', 1500, 685, 30, '#c7d2e0');
    o.text('486 km', 960, 632, 24, '#aebdd2', { align: 'center' });
    return o.list;
}
var model = {
    demo: false, now: Date.now(), speedKmh: 54, rpm: 2800,
    mode: 'COMFORT', fuel: 0.55, oil: 0.6, rangeKm: 486,
    signs: [{ kind: 'limit', value: 50, distM: null }],
    light: { colour: 'green', source: 'bmw' }, lane: null, gap: null, shift: null,
    media: { title: 'Blinding Lights', artist: 'The Weeknd' }, ages: {}
};
var list = mapOps().concat(draw.overlayOps(model, presets.byId('id8_m'), undefined, 0));
var cv = new Canvas(1920, 720);
draw.replayKit(cv, list, 0, 0);
fs.writeFileSync(path.join(root, 'previews', 'id8_m_apercu.png'), cv.png(4));
console.log('id8_m apercu : ' + list.length + ' operations');
