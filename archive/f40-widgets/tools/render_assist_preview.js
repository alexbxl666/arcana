'use strict';
/* Exemple Alex 23h25 : vrais pictogrammes BMW LIM/regulateur,
 * blanc perle dominant, vert sauge seulement en accent actif
 * (trop de vert piquant avant). Road haut, M bas, zoom x4. */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = path.join(root, 'apps', 'f40_widgets');
var draw = require(path.join(app, 'draw'));
var presets = require(path.join(app, 'presets'));
var id8 = require(path.join(app, 'id8'));
var Canvas = require(path.join(root, 'kit', 'runtime', 'canvas')).Canvas;
function mapOps() {
    var o = draw.ops();
    o.rect(0, 0, 1920, 720, '#02040a');
    o.rect(288, 86, 1344, 530, '#14243e');
    o.line(760, 86, 800, 616, 5, '#46586e');
    o.line(1180, 86, 1260, 616, 5, '#46586e');
    o.line(288, 300, 1632, 270, 5, '#46586e');
    o.line(288, 520, 1632, 480, 5, '#46586e');
    o.line(960, 616, 960, 180, 13, '#63c7ee');
    o.poly([[960, 360], [938, 402], [982, 402]], '#ffffff');
    o.text('(carte Waze simulee)', 1010, 545, 20, '#7e90a8');
    o.text('12:34', 250, 685, 30, '#c7d2e0');
    o.text('+8,5 C', 430, 685, 30, '#c7d2e0');
    o.text('zone native BMW (simulee)', 960, 690, 18, '#5a6b80', { align: 'center' });
    return o.list;
}
var model = {
    demo: false, now: Date.now(), speedKmh: 54, rpm: 2100,
    mode: 'COMFORT', fuel: 0.55, oil: 0.4, rangeKm: 486,
    signs: [{ kind: 'limit', value: 90, distM: null }],
    assist: { cruise: null, limiter: 'active', active: true, setSpeed: 90 },
    laneAssist: { state: 'active', handsOn: false, source: 'lateral' },
    checkControl: { open: false, ids: [] },
    light: null, lane: null, gap: null, shift: null, media: null, ages: {}
};
var cv = new Canvas(1920, 1440);
draw.replayKit(cv, mapOps().concat(draw.overlayOps(model, presets.byId('id8_road'), undefined, 0)), 0, 0);
draw.replayKit(cv, mapOps().concat(draw.overlayOps(model, Object.assign({}, presets.byId('id8_road'), { id: 'id8_m', variant: 'm' }), undefined, 0)), 0, 720);
var o = draw.ops();
o.text('ID8 Road', 960, 34, 22, '#8f9db2', { align: 'center', spacing: 2 });
o.text('ID8 M', 960, 754, 22, '#8f9db2', { align: 'center', spacing: 2 });
draw.replayKit(cv, o.list, 0, 0);
fs.writeFileSync(path.join(root, 'previews', 'assist_lane_lim.png'), cv.png(4));
console.log('previews/assist_lane_lim.png');

/* Zoom x4 : LIM actif, regulateur actif, LIM standby. */
var zoom = new Canvas(1500, 760);
var zo = draw.ops();
zo.rect(0, 0, 1500, 760, '#0a141f');
zo.text('Zoom x4 - pictogrammes BMW premium sobres', 36, 48, 26, '#8f9db2');
zo.text('LIM actif', 36, 112, 22, '#c7d2e0');
zo.text('Regulateur actif', 36, 332, 22, '#c7d2e0');
zo.text('LIM standby', 36, 552, 22, '#c7d2e0');
draw.replayKit(zoom, zo.list, 0, 0);
function zoomRow(assist, dy) {
    var oo = draw.ops();
    var m = { assist: assist, laneAssist: { state: assist.active ? 'active' : 'standby', handsOn: false } };
    id8.assistOps(oo, m, 'road');
    id8.laneAssistOps(oo, m, 'road');
    var scaled = oo.list.map(function (op) {
        var q = JSON.parse(JSON.stringify(op));
        ['x','x1','x2'].forEach(function(k){ if(q[k]!==undefined) q[k]=(q[k]-380)*4+90; });
        ['y','y1','y2'].forEach(function(k){ if(q[k]!==undefined) q[k]=(q[k]-240)*4; });
        ['w','h','r','r0','r1','lw','size'].forEach(function(k){ if(q[k]!==undefined) q[k]*=4; });
        if (q.pts) q.pts=q.pts.map(function(pt){return [(pt[0]-380)*4+90,(pt[1]-240)*4];});
        return q;
    }).filter(function(op){ return !(op.k==='poly' && op.pts[0][1]>300); });
    draw.replayKit(zoom, scaled, 0, dy);
}
zoomRow({ cruise: null, limiter: 'active', active: true, setSpeed: 90 }, 190);
zoomRow({ cruise: 'CC', limiter: null, active: true, setSpeed: 90 }, 410);
zoomRow({ cruise: null, limiter: 'standby', active: false, setSpeed: 90 }, 630);
fs.writeFileSync(path.join(root, 'previews', 'assist_lane_lim_zoom.png'), zoom.png(4));
console.log('previews/assist_lane_lim_zoom.png');

/* Sequence petit compteur (correction Alex 23h32) : BMW ne montre
 * pas l'ecart. Le petit compteur montre la vitesse CIBLE elle-meme,
 * qui monte ou baisse, agrandie pendant le reglage a gauche. */
var seq = new Canvas(1500, 1040);
var so = draw.ops();
so.rect(0, 0, 1500, 1040, '#0a141f');
so.text('Petit compteur = vitesse cible qui monte ou baisse', 36, 48, 26, '#8f9db2');
var seqRows = [
    ['Cible 90 - affichage permanent', { cruise: null, limiter: 'active', active: true, setSpeed: 90 }, false],
    ['On monte : la cible devient 91', { cruise: null, limiter: 'active', active: true, setSpeed: 91 }, true],
    ['On monte encore : la cible devient 100', { cruise: null, limiter: 'active', active: true, setSpeed: 100 }, true],
    ['On baisse : la cible devient 99', { cruise: 'CC', limiter: null, active: true, setSpeed: 99 }, true],
    ['On baisse encore : la cible revient a 90', { cruise: 'CC', limiter: null, active: true, setSpeed: 90 }, true]
];
seqRows.forEach(function (row, i) {
    so.text(row[0], 36, 112 + i * 176, 22, '#c7d2e0');
});
draw.replayKit(seq, so.list, 0, 0);
function seqRow(assist, adjusting, dy) {
    var oo = draw.ops();
    var m = { assist: assist, assistAdjust: adjusting ? { target: assist.setSpeed } : null,
              laneAssist: { state: 'active', handsOn: false } };
    id8.assistOps(oo, m, 'road');
    id8.laneAssistOps(oo, m, 'road');
    var scaled = oo.list.map(function (op) {
        var q = JSON.parse(JSON.stringify(op));
        ['x','x1','x2'].forEach(function(k){ if(q[k]!==undefined) q[k]=(q[k]-380)*3+90; });
        ['y','y1','y2'].forEach(function(k){ if(q[k]!==undefined) q[k]=(q[k]-240)*3; });
        ['w','h','r','r0','r1','lw','size'].forEach(function(k){ if(q[k]!==undefined) q[k]*=3; });
        if (q.pts) q.pts=q.pts.map(function(pt){return [(pt[0]-380)*3+90,(pt[1]-240)*3];});
        return q;
    }).filter(function(op){ return !(op.k==='poly' && op.pts[0][1]>220); });
    draw.replayKit(seq, scaled, 0, dy);
}
seqRows.forEach(function (row, i) { seqRow(row[1], row[2], 202 + i * 176); });
fs.writeFileSync(path.join(root, 'previews', 'assist_setspeed_adjust.png'), seq.png(4));
console.log('previews/assist_setspeed_adjust.png');

/* Plein compteur annote : ou s'affiche la cible. Vitesse actuelle
 * 87 en grand a gauche, cible LIM 100 agrandie juste au-dessus
 * pendant le reglage, repere au niveau 100 dans la bande gauche.
 * Meme emplacement pour le regulateur. */
var full = new Canvas(1920, 1080);
var fo = draw.ops();
fo.rect(0, 0, 1920, 1080, '#05080d');
fo.text("PLEIN COMPTEUR - OU S'AFFICHE LA VITESSE CIBLE", 960, 44, 30, '#e9eef3',
        { align: 'center', font: 'bold', spacing: 1 });
fo.text('A gauche : vitesse actuelle en grand, cible juste au-dessus pendant le reglage',
        960, 78, 22, '#8f9db2', { align: 'center' });
draw.replayKit(full, fo.list, 0, 0);
var fullModel = {
    demo: false, now: Date.now(), speedKmh: 87, rpm: 2400,
    mode: 'COMFORT', fuel: 0.55, oil: 0.4, rangeKm: 486,
    signs: [],
    assist: { cruise: null, limiter: 'active', active: true, setSpeed: 100 },
    assistAdjust: { target: 100 },
    laneAssist: { state: 'active', handsOn: false, source: 'lateral' },
    checkControl: { open: false, ids: [] },
    light: null, lane: null, gap: null, shift: null, media: null, ages: {}
};
draw.replayKit(full, mapOps().concat(
    draw.overlayOps(fullModel, presets.byId('id8_road'), undefined, 0)), 0, 105);
var ao = draw.ops();
function callout(num, x, y, w, title, body, tx, ty) {
    ao.rrect(x, y, w, 82, 14, '#0b1524e8');
    ao.srrect(x, y, w, 82, 14, 2, '#6db35f');
    ao.circle(x + 34, y + 41, 21, '#6db35f');
    ao.text(num, x + 34, y + 50, 26, '#07120a', { align: 'center', font: 'bold' });
    ao.text(title, x + 68, y + 34, 24, '#ffffff', { font: 'bold' });
    ao.text(body, x + 68, y + 63, 20, '#c7d2e0');
    ao.line(x + 20, y + 82, tx, ty, 3, '#6db35f');
    ao.circle(tx, ty, 7, '#6db35f');
}
/* Cible locale (450..504, 240) + offset plein compteur y105. */
callout('1', 650, 150, 560, 'PETIT COMPTEUR CIBLE : 100',
        'agrandi pendant le reglage, a gauche', 512, 345);
/* Vitesse actuelle locale grand digital autour de (470, 320). */
callout('2', 650, 455, 560, 'VITESSE ACTUELLE : 87',
        'elle reste en grand, juste en dessous', 520, 430);
/* Repere cible locale dans la bande gauche, niveau 100. */
callout('3', 330, 690, 560, 'REPERE DANS LA BANDE GAUCHE',
        'au niveau exact de la cible 100', 198, 497);
ao.rrect(1010, 900, 820, 132, 16, '#0b1524');
ao.text('CE QUE TU VOIS EN REGLANT', 1042, 940, 24, '#ffffff', { font: 'bold' });
ao.text('La cible change : 90, puis 91, puis 100.', 1042, 975, 22, '#c7d2e0');
ao.text('En baissant : 100, puis 99, puis 90.', 1042, 1007, 22, '#c7d2e0');
ao.text('Meme emplacement LIM et regulateur.', 90, 940, 24, '#ffffff', { font: 'bold' });
ao.text('Apres le reglage, la cible revient', 90, 975, 22, '#c7d2e0');
ao.text('en petit au meme endroit.', 90, 1007, 22, '#c7d2e0');
draw.replayKit(full, ao.list, 0, 0);
fs.writeFileSync(path.join(root, 'previews', 'assist_cible_plein_compteur_annote.png'), full.png(4));
console.log('previews/assist_cible_plein_compteur_annote.png');
