'use strict';
/* Apercu mode Couleurs 0.8.1 : ecran central roulette De/Vers +
 * compteur exemple Sunset. Rendu simule, aucune photo.
 * Usage : node tools/render_couleurs_preview.js */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var draw = require(path.join(root, 'apps', 'f40_widgets', 'draw'));
var screens = require(path.join(root, 'apps', 'f40_widgets', 'screens'));
var couleurs = require(path.join(root, 'apps', 'f40_widgets', 'couleurs'));
var list = screens.couleursOps({
    colour: { mode: 'fade', from: 2, to: 17, thickness: 27, halo: 20,
              intensity: 0.75, offsetX: 0, offsetY: 0, scale: 1 },
    ui: { focus: 'wheel', row: 'to', cursor: 17 },
    active: true, moving: false, message: ''
});
/* compteur exemple en dessous : arceaux Sunset sur fond sombre */
var o = draw.ops();
var py = 540, pw = 1600, ph = 300;
o.rrect(0, py, pw, ph, 18, '#05070a');
var sx = pw / 1920, sy = ph / 720;
o.arc(420 * sx, py + 360 * sy, 300 * sx, 322 * sx, -168, -12, '#39424f');
o.arc(1340 * sx, py + 360 * sy, 300 * sx, 322 * sx, 12, 168, '#39424f');
couleurs.previewSegments({ mode: 'preset', palette: 'sunset' }).forEach(function (s) {
    o.line(s.x1 * sx, py + s.y1 * sy, s.x2 * sx, py + s.y2 * sy, 27 * sx, s.c);
});
o.text('330', 560 * sx, py + 120 * sy, 30, '#aeb9c8', { align: 'center' });
o.text('8', 1330 * sx, py + 120 * sy, 30, '#aeb9c8', { align: 'center' });
o.text('0 km/h', 430 * sx, py + 390 * sy, 54, '#f2f5f9', { align: 'center', font: 'bold' });
o.text('Sunset', pw / 2, py + ph - 18, 32, '#f2f5f9', { align: 'center', font: 'bold' });
list = list.concat(o.list);
fs.writeFileSync(path.join(root, 'previews', 'nouveautes-0.8.1.svg'),
                 draw.toSvg(list, screens.W, 860));
console.log('nouveautes 0.8.1 apercu : ' + list.length + ' operations');
