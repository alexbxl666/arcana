'use strict';
/**
 * overlay.js - boucle d'affichage compteur, fail-safe.
 *
 * - Masque effect + tuiles image ciblees pleine resolution, cible
 *   'panel', classe 'overlay' SOUS les voyants, jamais 'exclusive',
 *   jamais 'contend'.
 * - Rien a montrer, donnee perimee, erreur de dessin, watchdog : tout
 *   est cache immediatement.
 * - Redessin seulement si la signature visible change, envoi des seuls
 *   blocs modifies par tuile (budget upload partage).
 */
var draw = require('./draw');
var id8 = require('./id8');
var ClusterClient = require('./cluster_client').ClusterClient;

/* 0.3.3, refonte apres photo voiture 0.3.2 (qualite effondree en
 * demi-resolution, image figee, natif visible au centre) :
 * - un layer EFFECT plein panel, shader opaque hors hexagone et dans
 *   la bande haute native, transparent dans la fenetre carte : zero
 *   memoire pixel, masque le compteur natif sans couvrir les voyants
 *   (dessines par le KOMBI au-dessus de la classe overlay) ;
 * - tuiles image CIBLEES pleine resolution (iw=w, ih=h, nearest) sur
 *   les instruments, digitaux, signes et barre basse seulement :
 *   somme iw*ih*8 = ~6,6 Mo, sous le plafond partage 16 Mo avec marge
 *   (plein panel 11 Mo refuse en 0.2.8, bandes 8,1 Mo encore pleines
 *   en 0.3.0 avec carte/HUD/autres apps). */
var MASK_FS = [
    'precision mediump float;',
    'varying vec2 v_uv;',
    'void main() {',
    '  vec2 p = vec2(v_uv.x * 1920.0, v_uv.y * 720.0);',
    '  float xl = p.y < 280.0 ? 297.0 - (p.y - 70.0) * 0.5643',
    '                         : 178.5 + (p.y - 280.0) * 0.5223;',
    '  float xr = p.y < 280.0 ? 1623.0 + (p.y - 70.0) * 0.5643',
    '                         : 1741.5 - (p.y - 280.0) * 0.5223;',
    '  bool contour = (abs(p.y - 70.0) < 3.0 && p.x > 238.0 && p.x < 1682.0)',
    '      || (abs(p.y - 616.0) < 3.0 && p.x > 378.0 && p.x < 1542.0)',
    '      || (p.y >= 70.0 && p.y <= 616.0 &&',
    '          (abs(p.x - xl) < 4.0 || abs(p.x - xr) < 4.0));',
    '  if (contour) { gl_FragColor = vec4(0.39, 0.70, 0.96, 1.0); return; }',
    '  bool window_ = p.y >= 118.0 && p.y <= 616.0 && p.x >= xl && p.x <= xr;',
    '  if (window_) discard;',
    '  gl_FragColor = vec4(0.008, 0.016, 0.039, 1.0);',
    '}'
].join('\n');
var TILES = [
    { x: 0,    y: 64,  w: 448, h: 656 },   /* instrument gauche + bas gauche */
    { x: 1472, y: 64,  w: 448, h: 656 },   /* instrument droit + bas droit */
    { x: 448,  y: 208, w: 176, h: 208 },   /* digital vitesse + masque natif */
    { x: 1296, y: 208, w: 176, h: 208 },   /* digital regime + masque natif */
    { x: 576,  y: 544, w: 768, h: 176 },   /* SHIFT/distance + barre basse */
    { x: 768,  y: 96,  w: 512, h: 128 }    /* panneaux / feu / demo */
];
var TILE_SCALE = 1;
var TICK_MS = 160;          // ~6/s max, seulement si la signature change
var WATCHDOG_MS = 2000;     // pas de tick frais depuis 2 s -> cache

function loadCanvas() {
    try { return require('./kit/canvas').Canvas; } catch (e) { return null; }
}

/* Rectangle englobant des pixels differents entre deux buffers RGBA. */
function diffRect(a, b, w, h) {
    if (!a || a.length !== b.length) return { x: 0, y: 0, w: w, h: h };
    var x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) {
        var row = y * w * 4;
        for (var x = 0; x < w; x++) {
            var i = row + x * 4;
            if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) {
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
            }
        }
    }
    if (x1 < 0) return null;
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function extractRect(buf, w, r) {
    var out = Buffer.alloc(r.w * r.h * 4);
    for (var y = 0; y < r.h; y++) {
        var src = ((r.y + y) * w + r.x) * 4;
        buf.copy(out, y * r.w * 4, src, src + r.w * 4);
    }
    return out;
}

/* Rectangles modifies par blocs 32x16 dans une tuile : le diff global
 * englobant envoyait presque tout le panel a chaque changement de
 * vitesse/regime (photo 0.3.2 : upload sature, image figee). Ici seuls
 * les blocs reellement differents partent, fusionnes par ligne. */
function tileDiffRects(a, b, w, t) {
    if (!a) return [{ x: 0, y: 0, w: t.w, h: t.h }];
    var rects = [], BW = 32, BH = 16;
    for (var by = 0; by < t.h; by += BH) {
        var bh = Math.min(BH, t.h - by), run = -1;
        for (var bx = 0; bx <= t.w; bx += BW) {
            var changed = false;
            if (bx < t.w) {
                var bw = Math.min(BW, t.w - bx);
                outer: for (var y = 0; y < bh; y++) {
                    var row = ((t.y + by + y) * w + t.x + bx) * 4;
                    for (var x = 0; x < bw * 4; x++) {
                        if (a[row + x] !== b[row + x]) { changed = true; break outer; }
                    }
                }
            }
            if (changed && run < 0) run = bx;
            if (!changed && run >= 0) {
                rects.push({ x: run, y: by, w: bx - run, h: bh });
                run = -1;
            }
        }
    }
    return rects;
}

/* Demi-resolution : conserve pour compatibilite tests, plus utilise. */
function downsample2(buf, w, h) {
    var ow = Math.floor(w / 2), oh = Math.floor(h / 2);
    var out = Buffer.alloc(ow * oh * 4);
    for (var y = 0; y < oh; y++) {
        for (var x = 0; x < ow; x++) {
            var o = (y * ow + x) * 4;
            for (var c = 0; c < 4; c++) {
                var a = ((y * 2) * w + x * 2) * 4 + c;
                out[o + c] = (buf[a] + buf[a + 4] + buf[a + w * 4] +
                              buf[a + w * 4 + 4]) >> 2;
            }
        }
    }
    return out;
}

/**
 * startOverlay({ log, getModel, getPreset, isOff, now, Canvas, client })
 * getModel() -> modele core ; getPreset() -> preset actif ; isOff() -> bool.
 */
function startOverlay(opts) {
    var log = opts.log || { info: function () {}, warn: function () {} };
    var now = opts.now || Date.now;
    var Canvas = opts.Canvas || loadCanvas();
    var client = opts.client || new ClusterClient('f40_widgets');
    var zone = draw.ZONE;
    var canvas = Canvas ? new Canvas(zone.w, zone.h) : null;
    var lastSent = null;       // Buffer RGBA de la derniere frame envoyee
    var lastFrameAt = 0;
    var shown = false;
    var errors = 0;
    var timer = null;
    var stopped = false;
    var layerState = '';
    var lastSignature = null, framesSent = 0, lastTickAt = 0;

    client.on('ready', function (hello) {
        log.info('cluster-render pret : ' + (hello && hello.targets || 'cibles inconnues'));
        lastSent = null; lastSignature = null; // renvoi complet apres reconnexion
    });
    client.on('down', function () { shown = false; lastSent = null; lastSignature = null; });
    client.on('serviceError', function (msg) {
        log.warn('cluster-render : ' + msg);
        /* Layer refuse : ne plus pretendre affiche ni heberger la carte ;
         * le client recree la tuile refusee apres 5 s. */
        var st = client.status ? client.status() : {};
        if (st.layersFailed) { shown = false; lastSent = null; lastSignature = null; }
    });
    client.on('layerRetry', function () { lastSent = null; lastSignature = null; });
    client.on('layer', function (ev) { layerState = String(ev.state || ev.reason || ''); });

    /* Masque effect d'abord (ancre basse : la carte hebergee passe
     * dessous, les tuiles instruments au-dessus), puis tuiles image
     * pleine resolution. Refs : masque 1, tuiles 2..7. */
    var layerOpts = [{ target: 'panel', kind: 'effect', x: 0, y: 0,
                       w: 1920, h: 720, klass: 'overlay', z: 70, fs: MASK_FS }]
        .concat(TILES.map(function (t, ti) {
            return { target: 'panel', x: t.x, y: t.y, w: t.w, h: t.h,
                     iw: t.w, ih: t.h, klass: 'overlay', z: 80 + ti,
                     opacity: 1, fps: 8, sampling: 'nearest' };
        }));
    if (client.setLayers) client.setLayers(layerOpts);
    else client.setLayer(layerOpts[1]);
    client.connect();

    function hide(why) {
        if (client.unhostMap) client.unhostMap();
        if (shown) {
            client.setVisible(false);
            shown = false;
            if (why) log.info('overlay cache : ' + why);
        }
    }
    function tick() {
        if (stopped) return;
        var t = now();
        try {
            if (!canvas) { hide('canvas du kit absent'); return; }
            if (opts.isOff()) { hide('retour BMW/off'); return; }
            var model = opts.getModel();
            var preset = opts.getPreset();
            if (!model || !preset) { hide('pas de modele'); return; }
            /* Signature quantifiee : aucun redessin ni envoi si rien de
             * visible ne change. Le renvoi complet force a chaque
             * dixieme de regime (0.3.1) saturait l'upload partage
             * (5500 Ko/s) : image figee, 0,0 au ralenti (photo 0.3.2). */
            var speedInt = model.speedKmh === null || model.speedKmh === undefined
                ? null : Math.round(model.speedKmh);
            var rpmTenth = model.rpm === null || model.rpm === undefined
                ? null : Math.round(model.rpm / 100);
            var signature = [preset.id, speedInt, rpmTenth,
                Math.floor((model.now || t) / 60000), model.mode || '',
                model.demo ? 1 : 0, model.neutral ? 1 : 0,
                model.rangeKm, model.tempC, model.street || '',
                model.fuel, model.oil,
                JSON.stringify(model.signs || []),
                JSON.stringify(model.light || null),
                model.gap ? Math.round(model.gap.gapM) : '',
                model.shift ? model.shift.level + ':' +
                    (model.shift.flash ? Math.floor(t / 320) % 2 : 0) : ''
            ].join('|');
            lastTickAt = t;
            if (signature === lastSignature && shown && lastSent) return;
            var qmodel = Object.assign({}, model, {
                speedKmh: speedInt, rpm: rpmTenth === null ? null : rpmTenth * 100
            });
            var list = draw.overlayOps(qmodel, preset);
            if (!list) { hide('rien a montrer'); return; }
            canvas.clear([0, 0, 0, 0]);
            draw.replayKit(canvas, list, -zone.x, -zone.y);
            var buf = Buffer.from(canvas.d.buffer, canvas.d.byteOffset, canvas.d.byteLength);
            var sent = true, anyRect = false;
            for (var i = 0; i < TILES.length; i++) {
                var tile = TILES[i];
                var rects = tileDiffRects(lastSent, buf, zone.w, tile);
                if (!rects.length) continue;
                var parts = rects.map(function (r) {
                    return extractRect(buf, zone.w,
                        { x: tile.x + r.x, y: tile.y + r.y, w: r.w, h: r.h });
                });
                anyRect = true;
                if (!client.pixels(rects, Buffer.concat(parts), i + 2)) sent = false;
            }
            if (!sent) {
                lastSent = null; lastSignature = null;
                hide('cluster-render pas pret'); return;
            }
            lastSent = Buffer.from(buf);
            lastSignature = signature;
            if (anyRect) { lastFrameAt = now(); framesSent++; }
            if (!shown) {
                client.setVisible(true); shown = true;
                var cst = client.status ? client.status() : {};
                if (preset.kind === 'id8' && client.hostMap && !cst.layersFailed) {
                    client.hostMap(id8.MAP_RECT, id8.MAP_LAYOUT);
                }
            }
            errors = 0;
        } catch (e) {
            errors++;
            hide('erreur de dessin');
            if (errors <= 3) log.warn('overlay : ' + (e && e.stack || e));
            /* anti boucle de crash : apres 5 erreurs, on attend 10 s */
            if (errors >= 5 && timer) {
                clearInterval(timer);
                timer = setTimeout(function () {
                    errors = 0;
                    if (!stopped) timer = setInterval(tick, TICK_MS);
                }, 10000);
            }
        }
        /* watchdog : si aucune frame fraiche n'a pu partir, on cache */
        if (shown && lastTickAt && t - lastTickAt > WATCHDOG_MS) hide('watchdog');
    }
    timer = setInterval(tick, TICK_MS);
    tick();

    return {
        stop: function () {
            stopped = true;
            if (timer) clearInterval(timer);
            try { if (client.unhostMap) client.unhostMap(); client.setVisible(false); client.dropLayer(); client.close(); } catch (e) {}
            shown = false;
        },
        hideNow: function () { hide('demande'); },
        status: function () {
            var cs = client.status();
            return {
                shown: shown, canvasOk: !!canvas, layerState: layerState,
                ready: cs.ready, connects: cs.connects, lastError: cs.lastError,
                layersTotal: cs.layersTotal, layersFailed: cs.layersFailed,
                targets: cs.hello && cs.hello.targets || null,
                backend: cs.hello && cs.hello.backend || null,
                framesSent: framesSent,
                lastFrameAgeMs: lastFrameAt && isFinite(now() - lastFrameAt) ? Math.max(0, now() - lastFrameAt) : null
            };
        },
        _tick: tick, _client: client
    };
}

module.exports = { startOverlay: startOverlay, diffRect: diffRect, TILES: TILES,
                   TILE_SCALE: TILE_SCALE, MASK_FS: MASK_FS, tileDiffRects: tileDiffRects,
                   downsample2: downsample2,
                   extractRect: extractRect, TICK_MS: TICK_MS, WATCHDOG_MS: WATCHDOG_MS };
