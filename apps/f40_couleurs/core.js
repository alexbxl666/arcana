'use strict';
/**
 * core.js - noyau fonctionnel F40 Couleurs, sans dependance affichage.
 * Transforme les valeurs brutes SOME/IP (telles que le kit les livre)
 * en un modele sur, avec peremption par source :
 *  - aucune donnee perimee n'est presentee comme reelle ;
 *  - aucun signal invente : absent/perime = null / « non disponible » ;
 *  - lecture seule : rien n'est ecrit vers la voiture, aucun VIN lu.
 *
 * Sources (memes declarations que l'application deja installee sur la
 * voiture d'Alex, voir app.json) :
 *  vitesse  Vehicle2.statusCarSpeed2            x0.015625 km/h, 65535 = invalide
 *  regime   CDS.statusEngineSpeed2              actualValueRPMEngineCrankshaft x0.25
 *  temper.  CDS.statusEngineTemperature         brut - 48, 255 invalide
 *  mode     FES.statusFESVehicleDynamicSwitchHMI  codes 1-3 Sport,
 *           4-6 Comfort, 7-9 Eco Pro, 10 Adaptive (noms aussi acceptes)
 *  media    HmiMediaState.playerMetadata (HMI_CID) +
 *           MediaPlayer.currentItemMetadata (CarPlayMedia) : titre/artiste
 *  bouton BC body.Light.IndicatorSteeringColumn  bit 0x40
 *           (operationColumnStalks), actif tant que tenu.
 * Pressions pneus : aucun signal TPMS n'est declare dans app.json
 * (non prouve sur cette voiture) : le Diagnostic affiche
 * « non disponible », jamais une valeur devinee.
 */
var couleurs = require('./couleurs');

var TIMEOUTS = { speed: 3000, rpm: 3000, temps: 60000, mode: 300000, media: 900000 };
var MOVING_KMH = 3;          // au-dessus : plus aucun changement de reglage
var STALE_GRACE_MS = 3000;   // vitesse perimee : grace courte, puis retour BMW
var BC_DEBOUNCE_MS = 400;    // deux cycles BC ne peuvent pas se suivre de plus pres

function isNum(v) { return typeof v === 'number' && isFinite(v); }
/* Un enum SOME/IP arrive en nombre, en nom, ou en { value } selon le service. */
function num(v, names) {
    if (isNum(v)) return v;
    if (v && typeof v === 'object') return num(v.value !== undefined ? v.value : v._value, names);
    if (typeof v === 'string') {
        if (names && names[v] !== undefined) return names[v];
        var n = Number(v);
        return v.trim() !== '' && isFinite(n) ? n : null;
    }
    return null;
}
function holder(v, key, depth) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    if (v[key] !== undefined) return v;
    if ((depth || 0) >= 2) return null;
    var keys = Object.keys(v);
    for (var i = 0; i < keys.length; i++) {
        var f = holder(v[keys[i]], key, (depth || 0) + 1);
        if (f) return f;
    }
    return null;
}

/* ---------------- decodages unitaires (testes) ---------------- */

function decodeSpeed(v) {
    var raw = v && typeof v === 'object' ? num(v.speedVehicleCentreOfGravity) : num(v);
    if (raw === null || raw < 0 || raw >= 65535) return null;
    var kmh = raw * 0.015625;
    return kmh <= 400 ? kmh : null;
}
function decodeRpm(v) {
    var raw = v && typeof v === 'object' ? num(v.actualValueRPMEngineCrankshaft) : num(v);
    if (raw === null || raw < 0 || raw >= 65535) return null;
    var rpm = raw * 0.25;
    return rpm <= 12000 ? rpm : null;
}
/* Temperatures moteur CDS statusEngineTemperature :
 * temperatureEngineDrive = refroidissement,
 * temperatureEngineOilDrive = huile, brut - 48, 255 invalide. */
function decodeTemps(v) {
    var h = holder(v, 'temperatureEngineOilDrive') || holder(v, 'temperatureEngineDrive') || v;
    if (!h || typeof h !== 'object') return null;
    function temp(raw) {
        var n = num(raw);
        if (n === null || n < 0 || n >= 255) return null;
        var c = n - 48;
        return c >= -40 && c <= 180 ? c : null;
    }
    var oil = temp(h.temperatureEngineOilDrive);
    var coolant = temp(h.temperatureEngineDrive);
    return oil === null && coolant === null ? null : { oilC: oil, coolantC: coolant };
}
/* Mode conduite reel FES, declare rs (type exact des manifestes
 * communautaires ; en broadcast il avait fait refuser une installation). */
function decodeMode(v) {
    var h = holder(v, 'actualValueModeDrivingExperience') || v;
    var raw = h && typeof h === 'object' ? h.actualValueModeDrivingExperience : h;
    var n = num(raw);
    if (n === null) {
        var str = String(raw || '').toUpperCase();
        if (/SPORT|BOOST/.test(str)) return 'SPORT';
        if (/ECO/.test(str)) return 'ECO PRO';
        if (/COMFORT|ADAPTIV/.test(str)) return 'COMFORT';
        return null;
    }
    if (n >= 1 && n <= 3) return 'SPORT';
    if (n >= 4 && n <= 6) return 'COMFORT';
    if (n >= 7 && n <= 9) return 'ECO PRO';
    if (n === 10) return 'ADAPTIVE';
    return null;
}
/* Bouton BC du commodo gauche : bit 0x40 de
 * body.Light/IndicatorSteeringColumn (operationColumnStalks),
 * actif tant que tenu. Detection deja presente en Diagnostic dans
 * l'application installee ; l'action (cycle palettes a l'arret) est
 * nouvelle ici et reste a prouver voiture garee. Le BC natif BMW
 * change aussi ses pages : cette application ne peut ni l'empecher
 * ni le masquer, les deux effets coexistent. */
function decodeStalk(v) {
    var h = holder(v, 'operationColumnStalks') || v;
    var n = h && typeof h === 'object' ? num(h.operationColumnStalks) : num(h);
    if (n === null || n < 0 || n > 255) return null;
    return { byte: n, bc: (n & 0x40) !== 0 };
}
/* Media texte reel : titre + artiste seulement, aucune pochette,
 * aucune parole, aucun reseau. */
function mediaText(v) {
    var x = v, i, keys, k;
    for (i = 0; i < 3 && x && typeof x === 'object' && !Array.isArray(x); i++) {
        keys = Object.keys(x); k = null;
        keys.forEach(function (q) { if (!k && typeof x[q] === 'string') k = q; });
        if (k) { x = x[k]; break; }
        if (!keys.length) break;
        x = x[keys[0]];
    }
    if (typeof x !== 'string' && typeof x !== 'number') return '';
    return String(x).replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '')
        .replace(/\s+/g, ' ').trim().slice(0, 120);
}
function mediaRole(v) {
    var raw = v && typeof v === 'object' ? (v.name !== undefined ? v.name : v.value) : v;
    var t = String(raw === undefined || raw === null ? '' : raw).toUpperCase();
    if (t === '3' || /(^|_)TITLE$/.test(t)) return 'title';
    if (t === '5' || /(^|_)ARTIST$/.test(t)) return 'artist';
    if (t === '7' || /(^|_)ALBUM$/.test(t)) return 'album';
    return null;
}
function mediaJunk(t) {
    return /^(screen mirroring|aucune information disponible\.?|no information available\.?|unknown( artist| title)?|inconnu|sans titre|not available|--|n\/a)$/i.test(String(t || '').trim());
}
function decodeMedia(v, source) {
    var out = { title: '', artist: '', source: source || 'hmi' };
    if (source === 'carplay') {
        var list = Array.isArray(v) ? v : holder(v, 'currentItemMetadata');
        if (!Array.isArray(list)) return null;
        list.forEach(function (e) {
            var r = e && mediaRole(e.key);
            if ((r === 'title' || r === 'artist') && !out[r]) out[r] = mediaText(e.value);
        });
    } else {
        var d = holder(v, 'firstLineText') || holder(v, 'secondLineText') || v;
        if (!d || typeof d !== 'object') return null;
        [['firstLineText', 'firstLineType', 'title'],
         ['secondLineText', 'secondLineType', 'artist']].forEach(function (line) {
            var role = mediaRole(d[line[1]]) || line[2];
            var txt = mediaText(d[line[0]]);
            if (txt && (role === 'title' || role === 'artist') && !out[role]) out[role] = txt;
        });
    }
    if (mediaJunk(out.title)) out.title = '';
    if (mediaJunk(out.artist)) out.artist = '';
    return out.title || out.artist ? out : null;
}

/* ---------------- decisions pures (testees) ---------------- */

/* Changement de reglage/palette : bloque en roulant et vitesse
 * inconnue, par prudence. Le retour BMW (off) reste toujours
 * possible : il ne passe pas par cette porte. */
function canChange(speedKmh) {
    if (speedKmh === null || speedKmh === undefined) {
        return { ok: false, why: 'vitesse inconnue : changement bloque par prudence' };
    }
    if (speedKmh > MOVING_KMH) {
        return { ok: false, why: 'en roulant (' + Math.round(speedKmh) + ' km/h) : arrete-toi pour changer les couleurs' };
    }
    return { ok: true, why: 'a l\'arret' };
}

/* Palette selon mode conduite reel (reglage on/off, defaut off).
 * Appliquee seulement si le signal FES est frais : absent ou perime,
 * on garde le choix manuel, on n'invente aucun mode. L'epaisseur, le
 * halo, l'intensite et la calibration de l'utilisateur sont conserves,
 * seuls le mode (Presets) et la palette sont imposes. */
var DRIVE_MODE_PALETTES = { 'COMFORT': 'sunset', 'SPORT': 'm', 'ECO PRO': 'ice', 'ADAPTIVE': 'sunset' };
function effectiveColourSettings(base, model, autoOn) {
    var cal = couleurs.normalize(base);
    if (!autoOn || !model || !model.modeFresh || !model.mode ||
            !DRIVE_MODE_PALETTES[model.mode]) {
        return { settings: cal, source: 'manuel', palette: cal.palette };
    }
    var pal = DRIVE_MODE_PALETTES[model.mode];
    var eff = couleurs.normalize(Object.assign({}, cal, { mode: 'preset', palette: pal }));
    return { settings: eff, source: 'mode conduite ' + model.mode, palette: pal };
}

/* Bouton BC : cycle des palettes Presets, a l'arret seulement.
 * Bloque en roulant, vitesse inconnue, affichage off, reglage BC off,
 * et en rafale (debounce). Un appui tenu ne compte qu'une fois (front
 * montant cote etat). Si la palette automatique par mode conduite est
 * active, l'appui BC est un choix manuel : il la desactive
 * (turnAutoOff) pour que la palette choisie reste celle affichee.
 * La calibration (decalages/echelle) n'est jamais touchee. */
function bcCycle(current, speedKmh, opts) {
    opts = opts || {};
    if (!opts.enabled) return { ok: false, why: 'cycle BC desactive dans les reglages' };
    if (opts.show === false) return { ok: false, why: 'affichage off : BC sans effet' };
    var gate = canChange(speedKmh);
    if (!gate.ok) return { ok: false, why: gate.why };
    if (opts.now !== undefined && opts.lastCycleAt &&
            opts.now - opts.lastCycleAt < BC_DEBOUNCE_MS) {
        return { ok: false, why: 'appuis trop rapproches' };
    }
    var cal = couleurs.normalize(current);
    var idx = -1;
    if (cal.mode === 'preset') {
        couleurs.PALETTES.forEach(function (p, i) { if (p.id === cal.palette) idx = i; });
    }
    var next = couleurs.PALETTES[(idx + 1) % couleurs.PALETTES.length];
    return {
        ok: true, why: 'palette suivante a l\'arret',
        patch: { mode: 'preset', palette: next.id, thickness: next.thickness,
                 halo: next.halo, intensity: next.intensity },
        turnAutoOff: !!opts.autoOn
    };
}

/* Garde anti-ecran noir / fail-safe overlay, decision pure :
 *  - off (retour BMW ou voiture verrouillee) : cacher tout de suite ;
 *  - vitesse fraiche : montrer (le calque est transparent hors bande,
 *    le compteur d'origine reste visible dessous dans tous les cas) ;
 *  - vitesse absente/perimee : ne jamais montrer un calque neuf sans
 *    vitesse fraiche ; si deja montre, grace courte (micro-coupure)
 *    puis cacher durablement = compteur BMW seul.
 * Au redemarrage de l'app, les layers sont crees invisibles cote
 * service et ne deviennent visibles qu'apres une frame fraiche
 * envoyee avec vitesse fraiche : aucun etat noir persistant. */
function overlayDecision(d) {
    if (d.off) return { action: 'hide', invalidSince: null, why: 'retour BMW/off' };
    if (d.speedKmh !== null && d.speedKmh !== undefined) {
        return { action: 'show', invalidSince: null, why: 'vitesse fraiche' };
    }
    if (!d.shown) return { action: 'wait', invalidSince: d.invalidSince == null ? null : d.invalidSince, why: 'vitesse inconnue : rien affiche' };
    var since = d.invalidSince == null ? d.now : d.invalidSince;
    if (d.now - since < STALE_GRACE_MS) {
        return { action: 'keep', invalidSince: since, why: 'vitesse perimee, grace courte' };
    }
    return { action: 'hide', invalidSince: since, why: 'vitesse perimee durablement : retour BMW' };
}

/* ---------------- etat complet ---------------- */

function createState(opts) {
    opts = opts || {};
    var now0 = opts.now || Date.now;
    var bcPressFn = null;
    var s = {
        speed: null, speedAt: 0, rpm: null, rpmAt: 0,
        temps: null, tempsAt: 0, mode: null, modeAt: 0,
        media: null, mediaAt: 0,
        stalkByte: null, bcHeld: false, bcCount: 0, bcAt: 0,
        raw: {}, counts: {}, sub: {}
    };
    function note(key, value) {
        s.counts[key] = (s.counts[key] || 0) + 1;
        /* Ne jamais journaliser les metadonnees media completes
         * (pochette possible) a chaque poll. */
        if (key === 'mediaHmi' || key === 'mediaCarplay') {
            s.raw[key] = 'media recu (brut non journalise)';
            return;
        }
        try {
            var t = JSON.stringify(value);
            s.raw[key] = t && t.length > 420 ? t.slice(0, 420) + '...' : t;
        } catch (e) { s.raw[key] = String(value); }
    }
    return {
        setSub: function (key, status) { s.sub[key] = status; },
        onBcPress: function (fn) { bcPressFn = fn; },
        feed: function (key, value, now) {
            now = now || now0();
            note(key, value);
            try {
                if (key === 'speed') { var v1 = decodeSpeed(value); if (v1 !== null) { s.speed = v1; s.speedAt = now; } }
                else if (key === 'rpm') { var v2 = decodeRpm(value); if (v2 !== null) { s.rpm = v2; s.rpmAt = now; } }
                else if (key === 'temps') { var v3 = decodeTemps(value); if (v3) { s.temps = v3; s.tempsAt = now; } }
                else if (key === 'mode') { var vm = decodeMode(value); if (vm) { s.mode = vm; s.modeAt = now; } }
                else if (key === 'mediaHmi' || key === 'mediaCarplay') {
                    var vm2 = decodeMedia(value, key === 'mediaCarplay' ? 'carplay' : 'hmi');
                    if (vm2) {
                        /* Fusion des deux sources : titre different =
                         * nouveau morceau (pas d'ancien artiste), sinon
                         * titre/artiste se completent. Une source vide
                         * transitoire n'efface rien : le timeout s'en charge. */
                        var prev = s.media;
                        if (prev && vm2.title && prev.title && vm2.title !== prev.title) {
                            s.media = vm2;
                        } else if (prev) {
                            s.media = { title: vm2.title || prev.title || '',
                                        artist: vm2.artist || prev.artist || '',
                                        source: vm2.source };
                        } else s.media = vm2;
                        s.mediaAt = now;
                    }
                }
                else if (key === 'stalk') {
                    var vst = decodeStalk(value);
                    if (vst) {
                        var rising = vst.bc && !s.bcHeld;
                        if (rising) { s.bcCount++; s.bcAt = now; }
                        s.bcHeld = vst.bc; s.stalkByte = vst.byte;
                        if (rising && bcPressFn) {
                            try { bcPressFn(now); } catch (e) { /* jamais tuer l'app */ }
                        }
                    }
                }
            } catch (e) { /* une valeur inattendue ne doit jamais tuer l'app */ }
        },
        model: function (now) {
            var fresh = function (at, key) { return at > 0 && now - at <= TIMEOUTS[key]; };
            var speed = fresh(s.speedAt, 'speed') ? s.speed : null;
            var temps = fresh(s.tempsAt, 'temps') ? s.temps : null;
            var modeFresh = fresh(s.modeAt, 'mode') && !!s.mode;
            return {
                now: now,
                speedKmh: speed,
                rpm: fresh(s.rpmAt, 'rpm') ? s.rpm : null,
                oilC: temps ? temps.oilC : null,
                coolantC: temps ? temps.coolantC : null,
                mode: modeFresh ? s.mode : null,
                modeFresh: modeFresh,
                media: fresh(s.mediaAt, 'media') ? s.media : null,
                /* Aucun signal TPMS declare : toujours null ici, le
                 * Diagnostic affiche « non disponible ». */
                tyrePressures: null,
                moving: speed !== null && speed > MOVING_KMH,
                bc: { held: s.bcHeld, count: s.bcCount, byte: s.stalkByte },
                ages: {
                    speed: s.speedAt ? now - s.speedAt : null,
                    rpm: s.rpmAt ? now - s.rpmAt : null,
                    temps: s.tempsAt ? now - s.tempsAt : null,
                    mode: s.modeAt ? now - s.modeAt : null,
                    media: s.mediaAt ? now - s.mediaAt : null
                }
            };
        },
        diag: function (now) {
            return {
                sub: s.sub, counts: s.counts, raw: s.raw,
                speed: s.speed, rpm: s.rpm, temps: s.temps,
                mode: s.mode, media: s.media,
                bc: { held: s.bcHeld, count: s.bcCount, byte: s.stalkByte },
                ages: {
                    speed: s.speedAt ? now - s.speedAt : null,
                    rpm: s.rpmAt ? now - s.rpmAt : null,
                    temps: s.tempsAt ? now - s.tempsAt : null,
                    mode: s.modeAt ? now - s.modeAt : null,
                    media: s.mediaAt ? now - s.mediaAt : null
                }
            };
        }
    };
}

module.exports = {
    TIMEOUTS: TIMEOUTS, MOVING_KMH: MOVING_KMH,
    STALE_GRACE_MS: STALE_GRACE_MS, BC_DEBOUNCE_MS: BC_DEBOUNCE_MS,
    DRIVE_MODE_PALETTES: DRIVE_MODE_PALETTES,
    num: num, holder: holder,
    decodeSpeed: decodeSpeed, decodeRpm: decodeRpm, decodeTemps: decodeTemps,
    decodeMode: decodeMode, decodeMedia: decodeMedia, decodeStalk: decodeStalk,
    canChange: canChange, effectiveColourSettings: effectiveColourSettings,
    bcCycle: bcCycle, overlayDecision: overlayDecision,
    createState: createState
};
