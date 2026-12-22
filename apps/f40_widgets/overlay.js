'use strict';
/**
 * overlay.js - boucle d'affichage compteur, fail-safe.
 *
 * - Un seul layer image cluster-render, cible 'panel' (tout le compteur, sur
 *   les jauges, SOUS les voyants), classe 'overlay', jamais 'exclusive',
 *   jamais 'contend' : les pop-ups BMW et le Check Control gardent la main.
 * - Le layer ne couvre que x 560..1360 : les arcs M, la limitation bas
 *   gauche, N/temperature bas droite ne sont physiquement pas touches.
 * - Rien a montrer, donnee perimee, erreur de dessin, watchdog : le layer
 *   est cache immediatement. Un layer cache ne demande aucun slot.
 * - Frequence bornee : 8 images/s max, et seulement si les pixels changent ;
 *   envoi par rectangle modifie uniquement (budget upload partage).
 */
var draw = require('./draw');
var id8 = require('./id8');
var ClusterClient = require('./cluster_client').ClusterClient;

/* Tuiles image couvrant tout le panel en 4 bandes, pour masquer la
 * carte hors hexagone et les elements natifs bas (N photo 0.3.0), mais
 * en demi-resolution interne (iw/ih = w/2,h/2, sampling bilinear) :
 * memoire pixel service somme iw*ih*8 = ~2,8 Mo, contre ~8,1 Mo en
 * 0.3.0 qui declenchait encore "pixel memory is full" (plafond 16 Mo
 * partage avec Maps/HUD). Rendu affiche plein panel, leger lissage. */
var TILE_SCALE = 2;
var TILES = [
    { x: 0, y: 0, w: 480, h: 720 },
    { x: 480, y: 0, w: 480, h: 720 },
    { x: 960, y: 0, w: 480, h: 720 },
    { x: 1440, y: 0, w: 480, h: 720 }
];
var TICK_MS = 125;          // 8/s max
var WATCHDOG_MS = 2000;     // pas de frame fraiche depuis 2 s -> cache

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

/* Demi-resolution : moyenne 2x2 (alpha compris), rect pair garanti. */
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
    var lastRpmTenth = null, lastSpeedInt = null;

    client.on('ready', function (hello) {
        log.info('cluster-render pret : ' + (hello && hello.targets || 'cibles inconnues'));
        lastSent = null;       // forcer un renvoi complet apres reconnexion
    });
    client.on('down', function () { shown = false; lastSent = null; });
    client.on('serviceError', function (msg) {
        log.warn('cluster-render : ' + msg);
        /* Layer refuse : ne plus pretendre affiche ni heberger la carte ;
         * le client recree la tuile refusee apres 5 s. */
        var st = client.status ? client.status() : {};
        if (st.layersFailed) { shown = false; lastSent = null; }
    });
    client.on('layerRetry', function () { lastSent = null; });
    client.on('layer', function (ev) { layerState = String(ev.state || ev.reason || ''); });

    var tileOpts = TILES.map(function (t, ti) {
        return { target: 'panel', x: t.x, y: t.y, w: t.w, h: t.h,
                 iw: t.w / TILE_SCALE, ih: t.h / TILE_SCALE,
                 klass: 'overlay', z: 80 + ti, opacity: 1, fps: 8,
                 sampling: 'bilinear' };
    });
    if (client.setLayers) client.setLayers(tileOpts);
    else client.setLayer(tileOpts[0]);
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
            var list = draw.overlayOps(model, preset);
            if (!list) { hide('rien a montrer'); return; }
            /* Photo 0.3.0 : digital regime reste a 0,0 alors que le
             * diagnostic lisait 897 tr/min (tuile droite perimee apres
             * refus/recreation layer). Tout changement du dixieme de
             * regime ou de la vitesse entiere force un renvoi complet
             * des tuiles, pas seulement le rectangle different. */
            var rpmTenth = model.rpm === null || model.rpm === undefined
                ? null : Math.round(model.rpm / 100);
            var speedInt = model.speedKmh === null || model.speedKmh === undefined
                ? null : Math.round(model.speedKmh);
            if (rpmTenth !== lastRpmTenth || speedInt !== lastSpeedInt) {
                lastSent = null;
                lastRpmTenth = rpmTenth; lastSpeedInt = speedInt;
            }
            canvas.clear([0, 0, 0, 0]);
            draw.replayKit(canvas, list, -zone.x, -zone.y);
            var buf = Buffer.from(canvas.d.buffer, canvas.d.byteOffset, canvas.d.byteLength);
            var rect = diffRect(lastSent, buf, zone.w, zone.h);
            if (rect) {
                var sent = true, anyTile = false, i, t, ix, iy, ix1, iy1, sub;
                for (i = 0; i < TILES.length; i++) {
                    t = TILES[i];
                    ix = Math.max(rect.x, t.x); iy = Math.max(rect.y, t.y);
                    ix1 = Math.min(rect.x + rect.w, t.x + t.w);
                    iy1 = Math.min(rect.y + rect.h, t.y + t.h);
                    if (ix1 <= ix || iy1 <= iy) continue;
                    /* aligner sur la grille demi-resolution */
                    ix = t.x + Math.floor((ix - t.x) / TILE_SCALE) * TILE_SCALE;
                    iy = t.y + Math.floor((iy - t.y) / TILE_SCALE) * TILE_SCALE;
                    ix1 = Math.min(t.x + t.w,
                        t.x + Math.ceil((ix1 - t.x) / TILE_SCALE) * TILE_SCALE);
                    iy1 = Math.min(t.y + t.h,
                        t.y + Math.ceil((iy1 - t.y) / TILE_SCALE) * TILE_SCALE);
                    sub = { x: (ix - t.x) / TILE_SCALE, y: (iy - t.y) / TILE_SCALE,
                            w: (ix1 - ix) / TILE_SCALE, h: (iy1 - iy) / TILE_SCALE };
                    anyTile = true;
                    if (!client.pixels([sub],
                            downsample2(extractRect(buf, zone.w,
                                { x: ix, y: iy, w: ix1 - ix, h: iy1 - iy }),
                                ix1 - ix, iy1 - iy), i + 1)) {
                        sent = false;
                    }
                }
                if (!anyTile || !sent) { lastSent = null; hide('cluster-render pas pret'); return; }
                lastSent = Buffer.from(buf);
            }
            lastFrameAt = t;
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
        if (shown && t - lastFrameAt > WATCHDOG_MS) hide('watchdog');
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
                lastFrameAgeMs: lastFrameAt && isFinite(now() - lastFrameAt) ? Math.max(0, now() - lastFrameAt) : null
            };
        },
        _tick: tick, _client: client
    };
}

module.exports = { startOverlay: startOverlay, diffRect: diffRect, TILES: TILES,
                   TILE_SCALE: TILE_SCALE, downsample2: downsample2,
                   extractRect: extractRect, TICK_MS: TICK_MS, WATCHDOG_MS: WATCHDOG_MS };
