'use strict';
/**
 * fxarc.js - bande ARCANA en shader (layer effect), pleine
 * resolution native du panel, ZERO memoire pixel service.
 *
 * Pourquoi : un layer image coute iw*ih*8 octets du plafond pixel
 * partage de 16 Mo (carte + autres apps autostart) ; les tuiles
 * pleine resolution etaient refusees en voiture le 2026-12-25
 * (« the service's pixel memory is full », tuiles 0/2) et la
 * demi-resolution 0.4.3 degrade la bande. Un layer effect est
 * dessine par le GPU du service a la resolution du panel, sans
 * image : aucun compromis de qualite, aucun octet du plafond.
 * Meme geometrie, meme degrade OKLab (LUT 16 echantillons), meme
 * alpha bande/halo et meme protection des chiffres que le rendu
 * CPU de couleurs.js. Repli image pleine resolution decoupee cote
 * overlay si le service refuse l'effet (0.4.5). Precision highp si
 * le GPU la propose, rejet radial precoce avant la boucle segments :
 * la plupart des pixels des deux boites ne coutent qu'une distance.
 */
var couleurs = require('./couleurs');

/* Boites des deux effets : larges, le shader discard hors bande.
 * La taille d'un layer effect ne coute pas de memoire pixel. */
var FX_BOXES = [{ x: 0, y: 0, w: 780, h: 720 },
                { x: 980, y: 0, w: 940, h: 720 }];
var NPTS = 37;   /* polyligne arceau echantillonnee (Catmull-Rom) */
var NZONES = 12; /* zones chiffres par cote (gauche 12, droite 9) */
var NLUT = 16;

var BAND_FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 v_uv;',
    'uniform vec4 u_box;',
    'uniform vec2 u_center;',
    'uniform vec2 u_rad;', /* rayons min/max de la polyligne */
    'uniform vec2 u_pts[' + NPTS + '];',
    'uniform float u_prog[' + NPTS + '];',
    'uniform vec3 u_lut[' + NLUT + '];',
    'uniform vec4 u_zones[' + NZONES + '];',
    'uniform vec4 u_param;', /* epaisseur, halo, intensite, protection */
    'uniform vec3 u_cal;',   /* decalage X, Y, echelle */
    'float smooth01(float a, float b, float x) {',
    '  float t = clamp((x - a) / (b - a), 0.0, 1.0);',
    '  return t * t * (3.0 - 2.0 * t);',
    '}',
    'vec3 lut(float p) {',
    '  float x = clamp(p, 0.0, 1.0) * ' + (NLUT - 1) + '.0;',
    '  vec3 c = u_lut[0];',
    '  for (int i = 0; i < ' + (NLUT - 1) + '; i++) {',
    '    float f = clamp(x - float(i), 0.0, 1.0);',
    '    c = mix(c, u_lut[i + 1], f);',
    '  }',
    '  return c;',
    '}',
    'void main() {',
    '  vec2 p = u_box.xy + v_uv * u_box.zw;',
    /* calibration inverse : on evalue la geometrie d origine */
    '  vec2 q = (p - u_cal.xy - vec2(960.0, 360.0)) / u_cal.z',
    '           + vec2(960.0, 360.0);',
    '  float th = u_param.x / u_cal.z;',
    '  float reach = (u_param.x + u_param.y) / u_cal.z;',
    /* rejet radial : hors anneau, aucun segment a tester */
    '  float rc = length(q - u_center);',
    '  if (rc < u_rad.x - reach - 2.0 || rc > u_rad.y + reach + 2.0)',
    '    discard;',
    '  float best = 1e9; float prog = 0.0; float side = 0.0;',
    '  for (int i = 0; i < ' + (NPTS - 1) + '; i++) {',
    '    vec2 a = u_pts[i]; vec2 b = u_pts[i + 1];',
    '    vec2 d = b - a;',
    '    float l2 = max(dot(d, d), 0.001);',
    '    float u = dot(q - a, d) / l2;',
    '    float t = clamp(u, 0.0, 1.0);',
    '    float dist = length(q - a - t * d);',
    '    if (dist < best) {',
    '      best = dist;',
    '      prog = mix(u_prog[i], u_prog[i + 1], t);',
    '      float inward = sign(d.x * (u_center.y - a.y)',
    '                          - d.y * (u_center.x - a.x));',
    '      bool beyond = (i == 0 && u < 0.0) || (i == ' + (NPTS - 2) +
    ' && u > 1.0);',
    '      side = beyond ? 0.0',
    '        : (sign(d.x * (q.y - a.y) - d.y * (q.x - a.x)) == inward',
    '           ? 1.0 : -1.0);',
    '    }',
    '  }',
    '  if (side == 0.0 || best > reach) discard;',
    '  float dd = best * side; float a;',
    '  if (dd < 0.0) a = 1.0 - smooth01(0.0, 3.0 / u_cal.z, -dd);',
    '  else if (dd < th) a = 1.0 - 0.55 * smooth01(0.0, th, dd);',
    '  else a = 0.45 * (1.0 - smooth01(th, reach, dd));',
    '  a *= smooth01(0.0, 0.03, prog) * (1.0 - smooth01(0.97, 1.0, prog))',
    '       * u_param.z;',
    /* protection chiffres d origine : meme attenuation que CPU */
    '  for (int i = 0; i < ' + NZONES + '; i++) {',
    '    vec4 z = u_zones[i];',
    '    if (z.z < 0.5) continue;',
    '    float r = length((q - z.xy) / z.zw);',
    '    a *= 1.0 - u_param.w * (1.0 - smooth01(0.9, 1.4, r));',
    '  }',
    '  if (a <= 0.003) discard;',
    '  gl_FragColor = vec4(lut(prog), clamp(a, 0.0, 1.0));',
    '}'
].join('\n');

function sampledArc(arc) {
    var pts = couleurs.catmullRom(arc.points, 2); /* 37 points */
    var lens = [], total = 0, i;
    for (i = 1; i < pts.length; i++) {
        var d = Math.hypot(pts[i][0] - pts[i - 1][0],
                           pts[i][1] - pts[i - 1][1]);
        lens.push(d); total += d;
    }
    var prog = [0], run = 0;
    for (i = 0; i < lens.length; i++) {
        run += lens[i]; prog.push(run / total);
    }
    return { pts: pts, prog: prog };
}
var ARCS_SAMPLED = couleurs.ARCS.map(sampledArc);
var ZONES = [couleurs.KEEP_CLEAR.filter(function (z) { return z[0] < 960; }),
             couleurs.KEEP_CLEAR.filter(function (z) { return z[0] >= 960; })];

function layerOpts() {
    return FX_BOXES.map(function (b, i) {
        return { target: 'panel', kind: 'effect', x: b.x, y: b.y,
                 w: b.w, h: b.h, klass: 'content', z: 10 + i, fs: BAND_FS };
    });
}
/* Uniforms statiques (geometrie) par cote, envoyes une fois. */
function geometryUniforms(side) {
    var arc = ARCS_SAMPLED[side], pts = [], i;
    for (i = 0; i < NPTS; i++) {
        var p = arc.pts[Math.min(i, arc.pts.length - 1)];
        pts.push(Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10);
    }
    var zones = [];
    for (i = 0; i < NZONES; i++) {
        var z = ZONES[side][i] || [0, 0, 0, 0];
        zones.push(z[0], z[1], z[2], z[3]);
    }
    var b = FX_BOXES[side];
    var ctr = couleurs.ARCS[side].center, rMin = 1e9, rMax = 0;
    arc.pts.forEach(function (pt) {
        var r = Math.hypot(pt[0] - ctr[0], pt[1] - ctr[1]);
        if (r < rMin) rMin = r;
        if (r > rMax) rMax = r;
    });
    return [['u_box', [b.x, b.y, b.w, b.h]],
            ['u_center', ctr.slice()],
            ['u_rad', [Math.floor(rMin), Math.ceil(rMax)]],
            ['u_pts', pts],
            ['u_prog', arc.prog.map(function (v) {
                return Math.round(v * 10000) / 10000;
            })],
            ['u_zones', zones]];
}
/* Uniforms dynamiques (palette + calibration) par cote. */
function colourUniforms(settings) {
    var cal = couleurs.normalize(settings);
    var lut = couleurs.makeLUT(couleurs.stopsFor(cal)), flat = [];
    for (var i = 0; i < NLUT; i++) {
        var c = lut[Math.round(i / (NLUT - 1) * 255)];
        flat.push(Math.round(c[0] / 255 * 1000) / 1000,
                  Math.round(c[1] / 255 * 1000) / 1000,
                  Math.round(c[2] / 255 * 1000) / 1000);
    }
    return [['u_lut', flat],
            ['u_param', [cal.thickness, cal.halo, cal.intensity, cal.protect]],
            ['u_cal', [cal.offsetX, cal.offsetY, cal.scale]]];
}
module.exports = {
    BAND_FS: BAND_FS, FX_BOXES: FX_BOXES, NPTS: NPTS, NZONES: NZONES,
    NLUT: NLUT, layerOpts: layerOpts,
    geometryUniforms: geometryUniforms, colourUniforms: colourUniforms,
    ARCS_SAMPLED: ARCS_SAMPLED, ZONES: ZONES
};
