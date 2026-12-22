'use strict';
/**
 * cluster_client.js - client minimal et original du protocole cluster-render
 * v1 (socket /dev/shm/cluster-render/render.sock), ecrit d'apres
 * native/cluster-render/PROTOCOL.md de robertnisipeanu/idrive-apps.
 * On n'utilise que : hello, layer image, frames RGBA par rectangles,
 * set visible/opacity, drop. Rien d'autre.
 *
 * Securite : reconnexion bornee (backoff), aucune file illimitee (une seule
 * frame en attente, la plus recente gagne), toute erreur = layer cache puis
 * reconnexion, jamais d'exception qui remonte.
 */
var net = require('net');
var EventEmitter = require('events');

var DEFAULT_PATH = '/dev/shm/cluster-render/render.sock';
var BACKOFF = [500, 1000, 2000, 4000, 8000];

function jsonMessage(obj) {
    var body = Buffer.from(JSON.stringify(obj), 'utf8');
    var m = Buffer.alloc(5 + body.length);
    m.writeUInt32LE(body.length + 1, 0);
    m[4] = 0x4a; /* 'J' */
    body.copy(m, 5);
    return m;
}
function frameMessage(ref, id, rects, pixels) {
    var head = 14 + rects.length * 8;
    var m = Buffer.alloc(5 + head + pixels.length);
    m.writeUInt32LE(head + pixels.length + 1, 0);
    m[4] = 0x46; /* 'F' */
    m.writeUInt32LE(ref >>> 0, 5);
    m.writeUInt32LE(id % 0x100000000, 9);
    m.writeUInt32LE(Math.floor(id / 0x100000000), 13);
    m.writeUInt16LE(rects.length, 17);
    rects.forEach(function (r, i) {
        m.writeUInt16LE(r.x, 19 + i * 8);
        m.writeUInt16LE(r.y, 21 + i * 8);
        m.writeUInt16LE(r.w, 23 + i * 8);
        m.writeUInt16LE(r.h, 25 + i * 8);
    });
    pixels.copy(m, 5 + head);
    return m;
}

function ClusterClient(app, socketPath) {
    EventEmitter.call(this);
    this.app = app;
    this.path = socketPath || DEFAULT_PATH;
    this.sock = null;
    this.ready = false;
    this.closed = true;
    this.backoffIdx = 0;
    this.timer = null;
    this.inbuf = Buffer.alloc(0);
    this.hello = null;          // dernier hello du service
    this.hostLayers = false; this.hostLayout = false; this.hostReq = null;
    this.layers = [];           // [{ ref, opts, visible, failed }] tuiles image
    this.layer = null;          // compat : premiere tuile
    this.firstError = '';       // 1re erreur service (la cause, pas ses suites)
    this.layerRetryTimer = null;
    this.frameId = 1;
    this.pendingFrames = {};    // derniere frame en attente PAR tuile (ref)
    this.pendingOrder = [];
    this.blocked = false;
    this.lastError = '';
    this.connects = 0;
}
ClusterClient.prototype = Object.create(EventEmitter.prototype);
ClusterClient.prototype.constructor = ClusterClient;

ClusterClient.prototype.connect = function () {
    this.closed = false;
    this._open();
};
ClusterClient.prototype.close = function () {
    this.closed = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.layerRetryTimer) clearTimeout(this.layerRetryTimer);
    this.timer = null; this.layerRetryTimer = null;
    if (this.sock) { try { this.sock.destroy(); } catch (e) {} }
    this.sock = null;
    this.ready = false;
};
ClusterClient.prototype._open = function () {
    if (this.closed || this.sock) return;
    var self = this;
    var sock;
    try { sock = net.connect(this.path); } catch (e) { this._retry(e); return; }
    this.sock = sock;
    this.inbuf = Buffer.alloc(0);
    sock.on('connect', function () {
        self.connects++;
        self._send(jsonMessage({ op: 'hello', app: self.app, proto: 1 }));
        /* Pas de hello sous 3 s = connexion morte : on coupe pour
         * relancer le backoff au lieu d'attendre pour toujours. */
        self.helloTimer = setTimeout(function () {
            if (!self.ready && self.sock === sock) {
                self.lastError = 'pas de hello cluster-render sous 3 s';
                try { sock.destroy(); } catch (e) {}
            }
        }, 3000);
    });
    sock.on('data', function (chunk) {
        try { self._data(chunk); } catch (e) { self._fail(e); }
    });
    sock.on('error', function (e) { self.lastError = String(e && e.message || e); });
    sock.on('close', function () {
        if (self.helloTimer) { clearTimeout(self.helloTimer); self.helloTimer = null; }
        if (self.sock === sock) self.sock = null;
        var wasReady = self.ready;
        self.ready = false;
        self.blocked = false;
        self.pendingFrames = {}; self.pendingOrder = [];
        if (wasReady) self.emit('down');
        self._retry(null);
    });
};
ClusterClient.prototype._retry = function (e) {
    if (e) this.lastError = String(e && e.message || e);
    if (this.closed || this.timer) return;
    var wait = BACKOFF[Math.min(this.backoffIdx, BACKOFF.length - 1)];
    this.backoffIdx++;
    var self = this;
    this.timer = setTimeout(function () { self.timer = null; self._open(); }, wait);
};
ClusterClient.prototype._fail = function (e) {
    this.lastError = String(e && e.message || e);
    if (this.sock) { try { this.sock.destroy(); } catch (err) {} }
};
ClusterClient.prototype._send = function (buf) {
    if (!this.sock) return false;
    try {
        var ok = this.sock.write(buf);
        if (!ok) this.blocked = true;
        return true;
    } catch (e) { this._fail(e); return false; }
};
ClusterClient.prototype._data = function (chunk) {
    this.inbuf = Buffer.concat([this.inbuf, chunk]);
    for (;;) {
        if (this.inbuf.length < 5) return;
        var len = this.inbuf.readUInt32LE(0);
        if (len < 1 || len > 6 * 1024 * 1024) throw new Error('message cluster-render invalide');
        if (this.inbuf.length < 4 + len) return;
        var type = this.inbuf[4];
        var body = this.inbuf.slice(5, 4 + len);
        this.inbuf = this.inbuf.slice(4 + len);
        if (type !== 0x4a) continue;    // seuls les evenements JSON nous interessent
        var ev = null;
        try { ev = JSON.parse(body.toString('utf8')); } catch (e) { continue; }
        this._event(ev);
    }
};
ClusterClient.prototype._event = function (ev) {
    /* Service -> client : le champ est `ev`, pas `op` (PROTOCOL.md,
     * "Every JSON message has ev"). Lire ev.op laissait ready=false
     * pour toujours : socket connecte, hello recu mais ignore, layer
     * jamais cree (constate en voiture sur 0.2.7, diagnostic PAS PRET). */
    if (!ev || !ev.ev) return;
    if (ev.ev === 'hello') {
        this.hello = ev;
        this.hostLayers = ev.host_layers === 1;
        this.hostLayout = ev.host_layout === 1;
        if (this.helloTimer) { clearTimeout(this.helloTimer); this.helloTimer = null; }
        this.ready = true;
        if (this.hostReq && this.hostLayers) this._sendHost();
        this.backoffIdx = 0;
        var self2 = this;
        this.layers.forEach(function (l) { self2._makeLayer(l); });
        this.emit('ready', ev);
    } else if (ev.ev === 'error') {
        var reason = String(ev.reason || ev.text || 'erreur cluster-render');
        /* Un layer refuse fait revenir frame/set en "no such layer" :
         * cette suite ne doit pas ecraser la cause (constate 0.2.8 :
         * diagnostic "no such layer", raison initiale perdue). */
        if (!this.firstError || reason !== 'no such layer') {
            this.firstError = (ev.op ? ev.op + ' : ' : '') + reason;
        }
        this.lastError = this.firstError;
        if (ev.op === 'layer') this._layerRefused(ev.ref);
        this.emit('serviceError', this.lastError);
    } else if (ev.ev === 'quarantine') {
        this.lastError = 'quarantaine cluster-render : ' + String(ev.reason || '');
        this.emit('serviceError', this.lastError);
    } else if (ev.ev === 'layer') {
        this.emit('layer', ev);
    } else if (ev.ev === 'target') {
        this.emit('target', ev);
    }
};
/* Declare (ou redeclare) l'unique layer image. opts : target, x, y, w, h,
 * klass, z, opacity, fps. Toujours visible:0 au depart : on ne montre que
 * quand une frame fraiche est prete (fail-safe). */
ClusterClient.prototype.setLayer = function (opts) { this.setLayers([opts]); };
/* Plusieurs tuiles image plutot qu'un plein panel 1920x720 : un layer
 * image coute iw*ih*8 octets de memoire pixel service (plafond 16 Mo
 * partage avec Maps/HUD/autres apps) ; le plein ecran coutait 11 Mo et
 * etait refuse en voiture (0.2.8, frame/set ensuite "no such layer").
 * Les tuiles ne couvrent que les instruments, centre transparent libre. */
ClusterClient.prototype.setLayers = function (list) {
    var self = this;
    this.layers = list.map(function (opts, i) {
        return { ref: i + 1, opts: opts, visible: false, failed: false };
    });
    this.layer = this.layers[0] || null;
    if (this.ready) this.layers.forEach(function (l) { self._makeLayer(l); });
};
ClusterClient.prototype._makeLayer = function (l) {
    l = l || this.layer;
    if (!l) return;
    var o = l.opts;
    /* PROTOCOL.md, layer image : sampling vaut 'nearest' ou 'bilinear'
     * uniquement. 'linear' a fait refuser les 4 tuiles en voiture
     * (0.3.1, "sampling must be nearest or bilinear", ancien compteur
     * revenu) : normaliser ici pour qu'aucun appelant ne puisse
     * reintroduire une valeur refusee. */
    var sampling = o.sampling === 'bilinear' || o.sampling === 'linear'
        ? 'bilinear' : 'nearest';
    l.visible = false; l.failed = false;
    var msg = {
        op: 'layer', ref: l.ref, target: o.target || 'panel',
        kind: o.kind || 'image',
        'class': o.klass || 'overlay', z: o.z || 10,
        x: o.x, y: o.y, w: o.w, h: o.h, visible: 0,
        exclusive: 0, contend: 0, guide_hold: 0, yield: 1
    };
    if (msg.kind === 'effect') {
        /* Masque plein panel sans memoire pixel (0.3.3) : un shader
         * opaque hors hexagone, transparent dans la fenetre carte. */
        msg.fs = o.fs;
    } else {
        msg.iw = o.iw || o.w; msg.ih = o.ih || o.h;
        msg.opacity = o.opacity === undefined ? 1 : o.opacity;
        msg.fps = o.fps || 10; msg.sampling = sampling;
    }
    this._send(jsonMessage(msg));
    this.emit('layerMade', l.ref);
};
/* Tuile refusee : marquee, puis recreee seule apres 5 s (la memoire
 * pixel peut se liberer) ; les tuiles acceptees ne sont pas retouchees
 * (leur ref serait "ref in use"). */
ClusterClient.prototype._layerRefused = function (ref) {
    var self = this, any = false;
    /* Sans ref, ne pas marquer toutes les tuiles : les recreer alors
     * qu'elles existent donne "ref in use"/memoire pleine et des tuiles
     * perimees (regime 0,0 photo 0.3.0). */
    if (!ref) return;
    this.layers.forEach(function (l) {
        if (l.ref === ref) { l.failed = true; l.visible = false; any = true; }
    });
    if (!any || this.layerRetryTimer || this.closed) return;
    this.layerRetryTimer = setTimeout(function () {
        self.layerRetryTimer = null;
        if (!self.ready || self.closed) return;
        self.layers.forEach(function (l) { if (l.failed) self._makeLayer(l); });
        self.emit('layerRetry');
    }, 5000);
};
/* Heberge la carte (target map) dans le panel, layout optionnel.
 * Envoye seulement si le hello annonce host_layers (et host_layout pour
 * le nom de layout) ; sinon garde et envoye a la reconnexion. */
ClusterClient.prototype.hostMap = function (rect, layout) {
    this.hostReq = { rect: rect, layout: layout || null };
    if (this.ready && this.hostLayers) this._sendHost();
};
ClusterClient.prototype._sendHost = function () {
    var r = this.hostReq.rect;
    var msg = { op: 'host', into: 'panel', target: 'map',
                x: r.x, y: r.y, w: r.w, h: r.h, shown: 1 };
    if (this.hostReq.layout && this.hostLayout) msg.layout = this.hostReq.layout;
    this._send(jsonMessage(msg));
};
ClusterClient.prototype.unhostMap = function () {
    var had = !!this.hostReq;
    this.hostReq = null;
    if (had && this.ready && this.hostLayers) {
        this._send(jsonMessage({ op: 'unhost', into: 'panel', target: 'map' }));
    }
};
ClusterClient.prototype.setVisible = function (visible) {
    var self = this;
    this.layers.forEach(function (l) {
        if (l.visible === !!visible) return;
        l.visible = !!visible;
        if (self.ready && !l.failed) {
            self._send(jsonMessage({ op: 'set', ref: l.ref, visible: visible ? 1 : 0 }));
        }
    });
};
ClusterClient.prototype.dropLayer = function () {
    var self = this;
    if (this.layerRetryTimer) { clearTimeout(this.layerRetryTimer); this.layerRetryTimer = null; }
    this.layers.forEach(function (l) {
        if (self.ready && !l.failed) self._send(jsonMessage({ op: 'drop', ref: l.ref }));
    });
    this.layers = []; this.layer = null;
};
/* Envoie des pixels RGBA : rects = [{x,y,w,h}] dans l'image du layer,
 * pixels = Buffer des rects concatenees. Si le socket est bloque, seule la
 * frame la plus recente est gardee. */
ClusterClient.prototype.pixels = function (rects, pixels, ref) {
    var l = ref ? this.layers[ref - 1] : this.layer;
    if (!this.ready || !l || l.failed) return false;
    var msg = frameMessage(l.ref, this.frameId++, rects, pixels);
    /* Socket bloque : garder la derniere frame de CHAQUE tuile. L'ancien
     * pending unique ecrasait les tuiles entre elles : en 0.2.9 la tuile
     * droite opaque n'est jamais arrivee, Waze couvrait le compte-tours. */
    if (this.blocked) {
        if (!this.pendingFrames[l.ref]) this.pendingOrder.push(l.ref);
        this.pendingFrames[l.ref] = msg;
        return true;
    }
    var ok = this._send(msg);
    if (ok && this.blocked) this._drainSoon();
    return ok;
};
ClusterClient.prototype._drainSoon = function () {
    if (!this.sock || this.drainArmed) return;
    var self = this;
    this.drainArmed = true;
    this.sock.once('drain', function () {
        self.drainArmed = false;
        self.blocked = false;
        while (self.pendingOrder.length && !self.blocked) {
            var ref = self.pendingOrder.shift();
            var m = self.pendingFrames[ref];
            delete self.pendingFrames[ref];
            if (m) self._send(m);
        }
        if (self.blocked && self.pendingOrder.length) self._drainSoon();
    });
};
ClusterClient.prototype.status = function () {
    var failed = this.layers.filter(function (l) { return l.failed; }).length;
    return {
        ready: this.ready, connects: this.connects,
        /* Diagnostic coherent (photo 0.3.0 : tuiles 5/5 mais erreur
         * memoire pleine perimee) : une erreur layer resolue par la
         * recreation ne s'affiche plus quand toutes les tuiles vivent. */
        lastError: (failed || !this.ready) ? this.lastError : '',
        firstError: this.firstError, hello: this.hello,
        layerVisible: this.layers.some(function (l) { return l.visible && !l.failed; }),
        layersTotal: this.layers.length,
        layersFailed: failed
    };
};

module.exports = { ClusterClient: ClusterClient, DEFAULT_PATH: DEFAULT_PATH,
                   jsonMessage: jsonMessage, frameMessage: frameMessage };
