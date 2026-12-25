'use strict';
/* Apercu nouveautes 0.9.0 : page BC temporaire sur ID8 Road +
 * palettes par mode. Rendu simule, aucune photo.
 * Usage : node tools/render_bc_preview.js */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var draw = require(path.join(root, 'apps', 'f40_widgets', 'draw'));
var core = require(path.join(root, 'apps', 'f40_widgets', 'core'));
var presets = require(path.join(root, 'apps', 'f40_widgets', 'presets'));
var bc = require(path.join(root, 'apps', 'f40_widgets', 'bc'));
var couleurs = require(path.join(root, 'apps', 'f40_widgets', 'couleurs'));

var model = core.demoModel(6000);
model.bcPage = bc.pageLines('pneus', model, {});
var o = draw.ops();
o.rrect(0, 0, 1600, 860, 18, '#05070a');
o.text('Nouveautes 0.9.0 — bouton BC, pages, palette par mode', 40, 56, 36,
       '#f2f5f9', { font: 'bold' });
o.text('Appui court BC = natif intact · long = palette/page · tres long gare = Road/Couleurs',
       40, 94, 24, '#9fb0c3');
/* compteur Road miniature avec carte page pneus */
var sx = 1520 / 1920, sy = 470 / 720, ox = 40, oy = 120;
o.rrect(ox, oy, 1520, 470, 16, '#02040a');
draw.overlayOps(model, presets.byId('id8_road')).forEach(function (op) {
    var c = Object.assign({}, op);
    if (c.x !== undefined) c.x = ox + c.x * sx;
    if (c.y !== undefined) c.y = oy + c.y * sy;
    if (c.w !== undefined) c.w *= sx;
    if (c.h !== undefined) c.h *= sy;
    if (c.r !== undefined) c.r *= sx;
    if (c.r0 !== undefined) c.r0 *= sx;
    if (c.r1 !== undefined) c.r1 *= sx;
    if (c.lw !== undefined) c.lw = Math.max(1, c.lw * sx);
    if (c.size !== undefined) c.size = Math.max(8, c.size * sx);
    if (c.x1 !== undefined) {
        c.x1 = ox + c.x1 * sx; c.x2 = ox + c.x2 * sx;
        c.y1 = oy + c.y1 * sy; c.y2 = oy + c.y2 * sy;
    }
    if (c.pts) c.pts = c.pts.map(function (pt) {
        return [ox + pt[0] * sx, oy + pt[1] * sy];
    });
    o.list.push(c);
});
draw.bcPageOps(model, presets.byId('id8_road')).forEach(function (op) {
    var c = Object.assign({}, op);
    if (c.x !== undefined) c.x = ox + c.x * sx;
    if (c.y !== undefined) c.y = oy + c.y * sy;
    if (c.w !== undefined) c.w *= sx;
    if (c.h !== undefined) c.h *= sy;
    if (c.size !== undefined) c.size = Math.max(9, c.size * sx);
    o.list.push(c);
});
/* palettes par mode */
var modes = [['SPORT', 'm'], ['COMFORT', 'ice'], ['ECO PRO', 'toxic']];
modes.forEach(function (m, i) {
    var x = 40 + i * 520, y = 630;
    o.text(m[0] + ' — ' + couleurs.paletteById(m[1]).name, x, y, 26,
           '#f2f5f9', { font: 'bold' });
    couleurs.previewSegments({ mode: 'preset', palette: m[1] })
        .slice(0, 60).forEach(function (s, j) {
            o.line(x + j * 7.5, y + 46, x + (j + 1) * 7.5, y + 46, 22, s.c);
        });
});
o.text('TPMS Diagnostic d abord · HUD non prouve, intact · titre/artiste, aucune parole',
       40, 800, 24, '#9fb0c3');
fs.writeFileSync(path.join(root, 'previews', 'nouveautes-0.9.0.svg'),
                 draw.toSvg(o.list, 1600, 860));
console.log('nouveautes 0.9.0 apercu : ' + o.list.length + ' operations');
