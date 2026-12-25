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
 * - Memoire pixel (0.4.4) : la bande est un shader (layer effect,
 *   fxarc.js) dessine par le GPU du service a la resolution native
 *   du panel : ZERO memoire pixel, aucun compromis de qualite. Les
 *   tuiles image pleine resolution coutaient ~7,4 Mo du plafond
 *   partage 16 Mo et etaient refusees en voiture le 2026-12-25
 *   (« the service's pixel memory is full », tuiles 0/2) ; la
 *   demi-resolution 0.4.3 est remplacee en 0.4.5 par un repli
 *   pleine resolution decoupe au plus juste sur la bande (grille
 *   48 px, runs fusionnes, rogne a l'alpha reel : ~26 tuiles,
 *   ~1,25 Mio aux reglages par defaut, aucun flou). Seule la page
 *   BC temporaire est une image en mode shader, pleine resolution
 *   350x300 (~0,84 Mo), declaree des le demarrage pour reserver sa
 *   memoire pixel avant que le plafond partage se remplisse.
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
var fxarc = require('./fxarc');

var W = 1920, H = 720;
var COULEUR_TILES = [{ x: 0, y: 40, w: 720, h: 640 },
                     { x: 1000, y: 40, w: 720, h: 640 }];
var TILE_SCALE = 0.5; // image du layer = moitie de la tuile affichee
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

/* Layers principaux (0.4.4) : 2 effets shader (bande, zero
 * memoire pixel) + 1 image pleine resolution pour la page BC. */
function couleurLayerOpts() {
    /* Page BC declaree des le demarrage : sa memoire pixel est
     * reservee avant que le plafond partage se remplisse. */
    return fxarc.layerOpts().concat([bcLayerOpt()]);
}
/* Repli si le service refuse l'effet (0.4.5) : tuiles image
 * PLEINE resolution decoupees au plus juste sur la bande reelle.
 * Grille 48 px, runs horizontaux fusionnes, chaque tuile rognee
 * au rectangle alpha reel : ~26 tuiles, ~1,25 Mio aux reglages
 * par defaut (27/20), ~1,82 Mio au maximum (44/48), contre
 * 7,4 Mo refuses et 1,76 Mo en demi-resolution floue. Les
 * rectangles suivent la geometrie courante : un changement
 * d'epaisseur/halo/calibration les redeclare (garage seulement
 * pour un reglage manuel). Page BC incluse, pleine resolution. */
var FALLBACK_CELL = 48;
function fallbackRects(settings) {
    var rendered = couleurs.render(settings), data = rendered.data;
    var rects = [];
    for (var cy = 0; cy * FALLBACK_CELL < H; cy++) {
        var run = -1;
        for (var cx = 0; cx * FALLBACK_CELL <= W; cx++) {
            var has = false;
            if (cx * FALLBACK_CELL < W) {
                for (var y = cy * FALLBACK_CELL;
                     y < Math.min(H, (cy + 1) * FALLBACK_CELL) && !has; y++) {
                    for (var x = cx * FALLBACK_CELL;
                         x < Math.min(W, (cx + 1) * FALLBACK_CELL); x++) {
                        if (data[(y * W + x) * 4 + 3]) { has = true; break; }
                    }
                }
            }
            if (has && run < 0) run = cx;
            if (!has && run >= 0) {
                var minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
                for (var y2 = cy * FALLBACK_CELL;
                     y2 < Math.min(H, (cy + 1) * FALLBACK_CELL); y2++) {
                    for (var x2 = run * FALLBACK_CELL;
                         x2 < Math.min(W, cx * FALLBACK_CELL); x2++) {
                        if (data[(y2 * W + x2) * 4 + 3]) {
                            if (x2 < minx) minx = x2;
                            if (x2 > maxx) maxx = x2;
                            if (y2 < miny) miny = y2;
                            if (y2 > maxy) maxy = y2;
                        }
                    }
                }
                rects.push({ x: minx, y: miny,
                             w: maxx - minx + 1, h: maxy - miny + 1 });
                run = -1;
            }
        }
    }
    return rects;
}
function bcLayerOpt() {
    return { target: 'panel', x: bc.PAGE_RECT.x, y: bc.PAGE_RECT.y,
             w: bc.PAGE_RECT.w, h: bc.PAGE_RECT.h,
             iw: bc.PAGE_RECT.w, ih: bc.PAGE_RECT.h,
             klass: 'content', z: 12, opacity: 1, fps: 5,
             sampling: 'nearest' };
}
function fallbackLayerOpts(settings) {
    return fallbackRects(settings).map(function (r) {
        return { target: 'panel', x: r.x, y: r.y, w: r.w, h: r.h,
                 iw: r.w, ih: r.h, klass: 'content', z: 10,
                 opacity: 1, fps: 5, sampling: 'nearest' };
    }).concat([bcLayerOpt()]);
}
function fallbackPixelBytes(settings) {
    return fallbackLayerOpts(settings).reduce(function (sum, l) {
        return sum + l.iw * l.ih * 8;
    }, 0);
}
function geoKeyOf(cset) {
    return [cset.thickness, cset.halo, cset.offsetX, cset.offsetY,
            cset.scale].join('|');
}
/* Cout memoire pixel service des layers image (iw*ih*8, plafond
 * partage 16 Mo) ; les effets shader ne coutent rien. */
function pixelMemoryBytes() {
    return couleurLayerOpts().reduce(function (sum, l) {
        return l.kind === 'effect' ? sum : sum + l.iw * l.ih * 8;
    }, 0);
}
/* Sous-echantillonne une tuile du canvas 1920x720 en image de layer
 * (moyenne 2x2 ponderee par alpha : les bords transparents ne
 * noircissent pas la bande). Buffer iw*ih*4, coordonnees image. */
function downsampleTile(buf, w, tile) {
    var iw = Math.round(tile.w * TILE_SCALE), ih = Math.round(tile.h * TILE_SCALE);
    var out = Buffer.alloc(iw * ih * 4);
    var step = Math.round(1 / TILE_SCALE);
    for (var iy = 0; iy < ih; iy++) {
        for (var ix = 0; ix < iw; ix++) {
            var aSum = 0, rSum = 0, gSum = 0, bSum = 0;
            for (var dy = 0; dy < step; dy++) {
                var row = (tile.y + iy * step + dy) * w + tile.x + ix * step;
                for (var dx = 0; dx < step; dx++) {
                    var i = (row + dx) * 4, a = buf[i + 3];
                    aSum += a; rSum += buf[i] * a;
                    gSum += buf[i + 1] * a; bSum += buf[i + 2] * a;
                }
            }
            var o = (iy * iw + ix) * 4;
            if (aSum > 0) {
                out[o] = Math.round(rSum / aSum);
                out[o + 1] = Math.round(gSum / aSum);
                out[o + 2] = Math.round(bSum / aSum);
                out[o + 3] = Math.round(aSum / (step * step));
            }
        }
    }
    return out;
}
/* Rects modifies entre deux images de tuile (iw x ih), memes blocs
 * 4x2 que tileDiffRects mais en coordonnees image du layer. */
function tileImageDiffRects(a, b, iw, ih) {
    var fake = { x: 0, y: 0, w: iw, h: ih };
    return tileDiffRects(a, b, iw, fake);
}
function packTileRects(img, iw, rects) {
    return packRects(img, iw, rects);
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
    var fxMode = typeof client.uniform === 'function';
    var fxGeoSent = false, fxColourSig = null, bcSentImg = null, bcPageSig = null;
    var fbRects = null, fbGeoKey = null;

    function resetSent() { lastSent = null; colourSig = null; frameSig = null;
        fxGeoSent = false; fxColourSig = null; bcSentImg = null; bcPageSig = null; }
    client.on('ready', function (hello) {
        log.info('cluster-render pret : ' + (hello && hello.targets || 'cibles inconnues'));
        resetSent(); // renvoi complet apres reconnexion, layers recrees invisibles
    });
    client.on('down', function () { shown = false; resetSent(); });
    client.on('serviceError', function (msg, ev) {
        log.warn('cluster-render : ' + msg);
        /* Effet shader refuse : repli tuiles image pleine
         * resolution decoupees, la bande reste nette et visible,
         * jamais d'ecran noir. */
        if (fxMode && ev && (ev.ref === 1 || ev.ref === 2) &&
                (ev.op === 'layer' || ev.op === 'uniform') &&
                client.replaceFrom) {
            fxMode = false;
            lastAlert = 'effet refuse, repli image : ' + msg;
            log.warn(lastAlert);
            try {
                var fopts = fallbackLayerOpts(lastCset || {});
                fbRects = fopts.slice(0, -1).map(function (l) {
                    return { x: l.x, y: l.y, w: l.w, h: l.h };
                });
                fbGeoKey = lastCset ? geoKeyOf(lastCset) : null;
                client.replaceFrom(1, fopts, shown);
            }
            catch (e) { /* fail-safe : BMW seul */ }
            resetSent();
            return;
        }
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
            if (fxMode) {
                /* Bande shader pleine resolution : uniforms seulement,
                 * aucune image, aucune memoire pixel. Page BC en
                 * image pleine resolution sur son layer dedie. */
                var fxSent = false, fxOk = true;
                if (!fxGeoSent) {
                    for (var gi = 0; gi < 2; gi++) {
                        fxarc.geometryUniforms(gi).forEach(function (u) {
                            if (!client.uniform(gi + 1, u[0], u[1])) fxOk = false;
                        });
                    }
                    fxGeoSent = fxOk; fxSent = true;
                }
                if (fxColourSig !== csig) {
                    var cu = fxarc.colourUniforms(cset);
                    for (var cj = 0; cj < 2; cj++) {
                        cu.forEach(function (u) {
                            if (!client.uniform(cj + 1, u[0], u[1])) fxOk = false;
                        });
                    }
                    if (fxOk) fxColourSig = csig;
                    fxSent = true;
                }
                var psig = bc.pageSig(page);
                if (psig !== bcPageSig || !bcSentImg) {
                    canvas.clear([0, 0, 0, 0]);
                    if (page) draw.replayKit(canvas, bc.pageOps(page, cset), 0, 0);
                    var fb = Buffer.from(canvas.d.buffer, canvas.d.byteOffset,
                                         canvas.d.byteLength);
                    var pr = bc.PAGE_RECT;
                    var crop = Buffer.alloc(pr.w * pr.h * 4);
                    for (var ry = 0; ry < pr.h; ry++) {
                        var src = ((pr.y + ry) * W + pr.x) * 4;
                        fb.copy(crop, ry * pr.w * 4, src, src + pr.w * 4);
                    }
                    var brects = tileImageDiffRects(bcSentImg, crop, pr.w, pr.h);
                    if (brects.length &&
                            !client.pixels(brects, packTileRects(crop, pr.w, brects), 3)) {
                        fxOk = false;
                    } else { bcSentImg = crop; bcPageSig = psig; }
                    fxSent = true;
                }
                if (!fxOk) {
                    resetSent(); lastTickAt = t;
                    sendFails++;
                    nextTryAt = t + Math.min(4000, 250 * Math.pow(2, sendFails));
                    return;
                }
                sendFails = 0; nextTryAt = 0;
                colourSig = csig; frameSig = fsig; lastCset = cset;
                bcPageId = page ? page.id : null;
                colourSource = String(eff.source || 'manuel');
                lastTickAt = t;
                if (fxSent) { lastFrameAt = now(); framesSent++; }
                if (!shown) { client.setVisible(true); shown = true; showCount++; }
                errors = 0; errorBursts = 0;
                return;
            }
            /* Repli pleine resolution decoupe : rectangles recalcules
             * si la geometrie change, bande rognee tuile par tuile,
             * page BC sur son layer dedie comme en mode shader. */
            var gkey = geoKeyOf(cset);
            if (!fbRects || gkey !== fbGeoKey) {
                var rectsNow = fallbackRects(cset);
                var same = fbRects && rectsNow.length === fbRects.length &&
                    rectsNow.every(function (r, i) {
                        var o = fbRects[i];
                        return r.x === o.x && r.y === o.y &&
                               r.w === o.w && r.h === o.h;
                    });
                if (!same && client.replaceFrom) {
                    client.replaceFrom(1, fallbackLayerOpts(cset), shown);
                    resetSent();
                }
                fbRects = rectsNow; fbGeoKey = gkey;
            }
            var rendered = couleurs.render(cset);
            var cbuf = Buffer.from(rendered.data.buffer,
                                   rendered.data.byteOffset,
                                   rendered.data.byteLength);
            var sent = true, any = false, tileImgs = [];
            for (var ci = 0; ci < fbRects.length; ci++) {
                var tile = fbRects[ci];
                var img = Buffer.alloc(tile.w * tile.h * 4);
                for (var ry2 = 0; ry2 < tile.h; ry2++) {
                    var src2 = ((tile.y + ry2) * W + tile.x) * 4;
                    cbuf.copy(img, ry2 * tile.w * 4, src2,
                              src2 + tile.w * 4);
                }
                tileImgs.push(img);
                var rects = tileImageDiffRects(
                    lastSent && lastSent[ci], img, tile.w, tile.h);
                if (!rects.length) continue;
                any = true;
                if (!client.pixels(rects, packTileRects(img, tile.w, rects),
                                   ci + 1)) sent = false;
            }
            var psig2 = bc.pageSig(page);
            if (psig2 !== bcPageSig || !bcSentImg) {
                canvas.clear([0, 0, 0, 0]);
                if (page) draw.replayKit(canvas, bc.pageOps(page, cset), 0, 0);
                var fb2 = Buffer.from(canvas.d.buffer, canvas.d.byteOffset,
                                      canvas.d.byteLength);
                var pr2 = bc.PAGE_RECT;
                var crop2 = Buffer.alloc(pr2.w * pr2.h * 4);
                for (var ry3 = 0; ry3 < pr2.h; ry3++) {
                    var src3 = ((pr2.y + ry3) * W + pr2.x) * 4;
                    fb2.copy(crop2, ry3 * pr2.w * 4, src3, src3 + pr2.w * 4);
                }
                var brects2 = tileImageDiffRects(bcSentImg, crop2,
                                                 pr2.w, pr2.h);
                if (brects2.length &&
                        !client.pixels(brects2,
                                       packTileRects(crop2, pr2.w, brects2),
                                       fbRects.length + 1)) {
                    sent = false;
                } else { bcSentImg = crop2; bcPageSig = psig2; }
                any = true;
            }
            if (!sent) {
                resetSent(); lastTickAt = t;
                sendFails++;
                nextTryAt = t + Math.min(4000, 250 * Math.pow(2, sendFails));
                return;
            }
            sendFails = 0; nextTryAt = 0;
            lastSent = tileImgs;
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
                colourSource: colourSource, fxMode: fxMode,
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
    packRects: packRects, TILE_SCALE: TILE_SCALE,
    fallbackLayerOpts: fallbackLayerOpts, fallbackRects: fallbackRects,
    fallbackPixelBytes: fallbackPixelBytes, FALLBACK_CELL: FALLBACK_CELL,
    fxarc: fxarc,
    pixelMemoryBytes: pixelMemoryBytes, downsampleTile: downsampleTile,
    tileImageDiffRects: tileImageDiffRects,
    TICK_MS: TICK_MS, WATCHDOG_MS: WATCHDOG_MS,
    MAX_ERRORS: MAX_ERRORS, MAX_PENDING_BYTES: MAX_PENDING_BYTES
};
