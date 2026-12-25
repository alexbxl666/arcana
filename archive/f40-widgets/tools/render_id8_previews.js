'use strict';
/* Captures ID8 Road 1920x720 rendues avec le vrai Canvas du kit (meme
 * rejeu que dans la voiture), carte schematique v10 en fond a la place de
 * Waze. Scenes ville/autoroute identiques a la maquette v10 validee.
 * Usage : node tools/render_id8_previews.js */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = path.join(root, 'apps', 'f40_widgets');
var draw = require(path.join(app, 'draw'));
var presets = require(path.join(app, 'presets'));
var Canvas = require(path.join(root, 'kit', 'runtime', 'canvas')).Canvas;

var FRAME = [[297, 70], [1680, 70], [1765.5, 290.5], [1597.5, 616], [354, 616], [178.5, 280]];
function mapOps() {
    var o = draw.ops();
    o.rect(0, 0, 1920, 720, '#02040a');
    /* fond carte clippe au cadre hexagonal, decompose en triangles */
    for (var i = 1; i + 1 < FRAME.length; i++) {
        o.poly([FRAME[0], FRAME[i], FRAME[i + 1]], '#08142a');
    }
    var grid = '#8fb4d68c';
    o.line(640, 70, 650, 630, 3, grid);
    o.line(1230, 70, 1240, 630, 3, grid);
    o.line(300, 190, 1650, 200, 3, grid);
    o.line(300, 520, 1650, 530, 3, grid);
    o.line(945, 70, 945, 630, 7, '#d6ecff');
    o.poly([[945, 469], [927, 507], [963, 507]], '#ec2b3a');
    return o.list;
}
function scene(speed, rpm, rangeKm, limit, street) {
    var d = new Date();
    d.setHours(10, 0, 0, 0);
    return {
        demo: false, now: d.getTime(), speedKmh: speed, rpm: rpm,
        mode: 'COMFORT', fuel: 0.62, oil: 0.75, rangeKm: rangeKm, tempC: 6.0,
        neutral: true, street: street,
        signs: [{ kind: 'limit', value: limit, distM: null }],
        light: null, lane: null, gap: null, shift: null, ages: {}
    };
}
var scenes = {
    ville: scene(87, 4000, 625, 60, 'Allée Christian de Duve'),
    autoroute: scene(130, 2800, 582, 130, 'A41 Annecy')
};
Object.keys(scenes).forEach(function (name) {
    var list = mapOps().concat(draw.overlayOps(scenes[name], presets.byId('id8_road')));
    var cv = new Canvas(1920, 720);
    draw.replayKit(cv, list, 0, 0);
    fs.writeFileSync(path.join(root, 'previews', 'id8_road_' + name + '.png'), cv.png(4));
    fs.writeFileSync(path.join(root, 'previews', 'id8_road_' + name + '.svg'),
                     draw.toSvg(list, 1920, 720, '#02040a'));
    console.log(name + ' : ' + list.length + ' operations');
});
