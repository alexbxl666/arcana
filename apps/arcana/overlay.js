'use strict';
/**
 * overlay.js - boucle d'affichage compteur ARCANA, fail-safe.
 *
 * - 2 tuiles image transparentes seules sur les arceaux d'origine :
 *   aucun backdrop opaque, aucun masque, aucun hebergement de carte,
 *   aucun chiffre redessine. Hors bande, le calque est 100 %
 *   transparent : centre, bas, voyants et chiffres BMW intacts dessous.
 * - Anti-ecran noir : les layers sont crees invisibles cote service
 *   (cluster_client) et ne deviennent visibles qu'apres une frame
 *   fraiche envoyee avec une vitesse fraiche. Au redemarrage de
 *   l'app, on repart donc du compteur BMW seul, jamais d'un ecran noir.
 * - Rien a montrer, vitesse perimee durablement, erreurs repetees,
 *   watchdog : le calque est cache immediatement, BMW dessous.
 * - Changement de palette en roulant : refuse pour un reglage manuel
 *   (l'ancien rendu reste), accepte seulement quand la palette suit
 *   le mode conduite reel (source « mode conduite ... », reglage
 *   explicite de l'utilisateur) : seule la couleur de la bande change,
 *   aucun element ne bouge.
 * - Menu BC droit (0.4.2) : page temporaire design natif BMW
 *   d'origine (bc.PAGE_RECT, zone interieure droite, aucun fond,
 *   aucune carte, aucun chiffre/voyant couvert) dessinee sur la
 *   meme tuile droite, seuls accents palette listes dans bc.js,
 *   auto-effacee par main.js apres ~8 s. En roulant, la page
 *   temporaire peut changer, jamais la palette manuelle.
 * - Redessin seulement si la signature couleurs/page change, envoi
 *   des seuls blocs modifies par tuile (budget upload partage).
 */
var couleurs = require('./couleurs');
var bc = require('./bc');
var draw = require('./draw');
var core = require('./core');
var ClusterClient = require('./cluster_client').ClusterClient;

var W = 1920, H = 720;
var COULEUR_TILES = [{ x: 0, y: 40, w: 720, h: 640 },
                     { x: 1000, y: 40, w: 720, h: 640 }];
var TICK_MS = 100;        // bande statique : aucun besoin de 60 images/s
var WATCHDOG_MS = 2500;   // 0.4.1 : pas de tick frais depuis 2,5 s -> cache
var MAX_PENDING_BYTES = 512 * 1024; // anti-latence : ne pas empiler les frames
var MAX_ERRORS = 5;       // erreurs de dessin consecutives -> cache + pause

function loadCanvas() {
    try { return require('./kit/canvas').Canvas; } catch (e) { return null; }
}

/* Rectangles modifies par blocs 4x2 dans une tuile, fusionnes
 * verticalement : seuls les blocs reellement differents partent. */
function tileDiffRects(a, b, w, t) {
    if (!a) return [{ x: 0, y: 0, w: t.w, h: t.h }];
    var rects = [], BW = 4, BH = 2;
    var a32 = new Uint32Array(a.buffer, a.byteOffset, a.length / 4);
    var b32 = new Uint32Array(b.buffer, b.byteOffset, b.length / 4);
    for (var by = 0; by < t.h; by += BH) {
        var bh = Math.min(BH, t.h - by), run = -1;
        for (var bx = 0; bx <= t.w; bx += BW) {
            var changed = false;
            if (bx < t.w) {
                var bw = Math.min(BW, t.w - bx);
                outer: for (var y = 0; y < bh; y++) {
                    var row = (t.y + by + y) * w + t.x + bx;
                    for (var x = 0; x < bw; x++) {
                        if (a32[row + x] !== b32[row + x]) { changed = true; break outer; }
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
    var merged = [];
    rects.sort(function (a2, b2) { return a2.x - b2.x || a2.w - b2.w || a2.y - b2.y; })
        .forEach(function (r) {
            var last = merged[merged.length - 1];
            if (last && last.x === r.x && last.w === r.w && last.y + last.h === r.y) last.h += r.h;
            else merged.push({ x: r.x, y: r.y, w: r.w, h: r.h });
        });
    return merged;
}

/* Un seul buffer pour tous les rects d'une tuile (allocations bornees). */
function packRects(buf, w, rects) {
    var total = 0, i, y;
    for (i = 0; i < rects.length; i++) total += rects[i].w * rects[i].h * 4;
    var out = Buffer.alloc(total), off = 0;
    for (i = 0; i < rects.length; i++) {
        var r = rects[i];
        for (y = 0; y < r.h; y++) {
            var src = ((r.y + y) * w + r.x) * 4;
            buf.copy(out, off, src, src + r.w * 4); off += r.w * 4;
        }
    }
    return out;
}

function couleurLayerOpts() {
    return COULEUR_TILES.map(function (tl, ti) {
        return { target: 'panel', x: tl.x, y: tl.y, w: tl.w, h: tl.h,
                 iw: tl.w, ih: tl.h, klass: 'content', z: 10 + ti,
                 opacity: 1, fps: 5, sampling: 'bilinear' };
    });
}

/**
 * startOverlay({ log, getModel, getColourSettings, isOff, now, Canvas, client })
 * getModel() -> modele core ; getColourSettings() ->
 * { settings, source } effectifs (core.effectiveColourSettings) ;
 * isOff() -> retour BMW demande (reglage off ou voiture verrouillee).
 */
function startOverlay(opts) {
    var log = opts.log || { info: function () {}, warn: function () {} };
    var now = opts.now || Date.now;
    var Canvas = opts.Canvas || loadCanvas();
    var client = opts.client || new ClusterClient('arcana');
    var canvas = null;
    try { canvas = Canvas ? new Canvas(W, H) : null; }
    catch (e) { log.warn('canvas compteur indisponible : ' + e); }
    var shown = false, stopped = false;
    var lastSent = null, colourSig = null, colourSource = '';
    var frameSig = null, lastCset = null, bcPageId = null;
    var lastTickAt = 0, lastFrameAt = 0, framesSent = 0;
    var errors = 0, errorBursts = 0, sendFails = 0, nextTryAt = 0;
    var watchdogTrips = 0, lastAlert = '';
    var timer = null, watchdogTimer = null;
    var hideReason = '', hideCount = 0, showCount = 0, invalidSince = null;
    var layerState = '';

    function resetSent() { lastSent = null; colourSig = null; frameSig = null; }
    client.on('ready', function (hello) {
        log.info('cluster-render pret : ' + (hello && hello.targets || 'cibles inconnues'));
        resetSent(); // renvoi complet apres reconnexion, layers recrees invisibles
    });
    client.on('down', function () { shown = false; resetSent(); });
    client.on('serviceError', function (msg) {
        log.warn('cluster-render : ' + msg);
        var st = client.status ? client.status() : {};
        /* Erreur frame transitoire : renvoi complet au prochain tick,
         * bande gardee ; seul un layer refuse cache (fail-safe). */
        if (st.layersFailed) shown = false;
        resetSent();
    });
    client.on('layerRetry', function () { resetSent(); });
    client.on('layer', function (ev) { layerState = String(ev.state || ev.reason || ''); });

    try {
        if (client.setLayers) client.setLayers(couleurLayerOpts());
        else client.setLayer(couleurLayerOpts()[0]);
        client.connect();
    } catch (e) {
        /* Demarrage : un service compteur absent/refuse ne doit
         * jamais tuer l'app ni l'ecran central. Le tick reste en
         * fail-safe (rien affiche, BMW seul), reconnexion bornee
         * cote client quand elle existe. */
        lastAlert = 'cluster-render indisponible au demarrage';
        log.warn(lastAlert + ' : ' + e);
    }

    function hide(why, force) {
        if (force) { resetSent(); lastAlert = why || lastAlert; }
        if (!shown) { if (why) hideReason = why; return; }
        try { client.setVisible(false); } catch (e) { /* deja down */ }
        shown = false; hideCount++; hideReason = why || '';
        if (why) log.info('overlay cache : ' + why);
    }

    function tick() {
        if (stopped) return;
        var t = now();
        try {
            if (!canvas) { hide('canvas du kit absent'); lastTickAt = t; return; }
            var model = opts.getModel();
            var decision = core.overlayDecision({
                off: !!opts.isOff(),
                speedKmh: model ? model.speedKmh : null,
                shown: shown, invalidSince: invalidSince, now: t
            });
            invalidSince = decision.invalidSince;
            if (decision.action === 'hide') { hide(decision.why); lastTickAt = t; return; }
            if (decision.action === 'wait' || decision.action === 'keep') {
                lastTickAt = t; return;
            }
            var eff = opts.getColourSettings() || {};
            var cset = couleurs.normalize(eff.settings || eff);
            var csig = couleurs.keyOf(cset);
            /* En roulant, un changement manuel de palette ne
             * s'applique pas (main le bloque deja) : seule la palette
             * automatique par mode conduite peut changer la couleur
             * de la bande. La page BC temporaire, elle, peut changer
             * en roulant : on garde alors l'ancienne palette pour la
             * bande et les accents de la carte. */
            if (colourSig && csig !== colourSig && model.moving &&
                    String(eff.source || '').indexOf('mode conduite') !== 0 &&
                    lastCset) {
                cset = lastCset; csig = colourSig;
            }
            var page = model.bcPage || null;
            var fsig = csig + '|' + bc.pageSig(page);
            if (fsig === frameSig && shown && lastSent) { lastTickAt = t; return; }
            /* Anti-latence / anti-boucle (anti-boucle) : file d'envoi
             * pleine ou envois refuses en chaine = on attend, on ne
             * re-rend pas et on n'empile pas de frames perimees.
             * L'ancien rendu (ou BMW seul) reste affiche. */
            if (t < nextTryAt) { lastTickAt = t; return; }
            var pending = 0;
            try { pending = (client.status && client.status().pendingBytes) || 0; }
            catch (e2) { pending = 0; }
            if (pending > MAX_PENDING_BYTES) { lastTickAt = t; return; }
            var rendered = couleurs.render(cset);
            canvas.clear([0, 0, 0, 0]);
            canvas.d.set(rendered.data);
            if (page) draw.replayKit(canvas, bc.pageOps(page, cset), 0, 0);
            var cbuf = Buffer.from(canvas.d.buffer, canvas.d.byteOffset, canvas.d.byteLength);
            var sent = true, any = false;
            for (var ci = 0; ci < COULEUR_TILES.length; ci++) {
                var tile = COULEUR_TILES[ci];
                var rects = tileDiffRects(lastSent, cbuf, W, tile);
                if (!rects.length) continue;
                any = true;
                if (!client.pixels(rects, packRects(cbuf, W, rects.map(function (r) {
                    return { x: tile.x + r.x, y: tile.y + r.y, w: r.w, h: r.h };
                })), ci + 1)) sent = false;
            }
            if (!sent) {
                resetSent(); lastTickAt = t;
                sendFails++;
                nextTryAt = t + Math.min(4000, 250 * Math.pow(2, sendFails));
                return;
            }
            sendFails = 0; nextTryAt = 0;
            if (!lastSent || lastSent.length !== cbuf.length) lastSent = Buffer.alloc(cbuf.length);
            lastSent.set(cbuf);
            colourSig = csig; frameSig = fsig; lastCset = cset;
            bcPageId = page ? page.id : null;
            colourSource = String(eff.source || 'manuel');
            lastTickAt = t;
            if (any) { lastFrameAt = now(); framesSent++; }
            if (!shown) { client.setVisible(true); shown = true; showCount++; }
            errors = 0; errorBursts = 0;
        } catch (e) {
            errors++;
            if (errors <= 3) log.warn('overlay : ' + (e && e.stack || e));
            if (errors >= MAX_ERRORS) {
                /* Erreurs persistantes (0.4.1) : retour BMW
                 * force, renvoi complet a la reprise, pause qui
                 * double a chaque rafale (1 s -> 8 s max) pour ne
                 * jamais scintiller en boucle de crash. */
                hide('erreurs persistantes : retour BMW', true);
                if (timer) {
                    clearInterval(timer); timer = null;
                    var pause = Math.min(8000, 1000 * Math.pow(2, errorBursts));
                    errorBursts++;
                    timer = setTimeout(function () {
                        errors = 0;
                        if (!stopped) timer = setInterval(tick, TICK_MS);
                    }, pause);
                }
            }
        }
    }
    timer = setInterval(tick, TICK_MS);
    watchdogTimer = setInterval(function () {
        if (!stopped && shown && lastTickAt && now() - lastTickAt > WATCHDOG_MS) {
            watchdogTrips++;
            hide('watchdog : retour BMW', true);
        }
    }, 1000);
    tick();

    return {
        stop: function () {
            stopped = true;
            if (timer) clearInterval(timer);
            if (watchdogTimer) clearInterval(watchdogTimer);
            try { client.setVisible(false); client.dropLayer(); client.close(); } catch (e) {}
            shown = false;
        },
        hideNow: function () { hide('demande'); },
        status: function () {
            var cs = client.status();
            return {
                shown: shown, canvasOk: !!canvas, layerState: layerState,
                hideReason: hideReason, hideCount: hideCount, showCount: showCount,
                ready: cs.ready, connects: cs.connects, lastError: cs.lastError,
                layersTotal: cs.layersTotal, layersFailed: cs.layersFailed,
                targets: cs.hello && cs.hello.targets || null,
                backend: cs.hello && cs.hello.backend || null,
                framesSent: framesSent, colourSig: colourSig, bcPage: bcPageId,
                errors: errors, watchdogTrips: watchdogTrips,
                lastAlert: lastAlert, sendFails: sendFails,
                colourSource: colourSource,
                pendingBytes: cs.pendingBytes || 0,
                pendingMessages: cs.pendingMessages || 0,
                blocked: !!cs.blocked,
                lastFrameAgeMs: lastFrameAt && isFinite(now() - lastFrameAt)
                    ? Math.max(0, now() - lastFrameAt) : null
            };
        },
        _tick: tick, _client: client
    };
}

module.exports = {
    startOverlay: startOverlay, COULEUR_TILES: COULEUR_TILES,
    couleurLayerOpts: couleurLayerOpts, tileDiffRects: tileDiffRects,
    packRects: packRects, TICK_MS: TICK_MS, WATCHDOG_MS: WATCHDOG_MS,
    MAX_ERRORS: MAX_ERRORS, MAX_PENDING_BYTES: MAX_PENDING_BYTES
};
