'use strict';
/* Apercu mode Couleurs : ecran central palettes + apercu arceaux.
 * Rendu d'exemple simule, aucune photo. Usage :
 * node tools/render_couleurs_preview.js */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var draw = require(path.join(root, 'apps', 'f40_widgets', 'draw'));
var screens = require(path.join(root, 'apps', 'f40_widgets', 'screens'));
var list = screens.couleursOps({
    colour: { palette: 'sunset', thickness: 22, halo: 26, intensity: 0.85,
              offsetX: 0, offsetY: 0, scale: 1 },
    focus: 0, active: true, moving: false, message: ''
});
fs.writeFileSync(path.join(root, 'previews', 'nouveautes-0.8.0.svg'),
                 draw.toSvg(list, screens.W, screens.H));
console.log('nouveautes 0.8.0 apercu : ' + list.length + ' operations');
