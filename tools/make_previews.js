'use strict';
/* Genere l'apercu SVG de chaque preset + planche contact + galerie/diagnostic.
 * Usage : node tools/make_previews.js */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = path.join(root, 'apps', 'f40_widgets');
var core = require(path.join(app, 'core'));
var draw = require(path.join(app, 'draw'));
var presets = require(path.join(app, 'presets'));
var screens = require(path.join(app, 'screens'));

var out = path.join(root, 'previews');
if (!fs.existsSync(out)) fs.mkdirSync(out);
var demo = core.demoModel(6000);
var cards = [];
presets.PRESETS.forEach(function (p) {
    var o = draw.ops();
    draw.clusterPreview(o, 0, 0, 960, 360, p, demo);
    o.text(p.name, 24, 396, 30, '#f2f5f9', { font: 'bold' });
    o.text(p.desc, 24, 428, 22, '#9fb0c3');
    fs.writeFileSync(path.join(out, p.id + '.svg'), draw.toSvg(o.list, 960, 448, '#0b0f16'));
    cards.push('<figure><img src="' + p.id + '.svg" alt="' + p.name + '"><figcaption>' +
               p.name + '</figcaption></figure>');
});
var items = screens.galleryList([]);
for (var page = 0; page < screens.pageCount(items); page++) {
    var g = screens.galleryOps({ items: items, page: page, selectedId: 'b_complet',
        activeId: 'b_complet', favourites: [], moving: false, message: '', demoOn: false }, demo);
    fs.writeFileSync(path.join(out, 'galerie-page' + (page + 1) + '.svg'),
                     draw.toSvg(g, screens.W, screens.H, '#0b0f16'));
}
var st = core.createState({});
st.feed('speed', { speedVehicleCentreOfGravity: 0 }, 1000);
var d = screens.diagOps({ version: 'v0.1.0', presetName: 'B complet',
    model: st.model(1000, {}), diag: st.diag(1000),
    overlay: { ready: false, shown: false, targets: null, backend: null, connects: 0,
               lastFrameAgeMs: null, lastError: 'exemple hors voiture' },
    waze: 'exemple', settingsLine: 'show=on preset=b_complet' });
fs.writeFileSync(path.join(out, 'diagnostic.svg'), draw.toSvg(d, screens.W, screens.H, '#0b0f16'));
fs.writeFileSync(path.join(out, 'index.html'),
    '<!doctype html><meta charset="utf-8"><title>F40 Widgets — apercu des designs</title>' +
    '<style>body{background:#0b0f16;color:#f2f5f9;font-family:sans-serif}' +
    'figure{display:inline-block;margin:10px}img{width:470px;border-radius:12px}</style>' +
    '<h1>F40 Widgets — ' + presets.PRESETS.length + ' designs (apercu, donnees demo)</h1>' +
    cards.join('\n'));
console.log('previews : ' + presets.PRESETS.length + ' presets + galerie + diagnostic dans previews/');
