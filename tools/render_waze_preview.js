'use strict';
/* Apercu Waze ID8 Road avant/apres 0.2.1 : carte type Waze dessinee dans
 * le rectangle host exact, instruments codes reels par-dessus (meme rejeu
 * Canvas kit que la voiture). Avant : 1120x524 a (400,78), bords verticaux
 * visibles. Apres : MAP_RECT 1632x720 a (144,0), derriere les bandes
 * opaques, decoupee en hexagone jusqu'aux pointes des chevrons.
 * Usage : node tools/render_waze_preview.js */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = path.join(root, 'apps', 'f40_widgets');
var draw = require(path.join(app, 'draw'));
var presets = require(path.join(app, 'presets'));
var id8 = require(path.join(app, 'id8'));
var Canvas = require(path.join(root, 'kit', 'runtime', 'canvas')).Canvas;

function mapOps(r) {
    var o = draw.ops();
    o.rect(0, 0, 1920, 720, '#02040a');
    o.rect(r.x, r.y, r.w, r.h, '#1a2436');
    /* parcs / zones */
    o.poly([[r.x + r.w * 0.06, r.y + r.h * 0.55], [r.x + r.w * 0.30, r.y + r.h * 0.48],
            [r.x + r.w * 0.34, r.y + r.h * 0.86], [r.x + r.w * 0.10, r.y + r.h * 0.95]], '#1d3325');
    o.poly([[r.x + r.w * 0.68, r.y + r.h * 0.05], [r.x + r.w * 0.97, r.y + r.h * 0.10],
            [r.x + r.w * 0.94, r.y + r.h * 0.38], [r.x + r.w * 0.72, r.y + r.h * 0.30]], '#1d3325');
    /* rues secondaires */
    var road = '#3d4a63', road2 = '#54637f';
    var lines = [
        [0.00, 0.30, 1.00, 0.22], [0.00, 0.62, 1.00, 0.70], [0.00, 0.85, 1.00, 0.80],
        [0.18, 0.00, 0.26, 1.00], [0.38, 0.00, 0.34, 1.00], [0.64, 0.00, 0.70, 1.00],
        [0.84, 0.00, 0.78, 1.00], [0.00, 0.08, 0.55, 0.45], [0.45, 1.00, 1.00, 0.45]
    ];
    lines.forEach(function (L, i) {
        o.line(r.x + L[0] * r.w, r.y + L[1] * r.h, r.x + L[2] * r.w, r.y + L[3] * r.h,
               i % 3 ? 10 : 16, i % 3 ? road : road2);
    });
    /* itineraire Waze vers le haut, fleche au centre (safe area) */
    var cx = 960, cy = r.y + r.h * 0.72;
    var route = [[cx - 180, r.y + r.h + 10], [cx - 90, cy + 90], [cx, cy],
                 [cx + 30, r.y + r.h * 0.38], [cx + 140, r.y + r.h * 0.16],
                 [cx + 260, r.y - 10]];
    for (var i = 0; i + 1 < route.length; i++) {
        o.line(route[i][0], route[i][1], route[i + 1][0], route[i + 1][1], 26, '#7b61ff');
        o.line(route[i][0], route[i][1], route[i + 1][0], route[i + 1][1], 16, '#33ccff');
    }
    o.circle(cx, cy, 30, '#ffffff');
    o.poly([[cx, cy - 34], [cx - 20, cy + 22], [cx, cy + 10], [cx + 20, cy + 22]], '#1a73e8');
    o.text('A41', r.x + r.w * 0.70, r.y + r.h * 0.20, 30, '#cfe3ff', { font: 'bold' });
    o.text('Annecy', r.x + r.w * 0.76, r.y + r.h * 0.58, 30, '#9fb4d8');
    return o.list;
}
function scene() {
    var d = new Date();
    d.setHours(10, 0, 0, 0);
    return {
        demo: false, now: d.getTime(), speedKmh: 0, rpm: 900,
        mode: 'COMFORT', fuel: 0.55, fuelLitres: 23, oil: 0.0, oilC: 28,
        coolantC: 41, rangeKm: 295, tempC: 41,
        neutral: true, street: 'Allée Christian de Duve',
        signs: [{ kind: 'limit', value: 50, distM: null }],
        assist: { cruise: 'CC', limiter: null, active: true, setSpeed: 50 },
        media: { title: 'Titre de la chanson', artist: 'Chanteur', source: 'demo' },
        light: null, lane: null, gap: null, shift: null, ages: {}
    };
}
var rects = {
    avant: { x: 144, y: 70, w: 1632, h: 546 },
    apres: id8.MAP_RECT,
    repli: null
};
function fallbackOps() {
    var o = draw.ops();
    o.rect(0, 0, 1920, 720, '#02040a');
    o.rect(288, 86, 1344, 500, '#14233c');
    o.line(288, 430, 1632, 300, 14, '#38557e');
    o.line(620, 586, 980, 86, 11, '#38557e');
    o.line(1250, 586, 1080, 86, 11, '#38557e');
    o.line(288, 220, 1632, 470, 8, '#2b456b');
    o.line(960, 586, 960, 180, 9, '#12809b');
    return o.list;
}
Object.keys(rects).forEach(function (name) {
    var list = (rects[name] ? mapOps(rects[name]) : fallbackOps()).concat(draw.overlayOps(scene(), presets.byId('id8_road')));
    var cv = new Canvas(1920, 720);
    draw.replayKit(cv, list, 0, 0);
    var file = path.join(root, 'previews', 'id8_road_waze_' + name + '.png');
    fs.writeFileSync(file, cv.png(4));
    if (name === 'apres') {
        fs.writeFileSync(path.join(root, 'previews', 'id8_road_waze_apercu.png'), cv.png(4));
    }
    console.log(name + ' : rect ' + JSON.stringify(rects[name]) + ' -> ' + file);
});
