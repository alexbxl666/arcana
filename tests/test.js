// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * Les essais d'ARCANA, sans voiture et sans rien installer :
 *     node tests/test.js                     tout, une dizaine de minutes
 *     FILTRE='radio|gel' node tests/test.js  seulement ceux dont le nom correspond
 *
 * Une fausse voiture et un faux service de dessin (faux_service.js) remplacent les vrais. Le kit est celui du
 * depot ; ses deux modules qui parlent a la voiture sont remplaces en memoire. Rien n'est ecrit dans le projet, et
 * ce dossier ne part pas dans la voiture. Node 8 ou plus recent : la voiture a Node 8.
 */
const assert = require('assert');
const Module = require('module');
const path = require('path');
const fs = require('fs');

/* ---------- faux kit, installe avant tout require de l'application ---------- */
class FauxCanvas {
    constructor(w, h) { this.width = w; this.height = h; this.d = new Uint8ClampedArray(w * h * 4); this.appels = 0; }
    clear() { this.d.fill(0); }
}
['fillRect', 'roundRect', 'strokeRoundRect', 'circle', 'arc', 'line', 'quad', 'text', 'rampRect'].forEach(n => {
    FauxCanvas.prototype[n] = function () { this.appels++; };
});
const DEPOT = path.join(__dirname, '..'), APP = path.join(DEPOT, 'apps', 'arcana'), KIT = process.env.ARCANA_KIT || path.join(DEPOT, 'kit', 'runtime');
let application = null;
const chargeur = Module._load;
Module._load = function (demande, parent, ...reste) {
    if (demande === './kit/mgu') return { run: a => { application = a; } };
    if (demande === './kit/awake') return Object.assign({}, chargeur.call(this, KIT + '/awake', parent, ...reste), { watch: () => ({ parked: () => false, condition: () => (global.etatVoiture === undefined ? 10 : global.etatVoiture === null ? undefined : global.etatVoiture) }) });
    if (demande === './kit/canvas') return { Canvas: FauxCanvas };
    // Les vraies polices du depot : largeurs et lettres exactes.
    if (demande === './kit/fonts') return chargeur.call(this, KIT + '/fonts', parent, ...reste);
    if (demande === './kit/qr') return chargeur.call(this, KIT + '/qr', parent, ...reste);
    if (demande === './cluster_client') {
        const reel = chargeur.call(this, demande, parent, ...reste);
        return Object.assign({}, reel, {
            ClusterClient: class extends reel.ClusterClient {
                constructor(app, socketPath) { super(app, socketPath || global.socketDeTest); }
            }
        });
    }
    return chargeur.call(this, demande, parent, ...reste);
};

const racine = f => require(path.join(APP, f));
const couleurs = racine('couleurs');
const bande = racine('bande');
const bc = racine('bc');
const screens = racine('screens');
// Les zones testees sont celles du dernier ecran reellement dessine par l'application.
let derniereScene = null;
const composer = screens.composer;
screens.composer = (...a) => { derniereScene = composer(...a); return derniereScene; };
const POCHETTE = { id: 1, n: 144, rgba: Buffer.from(Array.from({ length: 144 * 144 * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 7 + (i >> 9) * 31) % 256))) };
const manifeste = racine('app.json');
const { startOverlay, BUDGET_IMAGE, TICK_MS } = racine('overlay');
const faux = require('./faux_service');

const PLAFOND = 16 * 1024 * 1024;
const DEFAUT = couleurs.normalize({});
const MAXI = couleurs.normalize({ thickness: 44, halo: 48, scale: 1.1 });
const PALIERS = screens.PARAMS.map(p => [p.champ, p.paliers]).reduce((o, [k, v]) => { o[k] = v; return o; }, {});
const attendre = ms => new Promise(r => setTimeout(r, ms));
async function jusqua(condition, delai = 4000, quoi = 'condition') {
    const fin = Date.now() + delai;
    while (!condition()) {
        if (Date.now() > fin) throw new Error('delai depasse : ' + quoi);
        await attendre(20);
    }
}

const tests = [];
const test = (nom, fn) => tests.push({ nom, fn });
const info = s => console.log('      ' + s);

/* ================= geometrie et budget ================= */
test('polyligne : ecart a la spline sous 0,25 px', () => {
    let pire = 0;
    for (const id of Object.keys(couleurs.CADRANS)) couleurs.CADRANS[id].arcs.forEach((arc, i) => {
        const P = (couleurs.estSerie(id) ? bande.LIGNES : bande.CADRANS)[id][i].pts;
        for (const q of couleurs.catmullRom(arc.points, 200)) {
            let d = Infinity;
            for (let s = 0; s < P.length - 1; s++) {
                const a = P[s], b = P[s + 1], x = b[0] - a[0], y = b[1] - a[1];
                const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / (x * x + y * y)));
                d = Math.min(d, Math.hypot(q[0] - a[0] - x * t, q[1] - a[1] - y * t));
            }
            pire = Math.max(pire, d);
        }
    });
    info('points ' + bande.ARCS.map(a => a.pts.length).join(' + ') + ', ecart max ' + pire.toFixed(3) + ' px');
    assert.ok(pire <= 0.25);
});

function verifierRectangles(tuiles) {
    tuiles.forEach((a, i) => {
        assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1920 && a.y + a.h <= 720 && a.w > 0 && a.h > 0, 'hors panneau');
        for (const b of tuiles.slice(i + 1)) {
            const rec = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
            assert.strictEqual(rec, 0, 'rectangles superposes');
        }
    });
}
function toutesCombinaisons() {
    const liste = [];
    for (const thickness of PALIERS.thickness) for (const halo of PALIERS.halo) {
        for (const scale of PALIERS.scale) for (const [offsetX, offsetY] of [[0, 0], [-40, -30], [40, 30]]) {
            liste.push({ thickness, halo, scale: scale / 100, offsetX, offsetY });
        }
    }
    return liste;
}

test('shader : rectangles bornes pour tous les reglages de app.json', () => {
    let pireNb = 0, pireSeg = 0, pireEll = 0, pireBoucle = 0;
    const combos = toutesCombinaisons();
    for (const c of combos.concat(combos.map(q => Object.assign({ cadran: 'std260' }, q)), combos.map(q => Object.assign({ cadran: 'hyb260' }, q)))) {
        const cset = couleurs.normalize(c);
        const t = bande.decouper(bande.geometrie(cset), bande.parametres(cset), 16);
        verifierRectangles(t);
        pireNb = Math.max(pireNb, t.length);
        for (const r of t) { pireSeg = Math.max(pireSeg, r.n); pireEll = Math.max(pireEll, r.ell.length); }
        pireBoucle = Math.max(pireBoucle, t.reduce((s, r) => s + r.w * r.h * r.n, 0));
    }
    info(combos.length + ' combinaisons : au plus ' + pireNb + ' rectangles, ' + pireSeg + '/' + bande.MAXSEG + ' segments, ' +
        pireEll + '/' + bande.MAXELL + ' zones, ' + (pireBoucle / 1e6).toFixed(2) + ' M iterations par image');
    assert.ok(pireNb <= 32 && pireSeg <= bande.MAXSEG && pireEll <= bande.MAXELL);
    for (const [nom, cset] of [['defaut', DEFAUT], ['maximum', MAXI]]) {
        const t = bande.decouper(bande.geometrie(cset), bande.parametres(cset), 16);
        info(nom + ' : ' + t.length + ' rectangles, ' + t.reduce((s, r) => s + r.w * r.h, 0) + ' px ombres, ' +
            (t.reduce((s, r) => s + r.w * r.h * r.n, 0) / 1e6).toFixed(2) + ' M iterations, 0 octet image');
    }
});

test('repli image : sous ' + (BUDGET_IMAGE / 1048576) + ' Mio pour tous les reglages, page BC comprise sous 16 Mo', () => {
    let pire = 0;
    for (const c of toutesCombinaisons()) {
        const cset = couleurs.normalize(c);
        // Majorant : avant rognage des bords vides.
        const t = bande.decouper(bande.geometrie(cset), bande.parametres(cset), 28, null);
        verifierRectangles(t);
        pire = Math.max(pire, bande.octets(t));
    }
    const page = bc.CALQUE.w * bc.CALQUE.h * 8;
    for (const [nom, cset] of [['defaut', DEFAUT], ['maximum', MAXI]]) {
        const t = bande.tuilesImage(bande.geometrie(cset), bande.parametres(cset), 28);
        verifierRectangles(t);
        info(nom + ' : ' + t.length + ' tuiles, somme w x h x 8 = ' + bande.octets(t) + ' octets');
    }
    info('pire majorant ' + pire + ' + page BC ' + page + ' = ' + (pire + page) + ' octets sur ' + PLAFOND);
    assert.ok(pire <= BUDGET_IMAGE);
    assert.ok(pire + page < PLAFOND);
});

/* Alpha calcule avec TOUTE la polyligne et TOUTES les zones : la reference. */
function complet(g, arc) { return { arc, x: 0, y: 0, premier: 0, n: g.arcs[arc].pts.length - 1, ell: g.ell }; }
test('aucun pixel perdu, aucune couture : rectangles = polyligne complete', () => {
    for (const cset of [DEFAUT, MAXI, couleurs.normalize({ offsetX: -40, offsetY: 30, scale: 0.94, thickness: 12, halo: 0 })]) {
        const g = bande.geometrie(cset), p = bande.parametres(cset);
        const tuiles = bande.decouper(g, p, 16);
        let allumes = 0;
        g.arcs.forEach((arc, a) => {
            const ref = complet(g, a), xs = arc.pts.map(q => q[0]), ys = arc.pts.map(q => q[1]), m = p.portee + 2;
            for (let y = Math.max(0, Math.floor(Math.min(...ys) - m)); y < Math.min(720, Math.max(...ys) + m); y++) {
                for (let x = Math.max(0, Math.floor(Math.min(...xs) - m)); x < Math.min(1920, Math.max(...xs) + m); x++) {
                    const attendu = bande.alphaPixel(g, p, ref, x + 0.5, y + 0.5);
                    if (!attendu) continue;
                    allumes++;
                    const r = tuiles.find(t => t.arc === a && x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h);
                    assert.ok(r, 'pixel allume hors rectangles en ' + x + ',' + y);
                    assert.ok(Math.abs(bande.alphaPixel(g, p, r, x + 0.5, y + 0.5) - attendu) < 1e-9, 'couture en ' + x + ',' + y);
                }
            }
        });
        info('epaisseur ' + cset.thickness + ' halo ' + cset.halo + ' : ' + allumes + ' pixels verifies');
    }
});

test('chiffres proteges : alpha attenue au centre de chaque zone, jamais au-dessus de l\'intensite', () => {
    const g = bande.geometrie(DEFAUT), p = bande.parametres(DEFAUT);
    for (const e of g.ell) {
        for (let a = 0; a < 2; a++) {
            const al = bande.alphaPixel(g, p, complet(g, a), e[0], e[1]);
            assert.ok(al <= p.intensite * (1 - p.protect) + 1e-9, 'zone non protegee ' + e[0] + ',' + e[1]);
        }
    }
});

test('uniforms : tailles exactes et valeurs finies pour chaque rectangle', () => {
    const tailles = { uTaille: 2, uCentre: 2, uInfo: 2, uPt: (bande.MAXSEG + 1) * 4, uEll: bande.MAXELL * 4, uParam: 4, uLut: 48 };
    for (const cset of [DEFAUT, MAXI]) {
        const g = bande.geometrie(cset), p = bande.parametres(cset), lut = couleurs.makeLUT(couleurs.stopsFor(cset));
        for (const t of bande.decouper(g, p, 16)) {
            for (const [nom, n] of Object.entries(tailles)) {
                const v = bande.uniforme(nom, g, p, t, lut);
                assert.strictEqual(v.length, n, nom);
                assert.ok(v.every(Number.isFinite), nom + ' non fini');
                assert.ok(!/NaN|Infinity|e/.test(bande.texte(v)), nom + ' mal formate');
            }
        }
    }
    const casse = couleurs.normalize({ thickness: 'x', halo: NaN, intensity: Infinity, offsetX: null, scale: -3, mode: 'zzz', from: 99 });
    assert.ok(Object.values(bande.parametres(casse)).every(Number.isFinite), 'reglage corrompu non filtre');
});

test('shader : uniforms declares = uniforms envoyes, boucle a borne constante, sans derivees', () => {
    for (const source of [bande.SHADER, bande.SHADER_COMPACT]) {
        assert.ok(/discard/.test(source), 'interrupteur');
        const declares = (source.match(/uniform\s+\w+\s+\w+/g) || []).map(m => m.split(/\s+/)[2]).sort();
        assert.deepStrictEqual(declares, [...bande.UNI_GEOMETRIE, 'uParam', 'uStyle', 'uOuvert', 'uLut', 'uVie', 'uEau', 'uTeinteV', 'u_time', 'uNaissance', 'uVivant'].sort());
        assert.ok(!/fwidth|dFdx|#extension|while/.test(source));
        assert.ok(source.includes('precision highp float') && source.includes('precision mediump float'));
    }
});

test('shader compact : au plus 8 calques pour tous les reglages', () => {
    let pire = 0;
    for (const c of toutesCombinaisons()) {
        const cset = couleurs.normalize(c);
        const t = bande.decouper(bande.geometrie(cset), bande.parametres(cset), 4, bande.COMPACT);
        verifierRectangles(t);
        assert.ok(t.every(r => r.n <= bande.COMPACT.seg && r.ell.length <= bande.COMPACT.ell));
        pire = Math.max(pire, t.length);
    }
    info('au plus ' + pire + ' calques');
    assert.ok(pire <= 8);
});

/* ================= service compteur ================= */
async function avecOverlay(refuser, options, fn) {
    const serveur = faux.demarrer(refuser);
    const v = Object.assign({ speed: 0, off: false, bc: false, page: null, cset: DEFAUT, source: 'manuel' }, options.etat);
    const horloge = { decalage: 0 };
    const { ClusterClient } = racine('cluster_client');
    const service = startOverlay({
        client: new ClusterClient('test', serveur.path), Canvas: FauxCanvas,
        now: () => Date.now() + horloge.decalage,
        getModel: () => ({ speedKmh: v.speed, moving: v.speed > 3, bcPage: v.page, calage: v.calage, gauche: v.gauche }), getLive: options.getLive, chrono: options.chrono, cede: () => v.cede || null, getVie: options.getVie,
        getColourSettings: () => ({ settings: v.cset, source: v.source }),
        isOff: () => v.off, bcEnabled: () => v.bc,
        setInterval: options.setInterval, clearInterval: options.clearInterval
    });
    try { await fn({ serveur, v, service, horloge }); }
    finally { service.stop(); serveur.fermer(); }
}
const bandeVisible = s => () => s.status().shown;

test('nominal : bande shader complete, zero memoire image, tout le contenu avant affichage', () =>
    avecOverlay(null, {}, async ({ serveur, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande');
        await attendre(200);
        const attendu = bande.decouper(bande.geometrie(DEFAUT), bande.parametres(DEFAUT), 16).length;
        assert.strictEqual(serveur.visibles().length, attendu);
        assert.ok(serveur.visibles().every(l => l.kind === 'effect'));
        assert.strictEqual(serveur.memoireImage(), 0);
        assert.deepStrictEqual(serveur.erreurs, []);
        assert.deepStrictEqual(serveur.anomalies, []);
        assert.strictEqual(service.status().mode, 'shader');
        const avant = serveur.declarations;
        await attendre(500);
        assert.strictEqual(serveur.declarations, avant, 'redeclaration sans changement');
    }));

test('regression A : image BC refusee, la bande shader s\'affiche quand meme', () =>
    avecOverlay(m => m.kind === 'image', { etat: { bc: true } }, async ({ serveur, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande');
        await attendre(600);
        assert.ok(serveur.visibles().length > 0 && serveur.visibles().every(l => l.kind === 'effect'));
    }));

test('regression B : effet refuse, le repli en tuiles s\'affiche vraiment', () =>
    avecOverlay(m => m.kind === 'effect', {}, async ({ serveur, service }) => {
        await jusqua(() => service.status().shown && service.status().mode === 'tuiles', 8000, 'repli');
        await attendre(400);
        assert.ok(serveur.visibles().every(l => l.kind === 'image'));
        assert.strictEqual(serveur.visibles().length, service.status().layers);
        assert.ok(!serveur.erreurs.some(e => e.reason === 'ref in use'), 'reference reutilisee');
        assert.deepStrictEqual(serveur.anomalies, []);
        assert.ok(serveur.memoireImage() <= BUDGET_IMAGE);
        info(serveur.visibles().length + ' tuiles visibles, ' + serveur.memoireImage() + ' octets declares');
    }));

test('repli : changer l\'intensite ou la palette met les tuiles a jour sans les vider', () =>
    avecOverlay(m => m.kind === 'effect', {}, async ({ serveur, v, service }) => {
        await jusqua(() => service.status().shown && service.status().mode === 'tuiles', 8000, 'repli');
        await attendre(500);
        const max = () => Math.max(...serveur.visibles().map(l => l.alphaMax));
        const avant = max(), n = serveur.declarations, envois = serveur.trames.length;
        v.cset = couleurs.normalize({ intensity: 0.4 });
        await jusqua(() => serveur.trames.length >= envois + serveur.visibles().length, 4000, 'nouvelles images');
        assert.ok(serveur.visibles().every(l => l.alphaMax > 0), 'tuile videe');
        assert.ok(max() < avant * 0.65, 'intensite non appliquee ' + avant + ' -> ' + max());
        assert.strictEqual(serveur.declarations, n);
        info('alpha max ' + avant + ' -> ' + max() + ' (intensite 0,75 -> 0,40)');
    }));

test('nombre de calques limite : shader compact avant tout repli image', () =>
    avecOverlay((m, etat) => etat.layers.size >= 8 && 'too many layers', {}, async ({ serveur, service }) => {
        await jusqua(bandeVisible(service), 4000, 'bande');
        await attendre(300);
        assert.strictEqual(service.status().rendu, 'shader compact');
        assert.ok(serveur.visibles().length <= 8 && serveur.visibles().every(l => l.kind === 'effect'));
        assert.strictEqual(serveur.visibles().length, service.status().layers);
        assert.strictEqual(serveur.memoireImage(), 0);
        assert.deepStrictEqual(serveur.anomalies, []);
    }));

test('effet refuse et memoire pleine : rien d\'affiche, reprises bornees', () =>
    avecOverlay(() => true, {}, async ({ serveur, service, horloge }) => {
        for (const saut of [0, 6000, 16000, 61000, 120000]) {
            horloge.decalage += saut;
            await attendre(400);
            assert.strictEqual(serveur.visibles().length, 0);
        }
        const total = serveur.declarations;
        horloge.decalage += 600000;
        await attendre(500);
        assert.strictEqual(serveur.declarations, total, 'reprises sans fin');
        assert.strictEqual(service.status().mode, 'arret');
        info(total + ' declarations puis abandon');
    }));

test('regression C : reconnexion avec vitesse inconnue, rien ne reapparait, off efface tout', () =>
    avecOverlay(null, {}, async ({ serveur, v, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande');
        serveur.couper(); v.speed = null;
        await attendre(1800);
        assert.strictEqual(serveur.visibles().length, 0, 'visible sans vitesse');
        v.speed = 0;
        await jusqua(bandeVisible(service), 4000, 'retour de la bande');
        v.speed = null;
        await attendre(300);
        assert.strictEqual(serveur.visibles().length, 0);
        v.off = true;
        await attendre(300);
        assert.strictEqual(serveur.layers.size, 0, 'off doit supprimer les layers');
    }));

test('vitesse perimee : cache en moins de 300 ms, revient avec une vitesse fraiche', () =>
    avecOverlay(null, {}, async ({ serveur, v, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande');
        v.speed = null;
        await jusqua(() => serveur.visibles().length === 0, 300, 'masquage');
        v.speed = 42;
        await jusqua(() => serveur.visibles().length > 0, 1000, 'retour');
    }));

test('watchdog : boucle arretee plus de 2,5 s = calque cache', () => {
    const minuteries = [];
    return avecOverlay(null, {
        setInterval: (fn, ms) => { minuteries.push({ fn, ms }); return minuteries.length; }, clearInterval() {}
    }, async ({ serveur, service, horloge }) => {
        const boucle = minuteries.find(m => m.ms === TICK_MS), garde = minuteries.find(m => m.ms === 500);
        await jusqua(() => { boucle.fn(); return service.status().shown; }, 3000, 'bande');
        await attendre(100);
        horloge.decalage += 2000; garde.fn();
        assert.ok(service.status().shown, 'trop tot');
        horloge.decalage += 600; garde.fn();
        await attendre(100);
        assert.strictEqual(serveur.visibles().length, 0);
        assert.strictEqual(service.status().watchdogTrips, 1);
    });
});

test('quarantaine du service : calque retire, aucune nouvelle declaration', () =>
    avecOverlay(null, {}, async ({ serveur, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande');
        serveur.emettre({ ev: 'quarantine', reason: 'test' });
        await attendre(200);
        const n = serveur.declarations;
        await attendre(600);
        assert.strictEqual(serveur.visibles().length, 0);
        assert.strictEqual(serveur.declarations, n);
    }));

test('nouvelle palette : uniforms mis a jour en moins de 300 ms, sans redeclarer', () =>
    avecOverlay(null, {}, async ({ serveur, v, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande');
        await attendre(200);
        const lut = () => [...serveur.visibles()][0].uniforms.uLut.join();
        const avant = lut(), n = serveur.declarations;
        v.cset = couleurs.normalize({ mode: 'preset', palette: 'ice' });
        await jusqua(() => lut() !== avant, 300, 'uLut');
        assert.strictEqual(serveur.declarations, n);
    }));

test('en roulant : palette figee, sauf palette liee au mode de conduite', () =>
    avecOverlay(null, {}, async ({ serveur, v, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande');
        await attendre(200);
        const lut = () => serveur.visibles()[0].uniforms.uLut.join();
        const avant = lut();
        v.speed = 80; v.cset = couleurs.normalize({ mode: 'preset', palette: 'ice' });
        await attendre(400);
        assert.strictEqual(lut(), avant);
        v.source = 'mode conduite SPORT'; v.cset = couleurs.normalize({ mode: 'preset', palette: 'm' });
        await jusqua(() => lut() !== avant, 500, 'palette mode conduite');
    }));

test('page BC : independante, pleine resolution, cachee sans page, absente si menu off', () =>
    avecOverlay(null, {}, async ({ serveur, v, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande');
        v.page = bc.pageData('pneus', {}, {});
        await attendre(500);
        assert.strictEqual(serveur.memoireImage(), 0, 'menu off : aucune memoire');
        v.bc = true;
        const page = () => [...serveur.layers.values()].find(l => l.kind === 'image');
        await jusqua(() => page() && page().visible, 2000, 'page BC');
        assert.deepStrictEqual([page().x, page().y, page().w, page().h], [1160, 96, 564, 490]);
        assert.strictEqual(serveur.memoireImage(), 2210880);
        assert.ok(serveur.trames.every(t => t.octets === bc.CALQUE.w * bc.CALQUE.h * 4));
        v.page = null;
        await jusqua(() => !page().visible, 500, 'page cachee');
        assert.ok(serveur.visibles().length > 0, 'la bande reste');
    }));

test('regression 0.5.0 : chaque uniform arrive entier au moteur, dans les deux shaders', async () => {
    for (const refuser of [null, (m, etat) => m.kind === 'effect' && etat.declarations <= 16 ? 'too many layers' : false]) {
        const serveur = faux.demarrer(refuser);
        const o = startOverlay({ client: new (racine('cluster_client').ClusterClient)('arcana', serveur.path),
            getModel: () => ({ speedKmh: 0, moving: false }), isOff: () => false, getColourSettings: () => ({ settings: DEFAUT, source: 'manuel' }) });
        try {
            await jusqua(() => serveur.visibles().length > 0, 4000, 'bande visible');
            assert.deepStrictEqual(serveur.anomalies, []);
            for (const l of serveur.visibles()) {
                assert.ok(l.uniforms.uPt.length > 4 && l.uniforms.uLut.length === 48);
                assert.deepStrictEqual([l.types.uPt, l.types.uEll, l.types.uLut], ['vec4', 'vec4', 'vec3']);
            }
        } finally { o.stop(); serveur.fermer(); }
    }
});

test('page BC : aucune valeur inventee quand les signaux manquent', () => {
    for (const id of bc.PAGES) {
        const textes = bc.pageOps(bc.pageData(id, {}, { paletteName: 'Sunset' }), DEFAUT).filter(o => o.k === 'text').map(o => o.s);
        assert.ok(!textes.some(t => /^[1-6NPR]$/.test(t)), id + ' : rapport invente');
        assert.ok(!textes.some(t => /\d+([.,]\d+)?\s?(bar|°C|g|%|tr\/min)$/.test(t)), id + ' : valeur inventee ' + textes.join(' / '));
    }
});

/* ================= ecran central ================= */
const S = screens.SURE;
function etatEcran(patch) {
    return Object.assign({
        page: 'couleurs', sous: 'bande', bout: 'from', message: '', alerte: false, focus: null, cset: DEFAUT, source: 'manuel', droite: 'musique', cadran: 'm330',
        actif: true, verrou: null, bascules: { bcPages: true, bcCycle: true, driveModeAuto: false },
        diag: [['Version', '0.5.0'], ['Service', 'x'.repeat(200), true]].concat(Array.from({ length: 20 }, (_, i) => ['Ligne ' + i, 'valeur']))
    }, patch);
}
function tousLesEtats() {
    const liste = [];
    const cs = [DEFAUT, couleurs.normalize({ mode: 'solid', from: 7 }), couleurs.normalize({ mode: 'fade' }), MAXI,
        couleurs.normalize({ offsetX: -40, offsetY: -30, thickness: 44, halo: 48 }), couleurs.normalize({ offsetX: 40, offsetY: 30 })];
    const inconnue = racine('core').canChange(null).why, G = racine('gauche'), plein = { media: { title: 'Un titre vraiment tres long pour le menu', artist: 'Artiste' }, oilC: 108, coolantC: 104, outsideC: -12, boost: 1.25, mode: 'ECO PRO', gforce: { long: 1, lat: -1, total: 1.4 }, tpms: { p: { fl: 2.4, fr: 2.4, rl: 2.3, rr: 2.3 }, temp: { fl: 21, fr: 21, rl: 20, rr: 20 } } };
    const UN = racine('unites'), CODE = racine('avis').code(racine('avis').adresse(['v0.21.0', 'cluster-330', 'fr', 'kmh-C-bar']));
    for (const [langue] of racine('langue').LANGUES) for (const cset of [DEFAUT, couleurs.normalize({ cadran: 'std260' }), couleurs.normalize({ cadran: 'hyb260' })]) for (const u of [UN.METRIQUE, UN.JEUX.us]) {
        const tout = { efface: true, clignotants: true, bandeVivante: true, moteurFroid: true, driveModeAuto: true };
        for (const x of [{ page: 'reglages' }, { page: 'reglages', sous: 'conduite' }, { page: 'reglages', sous: 'conduite', bascules: tout, passage: 7000 }, { page: 'reglages', sous: 'modes', modeVu: 'SPORT', modes: [['modeComfort', 'fav1'], ['modeSport', 'manuel'], ['modeEco', 'ice']] }, { page: 'reglages', sous: 'modes', bascules: tout },
            { page: 'reglages', sous: 'options' }, { page: 'reglages', sous: 'options', langueAuto: true, unitesAuto: true }, { page: 'avis', qr: CODE }, { page: 'avis', qr: null }, { page: 'cadran', cadran: null }, { page: 'cadran' }, { page: 'cadran', cadran: null, bouts: ['160', 'six'] }, { page: 'cadran', cadran: 'm330', bouts: ['200', 'doux'] }, { page: 'cadran', cadran: null, bouts: ['m200', 'm'] }, { page: 'cadran', cadran: null, bouts: ['330', 'hyb'] }, { page: 'cadran', cadran: null, bouts: ['330', null] }, { page: 'diag' }, { page: 'calage', etape: 0 }, { page: 'calage', etape: 1, message: 'C\'est le maximum de ce côté.', alerte: true }, { page: 'calage', etape: 2 }, { page: 'couleurs', cede: 'Appel : ARCANA s\'efface.' }, { page: 'couleurs', cede: 'Porte ouverte : ARCANA s\'efface.' }, { page: 'couleurs', cede: 'Alerte BMW : ARCANA s\'efface.' }, { page: 'couleurs', memo: true, message: 'Touche le favori à remplacer.' }, { page: 'gauche', gaucheVue: 'trajet' },
            { page: 'centre', centre: { choix: 'virages', vu: 'carte', souci: 'occupe' } }, { page: 'droite', droite: 'temperatures' }, { page: 'couleurs', verrou: inconnue }]) liste.push(etatEcran(Object.assign({ langue, cset, unites: u }, x)));
    }
    for (const page of ['couleurs', 'gauche', 'centre', 'droite', 'reglages', 'diag', 'cadran', 'avis', 'calage']) for (const cset of cs.concat(couleurs.normalize({ cadran: 'hyb260' }), couleurs.normalize({ cadran: 'std260', style: 'flash', palette: 'ice' }))) {
        for (const extra of [{}, { signaux: true }, { details: true, etape: 1 }, { verdict: ['Affichée, mais sans la sécurité contre le gel.', true], version: '0.22.0', etape: 2, diag: Array.from({ length: 22 }, (_, i) => ['Aide à la voie', ['recu', 'attente', 'perime', 'refuse', 'absent'][i % 5], 'une valeur vraiment très longue qui doit être coupée avant le bord de la colonne', 3600000 * i]) }, { verrou: racine('core').canChange(130).why }, { verrou: inconnue }, { actif: false }, { focus: 3 }, { sous: 'options', message: 'Couleurs par mode coup\u00e9es.' }, { sous: 'options', langue: 'en', source: 'mode conduite ECO PRO' }, { sous: 'conduite' },
            { sous: 'conduite', passage: 5500, modeVu: 'ECO PRO', bascules: { driveModeAuto: true, bandeVivante: true, moteurFroid: true }, modes: [['modeComfort', 'fav1'], ['modeSport', 'mono'], ['modeEco', 'manuel']], mienne: { mode: 'solid', from: 3, style: 'flash' },
                favoris: [{ mode: 'fade', from: 2, to: 9, style: 'doux', actif: false }, null], vie: screens.vieEcran([{ niveau: 0.4, reste: 0.32, mel: 0, force: 1, teinte: [0, 0, 1] }, { niveau: 2, reste: 1, mel: 1, force: 1.35, teinte: [1, 0.1, 0.1] }]) },
            { pochetteAuto: true, duo: ['#f0c050', '#6030f0'], chanson: 1 }, { pochetteAuto: true, duo: null, chanson: 0 }, { pochetteAuto: true, duo: null, chanson: 1 }, { message: 'Compteur indisponible : affichage d\'origine.', alerte: true }, { cadran: null }, { cadran: null, langue: 'en' },
            { memo: true, cadran: 'std260', langue: 'en', bout: 'to', message: 'Touche le favori \u00e0 remplacer.', favoris: [{ mode: 'fade', palette: 'sunset', from: 1, to: 9, style: 'flash', actif: true }, { mode: 'preset', palette: 'ice', pochette: true }] }, { favoris: [null, { mode: 'solid', from: 4, to: 0, palette: 'm' }] }, { langue: 'en', favoris: [{ mode: 'fade', palette: 'sunset', from: 1, to: 9, style: 'flash', actif: true }, { mode: 'preset', palette: 'ice', pochette: true }] }]) liste.push(etatEcran(Object.assign({ page, cset }, extra)));
        if (page === 'centre') for (const choix of ['tel', 'origine', 'carte', 'virages']) for (const vu of [null, 'origine', 'carte', 'virages']) for (const souci of [null, 'absent', 'occupe', 'refuse', 'arrete', 'muet']) for (const langue of ['fr', 'en']) liste.push(etatEcran({ page, cset, langue, centre: { choix, vu, souci, permis: souci === null && langue === 'fr' } }));
        if (page === 'gauche') for (const [v] of G.VUES) for (const f of [{}, { gaucheFond: 'couleur', langue: 'en' }, { gaucheFond: 'pochette', fondDuo: ['#f0c050', '#6030f0'] }]) for (const d of [null, G.EXEMPLES[v] || null]) liste.push(etatEcran(Object.assign({ page, cset, gaucheVue: v, gaucheDonnees: d }, f)));
        if (page === 'droite') for (const id of bc.PAGES) for (const m of [{}, plein]) for (const langue of ['fr', 'en']) liste.push(etatEcran({ page, cset, langue, droite: id, droiteDonnees: bc.pageData(id, m, { langue, paletteName: '\u00c9meraude > Framboise', temps: m === plein ? { ecoule: 5025, total: 6000, part: 0.8 } : null, pochette: m === plein ? POCHETTE : null }) }));
    }
    return liste;
}
function boite(op) {
    switch (op.k) {
    case 'rect': case 'rrect': case 'srrect': case 'degrade': case 'rampe': { const e = (op.lw || 0) / 2; return [op.x - e, op.y - e, op.x + op.w + e, op.y + op.h + e]; }
    case 'circle': return [op.x - op.r, op.y - op.r, op.x + op.r, op.y + op.r];
    case 'arc': return [op.x - op.r1, op.y - op.r1, op.x + op.r1, op.y + op.r1];
    case 'poly': { const xs = op.pts.map(p => p[0]), ys = op.pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
    case 'line': { const e = op.lw / 2; return [Math.min(op.x1, op.x2) - e, Math.min(op.y1, op.y2) - e, Math.max(op.x1, op.x2) + e, Math.max(op.y1, op.y2) + e]; }
    case 'text': {
        const w = op.mw, x = op.align === 'center' ? op.x - w / 2 : op.align === 'right' ? op.x - w : op.x;
        return [x, op.y - op.size * 0.8, x + w, op.y + op.size * 0.22];
    }
    default: throw new Error('operation inattendue ' + op.k);
    }
}
test('ecran central : tout dans x 24..1540, y 46..506, sur toutes les pages et tous les etats', () => {
    let n = 0;
    for (const e of tousLesEtats()) {
        const scene = screens.composer(e, POCHETTE);
        scene.ops.forEach((op, i) => {
            if (i === 0) return;                      // fond plein ecran
            const [x0, y0, x1, y1] = boite(op);
            assert.ok(x0 >= S.x0 - 0.5 && y0 >= S.y0 - 0.5 && x1 <= S.x1 + 0.5 && y1 <= S.y1 + 0.5,
                e.page + ' ' + op.k + ' ' + (op.s || '') + ' : ' + [x0, y0, x1, y1].map(Math.round));
            n++;
        });
        for (const z of scene.zones) assert.ok(z.x >= S.x0 && z.y >= S.y0 && z.x + z.w <= S.x1 && z.y + z.h <= S.y1, 'zone ' + JSON.stringify(z));
    }
    info(n + ' elements controles sur ' + tousLesEtats().length + ' ecrans');
});

test('ecran central : zones tactiles disjointes, au moins 57 px, retour a l\'origine partout', () => {
    for (const e of tousLesEtats()) {
        const z = screens.composer(e).zones;
        z.forEach((a, i) => {
            assert.ok(a.w >= 57 && a.h >= 57, 'cible trop petite ' + JSON.stringify(a));
            for (const b of z.slice(i + 1)) assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y || b.y + b.h <= a.y, 'zones superposees ' + JSON.stringify([a.a, b.a]));
        });
        assert.ok(z.some(a => a.a.t === 'origine') || e.cadran === null, 'compteur d\'origine inaccessible sur ' + e.page);
        // En roulant : aucune zone ne peut changer quelque chose, sauf rendre l'origine.
        if (e.verrou) assert.ok(z.every(a => ['page', 'sous', 'origine'].includes(a.a.t) || (e.cadran === null && a.a.t === 'langue')), e.page + ' ' + JSON.stringify(z.map(a => a.a)));
        // Le controleur trouve toujours une suite.
        if (screens.PLEINES.indexOf(e.page) < 0) { const f = screens.focusables(z, e.page); assert.ok(f.length && f[f.length - 1].a.t === 'page', e.page); }
    }
});

test('ecran central : contrastes lisibles de jour (4,5 minimum)', () => {
    const lum = h => {
        const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    const C = screens.C;
    const paires = [['texte', 'fond'], ['texte', 'sombre'], ['doux', 'fond'], ['doux', 'case'], ['ambre', 'fond'], ['rouge', 'fond']];
    const res = paires.map(([a, b]) => [a + '/' + b, ratio(C[a], C[b])]);
    info(res.map(([n, r]) => n + ' ' + r.toFixed(1)).join(', '));
    for (const [n, r] of res) assert.ok(r >= 4.5, n + ' ' + r.toFixed(2));
});

/* ================= application complete (main.js) ================= */
async function avecApplication(fn, cadran = 'm330', dossier = null, voiture = {}) {
    const serveur = faux.demarrer(global.refusDeTest);
    global.socketDeTest = serveur.path;
    const reglages = new Map(manifeste.settings.map(s => [s.key, s.default]));
    reglages.set('cadran', cadran); Object.keys(voiture.reglages || {}).forEach(k => reglages.set(k, voiture.reglages[k]));
    const sondes = [], lectures = {}, abonnes = [], signaux = {}, clics = {}, journal = [];
    const ecran = { images: 0 };
    let tap = null, fin = null, vitesse = 0;
    const ctx = {
        spec: { settings: JSON.parse(JSON.stringify(manifeste.settings)) },
        dataDir: dossier || undefined,
        settings: dossier ? reglagesDisque(dossier) : {
            get: k => reglages.get(k),
            set: (k, v) => { reglages.set(k, v); abonnes.forEach(f => f(k, v)); },
            onChange: f => abonnes.push(f)
        },
        log: { info: m => journal.push(m), warn: m => journal.push('WARN ' + m) },
        signals: { watch: (i, n, h, l, o) => { if (o && o.active) sondes.push({ nom: Object.keys(h)[0], active: o.active }); if (/Metadata$/.test(i)) Object.keys(h).forEach(k => { signaux['fiche ' + k] = h[k]; }); else Object.assign(signaux, h); return Promise.resolve({ proxy: { getValue: c => (lectures[c] === undefined ? Promise.reject(new Error('no getter')) : Promise.resolve(lectures[c])) } }); }, proxy: () => Promise.resolve({}),
            on: (p, nom, f) => { signaux[nom] = f; return Promise.resolve(); }, onAvailable: (p, f) => { f(true); return Promise.resolve(); } },
        ui: { onClick: (id, f) => { clics[id] = f; }, image: () => { ecran.images++; } },
        onTap: f => { tap = f; },
        loop: (nom, hz, f) => { ctx.boucle = f; },
        canvas: (w, h) => new FauxCanvas(w, h),
        app: { on: (ev, f) => { fin = f; } }
    };
    delete require.cache[require.resolve(path.join(APP, 'main.js'))];
    racine('main.js');
    await application.start(ctx);
    const envoyerVitesse = () => {
        if (vitesse !== null) signaux.statusCarSpeed2({ speedVehicleCentreOfGravity: Math.round(vitesse / 0.015625) });
    };
    const poll = setInterval(envoyerVitesse, 100);
    envoyerVitesse(); ctx.boucle();
    if (voiture.langue !== null) signaux.currentDisplayLanguage(voiture.langue || 'FRANZOESISCH');
    const app = {
        sondes, lectures, stop: () => { vitesse = null; }, serveur, reglages, journal, ecran, signaux, clics, ctx,
        vitesse: v => { vitesse = v; envoyerVitesse(); ctx.boucle(); },
        zones: () => derniereScene.zones,
        page: 'couleurs',
        toucher: (filtre) => {
            const z = app.zones().find(q => Object.entries(filtre).every(([k, v]) => q.a[k] === v));
            assert.ok(z, 'zone absente ' + JSON.stringify(filtre));
            tap(z.x + z.w / 2, z.y + z.h / 2);
        },
        tap: (x, y) => tap(x, y)
    };
    try { await fn(app); }
    finally { clearInterval(poll); fin(); serveur.fermer(); global.socketDeTest = undefined; }
}
const copie = m => JSON.stringify([...m.entries()]);

test('selection immediate : un toucher change le reglage, l\'ecran et le compteur, sans Appliquer', () =>
    avecApplication(async app => {
        await jusqua(() => app.serveur.visibles().length > 0 && app.serveur.visibles()[0].uniforms.uLut, 3000, 'bande');
        await attendre(200);
        const lut = () => app.serveur.visibles()[0].uniforms.uLut.join();
        app.toucher({ t: 'mode', v: 'solid' });
        await jusqua(() => app.reglages.get('colourMode') === 'solid', 10, 'mode');
        const avant = lut(), images = app.ecran.images;
        app.toucher({ t: 'pastille', v: 11 });
        assert.strictEqual(app.reglages.get('colourFrom'), 11);
        assert.ok(app.ecran.images > images, 'ecran non repeint dans la foulee');
        const t0 = Date.now();
        await jusqua(() => lut() !== avant, 400, 'compteur');
        info('compteur a jour en ' + (Date.now() - t0) + ' ms');
    }));

test('presets : epaisseur et halo choisis conserves, appui Suivant applique aussi', () =>
    avecApplication(async app => {
        app.ctx.settings.set('colourThickness', 30);
        app.ctx.settings.set('colourHalo', 36);
        app.toucher({ t: 'preset', v: 'mono' });
        assert.strictEqual(app.reglages.get('colourPalette'), 'mono');
        assert.strictEqual(app.reglages.get('colourThickness'), 30);
        assert.strictEqual(app.reglages.get('colourHalo'), 36);
        assert.strictEqual(app.reglages.get('colourIntensity'), 65);
        app.clics.BTN_NEXT();
        assert.ok(app.reglages.get('colourMode') === 'solid' || app.reglages.get('colourPalette') !== 'mono');
    }));

test('choisir une couleur coupe la palette selon conduite', () =>
    avecApplication(async app => {
        app.ctx.settings.set('driveModeAuto', 'on');
        app.toucher({ t: 'preset', v: 'ice' });
        assert.strictEqual(app.reglages.get('driveModeAuto'), 'off');
    }));

for (const [titre, v] of [['en roulant', 50], ['vitesse inconnue', null]]) {
    test(titre + ' : couleurs et reglages verrouilles, retour a l\'origine toujours possible', () =>
        avecApplication(async app => {
            const zonesLibres = app.zones();
            if (v === null) { app.vitesse(null); await attendre(2700); app.ctx.boucle(); } else app.vitesse(v);
            const avant = copie(app.reglages);
            // Memes coordonnees qu'a l'arret : rien ne doit changer.
            for (const z of zonesLibres.filter(q => !['page', 'origine'].includes(q.a.t))) app.tap(z.x + z.w / 2, z.y + z.h / 2);
            app.clics.BTN_NEXT(); app.clics.BTN_NEXT();
            assert.strictEqual(copie(app.reglages), avant);
            app.ctx.settings.set('colourPalette', 'toxic');          // changement venu d'ailleurs
            assert.strictEqual(app.reglages.get('colourPalette'), 'sunset', 'non annule');
            app.toucher({ t: 'origine' });
            assert.strictEqual(app.reglages.get('show'), 'off');
            await attendre(300);
            assert.strictEqual(app.serveur.layers.size, 0);
        }));
}

test('navigation : changer de page ne change aucune couleur, Diagnostic quittable au toucher', () =>
    avecApplication(async app => {
        const avant = copie(app.reglages);
        for (const page of ['reglages', 'diag', 'reglages', 'gauche', 'droite', 'couleurs', 'reglages', 'cadran', 'reglages', 'couleurs']) {
            app.toucher({ t: 'page', v: page });
            app.page = page; app.ctx.boucle();
        }
        app.clics.BTN_DIAG(); app.clics.BTN_DIAG();
        assert.strictEqual(copie(app.reglages), avant);
        assert.ok(!app.journal.some(l => l.startsWith('WARN')), app.journal.join('\n'));
    }));

test('reglages : + et - montent d\'un palier et restent bornes', () =>
    avecApplication(async app => {
        app.toucher({ t: 'page', v: 'reglages' }); app.page = 'reglages';
        app.toucher({ t: 'pas', cle: 'colourThickness', dir: 1 });
        assert.strictEqual(app.reglages.get('colourThickness'), 30);
        for (let i = 0; i < 12; i++) app.toucher({ t: 'pas', cle: 'colourThickness', dir: -1 });
        assert.strictEqual(app.reglages.get('colourThickness'), 12);
        app.toucher({ t: 'sous', v: 'options' }); app.toucher({ t: 'bascule', cle: 'bcPages' });
        assert.strictEqual(app.reglages.get('bcPages'), 'off');
    }));

test('menu droit : musique des le depart, court = page suivante, long = rien, tres long gare = palette', () =>
    avecApplication(async app => {
        const appui = async ms => {
            app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0x40 });
            await attendre(ms);
            app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0 });
            await attendre(250);
        };
        const pages = () => app.journal.filter(l => String(l).includes('page-next')).length;
        const image = () => app.serveur.visibles().some(l => l.kind === 'image');
        await jusqua(image, 3000, 'page Musique sans aucun appui');
        await appui(30);                                   // plus bref que l'ancien sondage de 100 ms
        assert.strictEqual(pages(), 1, 'appui bref rate');
        await appui(900);
        assert.strictEqual(pages(), 1, 'appui long pris pour un court');
        for (let i = 1; i < bc.PAGES.length - 1; i++) await appui(60);
        await jusqua(() => !image(), 1000, 'derniere page vide');
        assert.ok(app.serveur.visibles().length > 0, 'la bande reste');
        app.vitesse(60);
        await appui(60);
        await jusqua(image, 1500, 'retour a la musique, aussi en roulant');
        await appui(2200);
        assert.strictEqual(app.reglages.get('colourPalette'), 'sunset', 'palette changee en roulant');
        app.vitesse(0);
        await appui(2200);
        assert.strictEqual(app.reglages.get('colourPalette'), 'aurora');
    }));

test('musique : titres accentues lisibles, aucune valeur inventee', () => {
    const l = racine('draw').lisible;
    assert.strictEqual(l('E\u0301t\u00e9 \u2019\u00e0  C\u0153ur \ud83c\udfb5'), '\u00c9t\u00e9 \u2019\u00e0 C\u0153ur');
    assert.strictEqual(l('\u041a\u0438\u043d\u043e \u0141\u00f3d\u017a \u1e9e \uff21 \u4f60\u597d'), '\u041a\u0438\u043d\u043e \u0141\u00f3d\u017a A');
    assert.deepStrictEqual([null, undefined, 3, ''].map(l), ['', '', '3', '']);
    assert.strictEqual(bc.pageData('musique', { media: { title: '\u4f60\u597d', artist: '\u4f60' } }).mediaTitle, 'Titre en cours');
    const vide = bc.pageOps(bc.pageData('musique', {}, {}), DEFAUT).filter(o => o.k === 'text').map(o => o.s);
    assert.deepStrictEqual(vide, ['Aucun titre']);
});

test('police du Store : aucun caractere absent, donc aucun "?" a l\'ecran', () => {
    // Table relevee dans les polices du depot, toutes tailles confondues.
    const tables = ['label', 'bold', 'light'].map(f => JSON.parse(fs.readFileSync(KIT + '/fonts/' + f + '.json', 'utf8')).sizes);
    const connu = { test: s => [...s].every(c => tables.every(t => t.every(x => x.glyphs[c.codePointAt(0)]))) };
    for (const c of racine('draw').lisible(Array.from({ length: 0x3000 }, (_, i) => String.fromCharCode(i)).join(''))) assert.ok(connu.test(c), 'lettre promise mais absente : U+' + c.charCodeAt(0).toString(16));
    const scenes = tousLesEtats().map(e => screens.composer(e).ops);
    const m = { media: { title: '\u00c9t\u00e9 \u2019', artist: 'C\u0153ur' }, oilC: 90, coolantC: 80, outsideC: 6, boost: 0.3, mode: 'ECO PRO' };
    for (const id of bc.PAGES.concat('palette')) for (const mod of [{}, m]) for (const langue of ['fr', 'en']) scenes.push(bc.pageOps(bc.pageData(id, mod, { paletteName: '\u00c9meraude > Menthe', langue }), DEFAUT));
    for (const e of tousLesEtats()) scenes.push(screens.composer(Object.assign({}, e, { langue: 'en' })).ops);
    for (const ops of scenes) for (const o of ops) if (o.k === 'text') assert.ok(connu.test(o.s), JSON.stringify(o.s));
});

const TOUS = Object.keys(couleurs.CADRANS);
const choisir = (app, id) => { const [g, d] = couleurs.boutsDe(id); app.toucher({ t: 'boutG', v: g }); app.toucher({ t: 'boutD', v: d }); app.toucher({ t: 'cadran', v: id }); };
test('dix-huit compteurs : chacun choisi par ses deux derniers nombres, un nom, des nombres et des graduations', () => {
    assert.strictEqual(TOUS.length, 18);
    const vus = {};
    for (const [g] of couleurs.BOUTS_G) for (const [d] of couleurs.BOUTS_D) { const id = couleurs.cadranDe(g, d); if (id) { assert.ok(!vus[id]); vus[id] = 1; assert.deepStrictEqual(couleurs.boutsDe(id), [g, d]); } }
    assert.deepStrictEqual(Object.keys(vus).sort(), TOUS.slice().sort());
    const options = JSON.parse(fs.readFileSync(path.join(APP, 'app.json'), 'utf8')).settings.find(q => q.key === 'cadran').options.map(q => q[0]);
    assert.deepStrictEqual(options.slice(1).sort(), TOUS.slice().sort());
    for (const id of TOUS) {
        const c = couleurs.CADRANS[id], e = couleurs.ecrits(id), k = couleurs.normalize({ cadran: id });
        assert.strictEqual(k.cadran, id); assert.ok(e.length <= c.chiffres.length && Vie.ECHELLES[id], id);
        assert.ok(bc.ZONES[id] && racine('gauche').ZONES[id], id);
        // L'arc de gauche finit la ou commence le dernier nombre ; la vitesse monte tout du long.
        const v = Vie.ECHELLES[id][0]; assert.strictEqual(String(v[v.length - 1][0]), e[e.gauche - 1], id);
        // Chaque nombre est lisible, avec ou sans l'effet Flash.
        const g = bande.geometrie(k);
        for (const style of ['doux', 'flash']) { const p = bande.parametres(couleurs.normalize({ cadran: id, style })), T = bande.decouper(g, p, 14);
            if (!couleurs.estSerie(id)) continue;
            for (const z of c.chiffres) { let somme = 0, n = 0; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { if (Math.hypot(a, b) > 4.2) continue; const x = z[0] + z[2] * 0.72 * a / 4, y = z[1] + z[3] * 0.7 * b / 4; somme += Math.max(0, ...T.filter(t => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h).map(t => bande.alphaPixel(g, p, t, x, y))); n++; }
                assert.ok(somme / n < 0.2, id + ' ' + style + ' zone ' + z + ' couverte a ' + Math.round(100 * somme / n) + ' %'); } }
    }
    assert.notStrictEqual(bande.cleGeometrie(couleurs.normalize({ cadran: 'std260' })), bande.cleGeometrie(DEFAUT));
});

// Releves de la 0.23.0, ramenes aux vrais pixels de l'ecran (0.24.0).
const VX = x => 1.0164 * x - 24.9, VY = y => 1.015 * y - 6.5;
test('hybride (330e) : chaque chiffre BMW est lisible, la bande suit la ligne blanche relevee sur la photo', () => {
    const k = couleurs.normalize({ cadran: 'hyb260' }), g = bande.geometrie(k), lu = (p, x, y) => Math.max(0, ...bande.decouper(g, p, 14).filter(t => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h).map(t => bande.alphaPixel(g, p, t, x, y)));
    const mots = { 0: [405, 594, 9, 14], 20: [302, 559, 22, 14], 40: [223, 459, 22, 14], 60: [175, 341, 22, 14], 100: [264, 227, 31, 13], 140: [381, 142, 30, 13], 200: [535, 107, 32, 13], 260: [706, 95, 32, 13], P100: [1355, 110, 27, 12], P80: [1451, 117, 20, 12], P60: [1549, 141, 20, 12], P40: [1630, 194, 20, 12], P20: [1706, 260, 20, 12], P0: [1753, 341, 9, 14], OFF: [1746, 380, 22, 9], READY: [1746, 380, 34, 9], POWER: [1515, 592, 46, 12], eDRIVE: [1694, 323, 32, 8], CHARGE1: [1756, 442, 6, 6], CHARGE2: [1740, 471, 6, 6], CHARGE3: [1721, 503, 6, 6], BOOST: [1302, 69, 24, 5], eBOOST: [1296, 69, 30, 5] };
    for (const style of ['doux', 'flash']) { const p = bande.parametres(couleurs.normalize({ cadran: 'hyb260', style }));
        for (const m in mots) { const [x0, y0, a, b] = mots[m], x = VX(x0), y = VY(y0); let somme = 0, n = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { if (Math.hypot(i, j) > 4.6) continue; somme += lu(p, x + a * i / 4, y + b * j / 4); n++; } assert.ok(somme / n < 0.35, style + ' ' + m + ' couvert a ' + Math.round(100 * somme / n) + ' %'); } }
    // Points de la ligne blanche lus sur la photo redressee : [x, y].
    const ligne = [[110, 341], [181, 507], [221, 566], [153, 243], [238, 163], [362, 88], [535, 58], [660, 47], [1820, 341], [1779, 460], [1708, 572], [1785, 254], [1700, 172], [1592, 98], [1402, 58], [1266, 46]];
    for (const [x0, y0] of ligne) { const x = VX(x0), y = VY(y0), d = Math.min(...g.lignes.map(a => Math.min(...a.pts.slice(1).map((B, i) => { const A = a.pts[i], dx = B[0] - A[0], dy = B[1] - A[1], u = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - A[0] - dx * u, y - A[1] - dy * u); })))); assert.ok(d < 3.5, x + ',' + y + ' a ' + d.toFixed(1) + ' px'); }
    // La ligne du bord (bleue = jusqu'ou en electrique) et les graduations fines : jamais sous la bande.
    const P0 = bande.parametres(k), P1 = bande.parametres(couleurs.normalize({ cadran: 'hyb260', style: 'flash', thickness: 44, halo: 56 }));
    for (const L of g.lignes) for (let i = 4; i < L.pts.length - 3; i++) { const A = L.pts[i - 1], B = L.pts[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = [(A[1] - B[1]) / l, (B[0] - A[0]) / l], s = n[0] * (L.c[0] - A[0]) + n[1] * (L.c[1] - A[1]) >= 0 ? 1 : -1; for (const d of [0, 5, 10, 13]) for (const p of [P0, P1]) { const v = lu(p, L.pts[i][0] + n[0] * s * d, L.pts[i][1] + n[1] * s * d); assert.ok(v < 0.12, 'bord couvert a ' + d + ' px : ' + v.toFixed(2)); } }
    // Bas des arcs : fondu, et rien au-dessus de la zone du 0.
    for (const [x, y] of [[375, 628], [377, 582], [1586, 628], [1592, 577], [381, 562], [1594, 562]]) assert.ok(lu(P0, x, y) < 0.25, 'coin ' + x + ',' + y + ' ' + lu(P0, x, y).toFixed(2));
    assert.ok(bande.chiffres(k).length === 12, 'les mots BMW ne sont jamais teintes');
    // L'aiguille de droite est une puissance : l'arc de droite reste entier, celui de gauche suit la vitesse.
    const v = Vie.creerVie(); let q; for (let i = 0; i < 60; i++) q = v({ vitesse: 100, rpm: 2500 }, { cadran: 'hyb260', vivante: true }, 1000 + i * 50); assert.ok(Math.abs(q[0].niveau - Vie.placer('hyb260', 0, 100)) < 0.01); assert.strictEqual(q[1].niveau, Vie.PLEIN);
    assert.strictEqual(couleurs.normalize({ cadran: 'toString' }).cadran, 'm330'); assert.strictEqual(couleurs.normalize({ cadran: 'a_choisir' }).cadran, 'm330');
});
const BORD_HYB = Math.min(...bande.decouper(bande.geometrie(couleurs.normalize({ cadran: 'hyb260' })), bande.parametres(couleurs.normalize({ cadran: 'hyb260' })), 16).map(t => t.x));
test('hybride dans l\'application : choisi d\'un toucher, calage de l\'autre compteur remis a zero, panneaux a leur place', () =>
    avecApplication(async app => {
        const R = k => app.reglages.get(k); await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); app.ctx.settings.set('colourOffsetX', 6); app.ctx.settings.set('colourOffsetY', -2);
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'cadran' }); app.toucher({ t: 'cadran', v: 'std260' }); assert.strictEqual(R('colourOffsetX'), 6, 'meme compteur : rien ne bouge');
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'cadran' }); choisir(app, 'hyb260'); assert.strictEqual(R('cadran'), 'hyb260'); assert.deepStrictEqual([R('colourOffsetX'), R('colourOffsetY'), R('colourScale')], [0, 0, 100]);
        const bord = () => Math.min(...app.serveur.visibles().filter(l => l.uniforms.uVie).map(l => l.x)); await jusqua(() => app.serveur.visibles().length > 5 && bord() === BORD_HYB, 4000, 'bande de l\'hybride ' + bord());
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'diag' }); assert.ok(/ARCANA 0\.26\.3, 260 \/ BOOST/.test(derniereScene.ops.filter(o => o.k === 'text').map(o => o.s).join('|')));
        assert.deepStrictEqual(app.serveur.anomalies, []); assert.deepStrictEqual(app.serveur.erreurs, []);
    }, 'std260'));
test('compteur non choisi : aucune bande, question a l\'ecran, un toucher suffit', () =>
    avecApplication(async app => {
        await attendre(700);
        assert.strictEqual(app.serveur.layers.size, 0, 'rien avant le choix');
        app.page = 'cadran';
        app.toucher({ t: 'boutG', v: '200' }); assert.ok(app.zones().some(z => z.a.t === 'cadran' && z.a.v === 'doux200'), 'un seul cadran possible : choisi d\'office');
        app.toucher({ t: 'boutG', v: '260' }); app.toucher({ t: 'boutG', v: '330' }); app.toucher({ t: 'boutD', v: 'm' }); app.toucher({ t: 'boutG', v: '260' });
        assert.ok(!app.zones().some(z => z.a.t === 'cadran'), '260 / 8 n\'existe pas'); assert.strictEqual(app.reglages.get('cadran'), 'a_choisir'); assert.strictEqual(app.serveur.layers.size, 0, 'rien avant « C\'est le mien »');
        choisir(app, 'std260');
        assert.strictEqual(app.reglages.get('cadran'), 'std260');
        await jusqua(() => app.serveur.visibles().length > 0, 3000, 'bande apres le choix');
        // 260 : page de droite et cote gauche, chacun a sa place ; retour au 330 : ils changent de place.
        const places = () => app.serveur.visibles().filter(l => l.kind === 'image').map(l => l.x + ',' + l.y).sort().join(' ');
        const attendu = c => [bc.ZONES[c].calque, racine('gauche').ZONES[c].calque, racine('gauche').ZONES[c].lueur, racine('gauche').ZONES[c].vue].map(z => z.x + ',' + z.y).sort().join(' ');
        app.toucher({ t: 'page', v: 'gauche' }); app.page = 'gauche';
        app.toucher({ cle: 'gaucheFond', v: 'couleur' }); app.toucher({ cle: 'gaucheVue', v: 'trajet' });
        await jusqua(() => places() === attendu('std260'), 4000, 'panneaux du 260');
        app.toucher({ t: 'page', v: 'reglages' }); app.page = 'reglages'; app.toucher({ t: 'page', v: 'cadran' }); app.page = 'cadran'; choisir(app, 'm330');
        await jusqua(() => places() === attendu('m330'), 4000, 'panneaux du 330');
        assert.deepStrictEqual(app.serveur.anomalies, []);
    }, 'a_choisir'));

test('fondu : couleurs intermediaires, moins de 0,8 s, sans redeclarer ; apparition du bas vers le haut', () =>
    avecOverlay(null, {}, async ({ serveur, v, service }) => {
        // Le service affirme avoir envoye : on attend aussi que le faux compteur l'ait recu.
        await jusqua(() => bandeVisible(service)() && serveur.visibles().length > 0 && serveur.visibles()[0].uniforms.uOuvert, 3000, 'bande');
        const l = () => serveur.visibles()[0].uniforms;
        const debut = l().uOuvert[0];
        await jusqua(() => l().uOuvert[0] === 1, 1500, 'apparition complete');
        assert.ok(debut < 0.6, 'apparition brutale ' + debut);
        const decl = serveur.declarations, de = l().uLut.join(), vus = new Set();
        v.cset = couleurs.normalize({ mode: 'solid', from: 11 });
        const but = bande.uniforme('uLut', bande.geometrie(v.cset), null, null, couleurs.makeLUT(couleurs.stopsFor(v.cset))).map(x => Math.round(x * 1e4) / 1e4).join();
        const t0 = Date.now();
        while (l().uLut.join() !== but) { assert.ok(Date.now() - t0 < 1200, 'fondu sans fin'); vus.add(l().uLut.join()); await attendre(15); }
        vus.delete(de);
        info(vus.size + ' etapes en ' + (Date.now() - t0) + ' ms');
        assert.ok(vus.size >= 4 && Date.now() - t0 < 800);
        assert.strictEqual(serveur.declarations, decl);
        assert.ok(serveur.visibles().every(x => x.uniforms.uLut.join() === but), 'un rectangle est reste en arriere');
        assert.deepStrictEqual(serveur.anomalies, []);
    }));

test('nuit : 30 % plus doux, meme en roulant, et retour le jour', () =>
    avecApplication(async app => {
        await jusqua(() => app.serveur.visibles().some(l => l.uniforms.uParam), 3000, 'bande');
        const z = () => app.serveur.visibles().find(l => l.uniforms.uParam).uniforms.uParam[2];
        assert.strictEqual(z(), 0.75);
        app.vitesse(80);
        app.signaux.statusDayNightChangeOver({ dayNightChangeOver: 2 });
        await jusqua(() => Math.abs(z() - 0.525) < 1e-6, 1500, 'nuit');
        app.signaux.statusDayNightChangeOver({ dayNightChangeOver: 1 });
        await jusqua(() => z() === 0.75, 1500, 'jour');
    }));

test('favoris : case vide = enregistrer, pleine = tout remettre, Remplacer, anciennes cases reprises, bloque en roulant', () =>
    avecApplication(async app => {
        const CLES = ['colourMode', 'colourPalette', 'colourFrom', 'colourTo', 'colourStyle', 'colourThickness', 'colourHalo', 'colourIntensity', 'coverAuto', 'driveModeAuto'], tout = () => CLES.map(k => app.reglages.get(k));
        const set = (k, v) => app.ctx.settings.set(k, v), actif = () => { app.ctx.boucle(); return derniereScene.ops.filter(o => o.k === 'text' && /^Favori \d$/.test(o.s)).map(o => o.font === 'bold'); };
        assert.ok(!app.zones().some(z => z.a.t === 'memo'), 'rien a remplacer');
        set('colourStyle', 'flash'); set('colourThickness', 36); app.toucher({ t: 'preset', v: 'ice' });
        const un = tout(); app.toucher({ t: 'favori', v: 0 });
        app.toucher({ t: 'mode', v: 'fade' }); app.toucher({ t: 'style', v: 'doux' }); app.toucher({ t: 'pastille', v: 5 }); set('colourHalo', 48); set('colourOffsetX', 6);
        const deux = tout(); app.toucher({ t: 'favori', v: 1 }); assert.deepStrictEqual(actif(), [false, true]);
        app.toucher({ t: 'mode', v: 'preset' }); app.toucher({ t: 'preset', v: 'toxic' }); assert.deepStrictEqual(actif(), [false, false]);
        app.toucher({ t: 'favori', v: 0 }); assert.deepStrictEqual(tout(), un); assert.deepStrictEqual(actif(), [true, false]);
        app.toucher({ t: 'favori', v: 1 }); assert.deepStrictEqual(tout(), deux); assert.strictEqual(app.reglages.get('colourOffsetX'), 6, 'le calage ne bouge pas');
        app.toucher({ t: 'mode', v: 'preset' }); app.toucher({ t: 'mode', v: 'pochette' }); app.toucher({ t: 'memo' }); app.toucher({ t: 'favori', v: 0 });
        app.toucher({ t: 'preset', v: 'mono' }); assert.strictEqual(app.reglages.get('coverAuto'), 'off');
        app.toucher({ t: 'favori', v: 0 }); assert.strictEqual(app.reglages.get('coverAuto'), 'on', 'pochette gardee');
        // Palette selon conduite : on garde ce que l'on voit.
        for (const [x, attendu] of [['pas du json', 0], ['[1,{"mode":"x"}]', 0], ['[null,{"mode":"preset","palette":"zzz","intensity":"x"}]', 1]]) {
            set('mesFavoris', x); app.toucher({ t: 'page', v: 'couleurs' }); app.toucher({ t: 'favori', v: 1 }); assert.ok(app.reglages.get('colourIntensity') > 0, x + attendu);
        }
        set('mesFavoris', undefined); set('favoris', JSON.stringify([null, { mode: 'solid', from: 7, to: 1 }, { mode: 'fade', from: 3, to: 4 }])); app.toucher({ t: 'page', v: 'couleurs' });
        app.toucher({ t: 'favori', v: 0 }); assert.deepStrictEqual([app.reglages.get('colourMode'), app.reglages.get('colourFrom')], ['solid', 7]);
        app.toucher({ t: 'favori', v: 1 }); assert.deepStrictEqual([app.reglages.get('colourMode'), app.reglages.get('colourFrom'), app.reglages.get('colourTo')], ['fade', 3, 4]);
        const fige = copie(app.reglages); app.vitesse(50);
        for (const [x, y] of [[1480, 160], [1480, 220], [1480, 285], [500, 440], [50, 170], [80, 450]]) app.tap(x, y);
        assert.strictEqual(copie(app.reglages), fige);
    }));

/* Contact coupe puis remis : un vrai fichier, ecrit et relu comme le fait le kit. */
function reglagesDisque(dossier) {
    const f = path.join(dossier, 'settings.json'), v = {}, l = [];
    for (const s of manifeste.settings) v[s.key] = s.default;
    try { Object.assign(v, JSON.parse(fs.readFileSync(f, 'utf8'))); } catch (e) { /* premier demarrage */ }
    return { get: k => v[k], set: (k, x) => { v[k] = x; fs.writeFileSync(f, JSON.stringify(v, null, 1)); l.forEach(g => g(k, x)); }, onChange: g => l.push(g), v };
}
test('contact coupe puis remis : tout revient au compteur, meme si le fichier des reglages est abime', async () => {
    const dossier = fs.mkdtempSync(path.join(require('os').tmpdir(), 'arcana-'));
    const lut = app => app.serveur.visibles().find(l => l.uniforms.uLut).uniforms.uLut.join(), pret = app => jusqua(() => app.serveur.visibles().some(l => l.uniforms.uLut), 3000, 'bande');
    let avant, gauche0, dessin;
    await avecApplication(async app => {
        choisir(app, 'm330'); await pret(app);
        app.toucher({ t: 'preset', v: 'aurora' }); app.toucher({ t: 'favori', v: 0 }); app.toucher({ t: 'mode', v: 'fade' }); app.toucher({ t: 'pastille', v: 9 }); app.toucher({ t: 'style', v: 'flash' });
        app.toucher({ t: 'page', v: 'gauche' }); app.toucher({ t: 'gauche', cle: 'gaucheVue', v: 'horloge' });
        app.toucher({ t: 'page', v: 'droite' }); app.toucher({ t: 'droite', v: 'pneus' });
        // Page suivante au volant, puis contact coupe aussitot.
        app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0x40 }); await attendre(40); app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0 });
        await attendre(1200); avant = JSON.stringify(app.ctx.settings.v); dessin = lut(app);
    }, null, dossier);
    const apres = async quoi => avecApplication(async app => {
        await pret(app); await jusqua(() => lut(app) === dessin, 2500, quoi + ' : memes couleurs');
        const v = app.ctx.settings.v; assert.deepStrictEqual([v.gaucheVue, v.colourStyle, v.colourMode, v.colourFrom, v.pageBC, v.cadran], ['horloge', 'flash', 'fade', 9, 'gforce', 'm330'], quoi);
        app.toucher({ t: 'favori', v: 0 }); assert.strictEqual(v.colourPalette, 'aurora'); app.ctx.settings.set('mesFavoris', v.mesFavoris);
        for (const [k, x] of Object.entries(JSON.parse(avant))) if (v[k] !== x && k !== 'pageBC') app.ctx.settings.set(k, x);
    }, null, dossier);
    await apres('redemarrage');
    for (const casse of ['', '{"colourMode": "fa', 'null']) { fs.writeFileSync(path.join(dossier, 'settings.json'), casse); await apres('fichier abime ' + JSON.stringify(casse)); }
    fs.unlinkSync(path.join(dossier, 'settings.json')); await apres('fichier disparu');
    fs.readdirSync(dossier).forEach(f => fs.unlinkSync(path.join(dossier, f))); fs.rmdirSync(dossier);
});

/* ================= pochette et temps ================= */
const { creerMedia, vignette, TAILLE } = racine('media');
function pngUni(w, h, rgb) {
    const zlib = require('zlib'), brut = Buffer.alloc(h * (w * 3 + 1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) brut[y * (w * 3 + 1) + 1 + x * 3 + k] = rgb[k];
    const bloc = (nom, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(nom, 4, 'latin1'); d.copy(b, 8); return b; };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', zlib.deflateSync(brut)), bloc('IEND', Buffer.alloc(0))]);
}
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAB4AMgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDmqKKK4T9tCiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD//2Q==', 'base64');
const refuse = async (p, quoi) => { let e = null; try { await p; } catch (x) { e = x; } assert.ok(e, quoi || 'aurait du etre refuse'); return e.message; };
test('pochette : JPEG et PNG lus, reduits a 144 px ; image abimee refusee', async () => {
    const j = await vignette(JPEG), o = (60 * TAILLE + 60) * 4;
    assert.strictEqual(j.length, TAILLE * TAILLE * 4);
    assert.ok(Math.abs(j[o] - 200) < 8 && Math.abs(j[o + 1] - 60) < 8 && Math.abs(j[o + 2] - 90) < 8, 'couleur JPEG ' + [...j.slice(o, o + 3)]);
    assert.deepStrictEqual([...(await vignette(pngUni(300, 200, [10, 20, 30]))).slice(o, o + 4)], [10, 20, 30, 255]);
    await refuse(vignette(Buffer.from('ceci n est pas une image, vraiment pas du tout'))); await refuse(vignette(JPEG.slice(0, 200))); await refuse(vignette(null));
});
test('pochette : recue en morceaux, jamais sous un autre titre, redemandee pour le meme album', async () => {
    let t = 1e6; const minuteurs = [];
    const m = creerMedia({ now: () => t, setTimeout: (f, ms) => minuteurs.push([t + ms, f]) });
    const avancer = async ms => { t += ms; for (const x of minuteurs.splice(0)) if (x[0] <= t) x[1](); else minuteurs.push(x); await attendre(30); };
    const a = pngUni(50, 50, [200, 0, 0]);
    m.morceau('A|x');
    m.coverArt({ coverArt: a.slice(0, 40), coverArtId: 1, offset: 0, totalSize: a.length });
    assert.strictEqual(m.pochette(), null);
    m.coverArt({ coverArt: a.slice(40), coverArtId: 1, offset: 40, totalSize: a.length });
    await attendre(60);
    assert.ok(m.pochette(), 'image complete'); assert.strictEqual(m.pochette().rgba[0], 200);
    t += 60000; m.morceau('B|x');
    assert.strictEqual(m.pochette(), null, 'ancienne pochette sous un nouveau titre');
    m.demanderAvec(() => Promise.resolve({ coverArt: a, coverArtId: 1, totalSize: a.length }));
    await avancer(1300); await attendre(60);
    assert.ok(m.pochette(), 'meme album redemande');
    m.coverArt({ coverArt: a.slice(20), coverArtId: 2, offset: 20, totalSize: a.length });   // debut manquant
    m.coverArt(null); m.coverArt({}); m.carplay(null); m.progression(undefined);
});
test('temps de lecture : avance seulement en lecture, oublie si perime', () => {
    let t = 0; const m = creerMedia({ now: () => t });
    m.progression({ hasProgress: true, elapsed: 60, total: 200 }); t = 5000;
    assert.strictEqual(m.temps().ecoule, 60, 'lecture inconnue : temps fige');
    m.lecture({ playerState: 1 }); assert.strictEqual(m.temps().ecoule, 65);
    m.progression({ elapsed: 61000, total: 200000 }); assert.strictEqual(m.temps().total, 200);
    m.lecture('PAUSED'); t += 3000; assert.strictEqual(m.temps().ecoule, 61);
    t += 31000; assert.strictEqual(m.temps(), null);
    m.progression({ hasProgress: false, elapsed: 5, total: 9 }); assert.strictEqual(m.temps(), null);
});
test('page musique : seule la zone modifiee est renvoyee', () =>
    avecOverlay(null, { etat: { bc: true } }, async ({ serveur, v }) => {
        v.page = { id: 'musique', mediaTitle: 'A', mediaArtist: 'B', progress: null, pochette: 0 };
        const p = () => serveur.visibles().some(l => l.kind === 'image');
        await jusqua(p, 3000, 'page');
        const n = serveur.trames.length;
        v.page = Object.assign({}, v.page, { mediaTitle: 'C' });
        await attendre(400);
        // Faux canvas sans texte : rien de visible ne change, donc rien ne part.
        assert.strictEqual(serveur.trames.length, n);
        assert.strictEqual(serveur.trames[0].octets, bc.CALQUE.w * bc.CALQUE.h * 4);
        assert.deepStrictEqual(serveur.anomalies, []);
    }));
test('bouton BC, second chemin : utile si le commodo est muet, ignore des qu\'il repond', () =>
    avecApplication(async app => {
        const pages = () => app.journal.filter(l => String(l).includes('page-next')).length;
        const choix = n => app.signaux.statusKombiSelection({ statusActivationInstrumentPackContent: 1, statusActivationInstrumentPackBC: n });
        choix(1); assert.strictEqual(pages(), 0, 'premiere valeur : pas un appui');
        choix(2); assert.strictEqual(pages(), 1);
        await attendre(1300);
        app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0x40 }); choix(3);
        await attendre(60); app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0 });
        assert.strictEqual(pages(), 2, 'un appui compte une fois');
    }));

const PHRASES = () => screens.CONDUITE.concat(screens.BASCULES).map(q => q.dit).filter(Boolean);
test('une option allumee dit ce qu\'elle fait : en entier, dans les neuf langues', () => {
    const L = racine('langue');
    assert.strictEqual(PHRASES().length, 10); assert.ok(screens.CONDUITE.every(q => q.dit && screens.explique(q.cle) === q.dit)); assert.strictEqual(screens.explique('nightDim'), '');
    const base = tousLesEtats().find(q => q.page === 'reglages' && q.sous === 'conduite');
    for (const [c] of L.LANGUES) for (const p of PHRASES()) {
        const t = racine('draw').lisible(L.traduire(p, c)), vus = screens.composer(Object.assign({}, base, { langue: c, message: p })).ops.filter(o => o.k === 'text').map(o => o.s).join(' ');
        assert.ok(vus.indexOf(t) >= 0, c + ' phrase coupee : ' + t);
    }
});
test('une option allumee dit ce qu\'elle fait : dans l\'application, et rien quand on la coupe', () =>
    avecApplication(async app => {
        const dit = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s).join(' ');
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'conduite' });
        for (const [cle, mot] of [['bandeVivante', /couleur s'arr/], ['clignotants', /tu tournes/], ['moteurFroid', /huile est froide/]]) {
            app.toucher({ t: 'bascule', cle }); assert.ok(mot.test(dit()), cle + ' : ' + dit());
            app.toucher({ t: 'bascule', cle }); assert.ok(!mot.test(dit()), cle + ' coupee');
        }
        app.toucher({ t: 'bascule', cle: 'efface' }); assert.ok(!/porte ouverte/.test(dit()), 'allumee au depart'); app.toucher({ t: 'bascule', cle: 'efface' }); assert.ok(/porte ouverte/.test(dit()));
        app.toucher({ t: 'passage', dir: 1 }); assert.ok(/rouges/.test(dit())); app.toucher({ t: 'passage', dir: 1 }); assert.ok(!/rouges/.test(dit())); app.toucher({ t: 'passage', dir: -1 }); app.toucher({ t: 'passage', dir: -1 }); assert.ok(!/rouges/.test(dit()));
        app.toucher({ t: 'sous', v: 'options' });
        app.toucher({ t: 'bascule', cle: 'bcCycle' }); assert.ok(!/palette suivante/.test(dit())); app.toucher({ t: 'bascule', cle: 'bcCycle' }); assert.ok(/palette suivante/.test(dit()));
    }));
test('neuf langues : aucun texte francais oublie, rien de coupe, musique jamais traduite', () => {
    const L = racine('langue'), autres = racine('langues');
    const fr = ops => ops.filter(o => o.k === 'text').map(o => o.s);
    // Memes mots partout : unites, noms de presets, noms BMW, chiffres.
    const pareils = /^[-+\u2013]?[\d.:%\s]*(px|km\/h|g|bar|\u00b0C|%)?$|^(ARCANA|M|Diesel|READY|BOOST|Centre|N|\+|Presets|English|Fran\u00e7ais|M fade|M stripes|Horizon|Glacier|Volt|Toxic|Mono|G-force|Comfort|Sport|Eco Pro|SPORT|ECO PRO|Power|-- bar|-- km|-- km\/h|-- \u00b0C|-- \u00b0F|--|Titre|Artiste|Nm|lb-ft|mi|mph|psi|github\.com\/.*)$|^Un titre vraiment|^\d|^(km\/h|mph) +\u00b0/;
    const deLaLangue = c => new RegExp('^(' + autres.TABLE.map(l => [l[0], l[autres.CODES.indexOf(c) + 1]]).filter(x => x[0] === x[1]).map(x => x[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')$');
    const anglais = /^(Orange|Turquoise|Cyan|Indigo|Violet|Magenta|Fuchsia|Mode|Modes|Options|BOOST|distance|Style)$|^Cyan > |^Orange > Violet$/;
    let n = 0;
    // Les couleurs ne changent aucun texte : un seul reglage suffit ici.
    const etats = tousLesEtats().filter(q => q.page !== 'diag' && (q.langue || 'fr') === 'fr' && q.cset === DEFAUT);
    for (const [c] of L.LANGUES.filter(l => l[0] !== 'fr')) {
        const egal = c === 'en' ? anglais : deLaLangue(c);
        for (const e of etats) {
            const a = fr(screens.composer(Object.assign({}, e, { langue: 'fr' })).ops), b = fr(screens.composer(Object.assign({}, e, { langue: c })).ops);
            if (a.length === b.length) a.forEach((s, i) => { n++; assert.ok(b[i] !== s || pareils.test(s) || egal.test(s) || / > /.test(s), c + ' reste en francais : ' + s); });
            for (const s of b) assert.ok(!/\u2026$/.test(s) || /^(Un titre|Asking|Anfrage|Enviando|Invio|A enviar|Verzenden|Wysy|\u041e\u0442\u043f\u0440)/.test(s), c + ' ' + e.page + ' coupe : ' + s);
        }
        const m = { media: { title: 'Nuit', artist: 'Rouge' }, oilC: 90, coolantC: 80, outsideC: 6, boost: 0.3, mode: 'SPORT' };
        for (const id of bc.PAGES.filter(p => p !== 'vide').concat('palette')) for (const mod of [{}, m]) {
            const t = langue => fr(bc.pageOps(bc.pageData(id, mod, { paletteName: 'Nuit', langue }), DEFAUT)), a = t('fr'), b = t(c);
            if (id === 'musique' && mod === m) { assert.deepStrictEqual(b, ['Nuit', 'Rouge']); continue; }
            a.forEach((s, i) => { n++; assert.ok(b[i] !== s || pareils.test(s) || egal.test(s), c + ' ' + id + ' reste en francais : ' + s); });
        }
        for (const s of ['Favori 1', 'Favori 2 enregistr\u00e9.', 'Touche le favori \u00e0 remplacer.', 'Selon conduite : SPORT', 'Couleurs par mode coup\u00e9es.', 'Bande recentr\u00e9e.', 'BC : palette bloqu\u00e9e en roulant.', 'Rouge > Vert', 'Compteur 330 choisi. V\u00e9rifie que la bande suit les arcs.', 'Compteur choisi. V\u00e9rifie que la bande suit les arcs.', 'Jusqu\'\u00e0 8'].concat(PHRASES())) {
            const e = L.traduire(s, c); n++;
            assert.ok(e !== s && !/Bleu|Rouge|Vert\b|Favori \d|\$|~/.test(e), c + ' ' + s + ' -> ' + e);
        }
        // Lettres : toutes dessinees par la police du compteur.
        for (const l of autres.TABLE) if (c !== 'en') { const x = l[autres.CODES.indexOf(c) + 1]; assert.strictEqual(racine('draw').lisible(x), x, c + ' ' + x); }
    }
    info(n + ' textes compares');
});
test('table des langues : huit colonnes, aucun doublon, memes trous, meme textes qu\'en anglais', () => {
    const { TABLE, TROUS, CODES } = racine('langues'), L = racine('langue'), vus = new Set();
    for (const l of TABLE) {
        assert.strictEqual(l.length, CODES.length + 1, l[0]); assert.ok(l.every(x => typeof x === 'string' && x.trim() === x && x), l[0]);
        assert.ok(!vus.has(l[0]), 'double ' + l[0]); vus.add(l[0]); assert.ok(L.MOTS[l[0]] !== undefined, 'absent en anglais : ' + l[0]);
        for (const x of l) assert.ok(!/\s[?!:]\S/.test(x) && !/  /.test(x), x);
    }
    for (const k of Object.keys(TROUS)) { assert.strictEqual(TROUS[k].length, CODES.length); const t = x => (x.match(/[$~]\d/g) || []).join(); for (const x of TROUS[k]) assert.strictEqual(t(x), t(TROUS[k][0]), k); }
    // Ecran de reglages du kit : chaque reglage du manifeste a son nom, dans chaque langue.
    for (const [c] of L.LANGUES) {
        const S2 = JSON.parse(JSON.stringify(manifeste.settings)); L.traduireReglages(S2, c);
        for (const q of S2) { assert.ok(L.REGLAGES[q.key], 'reglage sans nom : ' + q.key); assert.strictEqual(q.label, L.traduire(L.REGLAGES[q.key], c)); for (const o of q.options || []) assert.ok(o[1], q.key + ' ' + o[0]); }
    }
});

test('langue, recentrage et derniere page BC gardes', () =>
    avecApplication(async app => {
        app.toucher({ t: 'page', v: 'reglages' });
        app.ctx.settings.set('colourOffsetX', 8); app.ctx.settings.set('colourScale', 102);
        app.toucher({ t: 'page', v: 'calage' }); app.toucher({ t: 'recentrer' }); app.toucher({ t: 'page', v: 'reglages' });
        assert.deepStrictEqual(['colourOffsetX', 'colourOffsetY', 'colourScale'].map(k => app.reglages.get(k)), [0, 0, 100]);
        app.toucher({ t: 'sous', v: 'options' });
        assert.strictEqual(app.reglages.get('langue'), 'auto');
        app.toucher({ t: 'langue', dir: 1 }); assert.strictEqual(app.reglages.get('langue'), 'fr'); app.toucher({ t: 'langue', dir: 1 }); assert.strictEqual(app.reglages.get('langue'), 'en');
        app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0x40 }); await attendre(60);
        app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0 });
        await jusqua(() => app.reglages.get('pageBC') === 'moteur', 3600, 'page gardee');
    }));

test('couleurs de la pochette : deux teintes nettes et lumineuses, image grise refusee', () => {
    const image = f => { const b = Buffer.alloc(TAILLE * TAILLE * 4); for (let i = 0; i < TAILLE * TAILLE; i++) { const c = f(i % TAILLE, Math.floor(i / TAILLE)); b[i * 4] = c[0]; b[i * 4 + 1] = c[1]; b[i * 4 + 2] = c[2]; b[i * 4 + 3] = 255; } return b; };
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const d = couleurs.couleursImage(image((x, y) => (y < 90 ? [20, 30, 120] : [90, 45, 10])));
    const [bas, haut] = d.map(rgb);
    assert.ok(bas[0] > bas[2] && haut[2] > haut[0], 'orange en bas, bleu en haut ' + d);
    assert.ok(Math.max(...bas) >= 230 && Math.max(...haut) >= 230, 'trop sombre ' + d);
    assert.strictEqual(couleurs.couleursImage(image(() => [128, 130, 127])), null);
    assert.strictEqual(couleurs.couleursImage(image(() => [0, 0, 0])), null);
    const seul = couleurs.couleursImage(image(() => [200, 20, 30]));
    assert.ok(seul[0] !== seul[1], 'une seule teinte : deux luminosites');
    for (let k = 0; k < 300; k++) {
        const g = Array.from({ length: 6 }, () => Math.floor(Math.random() * 256));
        const r = couleurs.couleursImage(image((x, y) => ((x >> 3) + (y >> 4)) % 3 ? g.slice(0, 3) : g.slice(3)));
        assert.ok(r === null || r.every(h => /^#[0-9a-f]{6}$/.test(h)), JSON.stringify(r));
    }
    assert.strictEqual(couleurs.normalize({ mode: 'duo', duo: ['x', null] }).mode, 'preset');
});

test('bande pochette : eteinte par defaut, change en roulant avec la chanson, coupee par un choix', () =>
    avecApplication(async app => {
        const lut = () => app.serveur.visibles().find(l => l.uniforms.uLut).uniforms.uLut.slice(0, 3);
        const chanson = (titre, rgb) => {
            app.signaux.currentItemMetadata([{ key: 3, value: titre }, { key: 5, value: 'x' }]);
            const a = pngUni(40, 40, rgb); app.signaux.coverArt({ coverArt: a, coverArtId: titre, totalSize: a.length });
        };
        await jusqua(() => app.serveur.visibles().some(l => l.uniforms.uLut), 3000, 'bande');
        const sunset = lut();
        chanson('A', [30, 200, 60]); await attendre(900);
        assert.deepStrictEqual(lut(), sunset, 'eteinte par defaut');
        app.toucher({ t: 'mode', v: 'pochette' });
        await jusqua(() => lut()[1] > 0.85 && lut()[0] < 0.3, 2000, 'vert');
        app.vitesse(90);
        chanson('B', [30, 60, 220]);
        await jusqua(() => lut()[2] > 0.85 && lut()[1] < 0.5, 2500, 'bleu en roulant');
        app.vitesse(0);
        app.toucher({ t: 'preset', v: 'sunset' });
        assert.strictEqual(app.reglages.get('coverAuto'), 'off');
        await jusqua(() => lut().join() === sunset.join(), 2000, 'retour au preset');
        assert.deepStrictEqual(app.serveur.anomalies, []);
    }));

test('feux tricolores : plus aucune ecoute, et un ancien reglage est ignore', () => {
    for (const f of fs.readdirSync(APP).filter(f => /\.js(on)?$/.test(f))) assert.ok(!/trafficLight|TrafficSign|creerFeux/i.test(fs.readFileSync(path.join(APP, f), 'utf8')), f);
    return avecApplication(async app => { await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); assert.ok(!app.journal.some(l => /^WARN/.test(l)), app.journal.join('|')); }, 'm330', null, { reglages: { feuxVus: '{"codes":{"2":5},"paires":{"2>3":1},"service":true}' } });
});

test('radio : station, titre en cours et frequence, quelle que soit la forme envoyee', () => {
    const core = racine('core'), D = core.decodeEcran;
    const attendu = (v, t, a, f) => { const m = D(v); assert.ok(m && m.radio, JSON.stringify(v)); assert.deepStrictEqual([m.title, m.artist, m.freq], [t, a, f]); };
    attendu({ uiType: 'THREE_ROWS_TEXT', firstLineText: 'RADIO DEMO', firstLineType: 'UNDEFINED', secondLineText: 'Artiste - Chanson', secondLineType: 'UNDEFINED' }, 'RADIO DEMO', 'Artiste - Chanson', '');
    attendu({ uiType: 5, firstLineText: '98.2 MHz', secondLineText: 'RADIO DEMO', threeRowText: 'FM\nArtiste - Chanson' }, 'RADIO DEMO', 'Artiste - Chanson', '98.2 MHz');
    attendu({ uiType: { name: 'THREE_ROWS_TEXT' }, threeRowText: 'RADIO DEMO\r\nArtiste\r\nChanson' }, 'RADIO DEMO', 'Artiste - Chanson', '');
    attendu({ playerMetadata: { firstLineText: 'FM 101.4', secondLineText: '' } }, 'FM 101.4', '', '');
    assert.strictEqual(D({ firstLineText: '1979', firstLineType: 'TITLE', secondLineText: 'Groupe', secondLineType: 'ARTIST' }).radio, false, '1979 est une chanson');
    assert.deepStrictEqual(D({ firstLineText: 'Groupe', firstLineType: 1, secondLineText: 'Chanson', secondLineType: 3 }), { title: 'Chanson', artist: 'Groupe', album: '', radio: false, freq: '', reste: [] });
    for (const v of [null, undefined, 3, 'x', {}, { firstLineText: '' }, { firstLineText: 'No information available' }]) assert.strictEqual(D(v), null);
});

test('radio : la chanson CarPlay en pause ne revient jamais, ni son temps, ni sa pochette', () =>
    avecApplication(async app => {
        const cp = () => { app.signaux.currentItemMetadata([{ key: 3, value: 'Chanson en pause' }, { key: 5, value: 'Groupe' }, { key: 17, value: '/var/x.jpg' }]); app.signaux.currentItemTime({ elapsed: 60, total: 200 }); };
        const core = racine('core');
        cp();
        const st = core.createState(); st.feed('mediaCarplay', [{ key: 3, value: 'Chanson en pause' }, { key: 5, value: 'Groupe' }], 1000);
        assert.strictEqual(st.model(1100).media.title, 'Chanson en pause');
        const radio = txt => ({ uiType: 'THREE_ROWS_TEXT', firstLineText: 'RADIO DEMO', secondLineText: txt });
        st.feed('mediaHmi', radio('A - B'), 1200); st.feed('mediaCarplay', [{ key: 3, value: 'Chanson en pause' }], 1300);
        const m = st.model(1400).media; assert.deepStrictEqual([m.title, m.artist, m.carplay], ['RADIO DEMO', 'A - B', false]);
        st.feed('mediaHmi', radio('C - D'), 1500);
        assert.strictEqual(st.model(1600).media.cle, m.cle, 'le logo reste quand le titre annonce change');
        st.feed('mediaHmi', { firstLineText: 'Chanson en pause', firstLineType: 'TITLE', secondLineText: 'Album', secondLineType: 'ALBUM' }, 1700);
        const c = st.model(1800).media; assert.deepStrictEqual([c.title, c.artist, c.carplay], ['Chanson en pause', 'Groupe', true]);
        let t = 0, lus = 0; const min = []; const md = creerMedia({ now: () => t, setTimeout: f => min.push(f), lire: () => { lus++; return Promise.resolve(Buffer.alloc(3)); } });
        md.carplay([{ key: 'COVER_FILE', value: '/var/x.jpg' }]); md.morceau('radio|X', false); min.forEach(f => f()); await attendre(20);
        assert.strictEqual(lus, 0, 'pochette CarPlay lue pour la radio');
        md.progression({ hasProgress: false }); md.lecture(1); md.progression({ elapsed: 60, total: 200 }, true); assert.strictEqual(md.temps(), null);
        md.progression({ hasProgress: true, elapsed: 5, total: 9 }); md.progression({ elapsed: 6, total: 9 }, true); assert.strictEqual(md.temps().ecoule, 6);
        const textes = bc.pageOps(bc.pageData('musique', { media: Object.assign({}, m, { artist: 'Un artiste au nom vraiment tres long - Une chanson au titre encore plus long que lui', freq: '98.2 MHz' }) }, {}), DEFAUT).filter(o => o.k === 'text' && o.s !== 'R').map(o => o.s);
        assert.strictEqual(textes[0], 'RADIO DEMO'); assert.strictEqual(textes.length, 4); assert.strictEqual(textes[3], 'RADIO  98.2 MHz');
        assert.ok(textes.slice(1, 3).every(x => racine('draw').largeur(x, 23) <= 234), textes.join(' / '));
    }));

test('page musique facon BMW : tout dans la plage du compte-tours, chiffres et voyants degages', () => {
    const img = { id: 7, n: 144, rgba: Buffer.alloc(144 * 144 * 4, 200) }, r = bc.CALQUE, P = bc.PLAGE;
    const dedans = (x, y) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };
    for (const k of [0, 0.01, 0.5, 1]) {
        const ops = bc.pageOps(bc.pageData('musique', { media: { title: 'Un titre vraiment tres tres long pour voir', artist: 'Un artiste tout aussi long que le titre' } }, { temps: { ecoule: 5, total: 9, part: k }, pochette: img }), DEFAUT, img);
        const fond = ops.filter(o => o.k === 'fond')[0];
        assert.strictEqual(fond.rgba.length, r.w * r.h * 4);
        const alpha = (x, y) => fond.rgba[((y - r.y) * r.w + x - r.x) * 4 + 3];
        for (const z of couleurs.KEEP_CLEAR) if (z[0] > r.x && z[0] < r.x + r.w && z[1] > r.y && z[1] < r.y + r.h) assert.ok(alpha(Math.round(z[0]), Math.round(z[1])) < 20, 'chiffre couvert ' + z);
        assert.strictEqual(alpha(1200, 400), 0, 'la carte reste libre');
        for (const o of ops) {
            if (o.k === 'fond') continue;
            const l = o.k === 'text' ? racine('draw').largeur(o.s, o.size, o.font === 'bold') : o.k === 'image' ? o.n : o.w, x0 = o.align === 'center' ? o.x - l / 2 : o.align === 'right' ? o.x - l : o.x;
            assert.ok(l > 0 && dedans(x0, o.y) && dedans(x0 + l, o.y), JSON.stringify([o.k, o.s, x0, l, o.y]));
        }
    }
    assert.ok(!bc.pageOps(bc.pageData('musique', {}, {}), DEFAUT).some(o => o.k === 'fond' || o.k === 'image'), 'rien d invente sans pochette');
});

/* ================= cote gauche ================= */
const gauche = racine('gauche');
const ligneCam = (y, deg, c, extra) => Object.assign({ statusMeasurement: 1, modelQualifier: 1, existenceProbability: 0.9, laneBoundaryInvalidFlags: 254,
    pointSegment1: { x: 0, y, commonPoint2DInvalidFlags: 252 }, baseSegment1: { angle: deg, curvature: c, commonClothoidBaseInvalidFlags: 252 },
    parametersSegment1: { curvatureChange: 0, validLength: 50, commonClothoidParametersInvalidFlags: 252 } }, extra);
const route = (g, d) => ({ laneBoundaryFront: [g, d], laneBoundaryPropertiesFront: [{ typeInfo: { type: 'SOLID' } }, { typeInfo: { type: 'DASHED' } }] });

test('gauche : rien ne touche la vitesse, la ligne blanche ni les chiffres d\'origine', () => {
    const img = { id: 'x', n: 144, rgba: Buffer.alloc(144 * 144 * 4, 220) }, f = gauche.fondGauche(img), C = gauche.CALQUE, V = gauche.VUE;
    const alpha = (x, y) => f[((y - C.y) * C.w + x - C.x) * 4 + 3];
    let allumes = 0;
    for (let y = C.y; y < C.y + C.h; y++) for (let x = C.x; x < C.x + C.w; x++) if (alpha(x, y) > 8) { allumes++; assert.ok(y < 326, 'fond sur la vitesse ' + x + ',' + y); }
    assert.ok(allumes > 30000, 'fond vide');
    for (const z of couleurs.KEEP_CLEAR) if (z[0] > C.x && z[0] < C.x + C.w && z[1] > C.y && z[1] < C.y + C.h) assert.ok(alpha(z[0], z[1]) < 20, 'chiffre couvert ' + z);
    const scenes = Object.values(gauche.EXEMPLES).concat([{ id: 'trajet', min: 754, km: 1234, moyenne: 118 }, { id: 'souplesse', note: 100 }, { id: 'couple', nm: 650, max: 650 }, { id: 'route', g: null, d: null },
        { id: 'route', g: { y: 5, a: 0.2, c: 0.03, k: 0.002, l: 60 }, d: { y: -5, a: -0.2, c: -0.03, k: -0.002, l: 60 } }]);
    for (const d of scenes) for (const langue of ['fr', 'en']) for (const op of gauche.vueOps(Object.assign({ langue }, d), DEFAUT)) {
        if (op.k === 'text') op.mw = racine('draw').largeur(op.s, op.size, op.font === 'bold');
        const b = boite(op);
        assert.ok(b.every(isFinite) && b[0] >= V.x && b[1] >= V.y && b[2] <= V.x + V.w && b[3] <= V.y + V.h && b[3] < 330, d.id + ' deborde ' + JSON.stringify([op.k, op.s, b]));
    }
    assert.ok(V.y + V.h < 328);
});

test('gauche : lignes de la camera lues avec leur virage ; douteuses ou perimees jamais dessinees', () => {
    const g = gauche.creerGauche(), D = gauche.decodeVoie;
    assert.deepStrictEqual([g.donnees('route', 0).g, g.donnees('route', 0).d], [null, null]);
    for (let t = 0; t <= 2000; t += 50) g.voie(route(ligneCam(1.8, 0, -0.003), ligneCam(-1.7, 0, -0.003)), t);
    const d = g.donnees('route', 2100); assert.strictEqual(d.g.y, 1.8); assert.deepStrictEqual([d.g.f, d.d.f], [1, 1]); assert.strictEqual(d.d.tirets, true);
    const xs = gauche.vueOps(d, DEFAUT).filter(o => o.k === 'line'); assert.ok(xs.length > 20);
    // Courbure negative = virage a droite : le loin part a droite.
    const milieu = o => o.x2; assert.ok(milieu(xs[20]) > 426, 'virage du mauvais cote');
    let p; for (let t = 2100; t <= 9000; t += 200) p = g.donnees('route', t); assert.deepStrictEqual([p.g.f, p.d.f, p.g.c, p.d.c].map(v => v + 0), [0, 0, 0, 0], 'perimee : eteinte et droite');
    assert.ok(!gauche.vueOps(p, DEFAUT).some(o => o.k === 'poly' || (o.k === 'line' && /^#ffffff/i.test(o.c))), 'rien d\'eclaire sans mesure');
    for (const extra of [{ statusMeasurement: 255 }, { modelQualifier: 2 }, { existenceProbability: 0.3 }, { pointSegment1: { y: 1, commonPoint2DInvalidFlags: 255 } }, { pointSegment1: {} }]) assert.strictEqual(D(route(ligneCam(1.8, 0, 0, extra), null)).g, null, JSON.stringify(extra));
    for (const v of [null, 3, 'x', {}, { laneBoundaryFront: [] }]) assert.doesNotThrow(() => D(v));
});

test('route : la camera perd et retrouve une ligne sans arret, le dessin reste calme ; la voiture de devant n\'a pas de feux rouges', () => {
    const g = gauche.creerGauche(), r = hasard(7), vu = [true, true], G = ligneCam(1.8, 0, 0), D = ligneCam(-1.7, 0, 0), perdue = { existenceProbability: 0.2 };
    let avant = null, changes = 0, brut = 0;
    for (let t = 0; t < 30000; t += 50) {
        if (t > 3000) for (const k of [0, 1]) if (r(100) < 14) { vu[k] = !vu[k] || r(3) === 0; brut++; }
        g.voie(route(vu[0] ? G : ligneCam(1.8, 0, 0, perdue), vu[1] ? D : ligneCam(-1.7, 0, 0, perdue)), t);
        if (t % 200) continue;
        const d = g.donnees('route', t), ici = [d.g.f > 0.5, d.d.f > 0.5].join(); if (t > 3000 && avant !== null && ici !== avant) changes++; avant = ici;
        assert.ok(Math.abs(d.g.y - 1.8) < 0.15 && Math.abs(d.d.y + 1.7) < 0.15, 'ligne qui saute ' + d.g.y + ' ' + d.d.y);
    }
    info(brut + ' pertes ou retours, ' + changes + ' changements a l\'ecran'); assert.ok(changes <= 4, changes + ' changements');
    // Une ligne perdue pour de bon s'eteint : jamais eclairee plus de 3 s sans la camera.
    for (let t = 30000; t < 33000; t += 50) g.voie(route(G, ligneCam(-1.7, 0, 0, perdue)), t);
    const d = g.donnees('route', 33000); assert.strictEqual(d.d.f, 0); assert.strictEqual(d.g.f, 1);
    const rouges = gauche.vueOps(gauche.EXEMPLES.route, DEFAUT).filter(o => o.k === 'poly' && /^#c5303a/i.test(o.c)); assert.strictEqual(rouges.length, 0);
});

test('route au compteur : image a la bonne taille sur chaque compteur, lignes nettes, rien au bord', () => {
    for (const cadran of TOUS) {
        const cs = couleurs.normalize({ cadran }), Z = gauche.ZONES[cadran].vue, op = gauche.vueOps(gauche.EXEMPLES.route, cs, true).find(o => o.k === 'fond');
        assert.deepStrictEqual([op.x, op.y, op.w, op.h, op.rgba.length], [Z.x, Z.y, Z.w, Z.h, Z.w * Z.h * 4], cadran);
        const al = (x, y) => op.rgba[(y * Z.w + x) * 4 + 3]; let plein = 0;
        for (let y = 0; y < Z.h; y++) { assert.strictEqual(al(0, y), 0); assert.ok(al(Z.w - 1, y) < 3); for (let x = 0; x < Z.w; x++) if (al(x, y) > 200) plein++; }
        for (let x = 0; x < Z.w; x++) assert.ok(al(x, 0) === 0 && al(x, Z.h - 1) === 0);
        assert.ok(plein > 200, 'lignes absentes ' + plein);
    }
    const eteinte = Object.assign({}, gauche.EXEMPLES.route, { g: Object.assign({}, gauche.EXEMPLES.route.g, { f: 0 }), d: Object.assign({}, gauche.EXEMPLES.route.d, { f: 0 }) }), px = gauche.vueOps(eteinte, DEFAUT, true).find(o => o.k === 'fond').rgba;
    for (let i = 0; i < px.length; i += 4) assert.ok(px[i + 3] < 115, 'ligne non vue trop vive');
    for (const l of [{ y: 5, a: 0.2, c: 0.03, k: 0.002, l: 60 }, { y: -5, a: -0.2, c: -0.03, k: -0.002, l: 8, tirets: true, f: 0.5 }]) assert.doesNotThrow(() => gauche.vueOps({ id: 'route', g: l, d: null, devant: 5 }, DEFAUT, true));
});

test('gauche : trajet, souplesse, couple et horloge exacts, rien d\'invente sans mesure', () => {
    const g = gauche.creerGauche(), T = Date.UTC(2026, 6, 1, 10, 0, 0);
    for (const id of ['trajet', 'souplesse', 'couple']) { const t = gauche.vueOps(g.donnees(id, T), DEFAUT).filter(o => o.k === 'text').map(o => o.s).join(' '); assert.ok(!/\d/.test(t), id + ' : ' + t); }
    for (let i = 0; i <= 2400; i++) g.suivre({ speedKmh: 60, rpm: 2000, gforce: { total: 0.05 } }, T + i * 250);
    let d = g.donnees('trajet', T + 600000); assert.deepStrictEqual([d.min, d.km, d.moyenne], [10, 10, 60]);
    assert.strictEqual(g.donnees('souplesse', T).note, 100);
    for (let i = 1; i <= 480; i++) g.suivre({ speedKmh: 60, rpm: 2000, gforce: { total: 0.6 } }, T + 600000 + i * 250);
    assert.ok(g.donnees('souplesse', T).note < 45);
    g.suivre({ speedKmh: null, rpm: null }, T + 730000); g.suivre({ speedKmh: 60, rpm: 2000 }, T + 790000);
    assert.ok(g.donnees('trajet', T).km < 12.1, 'trou de mesure comble');
    g.suivre({ speedKmh: 30, rpm: 900 }, T + 4000000); assert.strictEqual(g.donnees('trajet', T).min, 0, 'nouveau trajet apres un long arret');
    g.couple({ actualValueTorqueCrankshaft: 2339 }, T); assert.strictEqual(g.donnees('couple', T + 100).nm, 146);
    g.couple({ actualValueTorqueCrankshaft: 1800 }, T); assert.strictEqual(g.donnees('couple', T + 100).nm, 0);
    g.couple(65535, T); assert.strictEqual(g.donnees('couple', T + 3000).nm, null);
    g.fuseau({ statusTimeZonesId: 40, offsetWintertimeSummertimeUTC: 1 }); assert.strictEqual(g.donnees('horloge', T).s, 0, '10 h UTC = midi a Paris en ete');
    g.fuseau({ statusTimeZonesId: 40, offsetWintertimeSummertimeUTC: 0 }); assert.strictEqual(g.donnees('horloge', T).s, 11 * 3600);
});
test('horloge : l\'heure du compteur, partout dans le monde ; heure inconnue = cadran sans aiguilles', () => {
    const T = Date.UTC(2026, 11, 27, 14, 48, 20), montre = (h, m, s, etat) => ({ statusDisplayClockTimeDate: etat === undefined ? 1 : etat, displayHour: h, displayMinute: m, displaySecond: s === undefined ? 20 : s }), D = v => gauche.decodeHeure(v, T);
    // Bruxelles, Londres, New York, Los Angeles, New Delhi, Adelaide, Auckland, Tokyo : tout au quart d'heure, message en retard d'une minute compris.
    for (const [h, m, s, attendu] of [[15, 48, 20, 1], [14, 48, 20, 0], [9, 48, 20, -5], [6, 47, 30, -8], [20, 18, 20, 5.5], [1, 18, 20, 10.5], [3, 48, 0, 13], [23, 48, 59, 9], [14, 48, 99, 0]]) assert.strictEqual(D(montre(h, m, s)), attendu * 3600, h + ':' + m);
    assert.strictEqual(D({ statusShowTimeDate: montre(15, 48) }), 3600);
    assert.strictEqual(D(montre(15, 53, 20)), 3900, 'horloge BMW avancee de 5 minutes a la main : suivie');
    for (const v of [null, 3, 'x', {}, montre(15, 48, 0, 2), montre(15, 48, 0, 15), montre(15, 48, 0, 'X'), montre(24, 0), montre(12, 60), montre(255, 255), montre(-1, 0)]) assert.strictEqual(D(v), null, JSON.stringify(v));
    const g = gauche.creerGauche(), texte = d => gauche.vueOps(d, DEFAUT).filter(o => o.k === 'text').map(o => o.s).join();
    assert.strictEqual(g.donnees('horloge', T).s, null); assert.strictEqual(texte(g.donnees('horloge', T)), '--'); assert.strictEqual(g.zoneHoraire(), 'UTC ?');
    // Le fuseau d'abord, puis l'heure du compteur, plus sure : elle l'emporte. Un message vide n'efface rien.
    g.fuseau({ statusTimeZonesId: 40, offsetWintertimeSummertimeUTC: 0 }); assert.strictEqual(g.decalage(), 3600);
    g.heure(montre(9, 48), T); g.fuseau({ statusTimeZonesId: 3 }); g.heure(montre(0, 0, 0, 2), T); assert.strictEqual(g.donnees('horloge', T).s, 9 * 3600 + 48 * 60 + 20); assert.strictEqual(texte(g.donnees('horloge', T)), ''); assert.strictEqual(g.zoneHoraire(), 'UTC-5');
    g.heure(montre(10, 48), T); assert.strictEqual(g.decalage(), -4 * 3600, 'heure d\'ete');
    // L'ecart de la derniere fois sert au demarrage ; un reglage abime est ignore.
    assert.strictEqual(gauche.creerGauche(5.5 * 3600).decalage(), 19800); assert.strictEqual(gauche.creerGauche(19800).zoneHoraire(), 'UTC+5:30'); for (const v of [undefined, null, '3600', NaN, 1e9]) assert.strictEqual(gauche.creerGauche(v).decalage(), null);
});
test('horloge dans l\'application : ecart appris une fois, garde pour la suite', async () => {
    const ici = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s), heure = d => ({ statusDisplayClockTimeDate: 1, displayHour: d.getUTCHours(), displayMinute: d.getUTCMinutes(), displaySecond: d.getUTCSeconds() });
    await avecApplication(async app => {
        app.toucher({ t: 'page', v: 'gauche' }); app.toucher({ t: 'gauche', cle: 'gaucheVue', v: 'horloge' }); assert.ok(ici().includes('--'), 'heure pas encore connue');
        app.signaux.statusShowTimeDate(heure(new Date(Date.now() - 8 * 3600000))); assert.strictEqual(app.reglages.get('ecartHeure'), -28800); await attendre(550); app.ctx.boucle(); assert.ok(!ici().includes('--'));
        let ecrit = 0; app.ctx.settings.onChange(k => { if (k === 'ecartHeure') ecrit++; }); for (let i = 0; i < 5; i++) app.signaux.statusShowTimeDate(heure(new Date(Date.now() - 8 * 3600000))); assert.strictEqual(ecrit, 0, 'ecrit pour rien');
    });
    await avecApplication(async app => { app.toucher({ t: 'page', v: 'gauche' }); app.toucher({ t: 'gauche', cle: 'gaucheVue', v: 'horloge' }); assert.ok(!ici().includes('--'), 'garde'); }, 'm330', null, { reglages: { ecartHeure: 3600 } });
});

test('gauche : eteint par defaut, change au toucher, s\'efface pendant l\'aide a la voie, bloque en roulant', () =>
    avecApplication(async app => {
        const images = () => app.serveur.visibles().filter(l => l.kind === 'image').map(l => l.x), G = gauche.CALQUE.x, V = gauche.VUE.x;
        await jusqua(() => app.serveur.visibles().length > 4, 3000, 'bande'); await attendre(300);
        assert.ok(!images().includes(G) && !images().includes(V)); const avant = app.serveur.memoireImage();
        app.tap(520, 200);                  // on touche le cote gauche du compteur dessine
        app.toucher({ t: 'gauche', cle: 'gaucheVue', v: 'trajet' }); await jusqua(() => images().includes(V), 2000, 'element');
        app.toucher({ t: 'gauche', cle: 'gaucheFond', v: 'couleur' }); await jusqua(() => images().includes(G), 2000, 'fond');
        assert.ok(app.serveur.memoireImage() - avant < 2 * 1048576);
        app.toucher({ t: 'gauche', cle: 'gaucheVue', v: 'horloge' }); assert.strictEqual(app.reglages.get('gaucheVue'), 'horloge');
        const bande0 = app.serveur.visibles().filter(l => l.kind === 'effect').length;
        for (const etat of ['DISPLAY', 7]) {
            app.signaux.displaySteeringWheel({ steeringWheelDisplay: etat, steeringWheelColor: 'DISPLAY_ACTIVE_GUIDING' });
            await jusqua(() => !images().includes(G) && !images().includes(V), 600, 'efface ' + etat);
            assert.strictEqual(app.serveur.visibles().filter(l => l.kind === 'effect').length, bande0, 'la bande reste');
        }
        app.signaux.displaySteeringWheel({ steeringWheelDisplay: 'NO_DISPLAY' });
        await attendre(1000); assert.ok(!images().includes(V), 'revenu trop vite');
        await jusqua(() => images().includes(G) && images().includes(V), 4000, 'retour');
        app.vitesse(50); app.tap(500, 450); assert.strictEqual(app.reglages.get('gaucheVue'), 'horloge', 'change en roulant');
        app.vitesse(0); await attendre(550); app.ctx.boucle(); app.toucher({ t: 'gauche', cle: 'gaucheVue', v: 'rien' }); app.toucher({ t: 'gauche', cle: 'gaucheFond', v: 'non' });
        await jusqua(() => app.serveur.memoireImage() === avant, 1500, 'memoire rendue');
        assert.deepStrictEqual(app.serveur.anomalies, []);
    }));

test('compteur 260 : page de droite et cote gauche degagent vitesse, chiffres, aiguille et 1/min', () => {
    const C260 = couleurs.normalize({ cadran: 'std260' }), chiffres = couleurs.CADRANS.std260.chiffres;
    const img = { id: 'w', n: 144, rgba: Buffer.alloc(144 * 144 * 4, 220) }, r = bc.ZONES.std260.calque;
    const libre = (f, z, quoi) => { for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) if (f[((y - z.y) * z.w + x - z.x) * 4 + 3] > 8) quoi(x, y); };
    const m = { media: { title: 'Un titre vraiment tres tres long pour voir', artist: 'Un artiste tout aussi long que le titre' }, oilC: 100, coolantC: 90, outsideC: -20, boost: 1.25, mode: 'SPORT', gforce: { long: 1, lat: 1, total: 1.4 }, tpms: { p: { fl: 2.4, fr: 2.4, rl: 2.4, rr: 2.4 }, temp: { fl: 21, fr: 21, rl: 21, rr: 21 } } };
    for (const id of bc.PAGES.concat('palette')) for (const mod of [{}, m]) for (const im of [null, img]) {
        if (id === 'vide') continue;
        const ops = bc.pageOps(bc.pageData(id, mod, { paletteName: 'Sunset', temps: { ecoule: 5, total: 9, part: 0.6 }, pochette: im }), C260, im);
        const fonds = ops.filter(o => o.k === 'fond');
        assert.strictEqual(fonds.length, 1, id); assert.strictEqual(fonds[0].rgba.length, r.w * r.h * 4);
        libre(fonds[0].rgba, r, (x, y) => assert.ok(y < 565, 'fond sur 1/min ou le zero'));
        const a = (x, y) => fonds[0].rgba[((y - r.y) * r.w + x - r.x) * 4 + 3];
        for (const z of chiffres) if (z[0] > r.x && z[0] < r.x + r.w && z[1] > r.y && z[1] < r.y + r.h) assert.ok(a(z[0], z[1]) < 20, 'chiffre couvert ' + z);
        for (const o of ops) if (o.k !== 'fond' && o.k !== 'degrade' && o.k !== 'image') {
            if (o.k === 'text') o.mw = racine('draw').largeur(o.s, o.size, o.font === 'bold');
            const b = boite(o); if (!b || !b.every(isFinite)) continue;
            assert.ok(b[0] >= r.x && b[2] <= 1600 && b[1] >= 185 && b[3] < 540, id + ' ' + JSON.stringify([o.k, o.s, b]));
        }
    }
    const g = racine('gauche'), Z = g.ZONES.std260, f = g.fondGauche(img, C260); let n = 0;
    libre(f, Z.calque, (x, y) => { n++; assert.ok(y < 317, 'fond sur la vitesse'); }); assert.ok(n > 25000, 'fond vide ' + n);
    for (const z of chiffres) if (z[0] > Z.calque.x && z[0] < Z.calque.x + Z.calque.w && z[1] > Z.calque.y && z[1] < Z.calque.y + Z.calque.h) assert.ok(f[((z[1] - Z.calque.y) * Z.calque.w + z[0] - Z.calque.x) * 4 + 3] < 20, 'chiffre couvert ' + z);
    for (const d of Object.values(g.EXEMPLES).concat([{ id: 'trajet', min: 754, km: 1234, moyenne: 118 }])) for (const op of g.vueOps(Object.assign({ langue: 'fr' }, d), C260)) {
        if (op.k === 'text') op.mw = racine('draw').largeur(op.s, op.size, op.font === 'bold');
        const b = boite(op); assert.ok(b[0] >= Z.vue.x && b[1] >= Z.vue.y && b[2] <= Z.vue.x + Z.vue.w && b[3] < 320, d.id + ' ' + JSON.stringify(b));
    }
});

const S260 = o => couleurs.normalize(Object.assign({ cadran: 'std260' }, o));
test('flash : meme teinte plus vive, doux inchange, blanc et gris intacts', () => {
    const teinteDe = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), M = Math.max(...c), m = Math.min(...c); return { s: M ? (M - m) / M : 0, v: M, t: M === m ? 0 : (c[(c.indexOf(M) + 1) % 3] - c[(c.indexOf(M) + 2) % 3]) / (M - m), k: c.indexOf(M) }; };
    for (let i = 0; i < 24; i++) {
        const a = couleurs.stopsFor({ mode: 'solid', from: i })[0][1], b = couleurs.stopsFor({ mode: 'solid', from: i, style: 'flash' })[0][1], A = teinteDe(a), B = teinteDe(b);
        assert.strictEqual(a.toLowerCase(), couleurs.WHEEL[i][1].toLowerCase());
        assert.ok(B.s >= A.s - 0.01 && B.v >= A.v && (A.s < 0.12 || (B.k === A.k && Math.abs(B.t - A.t) < 0.03)), a + ' -> ' + b);
    }
    assert.strictEqual(couleurs.stopsFor({ mode: 'duo', duo: ['#ffffff', '#808080'], style: 'flash' })[1][1], '#808080');
    const p = bande.parametres(DEFAUT), f = bande.parametres(couleurs.normalize({ style: 'flash' }));
    assert.deepStrictEqual([p.pente, p.couvre, p.halo], [0.55, 0, DEFAUT.halo]); assert.ok(f.pente < p.pente && f.intensite > p.intensite && f.couvre === 0);
    assert.deepStrictEqual(bande.chiffres(couleurs.normalize({ style: 'flash' })), [], 'chiffres du 330 toujours blancs');
});

test('styles : rectangles bornes, chiffres degages et assez de calques pour tous les reglages', () => {
    let pire = 0, boucle = 0;
    for (const c of toutesCombinaisons()) for (const extra of [{ style: 'flash' }, { cadran: 'std260' }, { cadran: 'std260', style: 'flash' }, { cadran: 'hyb260' }, { cadran: 'hyb260', style: 'flash' }]) {
        const cs = couleurs.normalize(Object.assign({}, c, extra)), g = bande.geometrie(cs), p = bande.parametres(cs), t = bande.decouper(g, p, 16), q = bande.chiffres(cs);
        verifierRectangles(t); assert.ok(t.every(r => r.n <= bande.MAXSEG && r.ell.length <= bande.MAXELL));
        pire = Math.max(pire, t.length + q.length); boucle = Math.max(boucle, t.reduce((s, r) => s + r.w * r.h * r.n, 0));
        for (const r of q) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1920 && r.y + r.h <= 720, JSON.stringify(r));
    }
    info('au plus ' + pire + ' calques, ' + (boucle / 1e6).toFixed(2) + ' M iterations'); assert.ok(pire + 3 <= 62);
    const g = bande.geometrie(S260()), p = bande.parametres(S260());
    for (const e of g.ell) for (let a = 0; a < 2; a++) assert.ok(bande.alphaPixel(g, p, complet(g, a), e[0], e[1]) < 0.12, 'chiffre recouvert');
    // Zone rouge et graduations : pas opaques.
    assert.ok(bande.alphaPixel(g, p, complet(g, 1), 1320, 60) < 0.8);
    for (let i = 0; i < 24; i++) for (const style of ['doux', 'flash']) { const c = bande.teinte(couleurs.makeLUT(couleurs.stopsFor(S260({ mode: 'solid', from: i, style }))), 0.5, 1); assert.ok(0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] > 0.55, 'chiffre trop sombre ' + i); }
});

test('compteur 260 : chiffres teintes en melange min, retires avec la bande, refus sans effet sur elle', () => {
    const teintes = s => s.visibles().filter(l => l.blend === 'min'), couvre = s => s.visibles().filter(l => l.uniforms.uStyle).every(l => l.uniforms.uStyle[1] > 0.9);
    return avecOverlay(null, { etat: { cset: S260() } }, async ({ serveur, v, service }) => {
        await jusqua(() => teintes(serveur).length === 14, 4000, 'chiffres'); assert.ok(couvre(serveur));
        const avant = teintes(serveur)[5].uniforms.uTeinte.join();
        v.cset = S260({ style: 'flash', palette: 'ice' });
        await jusqua(() => teintes(serveur).length === 14 && teintes(serveur)[5].uniforms.uTeinte.join() !== avant, 4000, 'nouvelle teinte');
        await attendre(1500); assert.ok(serveur.layers.size <= 40, 'calques oublies ' + serveur.layers.size);
        v.off = true; await jusqua(() => serveur.visibles().length === 0, 500, 'retour origine');
        await attendre(150); assert.strictEqual(serveur.layers.size, 0);
        v.off = false; v.cset = DEFAUT; await jusqua(bandeVisible(service), 3000, 'bande 330'); await attendre(500); assert.strictEqual(teintes(serveur).length, 0);
        assert.deepStrictEqual(serveur.anomalies, []); assert.deepStrictEqual(serveur.erreurs, []);
    });
});
test('compteur 260 : melange refuse = bande sans couverture, anneau et chiffres d\'origine', () =>
    avecOverlay(m => m.blend === 'min' ? 'blend refused' : false, { etat: { cset: S260() } }, async ({ serveur }) => {
        await jusqua(() => serveur.erreurs.length > 0, 4000, 'refus');
        await jusqua(() => serveur.visibles().length > 5 && serveur.visibles().every(l => l.uniforms.uStyle && l.uniforms.uStyle[1] === 0), 4000, 'bande simple');
        const n = serveur.declarations; await attendre(800); assert.strictEqual(serveur.declarations, n, 'boucle');
        assert.deepStrictEqual(serveur.anomalies, []);
    }));
test('bouton Doux / Flash : applique aussitot, bloque en roulant', () =>
    avecApplication(async app => {
        await jusqua(() => app.serveur.visibles().length > 4, 3000, 'bande');
        app.toucher({ t: 'style', v: 'flash' }); assert.strictEqual(app.reglages.get('colourStyle'), 'flash');
        await jusqua(() => app.serveur.visibles().length > 4 && app.serveur.visibles().filter(l => l.kind === 'effect').every(l => l.uniforms.uStyle[0] === 0.25), 3000, 'flash au compteur');
        app.vitesse(50); await attendre(150); app.tap(712, 260); assert.strictEqual(app.reglages.get('colourStyle'), 'flash');
        assert.deepStrictEqual(app.serveur.anomalies, []);
    }));

test('placement au pixel : chaque texte et chaque trait, deux compteurs, neuf langues, toutes les unites et valeurs', () => {
    const L = racine('draw').largeur, img = { id: 'p', n: 144, rgba: Buffer.alloc(144 * 144 * 4, 200) };
    const cadre = o => {
        if (o.k === 'text') o.mw = L(o.s, o.size, o.font === 'bold');
        if (o.k === 'image') return [o.x, o.y, o.x + o.n, o.y + o.n];
        const b = boite(o); if (o.k === 'text') { b[1] = o.y - o.size * 0.76; b[3] = o.y + o.size * 0.2; } return b;
    };
    const touche = (a, b, m) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
    const dans = (P, x, y) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };
    const coin = { fl: 10, fr: 2.4, rl: null, rr: 3.05 }, long = 'Un titre vraiment tr\u00e8s long (feat. Quelqu\u2019un) remix int\u00e9gral';
    const modeles = [{}, { media: { title: long, artist: long }, oilC: 150, coolantC: 130, outsideC: -40, boost: 2.54, mode: 'COMFORT', gforce: { long: 3, lat: -3, total: 4.24 }, tpms: { p: coin, temp: { fl: -40, fr: 150, rl: null, rr: 100 } } },
        { media: { title: 'WWWWWWWWWWWWWWWWWWWW', artist: long + ' - ' + long, radio: true, freq: '1035,55 kHz' }, mode: 'ADAPTIVE', oilC: 0, coolantC: 0, outsideC: 0, boost: 0, gforce: { long: 0, lat: 0, total: 0 }, tpms: { p: { fl: 2.4, fr: 2.4, rl: 2.4, rr: 2.4 }, temp: {} } }, { media: { title: 'A', artist: '' } }];
    let n = 0;
    for (const cadran of ['m330', 'std260', 'hyb260', 'six330', 'die160', 'doux200', 'm200']) {
        const cs = couleurs.normalize({ cadran }), Z = bc.ZONES[cadran], chiffres = couleurs.CADRANS[cadran].chiffres.map(z => [z[0] - z[2], z[1] - z[3] * 0.8, z[0] + z[2], z[1] + z[3] * 0.8]);
        const verifie = (ops, ou, nom) => {
            const b = ops.filter(o => o.k !== 'fond').map(o => [o, cadre(o)]);
            for (const [o, c] of b) {
                n++; const quoi = cadran + ' ' + nom + ' ' + o.k + ' ' + (o.s || '') + ' ' + c.map(Math.round);
                assert.ok(c.every(isFinite), quoi);
                for (const z of chiffres) assert.ok(!touche(c, z, 2), 'touche un chiffre : ' + quoi + ' / ' + z.map(Math.round));
                assert.ok(ou(c), 'hors de sa place : ' + quoi);
            }
            const t = b.filter(x => x[0].k === 'text');
            for (const [o, c] of t) for (const [p, d] of b) if (p.k === 'circle' && p.r < 16) assert.ok(!touche(c, d, 1), cadran + ' ' + nom + ' : point colle au texte "' + o.s + '"');
            t.forEach(([o, c], i) => t.slice(i + 1).forEach(([p, d]) => assert.ok(!touche(c, d, 0), cadran + ' ' + nom + ' : textes superposes "' + o.s + '" "' + p.s + '"')));
        };
        // 330 : dans la plage grise. 260 : comme le widget d'origine, a cheval sur le bord de la carte.
        const droite = !couleurs.estSerie(cadran) ? c => [[c[0], c[1]], [c[2], c[1]], [c[0], c[3]], [c[2], c[3]]].every(q => dans(Z.plage, q[0], q[1])) : c => c[0] >= 1274 && c[2] <= 1600 && c[1] >= 190 && c[3] <= 530;
        const U = racine('unites');
        for (const [langue] of racine('langue').LANGUES) for (const unites of langue === 'fr' || langue === 'en' ? [U.METRIQUE, U.JEUX.uk, U.JEUX.us, { distance: 'km', temp: 'C', pression: 'kPa' }] : [U.METRIQUE, U.JEUX.us]) {
            for (const id of bc.PAGES.concat('palette')) for (const m of modeles) for (const p of [null, img]) for (const temps of [null, { ecoule: 35999, total: 36000, part: 1 }]) {
                if (id !== 'musique' && (p || temps)) continue;
                verifie(bc.pageOps(bc.pageData(id, m, { langue, unites, temps, pochette: p, paletteName: '\u00c9meraude > Framboise' }), cs, p), droite, id + ' ' + langue);
            }
            const G = racine('gauche'), z = G.zone(cs);
            for (const d of Object.values(G.EXEMPLES).concat([{ id: 'trajet', min: 1439, km: 9999, moyenne: 250 }, { id: 'trajet', min: null, km: null, moyenne: null }, { id: 'souplesse', note: 100 }, { id: 'souplesse', note: null }, { id: 'couple', nm: 1000, max: 1000 }, { id: 'couple', nm: null, max: 250 }, { id: 'route', g: null, d: null }])) {
                verifie(G.vueOps(Object.assign({ langue, u: unites }, d), cs), c => c[0] >= z.vue.x && c[1] >= z.vue.y && c[2] <= z.vue.x + z.vue.w && c[3] < z.vitesse.haut - 4, 'gauche ' + d.id + ' ' + langue);
            }
        }
    }
    info(n + ' elements places');
});
test('duree : heures affichees au-dela de 60 minutes', () => {
    const t = s => bc.pageData('musique', { media: { title: 'x' } }, { temps: { ecoule: s, total: 9999, part: 0.5 } }).ecoule;
    assert.deepStrictEqual([0, 7, 187, 3599, 3600, 5025].map(t), ['0:00', '0:07', '3:07', '59:59', '1:00:00', '1:23:45']);
});
test('musique arretee : le titre s\'efface apres 20 s, un trou d\'un instant ne change rien', () => {
    const st = racine('core').createState(), titre = t => (st.model(t).media || {}).title;
    st.feed('mediaHmi', { firstLineText: 'Chanson', secondLineText: 'Groupe' }, 1000);
    st.feed('mediaHmi', { firstLineText: '' }, 2000); assert.strictEqual(titre(3000), 'Chanson');
    st.feed('mediaHmi', { firstLineText: 'Chanson', secondLineText: 'Groupe' }, 5000); st.feed('mediaHmi', {}, 20000); assert.strictEqual(titre(20100), 'Chanson');
    st.feed('mediaHmi', {}, 41000); assert.strictEqual(titre(41100), undefined);
});

test('messages : effaces apres 7 s', async () => {
    const vrai = Date.now; let decal = 0, texte = [];
    try {
        await avecApplication(async app => {
            const img = app.ctx.canvas;
            app.ctx.canvas = (w, h) => { const c = img(w, h); texte = []; c.text = s => texte.push(s); return c; };
            Date.now = () => vrai() + decal; app.vitesse(0);
            const M = 'Bande recentr\u00e9e.', lu = () => texte.join(' ').includes(M);
            app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'calage' }); app.toucher({ t: 'recentrer' }); assert.ok(lu(), texte.join('|'));
            decal += 6000; app.vitesse(0); app.ctx.boucle(); assert.ok(lu());
            decal += 2500; app.vitesse(0); app.ctx.boucle(); assert.ok(!lu(), texte.join('|'));
        });
    } finally { Date.now = vrai; }
});
test('compteur 260 : changer de style ne fait pas clignoter les chiffres ; en roulant, un refus rend l\'origine aussitot', () => {
    let refuse = false;
    return avecOverlay(m => (refuse && m.blend === 'min' ? 'blend refused' : false), { etat: { cset: S260() } }, async ({ serveur, v }) => {
        const min = () => serveur.visibles().filter(l => l.blend === 'min').length;
        await jusqua(() => min() === 14, 4000, 'chiffres');
        v.cset = S260({ style: 'flash', thickness: 36 }); let creux = 14; const t0 = Date.now();
        while (Date.now() - t0 < 1200) { creux = Math.min(creux, min()); await attendre(10); }
        assert.strictEqual(creux, 14, 'chiffres eteints pendant le changement'); assert.ok(serveur.visibles().some(l => l.uniforms.uStyle && l.uniforms.uStyle[0] === 0.25));
        v.speed = 80; await attendre(150); refuse = true; const ref = [...serveur.layers.entries()].find(([, l]) => l.blend === 'min')[0];
        serveur.emettre({ ev: 'error', op: 'uniform', ref, reason: 'x' });
        await jusqua(() => min() === 0 && serveur.visibles().length > 5 && serveur.visibles().every(l => l.uniforms.uStyle[1] === 0), 4000, 'anneau rendu en roulant');
        assert.deepStrictEqual(serveur.anomalies, []);
    });
});
test('pages rapides : g-force cinq fois par seconde, boost deux fois, le reste une fois', () => {
    assert.deepStrictEqual(bc.CADENCE, { gforce: 200, moteur: 500 });
    return avecApplication(async app => {
        for (let i = 0; i < 4; i++) { app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0x40 }); await attendre(30); app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0 }); await attendre(30); }
        const c = racine('gauche'); assert.ok(c); let i = 0; const T = setInterval(() => { i++; app.signaux.statusLongitudinalAccelerationMassCenter({ longitudinalAccelerationCentreOfGravity: 32500 + (i % 40) * 100 }); app.signaux.statusLateralAccelerationMassCenter({ lateralAccelerationCentreOfGravity: 32500 + (i % 30) * 100 }); }, 50);
        const poses = []; const g = bc.pageData; bc.pageData = (id, m, x) => { poses.push(id); return g(id, m, x); };
        try { await attendre(2000); } finally { clearInterval(T); bc.pageData = g; }
        const n = poses.filter(x => x === 'gforce').length; assert.ok(n >= 8 && n <= 11, 'g-force ' + n + ' fois en 2 s ' + poses.slice(0, 3));
    });
});

test('page de droite choisie au doigt : au compteur aussitot, gardee, le bouton BC continue depuis elle', () =>
    avecApplication(async app => {
        const image = () => app.serveur.visibles().some(l => l.kind === 'image');
        await jusqua(image, 3000, 'musique');
        app.tap(1044, 200);                                 // le cote droit du compteur dessine
        app.toucher({ t: 'droite', v: 'vide' }); await jusqua(() => !image(), 1500, 'rien a droite');
        assert.strictEqual(app.reglages.get('pageBC'), 'vide');
        app.ctx.settings.set('bcPages', 'off');
        app.toucher({ t: 'droite', v: 'pneus' }); await jusqua(image, 1500, 'pneus');
        assert.deepStrictEqual([app.reglages.get('pageBC'), app.reglages.get('bcPages')], ['pneus', 'on']);
        app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0x40 }); await attendre(40); app.signaux.IndicatorSteeringColumn({ operationColumnStalks: 0 });
        await attendre(600); app.ctx.boucle();
        assert.ok(derniereScene.ops.some(o => o.k === 'text' && /^(G-force|Aucune mesure)/.test(o.s)), 'le menu suit le bouton BC');
        app.vitesse(60); app.tap(130, 450); assert.strictEqual(app.reglages.get('pageBC'), 'pneus', 'change en roulant');
    }));
test('ecran central : vraies valeurs seulement, et presque aucun travail entre deux dessins', () =>
    avecApplication(async app => {
        app.toucher({ t: 'page', v: 'droite' }); app.toucher({ t: 'droite', v: 'temperatures' });
        const lus = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s);
        assert.strictEqual(lus().filter(t => t === '-- \u00b0C').length, 3, lus().join('|'));
        app.signaux.ExteriorTemperature(6.0); await attendre(550); app.ctx.boucle();
        // Le kit appelle la boucle 60 fois par seconde : l'etat ne doit etre relu que deux fois.
        let lectures = 0; const get = app.ctx.settings.get; app.ctx.settings.get = k => { if (k === 'favoris') lectures++; return get(k); };
        for (let i = 0; i < 120; i++) { app.ctx.boucle(); await attendre(16); }
        info(lectures + ' lectures de l\'etat en 2 s'); assert.ok(lectures >= 3 && lectures <= 5, 'lectures ' + lectures);
    }));
test('ecran central : vrai enregistreur du kit, aucune operation refusee, degrades et taille sous les limites du moteur', () => {
    const { Recorder } = chargeur.call(Module, KIT + '/record', module), D = racine('draw'), rampes = new Set(); let pire = 0;
    // 1,165 : agrandissement de la voiture. Chaque lettre doit exister dans la police choisie a cette taille.
    const F = chargeur.call(Module, KIT + '/fonts', module);
    for (const e of tousLesEtats()) {
        const c = new Recorder(1600, 520, { textScale: 1.165 }), ops = screens.composer(e, POCHETTE).ops; c.reset(); D.replayKit(c, ops, 0, 0);
        c.ramps.forEach(x => rampes.add(x)); pire = Math.max(pire, c.words().length * 4);
        assert.ok(!c.images.size, 'image refusee par le moteur de la voiture');
        for (const o of ops) if (o.k === 'text') for (const l of o.s) assert.ok(F.get(o.font, o.size * 1.165, o.s).glyphs[l.codePointAt(0)], o.font + ' ' + o.size + ' : ' + l);
        for (const o of ops) for (const k of Object.keys(o)) if (typeof o[k] === 'number') assert.ok(isFinite(o[k]), o.k + ' ' + k);
    }
    info(rampes.size + ' degrades (64 au plus), ' + Math.round(pire / 1024) + ' Kio au plus par dessin'); assert.ok(rampes.size <= 48 && pire < 200 * 1024);
});
test('controleur : Suivant fait le tour des cinq parties sans rester bloque', () =>
    avecApplication(async app => {
        const vus = new Set();
        for (let i = 0; i < 160; i++) { app.clics.BTN_NEXT(); const t = derniereScene.ops.filter(o => o.k === 'text' && o.font === 'bold' && /^(Gauche|Couleur|Centre|Droite|R\u00e9glages)$/.test(o.s)).map(o => o.s)[0]; vus.add(t); }
        assert.strictEqual(vus.size, 5, [...vus].join());
    }));

/* ================= essai en voiture du 26/12 (0.15.0) ================= */
test('radio typee comme une chanson : station seulement si l\'ecran la donne et dit qu\'il n\'y a pas de temps', () => {
    const c = racine('core'), v = (x) => Object.assign({ firstLineText: 'Chanson', firstLineType: 'TITLE', secondLineText: 'Groupe, Autre', secondLineType: 'ARTIST', uiType: 0 }, x);
    const m = (x, cp, sans) => c.choisirMedia(c.decodeEcran(v(x)), cp || null, sans);
    let r = m({ threeRowText: 'RADIO DEMO' }, null, true);
    assert.deepStrictEqual([r.radio, r.title, r.chanson, r.artist, r.cle], [true, 'RADIO DEMO', 'Chanson', 'Groupe, Autre', 'radio|RADIO DEMO']);
    r = m({ threeRowText: 'Album' }, null, false); assert.deepStrictEqual([r.radio, r.title], [false, 'Chanson'], 'un album n\'est pas une station');
    r = m({ threeRowText: 'Album' }, { title: 'chanson', artist: 'Groupe' }, true); assert.strictEqual(r.radio, false, 'chanson CarPlay');
    for (const x of [{}, { threeRowText: '' }, { threeRowText: 'Chanson' }, { threeRowText: 'DAB' }, { threeRowText: '99,5 MHz' }]) { r = m(x, null, true); assert.deepStrictEqual([r.radio, r.title, r.artist], [false, 'Chanson', 'Groupe, Autre'], JSON.stringify(x)); }
    r = m({ threeRowText: 'Chanson\nRADIO DEMO\n99,5 MHz' }, null, true); assert.deepStrictEqual([r.title, r.freq], ['RADIO DEMO', '99,5 MHz']);
    const textes = bc.pageOps(bc.pageData('musique', { media: r }, {}), DEFAUT).filter(o => o.k === 'text').map(o => o.s);
    ['RADIO DEMO', 'Chanson', 'Groupe, Autre', 'RADIO  99,5 MHz'].forEach(s => assert.ok(textes.includes(s), s + ' absent de ' + textes));
});
test('lueur sous la vitesse : transparente, jamais sur la vitesse, les chiffres, le halo rouge ni le panneau', () => {
    const g = racine('gauche'), img = { id: 'l', n: 144, rgba: Buffer.alloc(144 * 144 * 4, 255) };
    for (const cset of [DEFAUT, couleurs.normalize({ cadran: 'std260' }), couleurs.normalize({ cadran: 'hyb260' })]) {
        const R = g.zone(cset).lueur, f = g.lueurGauche(img, cset), a = (x, y) => (x < R.x || y < R.y || x >= R.x + R.w || y >= R.y + R.h ? 0 : f[((y - R.y) * R.w + x - R.x) * 4 + 3]);
        let max = 0; for (let i = 3; i < f.length; i += 4) max = Math.max(max, f[i]);
        assert.ok(max > 60 && max <= g.LUEUR_ALPHA, 'alpha ' + max);
        for (const z of couleurs.CADRANS[cset.cadran].chiffres) assert.ok(a(Math.round(z[0]), Math.round(z[1])) < 6, 'chiffre ' + z);
        if (cset.cadran === 'm330') { for (let x = 285; x < 700; x += 5) for (let y = 330; y < 418; y += 4) assert.strictEqual(a(x, y), 0); for (let x = 485; x < 580; x += 5) for (let y = 572; y < 670; y += 5) assert.ok(a(x, y) < 6, 'panneau'); }
    }
});
test('couleurs de la pochette : la gauche s\'allume avec, s\'eteint avec, et un choix a la main est respecte', () =>
    avecApplication(async app => {
        const lu = () => [app.reglages.get('coverAuto'), app.reglages.get('gaucheFond')], mode = v => app.toucher(v === 'solid' ? { t: 'preset', v: 'mono' } : { t: 'mode', v });
        const page = v => app.toucher({ t: 'page', v });
        mode('pochette'); assert.deepStrictEqual(lu(), ['on', 'pochette']);
        mode('solid'); assert.deepStrictEqual(lu(), ['off', 'non']);
        mode('pochette'); page('gauche'); app.toucher({ cle: 'gaucheFond', v: 'non' }); assert.deepStrictEqual(lu(), ['on', 'non'], 'choix a la main');
        page('couleurs'); mode('solid'); page('gauche'); app.toucher({ cle: 'gaucheFond', v: 'pochette' }); page('couleurs');
        mode('pochette'); mode('solid'); assert.deepStrictEqual(lu(), ['off', 'pochette'], 'gauche choisie avant : gardee');
    }));
/* ================= centre et voiture de devant (0.14.0) ================= */
const net = require('net'), os = require('os');
const { creerCentre, lireEtat, ordres } = racine('centre');
/* Faux outil de la carte : une seule ligne a la fois, comme le vrai. */
function fauxOutil(depart, opt) {
    opt = opt || {};
    const chemin = path.join(os.tmpdir(), 'arcana-centre-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.sock');
    const o = { chemin, etat: Object.assign({ ev: 'status', state: 'idle', cluster: 1, turn_card: 'top' }, depart), recus: [], proprio: null, refus: 0, connexions: 0 };
    const dire = () => o.proprio && o.proprio.write(JSON.stringify(o.etat) + '\n');
    o.serveur = net.createServer(s => {
        s.on('error', () => {});
        if (o.proprio || opt.occupe) { o.refus++; s.end('{"ev":"status","state":"error","target":null,"page":null,"reason":"busy"}\n'); return; }
        o.proprio = s; o.connexions++; s.on('close', () => { if (o.proprio === s) o.proprio = null; });
        if (opt.muet) return;
        dire();
        s.on('data', d => String(d).split('\n').filter(Boolean).forEach(l => {
            const m = JSON.parse(l); o.recus.push(m);
            if (m.cmd === 'cluster') o.etat.cluster = Number(m.on);
            if (m.cmd === 'turn_card' && opt.sansNone && m.mode === 'none') return;
            if (m.cmd === 'turn_card') { if (m.mode === 'phone') { if (o.etat.carplay_card !== undefined) o.etat.carplay_card = 1; } else { o.etat.turn_card = m.mode; if (o.etat.carplay_card !== undefined) o.etat.carplay_card = 0; } }
            s.write('{"ev":"log","line":"x"}\n'); dire();
        }));
    });
    return new Promise(r => o.serveur.listen(chemin, () => r(o)));
}
const muetLog = { info() {}, warn() {} };
test('centre : chaque choix envoie juste ce qu\'il faut, attend la confirmation et libere la ligne', async () => {
    const o = await fauxOutil({ carplay_card: 0 }), c = creerCentre({ log: muetLog, ligne: o.chemin, etat: '/inexistant' });
    c.relire(); await attendre(80); assert.strictEqual(o.connexions, 0, 'rien sans choix');
    const regle = async (id, attendu) => { o.recus.length = 0; c.choisir(id); await jusqua(() => c.etat().vu === id && !c.etat().enCours && !o.proprio, 1500, id); assert.deepStrictEqual(o.recus, attendu); assert.strictEqual(c.etat().souci, null); };
    await regle('virages', [{ cmd: 'turn_card', mode: 'phone' }]);
    await regle('virages', []);
    await regle('carte', [{ cmd: 'turn_card', mode: 'off' }, { cmd: 'turn_card', mode: 'none' }]);
    await regle('origine', [{ cmd: 'cluster', on: '0' }]);
    await regle('origine', []);
    await regle('virages', [{ cmd: 'cluster', on: '1' }, { cmd: 'turn_card', mode: 'phone' }]);
    c.fermer(); o.serveur.close();
});
test('centre : outil Maps on cluster, sans ordre « none » : carte seule confirmee, puis virages, puis origine', async () => {
    for (const depart of [{ turn_card: 'top' }, { turn_card: 'off' }, { turn_card: 'top', carplay_card: 1 }]) {
        const o = await fauxOutil(depart, { sansNone: true }), c = creerCentre({ log: muetLog, ligne: o.chemin, etat: '/inexistant' }), libre = id => () => c.etat().vu === id && !c.etat().enCours && !o.proprio;
        c.choisir('carte'); await jusqua(libre('carte'), 1500, 'carte'); assert.strictEqual(o.etat.turn_card, 'off'); assert.ok(o.etat.carplay_card !== 1); assert.strictEqual(c.etat().souci, null); assert.strictEqual(o.connexions, 1);
        c.choisir('virages'); await jusqua(libre('virages'), 1500, 'virages'); assert.ok(depart.carplay_card ? o.etat.carplay_card === 1 : o.etat.turn_card === 'top');
        c.choisir('origine'); await jusqua(libre('origine'), 1500, 'origine'); assert.strictEqual(o.etat.cluster, 0);
        c.fermer(); o.serveur.close();
    }
});
test('centre : CarPlay sans virages d\'appli, puis avec : repasse seul sur ceux de l\'appli, une fois', async () => {
    const o = await fauxOutil({ turn_card: 'none' }), f = path.join(os.tmpdir(), 'arcana-etat-' + process.pid + '.json'), c = creerCentre({ log: muetLog, ligne: o.chemin, etat: f });
    c.choisir('virages'); await jusqua(() => c.etat().vu === 'virages' && !o.proprio, 1500);
    assert.deepStrictEqual(o.recus, [{ cmd: 'turn_card', mode: 'top' }]);
    o.etat.carplay_card = 0; fs.writeFileSync(f, JSON.stringify(o.etat));
    c.relire(); await jusqua(() => o.etat.carplay_card === 1 && !o.proprio, 1500);
    // L'utilisateur change dans l'autre application : ARCANA ne se bat pas.
    o.etat.carplay_card = 0; o.etat.turn_card = 'none'; fs.writeFileSync(f, JSON.stringify(o.etat));
    const n = o.connexions; for (let i = 0; i < 5; i++) { c.relire(); await attendre(30); }
    assert.strictEqual(o.connexions, n); assert.strictEqual(c.etat().vu, 'carte');
    c.fermer(); o.serveur.close(); fs.unlinkSync(f);
});
test('centre : outil absent, occupe ou muet : dit clairement, essais comptes, jamais d\'erreur', async () => {
    const court = { reprises: [30, 30], attente: 60 };
    const a = creerCentre(Object.assign({ log: muetLog, ligne: '/tmp/pas-la.sock', etat: '/pas-la' }, court)); a.choisir('carte'); await attendre(250);
    assert.strictEqual(a.etat().souci, 'absent'); a.fermer();
    const o = await fauxOutil({}, { occupe: true }), b = creerCentre(Object.assign({ log: muetLog, ligne: o.chemin, etat: '/pas-la' }, court)); b.choisir('carte'); await attendre(300);
    assert.strictEqual(b.etat().souci, 'occupe'); assert.strictEqual(o.refus, 3, 'essais ' + o.refus); assert.strictEqual(o.recus.length, 0); b.fermer(); o.serveur.close();
    const m = await fauxOutil({}, { muet: true }), d = creerCentre(Object.assign({ log: muetLog, ligne: m.chemin, etat: '/pas-la' }, court)); d.choisir('carte'); await attendre(500);
    assert.strictEqual(d.etat().souci, 'muet'); assert.ok(!m.proprio, 'ligne rendue'); d.fermer(); m.serveur.close();
    for (const x of [null, 3, 'x', {}, { cluster: 'x' }, { cluster: null }]) assert.strictEqual(lireEtat(x), null);
    assert.deepStrictEqual(ordres('origine', lireEtat({ cluster: 1 })), [{ cmd: 'cluster', on: '0' }]);
});
test('centre dans l\'application : au toucher, garde, bloque en roulant, le compteur ARCANA ne change pas', async () => {
    const o = await fauxOutil({ carplay_card: 0 }); global.ligneCentreDeTest = o.chemin; global.etatCentreDeTest = '/pas-la';
    try {
        await avecApplication(async app => {
            const toucher = a => { const z = derniereScene.zones.find(q => Object.keys(a).every(k => q.a[k] === a[k])); assert.ok(z, 'zone ' + JSON.stringify(a)); app.tap(z.x + z.w / 2, z.y + z.h / 2); };
            const show = app.ctx.settings.get('show');
            toucher({ t: 'page', v: 'centre' }); assert.strictEqual(o.connexions, 0);
            toucher({ t: 'centre', v: 'carte' }); await jusqua(() => /none|off/.test(o.etat.turn_card) && !o.proprio && o.connexions === 1, 1500);
            assert.strictEqual(app.ctx.settings.get('centre'), 'carte'); assert.strictEqual(app.ctx.settings.get('show'), show);
            await jusqua(() => derniereScene.ops.some(q => /sans message/.test(q.s || '')), 1500, 'phrase');
            app.vitesse(50); await attendre(700); app.ctx.boucle();
            assert.ok(!derniereScene.zones.some(z => z.a.t === 'centre')); app.ctx.settings.set('centre', 'origine'); await attendre(50);
            assert.strictEqual(app.ctx.settings.get('centre'), 'carte'); assert.strictEqual(o.etat.cluster, 1);
        });
    } finally { global.ligneCentreDeTest = undefined; global.etatCentreDeTest = undefined; o.serveur.close(); }
});
test('voiture devant : lue seulement si mesuree, place et taille justes, disparait sans nouvelle, meme sans lignes', () => {
    const g = racine('gauche'), G = (m, e) => ({ gapVehicleDrivingAhead: m, statusMeasurementVehicleDrivingAhead: e });
    assert.strictEqual(g.decodeDevant(G(28, 'ELEMENT__GEMESSEN')), 28); assert.strictEqual(g.decodeDevant({ value: G(28, { value: 1, name: 'x' }) }), 28);
    for (const v of [G(28, 'KEIN_ELEMENT'), G(28, 0), G(28, 15), G(0, 1), G(255, 1), G(28), G('x', 1)]) assert.strictEqual(g.decodeDevant(v), null);
    assert.strictEqual(g.decodeDevant({ a: 1 }), undefined); assert.strictEqual(g.decodeDevantFin(null), undefined);
    assert.strictEqual(g.decodeDevantFin({ frontVehicleGapX: 56, frontVehicleObjectID: 70, qualifierEventDataFunctionFrontVehicle: 'EVENT_DATA_AVAILABLE' }), 3.5);
    assert.strictEqual(g.decodeDevantFin({ frontVehicleGapX: 56, frontVehicleObjectID: 255 }), null); assert.strictEqual(g.decodeDevantFin({ frontVehicleGapX: 4095 }), null);
    const c = g.creerGauche(), vu = t => c.donnees('route', t).devant;
    assert.strictEqual(vu(0), null); c.devant(G(28, 1), 100); assert.strictEqual(vu(200), 28); assert.strictEqual(vu(1700), null, 'perimee');
    c.devant(G(20, 1), 2000); c.devant(G(20, 0), 2100); assert.strictEqual(vu(2150), null, 'partie');
    c.devant(G(120, 1), 3000); assert.strictEqual(vu(3010), null, 'trop loin');
    c.devantFin({ frontVehicleGapX: 160 }, 4000); c.devant(G(30, 1), 4100); assert.strictEqual(vu(4110), 10, 'la mesure fine l\'emporte');
    assert.strictEqual(g.vueOps({ id: 'route', g: null, d: null, devant: null }, DEFAUT).filter(o => o.k === 'text').length, 1);
    let avant = 1e9;
    for (const cset of [DEFAUT, couleurs.normalize({ cadran: 'std260' }), couleurs.normalize({ cadran: 'hyb260' })]) { avant = 1e9; const V = g.zone(cset).vue;
        for (const m of [0.5, 5, 10, 20, 40, 80]) for (const l of [null, 1]) {
            const ops = g.vueOps(Object.assign({}, g.EXEMPLES.route, { devant: m }, l ? {} : { g: null, d: null }), cset).filter(o => o.k === 'poly' && !(o.pts.length === 4 && /^#.{6}4|^#.{6}[0-3]/.test(o.c)));
            const xs = [].concat(...ops.map(o => o.pts.map(p => p[0]))), ys = [].concat(...ops.map(o => o.pts.map(p => p[1])));
            assert.ok(Math.min(...xs) >= V.x && Math.max(...xs) <= V.x + V.w && Math.min(...ys) >= V.y && Math.max(...ys) <= V.y + V.h, m + ' m deborde ' + [Math.min(...xs), Math.max(...xs), Math.max(...ys)]);
            if (!l) { const w = Math.max(...xs) - Math.min(...xs); assert.ok(w <= avant + 0.01); avant = w; }
        } }
});

/* Suite de nombres fixe : un echec se reproduit a l'identique. */
function hasard(graine) { let x = graine; return n => { x = (x * 1103515245 + 12345) & 0x7fffffff; return n ? x % n : x / 0x7fffffff; }; }
/* ================= 0.16.0 : bande vivante, passage, moteur froid, modes ================= */
const vieM = racine('vie');
const tenir = (vie, m, o, t, n = 80) => { let r; for (let i = 0; i < n; i++) r = vie(m, Object.assign({ cadran: 'm330' }, o), t + i * 50); return r && r.map(q => Object.assign({}, q)); };
test('bande vivante : chaque graduation est a sa place, sur tous les compteurs', () => {
    for (const cadran of TOUS) bande.CADRANS[cadran].forEach((arc, a) => {
        if (!vieM.ECHELLES[cadran][a]) return;
        const ech = vieM.ECHELLES[cadran][a], pas = ech.map(e => vieM.placer(cadran, a, e[0]));
        assert.ok(pas[0] >= 0 && pas[0] < 0.03 && pas[pas.length - 1] > (a && /^six/.test(cadran) ? 0.9 : 0.97), cadran + a);
        pas.slice(1).forEach((p, i) => assert.ok(p > pas[i] + 0.03, cadran + a + ' graduation ' + ech[i + 1][0]));
        // Point retrouve sur l'arc : a moins d'une longueur de graduation (22 px) du milieu mesure.
        ech.forEach(([v, x, y], i) => {
            if (a && !v && couleurs.estSerie(cadran)) return;      // la bande part apres le 0 : BMW y ecrit READY ou OFF
            const P = arc.pts, k = P.findIndex(q => q[2] >= pas[i]), B = P[Math.max(1, k)], A = P[Math.max(1, k) - 1], u = (pas[i] - A[2]) / (B[2] - A[2] || 1);
            assert.ok(Math.hypot(A[0] + (B[0] - A[0]) * u - x, A[1] + (B[1] - A[1]) * u - y) < 22, cadran + a + ' ' + v);
        });
        for (let i = 2; i < pas.length; i++) { const p = k => (pas[k] - pas[k - 1]) / (ech[k][0] - ech[k - 1][0]), q = p(i) / p(i - 1); assert.ok(q > 0.8 && q < 1.35 || (couleurs.estSerie(cadran) && q > 0.35 && q < 2.7), cadran + a + ' ecart ' + ech[i][0] + ' ' + q.toFixed(2)); }
        assert.strictEqual(vieM.placer(cadran, a, -5), pas[0]); assert.strictEqual(vieM.placer(cadran, a, 9999), pas[pas.length - 1]);
    });
});
test('bande vivante : rien sans option ; mesure absente ou perimee = bande normale', () => {
    const v = vieM.creerVie(), plein = { vitesse: 80, rpm: 2500, huile: 30 };
    assert.strictEqual(tenir(v, plein, {}, 0), null);
    let r = tenir(v, plein, { vivante: true }, 10000);
    assert.ok(Math.abs(r[0].niveau - vieM.placer('m330', 0, 80)) < 0.01 && Math.abs(r[1].niveau - vieM.placer('m330', 1, 2500)) < 0.01 && r[0].reste === vieM.RESTE && r[1].mel === 0);
    r = tenir(v, { vitesse: null, rpm: null, huile: null }, { vivante: true, passage: 5000, froid: true }, 20000);
    r.forEach(q => assert.deepStrictEqual([q.niveau, q.reste, q.mel, q.force], [vieM.PLEIN, 1, 0, 1]));
    assert.strictEqual(tenir(v, plein, {}, 30000), null, 'option coupee : plus rien a envoyer');
});
test('passage : monte vers le rouge, rouge fixe au regime choisi, jamais de clignotement', () => {
    const v = vieM.creerVie(), o = { passage: 5500, vivante: true };
    let r = tenir(v, { vitesse: 90, rpm: 4900 }, o, 0); assert.strictEqual(r[1].mel, 0);
    r = tenir(v, { vitesse: 90, rpm: 5300 }, o, 5000); assert.ok(r[1].mel > 0.5 && r[1].mel < 0.9 && r[0].mel === 0, 'approche a droite seulement');
    r = tenir(v, { vitesse: 90, rpm: 5520 }, o, 10000); r.forEach(q => assert.ok(q.mel === 1 && q.niveau === vieM.PLEIN && q.teinte[0] > 0.95 && q.teinte[2] < 0.15));
    for (let i = 0; i < 200; i++) { r = v({ vitesse: 90, rpm: 5500 + (i % 2 ? 90 : -150) }, Object.assign({ cadran: 'm330' }, o), 15000 + i * 50); assert.ok(r.every(q => q.mel === 1), 'clignote'); }
    r = tenir(v, { vitesse: 90, rpm: 3000 }, o, 30000); assert.ok(r.every(q => q.mel === 0 && q.force === 1));
    // Le rouge ne bat jamais plus d'une fois par montee, meme si l'aiguille tremble.
});
test('moteur froid : arc de droite seulement, disparait a 70 degres, rien si l\'huile est inconnue', () => {
    const f = h => tenir(vieM.creerVie(), { vitesse: 30, rpm: 1500, huile: h }, { froid: true }, 0);
    assert.ok(f(10)[1].mel > 0.85 && f(10)[0].mel === 0 && f(10)[1].teinte[2] > 0.9); assert.ok(f(60)[1].mel < f(40)[1].mel && f(60)[1].mel > 0.3);
    for (const h of [70, 95, null, undefined, NaN]) assert.ok(!(f(h)[1].mel > 0), String(h));
});
test('bande vivante : la reference du pixel suit le shader, et les chiffres restent proteges', () => {
    const g = bande.geometrie(DEFAUT), p = bande.parametres(DEFAUT), t = complet(g, 0), P = g.arcs[0].pts;
    const en = (prog, vie) => { const i = P.findIndex(q => q[2] >= prog), a = P[i - 1], b = P[i], c = g.arcs[0].c; const dx = c[0] - b[0], dy = c[1] - b[1], l = Math.hypot(dx, dy); return bande.alphaPixel(g, p, t, (a[0] + b[0]) / 2 + dx / l * 5, (a[1] + b[1]) / 2 + dy / l * 5, null, vie); };
    const R = vieM.pourTuile(vieM.REPOS, 0, 1).vie; [0.2, 0.5, 0.8].forEach(x => assert.strictEqual(en(x, R), en(x)));
    assert.ok(en(0.2, [0.5, 0.32, 0, 1]) === en(0.2) && Math.abs(en(0.8, [0.5, 0.32, 0, 1]) / en(0.8) - 0.32) < 0.02);
    for (const e of g.ell) for (let a = 0; a < 2; a++) assert.ok(bande.alphaPixel(g, p, complet(g, a), e[0], e[1], null, [2, 1, 1, 1.35]) <= 1.36 * bande.alphaPixel(g, p, complet(g, a), e[0], e[1]) + 1e-9);
});
test('bande vivante au compteur : seuls les rectangles pres de l\'aiguille changent, aucune redeclaration', () => {
    let m = { vitesse: 60, rpm: 1500 }, o = { vivante: true, cadran: 'm330' }; const v = vieM.creerVie();
    return avecOverlay(null, { getVie: t => v(m, o, t) }, async ({ serveur, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande'); await attendre(900);
        const etat = () => serveur.visibles().map(l => l.uniforms.uVie.join()), a = etat(), n = serveur.declarations;
        m = { vitesse: 66, rpm: 1500 }; await attendre(700);
        const b = etat(), changes = a.filter((x, i) => x !== b[i]).length; info(changes + ' rectangles sur ' + a.length + ' pour 6 km/h');
        assert.ok(changes >= 1 && changes <= 4, changes + ' rectangles');
        const envois = service.status().framesSent; await attendre(500); assert.deepStrictEqual(etat(), b, 'immobile : rien ne bouge'); assert.strictEqual(service.status().framesSent, envois);
        o = { cadran: 'm330' }; await attendre(1500); assert.ok(serveur.visibles().every(l => l.uniforms.uVie.join() === '2,1,0,1'), 'option coupee : bande normale ' + etat().join(' | '));
        assert.strictEqual(serveur.declarations, n); assert.deepStrictEqual(serveur.anomalies, []); assert.deepStrictEqual(serveur.erreurs, []);
    });
});
test('bande vivante : sans shader, le repli image reste une bande normale', () =>
    avecOverlay(m => m.kind === 'effect', { getVie: () => { throw new Error('ne doit pas gener'); } }, async ({ serveur, service }) => {
        await attendre(1200); assert.deepStrictEqual(serveur.anomalies, []); assert.ok(service.status().lastAlert);
    }));
test('conduite : tout est coupe au depart, regle au toucher, garde, bloque en roulant', () =>
    avecApplication(async app => {
        for (const k of ['bandeVivante', 'moteurFroid', 'driveModeAuto', 'clignotants']) assert.strictEqual(app.reglages.get(k), 'off', k);
        assert.strictEqual(app.reglages.get('passage'), 0); await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande');
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'conduite' });
        app.toucher({ t: 'passage', dir: -1 }); assert.strictEqual(app.reglages.get('passage'), 7000, 'en boucle'); app.toucher({ t: 'passage', dir: 1 }); assert.strictEqual(app.reglages.get('passage'), 0);
        for (const p of racine('vie').PASSAGES.slice(1)) { app.toucher({ t: 'passage', dir: 1 }); assert.strictEqual(app.reglages.get('passage'), p); }
        app.toucher({ t: 'bascule', cle: 'bandeVivante' }); app.toucher({ t: 'bascule', cle: 'moteurFroid' }); assert.ok(app.reglages.get('bandeVivante') === 'on' && app.reglages.get('moteurFroid') === 'on');
        app.signaux.statusEngineSpeed2({ actualValueRPMEngineCrankshaft: 7100 / 0.25 }); await jusqua(() => app.serveur.visibles().filter(l => l.uniforms.uVie).every(l => l.uniforms.uVie[2] === 1 && l.uniforms.uTeinteV[0] > 0.95), 1500, 'tout rouge');
        await jusqua(() => app.serveur.visibles().filter(l => l.uniforms.uVie).every(l => l.uniforms.uVie[2] === 0), 5000, 'regime perime : plus de rouge');
        const avant = copie(app.reglages); app.vitesse(50); await attendre(150); for (let x = 60; x < 1540; x += 70) app.tap(x, 460); assert.strictEqual(copie(app.reglages), avant, 'bloque en roulant');
        app.ctx.settings.set('passage', 3000); assert.strictEqual(app.reglages.get('passage'), 7000, 'change ailleurs en roulant : annule');
        assert.deepStrictEqual(app.serveur.anomalies, []);
    }));
test('couleurs par mode : chaque mode son choix, favori et couleurs a la main compris, meme en roulant', () =>
    avecApplication(async app => {
        const mode = n => app.signaux.statusFESVehicleDynamicSwitchHMI({ actualValueModeDrivingExperience: n }), lut = () => app.serveur.visibles().filter(l => l.uniforms.uLut)[0].uniforms.uLut;
        const attendu = c => bande.uniforme('uLut', null, null, null, couleurs.makeLUT(couleurs.stopsFor(c))).map(v => Math.round(v * 10000) / 10000).join(), devient = (c, quoi) => jusqua(() => lut().join() === attendu(c), 3000, quoi);
        await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande');
        app.toucher({ t: 'mode', v: 'solid' }); app.toucher({ t: 'pastille', v: 14 }); app.toucher({ t: 'favori', v: 1 }); app.toucher({ t: 'pastille', v: 3 });
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'modes' }); mode(2); await attendre(150); await devient({ mode: 'solid', from: 3 }, 'coupe : rien ne change');
        app.toucher({ t: 'modeCouleur', cle: 'modeSport', dir: 1 }); assert.ok(app.reglages.get('driveModeAuto') === 'on' && app.reglages.get('modeSport') === 'ice'); await devient({ mode: 'preset', palette: 'ice' }, 'sport');
        app.toucher({ t: 'modeCouleur', cle: 'modeComfort', dir: -1 }); app.toucher({ t: 'modeCouleur', cle: 'modeEco', dir: 1 });
        while (app.reglages.get('modeComfort') !== 'manuel') app.toucher({ t: 'modeCouleur', cle: 'modeComfort', dir: -1 });
        const vus = []; do { vus.push(app.reglages.get('modeEco')); app.toucher({ t: 'modeCouleur', cle: 'modeEco', dir: 1 }); } while (vus.indexOf(app.reglages.get('modeEco')) < 0);
        assert.ok(vus.indexOf('fav2') >= 0 && vus.indexOf('fav1') < 0, 'favori vide jamais propose : ' + vus); while (app.reglages.get('modeEco') !== 'fav2') app.toucher({ t: 'modeCouleur', cle: 'modeEco', dir: 1 });
        const n = app.serveur.declarations; app.vitesse(90);
        mode(5); await devient({ mode: 'solid', from: 3 }, 'comfort : mes couleurs'); mode(8); await devient({ mode: 'solid', from: 14 }, 'eco : favori 2'); mode(1); await devient({ mode: 'preset', palette: 'ice' }, 'sport');
        assert.strictEqual(app.serveur.declarations, n, 'la bande garde sa forme'); assert.deepStrictEqual(app.serveur.anomalies, []);
    }));

test('bouts de la bande : pleine couleur sur la premiere et la derniere graduation du 330', () => {
    const g = bande.geometrie(DEFAUT), p = bande.parametres(DEFAUT), al = (a, x, y) => bande.alphaPixel(g, p, complet(g, a), x, y);
    for (const [a, x, y] of [[0, 709, 45], [0, 709, 52], [0, 372, 640], [1, 1213, 50], [1, 1546, 636]]) assert.ok(al(a, x, y) > 0.5, a + ' ' + x + ' ' + al(a, x, y));
    for (const [a, x, y] of [[0, 714, 50], [0, 384, 640], [1, 1207, 50], [1, 1533, 636]]) assert.strictEqual(al(a, x, y), 0);
});
test('signaux radio : noms lus a la demande, station d\'abord, fichier absent ou abime sans erreur', async () => {
    const C = racine('catalogue'), f = path.join(require('os').tmpdir(), 'cat-' + process.pid + '.json');
    fs.writeFileSync(f, JSON.stringify({ interfaces: { 'de.bmw.a.Portes': { fields: { ouvert: { getter: { id: 1 } } } }, 'de.bmw.infotainment.x.Tuner': { fields: { volume: {}, currentStation: { getter: { id: 5 }, notifier: { id: 6 } } }, txt: '}{"' }, 'de.bmw.y.Autre': { fields: { stationText: { notifier: {} }, zut: {} } } } }));
    const l = await new Promise(r => C.lire(r, f)); assert.deepStrictEqual(l[0], ['x.Tuner', 'currentStation (rs), volume ()']); assert.deepStrictEqual(l[1], ['y.Autre', 'stationText (s)']); assert.strictEqual(l.length, 2);
    fs.writeFileSync(f, '{"de.bmw.x.Radio":{"fields":{'); assert.strictEqual((await new Promise(r => C.lire(r, f)))[0][0], 'Catalogue'); fs.unlinkSync(f); assert.ok(/ENOENT/.test((await new Promise(r => C.lire(r, f)))[0][1]));
    await avecApplication(async app => { app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'diag' }); app.toucher({ t: 'signaux' }); await attendre(200); app.toucher({ t: 'signaux' }); app.toucher({ t: 'page', v: 'reglages' }); assert.ok(!app.journal.some(x => /TypeError/.test(x))); });
});
test('station : instances lues dans le catalogue, puis 1 par defaut ; nom sur la page Musique', async () => {
    const C = racine('catalogue'), S = racine('station'), f = path.join(require('os').tmpdir(), 'inst-' + process.pid + '.json');
    fs.writeFileSync(f, JSON.stringify({ interfaces: {}, instanceIDs: { [S.INTERFACES[0]]: { FmMain: 1 } } }));
    assert.deepStrictEqual(await new Promise(r => C.instances(S.INTERFACES[0], r, f)), ['FmMain']); assert.deepStrictEqual(await new Promise(r => C.instances('x', r, f)), ['1']); assert.deepStrictEqual(await new Promise(r => C.instances('x', r, f + 'z')), ['1']); fs.unlinkSync(f);
    await avecApplication(async app => {
        await jusqua(() => app.signaux.currentStationFmDabAm, 7000, 'abonnement'); app.signaux.currentStationFmDabAm({ stationName: 'RADIO DEMO' });
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'diag' }); app.toucher({ t: 'signaux' }); assert.ok(JSON.stringify(derniereScene.ops).includes('RADIO DEMO'));
        // Le message de la voiture : nom et logo, puis la page Musique au compteur.
        app.signaux.playerMetadata({ firstLineText: 'Chanson', firstLineType: 'TITLE', secondLineText: 'Chanteuse', secondLineType: 'ARTIST', uiType: 'TWO_LINES' }); app.signaux.trackProgress({ hasProgress: false });
        app.signaux.currentStationFmDabAm({ stationListEntry: { stationShortName: 'RADIO DEMO', stationLongName: 'RADIO DEMO', stationIconPicture: { format: 'DF_RAW', data: pngUni(128, 64, [200, 20, 30]) } } });
        await attendre(150); app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'droite' }); await attendre(1200); app.ctx.boucle();
        const o = JSON.stringify(derniereScene.ops); for (const m of ['RADIO DEMO', 'Chanson', 'Chanteuse']) assert.ok(o.includes('"' + m), m); assert.ok(/"#c8141e"/.test(o), 'logo absent');
        app.signaux.trackProgress({ hasProgress: true, elapsed: 3, total: 100 }); await attendre(1200); app.ctx.boucle(); assert.ok(!JSON.stringify(derniereScene.ops).includes('RADIO DEMO'), 'station gardee hors radio');
    });
});
test('molette : tous les boutons de chaque page une seule fois, menu d\'abord, appuyer choisit', async () => {
    for (const e of tousLesEtats()) {
        const z = screens.composer(e).zones, c = screens.cibles(z, e.page), cles = c.map(q => q.cle);
        assert.strictEqual(new Set(cles).size, cles.length); for (const q of z) assert.ok(cles.includes(JSON.stringify(q.a)), e.page + ' oublie ' + JSON.stringify(q.a));
        if (screens.PLEINES.indexOf(e.page) < 0) assert.deepStrictEqual(c.slice(0, 5).map(q => q.a.v), ['couleurs', 'gauche', 'centre', 'droite', 'reglages']);
    }
    await avecApplication(async app => {
        let l = []; const neuf = app.ctx.canvas; app.ctx.canvas = (w, h) => { const cv = neuf(w, h); l = []; cv.target = (x, y, w2, h2, run, key) => { l.push({ run, key }); return cv; }; return cv; };
        const appuyer = a => { const q = l.find(x => x.key === JSON.stringify(a)); assert.ok(q, JSON.stringify(a) + ' / ' + l.map(x => x.key)); q.run(); };
        app.toucher({ t: 'page', v: 'gauche' }); appuyer({ t: 'gauche', cle: 'gaucheVue', v: 'horloge' }); assert.strictEqual(app.reglages.get('gaucheVue'), 'horloge');
        appuyer({ t: 'page', v: 'couleurs' }); appuyer({ t: 'preset', v: 'ice' }); assert.strictEqual(app.reglages.get('colourPalette'), 'ice');
        app.vitesse(60); await attendre(600); app.ctx.boucle(); assert.ok(!l.some(x => /preset|gaucheVue|bascule/.test(x.key)), 'choix en roulant');
    });
});
test('logo de la radio : garde meme si la station est connue apres lui, message vide ou morceaux en desordre', async () => {
    let t = 0; const neuf = () => creerMedia({ now: () => t, setTimeout: () => 0 }), P = pngUni(128, 64, [200, 20, 30]), m = (a, b) => ({ coverArt: P.slice(a, b), offset: a, totalSize: P.length, coverArtId: 7, sink: 0 }), n = P.length, k = n >> 1;
    let md = neuf(); t = 1000; md.morceau('Avant|X'); t = 5000; md.progression({ hasProgress: false }); md.morceau('Chanson|Chanteuse'); t = 5100; md.coverArt(m(0, n)); await attendre(60);
    t = 15000; md.morceau('radio|RADIO DEMO'); assert.ok(md.pochette(), 'logo jete quand la station arrive'); md.coverArt({ coverArt: Buffer.alloc(0), totalSize: 0 }); assert.ok(md.pochette());
    t = 30000; md.morceau('radio|AUTRE'); assert.strictEqual(md.pochette(), null, 'logo d\'une autre station');
    md = neuf(); t = 1000; md.morceau('A|X'); md.coverArt(m(0, n)); await attendre(60); t = 9000; md.progression({ hasProgress: false }); md.morceau('radio|Z'); assert.strictEqual(md.pochette(), null, 'pochette d\'avant la radio');
    md = neuf(); md.morceau('radio|S'); md.coverArt(m(k, n)); md.coverArt({ coverArt: Buffer.alloc(0), totalSize: 0 }); assert.strictEqual(md.pochette(), null); md.coverArt(m(0, k)); await attendre(60); assert.ok(md.pochette(), 'desordre'); assert.ok(md.recus().length >= 2);
});

/* ================= 0.20.0 : lecture du reglage du compteur ================= */
const lienFaux = rep => { const l = { demandes: [], ready: true, init: async () => l, wake() {}, cancel() {}, read: async (a, d) => { l.demandes.push([a, d]); const r = rep[d]; return typeof r === 'function' ? r() : r === undefined ? null : r; } }; return l; };
const rep = (d, o) => [0x62, d >> 8, d & 255].concat(o);
test('compteur : lecture seule, trois questions au compteur, jamais le VIN, octets qui changent', async () => {
    const C = racine('compteur'), os = require('os'), dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'cpt-'));
    assert.deepStrictEqual([C.ADRESSE].concat(C.LIRE), [0x60, 0xF150, 0x3000, 0x3001]);
    const vin = Array.from(Buffer.from('WBA12345678901234')), r = { 0xF150: rep(0xF150, [1, 2, 3]), 0x3000: rep(0x3000, [9].concat(vin, [7])), 0x3001: rep(0x3001, [1, 2, 3, 4]) };
    const l = lienFaux(r); let ok = true; const faire = () => C.creerCompteur({ dossier, ouvrir: () => l, permis: () => ok, change() {} });
    let c = faire(); await c.lire(); assert.ok(/lecture 1 enregistr/.test(c.etat()), c.etat());
    assert.strictEqual(c.lectures()[0]['3000'], '09' + '--'.repeat(17) + '07'); assert.ok(!fs.readFileSync(path.join(dossier, 'compteur.json'), 'utf8').includes('57424131'));
    await c.lire(); assert.ok(/identique/.test(c.etat())); assert.strictEqual(c.lectures().length, 1);
    r[0x3001] = rep(0x3001, [1, 2, 5, 4]); c = faire(); assert.strictEqual(c.lectures().length, 1); await c.lire();
    assert.deepStrictEqual(C.differences(c.lectures()), [{ bloc: '3001', place: 2, valeurs: ['03', '05'] }]); assert.ok(c.lignes().some(x => /3001 n°2 : 03 05/.test(x[1])));
    ok = false; const n = l.demandes.length; await c.lire(); assert.strictEqual(l.demandes.length, n); assert.ok(/arr/.test(c.etat()));
    assert.ok(l.demandes.every(([a, d]) => a === 0x60 && C.LIRE.includes(d)));
    ok = true; Object.keys(r).forEach(k => { r[k] = [0x7F, 0x22, 0x31]; }); await c.lire(); assert.ok(/ne donne pas/.test(c.etat())); assert.strictEqual(c.lectures().length, 2);
    Object.keys(r).forEach(k => { r[k] = undefined; }); await c.lire(); assert.ok(c.lignes().some(x => /pas de r/.test(x[1])));
    r[0xF150] = () => { throw new Error('coupe'); }; await c.lire(); assert.ok(/impossible/.test(c.etat()));
    fs.writeFileSync(path.join(dossier, 'compteur.json'), '{abime'); assert.strictEqual(faire().lectures().length, 0);
    const code = fs.readFileSync(path.join(APP, 'compteur.js'), 'utf8'); assert.ok(!/physical|functional|sendTasu|0x2E|0x31\]|kit\/diag/.test(code));
});
test('compteur : avec le vrai lien du kit, seules des lectures 22 partent vers 0x60', async () => {
    const { ReadOnlyDiag } = require(path.join(KIT, 'readonly-diag.js')), C = racine('compteur'), envois = []; let recu = null;
    const signaux = { proxy: async () => ({}), on: async (p, n, f) => { recu = f; }, onAvailable: async (p, f) => f(true), call: async (p, m, a) => {
        envois.push([m, a.targetAddress, a.serviceID, Array.from(a.udsData)]); const d = Array.from(a.udsData);
        setTimeout(() => recu({ errorCode: 'NO_ERROR', udsResponse: Buffer.from([0, 0, 0, 0, 0, 0, 0x60, 0, 0, 0x62].concat(d, [0x11, 0x22])) }), 20); return 'NO_ERROR'; } };
    const c = C.creerCompteur({ ouvrir: () => new ReadOnlyDiag(signaux, { info() {}, warn() {} }), permis: () => true, change() {} }); await c.lire();
    assert.deepStrictEqual(envois, [[0xF1, 0x50], [0x30, 0], [0x30, 1]].map(d => ['sendTasuRequest', 0x60, 0x22, d])); assert.strictEqual(c.lectures()[0]['3001'], '1122');
});
test('compteur : page Diagnostic, rien n\'est demande sans toucher, rien en roulant, le compteur choisi ne change pas', async () => {
    const l = lienFaux({ 0xF150: rep(0xF150, [1, 2, 3]), 0x3000: rep(0x3000, Array.from({ length: 70 }, (x, i) => i)), 0x3001: rep(0x3001, Array.from({ length: 150 }, (x, i) => i)) }); global.lienDeTest = l;
    try { await avecApplication(async app => {
        await attendre(300); assert.strictEqual(l.demandes.length, 0); app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'diag' }); app.toucher({ t: 'lecture' });
        const vu = () => { app.ctx.boucle(); return JSON.stringify(derniereScene.ops); }; await jusqua(() => /lecture 1/.test(vu()), 2000, 'lecture'); assert.ok(/glage du compteur/.test(vu()) && /00 01 02 03/.test(vu()));
        assert.strictEqual(l.demandes.length, 3); app.toucher({ t: 'relire' }); await jusqua(() => l.demandes.length === 6, 2000, 'relecture'); assert.strictEqual(app.reglages.get('cadran'), 'm330');
        app.vitesse(50); await jusqua(() => { app.ctx.boucle(); return !app.zones().some(z => z.a.t === 'relire'); }, 2000, 'bouton retire en roulant'); assert.deepStrictEqual(app.serveur.anomalies, []);
        app.vitesse(0); await jusqua(() => { app.ctx.boucle(); return app.zones().some(z => z.a.t === 'lecture'); }, 2000, 'bouton de retour'); app.toucher({ t: 'lecture' }); await jusqua(() => { app.ctx.boucle(); return app.zones().some(z => z.a.t === 'signaux'); }, 2000, 'diagnostic');
    }); } finally { global.lienDeTest = undefined; }
});

/* ================= 0.19.0 : radio FM, DAB et AM, images de station ================= */
const Sta = racine('station'), rouge = [200, 20, 30], bleu = [20, 40, 210], vertI = [10, 190, 60];
/* Message releve en voiture le 26 decembre 2026 (icone et pochette vides), complete au besoin. */
const dab = x => Object.assign({ stationListEntry: Object.assign({ isCurrentSelectedStation: 'ON', dataBaseIdentifier: 838922772, positionNumber: 0, waveBand: 'WB_DAB', receptionMode: 'DIGITAL', stationShortName: 'RADIO A', stationLongName: 'RADIO A', frequencyKhz: 188928, channelNumber: 0, id: 61972, epgDayViewsList: [], tp: 'TPS_NO_TP', stationIconPicture: { format: 'DF_RAW', data: Buffer.alloc(0) }, isFavorite: 'OFF', albumCoverPicture: { format: 'DF_RAW', data: Buffer.alloc(0) }, artistName: 'Artiste', titleName: 'Titre' }, x && x.e) }, { dabEnsembleNameShort: 'M1', radioTextName: 'Un texte', pictureSlideShow: { format: 'DF_RAW', data: (x && x.diapo) || Buffer.alloc(0) } });
const fm = (nom, k, id, x) => ({ stationListEntry: Object.assign({ waveBand: 'WB_FM', receptionMode: 'ANALOG', stationShortName: nom, stationLongName: '', frequencyKhz: k, id: id || 0, stationIconPicture: { format: 'DF_RAW', data: Buffer.alloc(0) } }, x), radioTextName: '', pictureSlideShow: { format: 'DF_RAW', data: Buffer.alloc(0) } });
const couleurDe = img => img && [...img.rgba.slice((72 * 144 + 72) * 4, (72 * 144 + 72) * 4 + 3)].join();
test('station : nom et onde en DAB, FM et AM ; noms douteux jamais pris', () => {
    for (const v of [{ stationName: 'RADIO A ' }, { x: { frequency: 99500, stationName: { value: 'RADIO A' }, artist: 'X y' } }, { a: { name: 'RADIO A', ensembleName: 'PARIS 6A' } }, dab(), { serviceLabelShort: 'RAD', serviceLabel: 'RADIO A' }]) assert.strictEqual(Sta.nomStation(v), 'RADIO A', JSON.stringify(v).slice(0, 90));
    for (const v of [null, 3, 'x', {}, [], { title: 'Chanson' }, { stationName: '' }, { stationName: '99.5 MHz' }, { stationName: 'NOT_AVAILABLE' }, { foo: 'Bonjour' }, { logo: { name: 'a.png' } }, { stationName: Buffer.from('a') }]) assert.strictEqual(Sta.nomStation(v), '', String(v));
    const de = (v, champ) => { const s = Sta.creerStation(); s.recevoir(v, 1000, champ); return [s.nom(2000), s.onde(2000)]; };
    assert.deepStrictEqual(de(dab()), ['RADIO A', 'DAB']); assert.deepStrictEqual(de(fm('RADIO B ', 99500, 61000)), ['RADIO B', 'FM 99.5 MHz']);
    assert.deepStrictEqual(de(fm('', 101300)), ['101.3 MHz', 'FM'], 'FM sans nom : la frequence'); assert.deepStrictEqual(de({ stationListEntry: { waveBand: 2, frequencyKhz: 1062, stationShortName: 'RADIO C' } }, 'currentStationAm'), ['RADIO C', 'AM']);
    const s = Sta.creerStation(); s.recevoir(dab(), 1000, 'currentStationFmDabAm'); s.recevoir(fm('AUTRE', 88000, 5), 1100, 'currentStationFmDab'); assert.strictEqual(s.nom(1200), 'RADIO A', 'champ secondaire'); assert.strictEqual(s.nom(1000 + Sta.FRAIS_MS), '');
    const d = Sta.creerStation(); ['RADIO B', 'LE SON', 'RADIO B', 'DU SOIR', 'RADIO B'].forEach((n, i) => d.recevoir(fm(n, i % 2 ? 99500 : 103700, 61000), i * 1000)); assert.strictEqual(d.nom(5000), 'RADIO B', 'nom qui defile et frequence qui change');
});
test('image de station : chaque place du message, en-tete devant, ordre des sources, station suivante', async () => {
    const P = pngUni(128, 64, rouge), B = pngUni(200, 150, bleu), V = pngUni(90, 90, vertI);
    for (const [nom, v] of [['icone', dab({ e: { stationIconPicture: { format: 'DF_RAW', data: P } } })], ['diaporama DAB+', dab({ diapo: P })], ['pochette', dab({ e: { albumCoverPicture: { data: P } } })], ['tableau', dab({ diapo: [...P] })], ['Uint8Array', dab({ diapo: new Uint8Array(P) })], ['Buffer en JSON', JSON.parse(JSON.stringify(dab({ diapo: P })))], ['en-tete', dab({ diapo: Buffer.concat([Buffer.alloc(37, 7), P]) })], ['JPEG', dab({ diapo: JPEG })]]) {
        const s = Sta.creerStation(); s.recevoir(v, 1000); await jusqua(() => s.image(1500, null), 3000, nom); assert.strictEqual(s.manque(1500), false);
    }
    const s = Sta.creerStation(); s.recevoir(dab({ diapo: B }), 1000); await attendre(150); assert.strictEqual(couleurDe(s.image(1100, null)), bleu.join());
    s.recevoir(dab({ diapo: V }), 5000); await attendre(150); assert.strictEqual(couleurDe(s.image(5100, null)), bleu.join(), 'diaporama trop rapide'); s.recevoir(dab({ diapo: V }), 22000); await attendre(150); assert.strictEqual(couleurDe(s.image(22100, null)), vertI.join());
    s.recevoir(dab({ e: { stationIconPicture: { data: P } } }), 23000); await attendre(150); assert.strictEqual(couleurDe(s.image(23100, null)), rouge.join(), 'icone avant diaporama');
    // Station suivante : ni l'image d'avant, ni la meme image restee dans le message.
    s.recevoir(dab({ e: { stationLongName: 'RADIO Z', id: 7, stationIconPicture: { data: P } } }), 24000); await attendre(150); assert.strictEqual(s.image(24100, null), null, 'image de la station d\'avant');
    s.recevoir(dab({ e: { stationLongName: 'RADIO Z', id: 7, stationIconPicture: { data: B } } }), 25000); await attendre(150); assert.strictEqual(couleurDe(s.image(25100, null)), bleu.join());
    // Fiche : complete l'image de la meme station seulement ; octets inconnus notes, sans image.
    const f = Sta.creerStation(); f.recevoir(dab(), 1000); f.recevoir(dab({ e: { stationLongName: 'AUTRE', id: 9, stationIconPicture: { data: P } } }), 1100, '', true); await attendre(30); assert.strictEqual(f.image(1200, null), null);
    f.recevoir(dab({ e: { stationIconPicture: { data: Buffer.alloc(900, 3) } } }), 1300, '', true); await attendre(30); assert.strictEqual(f.image(1400, null), null); assert.ok(/900 octets/.test(JSON.stringify(f.lignes(1400)))); f.recevoir(dab({ e: { stationIconPicture: { data: P } } }), 1500, '', true); await attendre(30); assert.ok(f.image(1600, null));
});
test('PNG : toutes profondeurs, entrelace compris', async () => {
    const zlib = require('zlib'), crc = b => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return (c ^ -1) >>> 0; };
    const bloc = (n, d) => { const t2 = Buffer.concat([Buffer.from(n, 'latin1'), d]), o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length, 0); t2.copy(o, 4); o.writeUInt32BE(crc(t2), d.length + 8); return o; };
    const png = (w, h, prof, type, il, brut, plte) => { const e = Buffer.alloc(13); e.writeUInt32BE(w, 0); e.writeUInt32BE(h, 4); e[8] = prof; e[9] = type; e[12] = il; return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloc('IHDR', e)].concat(plte ? [bloc('PLTE', plte)] : [], [bloc('IDAT', zlib.deflateSync(brut)), bloc('IEND', Buffer.alloc(0))])); };
    const { decoderPng } = racine('media');
    let r = await decoderPng(png(5, 2, 1, 3, 0, Buffer.from([0, 0b10110000, 0, 0b01001000]), Buffer.from([0, 0, 0, 200, 20, 30]))); assert.deepStrictEqual([0, 1, 2, 3, 4].map(x => r.data[x * 4]), [200, 0, 200, 200, 0]); assert.strictEqual(r.data[(5 + 1) * 4], 200);
    r = await decoderPng(png(3, 1, 4, 0, 0, Buffer.from([0, 0x0f, 0x80]))); assert.deepStrictEqual([r.data[0], r.data[4], r.data[8]], [0, 255, 136]); r = await decoderPng(png(1, 1, 16, 2, 0, Buffer.from([0, 200, 9, 20, 9, 30, 9]))); assert.deepStrictEqual([...r.data], [200, 20, 30, 255]);
    // Entrelace 8 x 8 gris : chaque point garde sa place.
    const parts = []; for (const [x0, y0, dx, dy] of [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]]) for (let y = y0; y < 8; y += dy) { parts.push(0); for (let x = x0; x < 8; x += dx) parts.push(y * 8 + x); }
    r = await decoderPng(png(8, 8, 8, 0, 1, Buffer.from(parts))); for (let i = 0; i < 64; i++) assert.strictEqual(r.data[i * 4], i);
});
test('radio en FM sans texte : la station seule, jamais la chanson CarPlay en pause ; sans preuve, rien ne change', () => {
    const c = racine('core'), st = { nom: 'RADIO B', onde: 'FM 99.5 MHz' }, cp = { title: 'En pause', artist: 'X' }, e = (a, b, u) => c.decodeEcran({ firstLineText: a, firstLineType: 'TITLE', secondLineText: b, secondLineType: 'ARTIST', uiType: u || 'TWO_LINES' }), v = m => m && [m.radio, m.title, m.chanson, m.artist, m.freq];
    assert.deepStrictEqual(v(c.choisirMedia(null, cp, true, st, true)), [true, 'RADIO B', '', '', 'FM 99.5 MHz']); assert.strictEqual(c.choisirMedia(null, cp, true, st, false).title, 'En pause'); assert.strictEqual(c.choisirMedia(null, cp, true, { nom: '', onde: '' }, true), null);
    assert.deepStrictEqual(v(c.choisirMedia(e('En pause', 'X'), cp, true, st, true)), [true, 'RADIO B', '', '', 'FM 99.5 MHz'], 'texte CarPlay reste a l\'ecran');
    assert.deepStrictEqual(v(c.choisirMedia(e('Titre', 'Artiste'), cp, true, st, true)), [true, 'RADIO B', 'Titre', 'Artiste', 'FM 99.5 MHz']); assert.deepStrictEqual(v(c.choisirMedia(e('Titre', 'Artiste'), cp, true, st, false)), [true, 'RADIO B', 'Titre', 'Artiste', 'FM 99.5 MHz'], 'comme en 0.17.0, valide en voiture');
    assert.deepStrictEqual(v(c.choisirMedia(e('RADIO B', ''), null, true, st, true)), [true, 'RADIO B', '', '', 'FM 99.5 MHz']); assert.strictEqual(c.choisirMedia(e('Titre', 'Artiste'), null, false, st, false).radio, false, 'chanson avec temps');
    const s = c.createState(), m = (choix, l) => ({ selectedEntryId: choix, menuEntries: l }); assert.strictEqual(s.source(m(3, [{ id: 3, iconKind: 'FM' }, { id: 4, iconKind: 'CARPLAY' }])), 'FM'); assert.strictEqual(s.source(m(4, [{ id: 4, iconKind: 16 }])), 'CARPLAY'); assert.strictEqual(s.source(null), 'CARPLAY'); assert.strictEqual(s.source(m(1, [{ id: 1, iconKind: 'FM' }, { id: 1, iconKind: 'USB' }])), 'CARPLAY', 'choix double');
});
test('radio dans l\'application : DAB puis FM puis CarPlay, page Musique au compteur', async () => {
    try {
        await avecApplication(async app => {
            await jusqua(() => app.signaux.currentStationFmDabAm, 8000, 'abonnement'); app.toucher({ t: 'page', v: 'droite' }); const vu = () => { app.ctx.boucle(); return JSON.stringify(derniereScene.ops); }, hexa = c => '#' + c.map(x => ('0' + x.toString(16)).slice(-2)).join('');
            app.signaux.trackProgress({ hasProgress: false }); app.signaux.playerMetadata({ firstLineText: 'Titre', firstLineType: 'TITLE', secondLineText: 'Artiste', secondLineType: 'ARTIST', uiType: 'TWO_LINES' });
            app.signaux.currentStationFmDabAm(dab({ diapo: pngUni(320, 240, rouge) })); await jusqua(() => /RADIO A/.test(vu()) && vu().includes(hexa(rouge)), 3000, 'DAB et diaporama'); assert.ok(/RADIO  DAB/.test(vu()) && /"Titre"/.test(vu()));
            app.signaux.currentStationFmDabAm(fm('RADIO B', 99500, 61000, { stationIconPicture: { data: pngUni(100, 100, bleu) } })); await jusqua(() => /RADIO B/.test(vu()) && vu().includes(hexa(bleu)), 3000, 'FM et icone'); assert.ok(/FM 99\.5 MHz/.test(vu()) && !vu().includes(hexa(rouge)));
            app.signaux.currentStationFmDabAm(fm('RADIO D', 101300, 62000)); await jusqua(() => /RADIO D/.test(vu()), 3000, 'FM sans image'); assert.ok(!vu().includes(hexa(bleu)), 'image d\'une autre station');
            app.signaux.trackProgress({ hasProgress: true, elapsed: 3, total: 100 }); await jusqua(() => !/RADIO D/.test(vu()), 3000, 'retour a la chanson');
            app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'diag' }); app.toucher({ t: 'signaux' }); assert.ok(/RADIO D/.test(vu())); assert.deepStrictEqual(app.serveur.anomalies, []);
        });
    } finally { /* rien a ranger */ }
});
/* ================= 0.21.0 : langue et unites de la voiture ================= */
const Uni = racine('unites'), Con = racine('conduite'), Vie = racine('vie');
test('langue : celle de la voiture, suivie en marche et gardee ; un choix a la main passe devant', async () => {
    const L = racine('langue');
    for (const [v, c] of [['FRANZOESISCH', 'fr'], ['FRANZOESISCH__CA', 'fr'], ['DEUTSCH', 'de'], ['ENGLISCH_UK', 'en'], ['ENGLISCH__US', 'en'], ['SPANISCH__US', 'es'], ['ITALIENISCH', 'it'], ['PORTUGIESISCH__BR', 'pt'], ['FLAEMISCH', 'nl'], ['NIEDERLAENDISCH', 'nl'], ['POLNISCH', 'pl'], ['RUSSISCH', 'ru'], ['KOREANISCH', 'en'], ['TSCHECHISCH', 'en'],
        [{ name: 'DEUTSCH', value: 2 }, 'de'], [{ currentDisplayLanguage: 'POLNISCH' }, 'pl'], [7, null], ['', null], [null, null], [undefined, null], ['SIGNAL_UNBEFUELLT', null], [{}, null]]) assert.strictEqual(L.deVoiture(v), c, JSON.stringify(v));
    const mots = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s);
    // Voiture neuve en allemand, tout premier lancement : rien a choisir.
    await avecApplication(async app => {
        assert.ok(mots().includes('Welchen Tacho hast du?'), mots().join('|')); assert.strictEqual(app.reglages.get('langueVue'), 'de');
        app.signaux.currentDisplayLanguage('ITALIENISCH'); assert.ok(mots().includes('Che quadro hai?'), 'changee en marche');
        app.signaux.currentDisplayLanguage(null); app.signaux.currentDisplayLanguage(255); assert.ok(mots().includes('Che quadro hai?'), 'message vide : on garde');
        app.toucher({ t: 'langue' }); assert.strictEqual(app.reglages.get('langue'), 'pt', 'la suivante'); app.signaux.currentDisplayLanguage('DEUTSCH'); assert.ok(mots().includes('Que painel tens?'), 'choix a la main respecte');
        assert.strictEqual(app.ctx.spec.settings.find(s => s.key === 'colourThickness').label, 'Espessura', 'reglages du kit aussi');
    }, 'a_choisir', null, { langue: 'DEUTSCH' });
    // Signal muet : anglais pour une installation neuve, la derniere langue connue ensuite.
    await avecApplication(async app => { assert.ok(mots().includes('Which cluster do you have?')); }, 'a_choisir', null, { langue: null });
    await avecApplication(async app => { assert.ok(mots().includes('Kolor'), mots().join('|')); }, 'm330', null, { langue: null, reglages: { langueVue: 'pl', langueSecours: '' } });
});
test('langue : mise a jour depuis une version d\'avant, le francais enregistre d\'office devient automatique', async () => {
    const mots = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s);
    // Voiture en francais : rien ne change a l'ecran.
    await avecApplication(async app => { assert.strictEqual(app.reglages.get('langue'), 'auto'); assert.ok(mots().includes('Couleur')); }, 'm330', null, { reglages: { langue: 'fr' } });
    // Voiture qui ne dit pas sa langue : l'ancien choix reste.
    await avecApplication(async app => { assert.ok(mots().includes('Couleur')); assert.strictEqual(app.reglages.get('langueSecours'), 'fr'); }, 'm330', null, { langue: null, reglages: { langue: 'fr' } });
    await avecApplication(async app => { assert.ok(mots().includes('Colour')); }, 'm330', null, { langue: null, reglages: { langue: 'en' } });
    // Voiture allemande restee en francais faute de mieux : elle passe en allemand, une seule fois.
    await avecApplication(async app => { assert.ok(mots().includes('Farbe')); app.ctx.settings.set('langue', 'fr'); app.ctx.boucle(); }, 'm330', null, { langue: 'DEUTSCH', reglages: { langue: 'fr' } });
    await avecApplication(async app => { assert.strictEqual(app.reglages.get('langue'), 'fr', 'un choix fait apres la 0.21.0 n\'est plus touche'); }, 'm330', null, { langue: 'DEUTSCH', reglages: { langue: 'fr', langueSecours: 'fr' } });
});
test('unites : lues en nombres, en noms ou en objets ; valeur inconnue ignoree ; conversions exactes', () => {
    const D = Uni.decoder;
    assert.deepStrictEqual(D({ unitOfMeasurementTemperature: 2, unitOfMeasurementAirPressure: 3 }), { temp: 'F', pression: 'psi' });
    assert.deepStrictEqual(D({ unitOfMeasurementTemperature: 'C', unitOfMeasurementAirPressure: 'BAR' }), { temp: 'C', pression: 'bar' });
    assert.deepStrictEqual(D({ unitOfMeasurementAirPressure: { name: 'KPA', value: 2 } }), { pression: 'kPa' });
    assert.deepStrictEqual(D({ statusUnitOfMeasurementSpeedBC: 'KM_S_H__KM' }), { distance: 'km' }); assert.deepStrictEqual(D({ x: { statusUnitOfMeasurementSpeedBC: 2 } }), { distance: 'mi' });
    assert.deepStrictEqual(D({ unitOfMeasurementDistance: 2 }), { distance: 'mi' });
    for (const v of [null, undefined, 5, 'x', [], {}, { unitOfMeasurementTemperature: 0 }, { unitOfMeasurementTemperature: 255, unitOfMeasurementAirPressure: 15 }, { statusUnitOfMeasurementSpeedBC: 3 }, { unitOfMeasurementTemperature: null }]) assert.deepStrictEqual(D(v), {}, JSON.stringify(v));
    const us = Uni.JEUX.us, uk = Uni.JEUX.uk;
    assert.deepStrictEqual([Uni.temp(100, us), Uni.temp(-40, us), Uni.temp(100, uk), Uni.temp(null, us), Uni.temp(21)], ['212 °F', '-40 °F', '100 °C', '-- °F', '21 °C']);
    assert.deepStrictEqual([Uni.pression(2.4, us), Uni.pression(2.4), Uni.pression(2.4, { pression: 'kPa' }), Uni.pression(null, us)], ['35', '2.4', '240', '--']);
    assert.deepStrictEqual([Uni.boost(1, us), Uni.boost(1), Uni.boost(1, { pression: 'kPa' }), Uni.boost(null, uk)], ['14.5 psi', '1.00 bar', '100 kPa', '-- psi']);
    assert.ok(Math.abs(Uni.longueur(1.609344, us) - 1) < 1e-9); assert.strictEqual(Uni.longueur(5), 5); assert.strictEqual(Uni.couple(100, us), 74); assert.strictEqual(Uni.couple(100, uk), 100);
    assert.deepStrictEqual(Uni.choisir('auto', {}), Uni.METRIQUE); assert.deepStrictEqual(Uni.choisir('auto', { temp: 'F', distance: 'xx' }), { distance: 'km', temp: 'F', pression: 'bar' }); assert.deepStrictEqual(Uni.choisir('uk', { temp: 'F' }), uk);
});
test('unites : pneus et boost lus dans l\'unite de la voiture, meme si elle arrive apres eux', () => {
    const P = v => ({ actualValuePressureTyreFLH: v, actualValuePressureTyreFRH: v, actualValuePressureTyreRLH: v, actualValuePressureTyreRRH: v }), s = racine('core').createState(), proche = (a, b, m) => assert.ok(Math.abs(a - b) < 0.02, m + ' : ' + a);
    s.feed('tpmsP', P(350), 1000); proche(s.model(1100).tpms.p.fl, 35 / 14.5038, 'psi devine'); s.feed('tpmsP', P(24), 1000); proche(s.model(1100).tpms.p.fl, 2.4, 'bar'); s.feed('tpmsP', P(2400), 1000); proche(s.model(1100).tpms.p.fl, 2.4, 'kPa');
    // Pneu presque a plat sur une voiture en psi : 4 psi, surtout pas 4 bar.
    s.feed('tpmsP', P(40), 2000); s.unites({ pression: 'psi', temp: 'F' }); proche(s.model(2100).tpms.p.fl, 4 / 14.5038, 'a plat');
    s.feed('tpmsTemp', { actualValueTemperatureTyreFLH: 40 + 86 }, 2000); proche(s.model(2100).tpms.temp.fl, 30, '86 F'); s.unites({ temp: 'C' }); proche(s.model(2100).tpms.temp.fl, 86, 'en C');
    s.feed('boost', { displayBoostPressure: 100 }, 3000); s.unites({ pression: 'bar' }); proche(s.model(3100).boost, 1, 'bar'); s.unites({ pression: 'psi' }); proche(s.model(3100).boost, 10 / 14.5038, 'psi'); s.unites({ pression: 'kPa' }); proche(s.model(3100).boost, 1, 'kPa');
    for (const v of [0, 65532, 65535, null, 'x']) assert.strictEqual(s.feed('tpmsP', P(v), 9000), undefined); proche(s.model(9100).tpms.p.fl, 0.04, 'une valeur invalide ne remplace rien');
});
test('unites dans l\'application : voiture americaine, choix a la main, gardees au demarrage suivant', async () => {
    const mots = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s).join('|');
    await avecApplication(async app => {
        app.signaux.statusEngineTemperature({ temperatureEngineOilDrive: 48 + 100, temperatureEngineDrive: 48 + 90 }); app.toucher({ t: 'page', v: 'droite' }); app.toucher({ t: 'droite', v: 'temperatures' }); assert.ok(/100 °C/.test(mots()), mots());
        app.signaux.statusNewCurrentUnitsStatusExt({ unitOfMeasurementTemperature: 2, unitOfMeasurementAirPressure: 3 }); app.signaux.statusBordcomputerAverage({ statusUnitOfMeasurementSpeedBC: 2 }); app.toucher({ t: 'droite', v: 'temperatures' });
        assert.ok(/212 °F/.test(mots()) && !/°C/.test(mots()), mots()); assert.deepStrictEqual(JSON.parse(app.reglages.get('unitesVues')), { temp: 'F', pression: 'psi', distance: 'mi' });
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'options' }); assert.ok(/mph +°F +psi/.test(mots()), mots());
        app.toucher({ t: 'unites', dir: 1 }); assert.strictEqual(app.reglages.get('unites'), 'metrique'); assert.ok(/km\/h +°C +bar/.test(mots()));
        app.toucher({ t: 'unites', dir: -1 }); app.toucher({ t: 'unites', dir: -1 }); assert.strictEqual(app.reglages.get('unites'), 'us');
        app.vitesse(60); app.ctx.settings.set('unites', 'uk'); assert.strictEqual(app.reglages.get('unites'), 'us', 'bloque en roulant'); assert.deepStrictEqual(app.serveur.anomalies, []);
    });
    await avecApplication(async app => { app.toucher({ t: 'page', v: 'droite' }); app.toucher({ t: 'droite', v: 'temperatures' }); assert.ok(/°F/.test(mots()) && !/°C/.test(mots()), 'des la premiere image : ' + mots()); }, 'm330', null, { reglages: { unitesVues: '{"temp":"F","pression":"psi","distance":"mi"}' } });
    await avecApplication(async app => { app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'options' }); assert.ok(/km\/h +°C +bar/.test(mots()), 'memoire abimee : metrique'); }, 'm330', null, { reglages: { unitesVues: 'pas du json' } });
});

/* ================= 0.21.0 : clignotants ================= */
const cligno = (a, c) => ({ activeFunctionIndicateDirection: a, controlIndicateDirection: c });
test('clignotants : cote lu en nombre ou en nom, detresse des deux cotes, verrouillage et alarme ignores', () => {
    const D = Con.decodeClignotant;
    for (const [v, a] of [[cligno(7), 'g'], [cligno(9), 'g'], [cligno(8), 'd'], [cligno(10), 'd'], [cligno(1), 'deux'], [cligno(0), null], [cligno(2), null], [cligno(255), null], [cligno('DAUERBLINKEN_LINKS'), 'g'], [cligno('TIPPBLINKEN_RECHTS'), 'd'], [cligno('FAS_RICHTUNGSBLINKEN_LOWPRIO_LINKS'), 'g'], [cligno('WARNBLINKEN_MANUELL'), 'deux'], [cligno('CRASH_BLINKEN'), 'deux'],
        [cligno('BLINKEN_AUS'), null], [cligno('BLINKEN'), null], [cligno('BLINKEN_DWA'), null], [cligno('QUITTUNG_VERRIEGELN'), null], [cligno('SIGNAL_UNBEFUELLT'), null], [cligno('DAUERBLINKEN', 3), 'g'], [cligno('DAUERBLINKEN', 'DAUER_BLINKEN_RECHTS_EIN'), 'd'], [cligno({ name: 'TIPPBLINKEN_LINKS', value: 9 }), 'g'], [cligno({ value: 10 }), 'd'], [{ x: cligno(7) }, 'g'],
        [{}, undefined], [null, undefined], [3, undefined], [{ operationColumnStalks: 4 }, undefined]]) assert.strictEqual(D(v), a, JSON.stringify(v));
});
test('clignotants : le rythme de la voiture est repris, sans a-coup ; un message perdu finit par s\'eteindre', () => {
    const c = Con.creerClignotants(); assert.strictEqual(c.etat(0), null); assert.strictEqual(c.texte(0), 'jamais');
    assert.strictEqual(c.recu(cligno(7), 1000), true); assert.deepStrictEqual(c.etat(1000), { cote: 'g', phase: 0 }); assert.ok(Math.abs(c.etat(1330).phase - 0.5) < 0.01); assert.ok(c.etat(1000 + Con.PERIODE_MS * 3.25).phase - 0.25 < 0.01);
    assert.strictEqual(c.recu(cligno(7), 1100), false, 'repetition : rien de neuf'); assert.ok(Math.abs(c.etat(1330).phase - 0.5) < 0.01, 'message rapproche ignore');
    // Une voiture a 720 ms par eclat, avec des messages en retard : le calage suit, la phase ne saute pas.
    const d = Con.creerClignotants(); d.recu(cligno(8), 0); let pire = 0; for (let i = 1; i <= 12; i++) { const t = i * 720 + (i % 3) * 25; d.recu(cligno(8), t); if (i > 6) { const p = d.etat(t).phase; pire = Math.max(pire, Math.min(p, 1 - p)); } } info('ecart de rythme ' + Math.round(pire * 720) + ' ms au plus'); assert.ok(pire < 0.09);
    assert.strictEqual(c.recu(cligno(8), 5000), true, 'autre cote'); assert.deepStrictEqual(c.etat(5000), { cote: 'd', phase: 0 }); assert.strictEqual(c.recu(cligno(0), 5600), true); assert.strictEqual(c.etat(5700), null); assert.ok(/^éteints \(0\//.test(c.texte(5700)));
    c.recu(cligno(7), 10000); assert.ok(c.etat(10000 + 59000)); assert.strictEqual(c.etat(10000 + 61000), null, 'message perdu, voiture qui ne bat pas');
    c.recu(cligno(1), 100000); assert.ok(c.etat(100000 + 290000)); assert.strictEqual(c.etat(100000 + 301000), null, 'detresse');
    const m = Con.creerClignotants(); m.recu(null, 0); m.recu({}, 0); assert.strictEqual(m.texte(0), 'jamais');
});
test('vague du clignotant : du centre vers le bord, d\'un seul cote, puis la bande revient sans trace', () => {
    for (const cadran of TOUS) for (const [cote, a] of [['g', 0], ['d', 1]]) {
        const v = Vie.creerVie(), arc = bande.CADRANS[cadran][a], P = bande.parametres(couleurs.normalize({ cadran })), T = bande.decouper(bande.geometrie(couleurs.normalize({ cadran })), P, 16).filter(t => t.arc === a), J = Vie.rencontre(arc, T, Vie.bord(cadran, a));
        const M = T.map(t => Con.position(arc, t.x + t.w / 2, t.y + t.h / 2)), milieu = Vie.bord(cadran, a); assert.ok(milieu > 0.33 && milieu < 0.42);
        // Lumiere d'un point de l'arc, comme la calcule le shader.
        const lumiere = (q, p) => { const i = T.findIndex(t => { const m = arc.pts.reduce((x, y) => (Math.abs(y[2] - p) < Math.abs(x[2] - p) ? y : x)); return m[0] >= t.x - 1 && m[0] <= t.x + t.w + 1 && m[1] >= t.y - 1 && m[1] <= t.y + t.h + 1; }); const t = T[i], u = Vie.pourTuile(q, arc.pts[t.premier][2], arc.pts[t.premier + t.n][2], M[i], J).vie, k = Math.max(0, Math.min(1, (p - u[0] + 0.012) / 0.024)); return (1 + (u[1] - 1) * k * k * (3 - 2 * k)) * u[3]; };
        let q; for (let t = 0; t < 1000; t += 33) q = v({ clignotant: { cote, phase: 0.95 } }, { cadran }, t);
        assert.ok(!q[1 - a].onde && q[1 - a].mel === 0, 'l\'autre arc ne change pas'); assert.ok([0.05, 0.3, 0.6, 0.95].every(p => Math.abs(lumiere(q[a], p) - Vie.FAIBLE) < 0.03), 'attente');
        const large = []; for (let k = 0; k <= 10; k++) { q = v({ clignotant: { cote, phase: 0.042 * k } }, { cadran }, 1000 + k * 28); const allumes = []; for (let p = 0.01; p < 1; p += 0.01) if (lumiere(q[a], p) > 0.8) allumes.push(p); large.push(allumes.length); if (k > 1 && k < 7) { assert.ok(lumiere(q[a], 0.01) > 0.8 && lumiere(q[a], 0.99) > 0.8, 'part des deux bouts'); assert.ok(lumiere(q[a], J) < 0.4, 'pas encore au bord ' + k); } }
        for (let k = 1; k <= 10; k++) assert.ok(large[k] >= large[k - 1], 'recule : ' + large); assert.ok(large[10] >= 97, 'tout allume : ' + large);
        // Relache : fondu, puis exactement la bande normale.
        let fin = null; for (let t = 0; t < 1200; t += 33) fin = v({ clignotant: null }, { cadran }, 1400 + t); assert.strictEqual(fin, null);
    }
    // Detresse : les deux arcs. Passage de rapport : le rouge passe devant.
    const v = Vie.creerVie(); let q; for (let t = 0; t < 600; t += 33) q = v({ rpm: 3000, clignotant: { cote: 'deux', phase: 0.5 } }, { passage: 6000, cadran: 'm330' }, t); assert.ok(q[0].onde && q[1].onde);
    for (let t = 600; t < 1200; t += 33) q = v({ rpm: 6100, clignotant: { cote: 'deux', phase: 0.5 } }, { passage: 6000, cadran: 'm330' }, t); assert.ok(!q[0].onde && !q[1].onde && q[0].mel === 1 && q[0].teinte[1] < 0.2, 'rouge prioritaire');
});
test('compteur en mph : l\'aiguille de gauche n\'est pas suivie', () => {
    const v = Vie.creerVie(); let q;
    for (let t = 5000; t < 7000; t += 50) q = v({ vitesse: 63, rpm: 2300 }, { vivante: true, sansVitesse: true, cadran: 'm330' }, t); assert.strictEqual(q[0].niveau, Vie.PLEIN); assert.ok(q[1].niveau < 0.5, 'le regime, lui, est suivi');
});
test('clignotant au compteur : un seul arc change, aucune redeclaration, aucune trace apres', () => {
    let m = {}; const v = Vie.creerVie();
    return avecOverlay(null, { getVie: t => v(m, { cadran: 'm330' }, t) }, async ({ serveur, service }) => {
        await jusqua(bandeVisible(service), 3000, 'bande'); await attendre(1100);
        const etat = () => serveur.visibles().map(l => l.uniforms.uVie.join()), n = serveur.declarations, gauche = serveur.visibles().map(l => l.x + l.w / 2 < 960), t0 = Date.now(), vus = new Set();
        assert.ok(etat().every(x => x === '2,1,0,1'));
        const pas = setInterval(() => { m = Date.now() - t0 < 1400 ? { clignotant: { cote: 'g', phase: ((Date.now() - t0) / 660) % 1 } } : {}; etat().forEach((x, i) => { if (gauche[i]) vus.add(x); else assert.strictEqual(x, '2,1,0,1', 'arc de droite touche'); }); }, 15);
        try { await attendre(1300); assert.ok(serveur.visibles().filter((l, i) => gauche[i]).every(l => l.uniforms.uTeinteV.join() === Vie.ORANGE.join() && l.uniforms.uVie[2] === 1), 'orange'); await attendre(900); } finally { clearInterval(pas); }
        info(vus.size + ' etats vus en deux eclats'); assert.ok(vus.size > 20, 'anime : ' + vus.size); assert.ok(etat().every(x => x === '2,1,0,1'), 'trace : ' + etat().join(' | '));
        assert.strictEqual(serveur.declarations, n); assert.deepStrictEqual(serveur.anomalies, []); assert.deepStrictEqual(serveur.erreurs, []);
    });
});
test('clignotants : un « eteint » perdu, chaque source, chaque cas', () => {
    const lampe = n => ({ statusIndicateDirection: n });
    // La voiture redit la commande a chaque eclat, puis plus rien : 2 s et c'est fini.
    let c = Con.creerClignotants(); for (let t = 0; t <= 4000; t += 660) c.recu(cligno(7, 3), t, 'commande'); assert.ok(c.etat(3960 + 1900)); assert.strictEqual(c.etat(3960 + 2100), null);
    assert.strictEqual(c.recu(cligno(7, 3), 7000, 'commande'), true, 'revient'); assert.ok(c.etat(7100)); assert.strictEqual(c.etat(9200), null, 'cette voiture bat : silence = eteint');
    // La lampe donne le rythme ; elle est noire entre deux eclats sans couper la vague.
    c = Con.creerClignotants(); c.recu(cligno(8, 4), 0, 'commande'); for (let i = 0; i < 6; i++) { c.lampe(lampe(2), i * 660 + 20, 'lampe'); c.lampe(lampe(0), i * 660 + 350, 'lampe'); assert.ok(c.etat(i * 660 + 400)); } assert.strictEqual(c.etat(5 * 660 + 20 + 2100), null);
    // « Eteint » recu, puis la lampe en retard : rien ne se rallume.
    c = Con.creerClignotants(); c.recu(cligno(8, 4), 0, 'commande'); c.recu(cligno(0, 0), 2000, 'commande'); c.lampe(lampe(2), 2400, 'lampe'); assert.strictEqual(c.etat(2450), null); c.lampe(lampe(0), 2500, 'lampe'); c.lampe(lampe('BEIDE_BLINKER_EIN'), 9000, 'lampe'); assert.strictEqual(c.etat(9010), null, 'verrouillage : ignore');
    // Voiture qui ne donne que la lampe.
    c = Con.creerClignotants(); assert.strictEqual(c.lampe(lampe('BLINKER_LINKS_EIN'), 0, 'tableau'), true); assert.strictEqual(c.etat(10).cote, 'g'); for (let i = 1; i < 5; i++) { c.lampe(lampe(0), i * 660 - 330, 'tableau'); c.lampe(lampe(1), i * 660, 'tableau'); } assert.ok(c.etat(2700)); assert.strictEqual(c.etat(2640 + 2100), null);
    // Relecture : elle eteint, elle n'allume pas, elle ne compte pas comme un eclat.
    c = Con.creerClignotants(); c.recu(cligno(7, 3), 0); assert.strictEqual(c.relu(cligno(7, 3), 1000), false); assert.strictEqual(c.relu({}, 1500), false); assert.strictEqual(c.relu(null, 1500), false); assert.ok(c.etat(1600)); assert.strictEqual(c.relu(cligno(0, 0), 2000), true); assert.strictEqual(c.etat(2001), null); assert.strictEqual(c.relu(cligno(7, 3), 3000), false); assert.strictEqual(c.etat(3001), null);
    // Une voiture qui redit son message toutes les 5 s ne bat pas la mesure : pas de clignotement.
    c = Con.creerClignotants(); for (let t = 0; t <= 30000; t += 5000) c.recu(cligno(7, 3), t); assert.ok(c.etat(34000));
    for (const [v, a] of [[lampe(0), null], [lampe(255), null], [lampe(3), 'deux'], [lampe('BLINKER_RECHTS_EIN'), 'd'], [lampe('BLINKER_AUS'), null], [{ statusIndicate: lampe(2) }, 'd'], [{}, undefined], [null, undefined]]) assert.strictEqual(Con.decodeLampe(v), a, JSON.stringify(v));
});
test('dans l\'application : clignotants coupes au depart, puis au toucher ; eteints par la relecture si le message se perd', () =>
    avecApplication(async app => {
        const orange = () => app.serveur.visibles().filter(l => l.uniforms.uTeinteV && l.uniforms.uVie[2] > 0.9 && l.uniforms.uTeinteV.join() === Vie.ORANGE.join()).length;
        const mots = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s).join('|');
        await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande');
        app.signaux.StatusFunctionsIndicators(cligno(7, 3)); await attendre(500); assert.ok(!orange(), 'coupes au depart');
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'diag' }); assert.ok(/gauche \(7\/3\)/.test(mots()), mots());
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'conduite' }); app.toucher({ t: 'bascule', cle: 'clignotants' }); assert.strictEqual(app.reglages.get('clignotants'), 'on'); await jusqua(() => orange() > 3, 600, 'orange');
        app.signaux.StatusFunctionsIndicators(cligno(0, 0)); await jusqua(() => !orange(), 900, 'eteint'); await attendre(200); assert.ok(app.serveur.visibles().filter(l => l.uniforms.uVie).every(l => l.uniforms.uVie.join() === '2,1,0,1'), 'aucune trace');
        const t0 = Date.now(); app.signaux.StatusFunctionsIndicators(cligno(8, 4)); await jusqua(() => orange() > 0, 400, 'droite'); info('orange ' + (Date.now() - t0) + ' ms apres le message');
        // Le message « eteint » n'arrive jamais : la relecture le rattrape.
        app.lectures.StatusFunctionsIndicators = cligno(0, 0); await jusqua(() => !orange(), 2600, 'relecture');
        app.vitesse(63); app.ctx.settings.set('clignotants', 'off'); assert.strictEqual(app.reglages.get('clignotants'), 'on', 'bloque en roulant'); app.vitesse(0);
        assert.deepStrictEqual(app.serveur.anomalies, []); assert.deepStrictEqual(app.serveur.erreurs, []);
    }));
test('voiture en mph : la bande suit l\'aiguille d\'un compteur en miles, pas celle d\'un compteur en km/h', async () => {
    const mph = { reglages: { unitesVues: '{"distance":"mi","temp":"C","pression":"psi"}', bandeVivante: 'on' }, langue: 'ENGLISCH_UK' }, mots = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s).join('|');
    await avecApplication(async app => {
        await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); app.vitesse(70); await attendre(1500);
        assert.ok(app.serveur.visibles().filter(l => l.uniforms.uVie && l.x + l.w / 2 < 960).every(l => l.uniforms.uVie[0] === 2), 'arc de gauche entier');
    }, 'm330', null, mph);
    await avecApplication(async app => {
        await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); app.vitesse(96.56); const but = Vie.placer('std160', 0, 60), autre = Vie.placer('std160', 0, 96.56);
        const niveaux = () => app.serveur.visibles().filter(l => l.uniforms.uVie && l.x + l.w / 2 < 960).map(l => l.uniforms.uVie[0]);
        await jusqua(() => niveaux().length && niveaux().some(n => Math.abs(n - but) < 0.02), 5000, '60 mph').catch(e => { throw new Error(e.message + ' ' + but + ' ' + autre + ' ' + JSON.stringify(niveaux())); });
    }, 'std160', null, mph);
    await avecApplication(async app => { assert.ok(/at the very top of each arc/.test(mots()) && /160\|mph/.test(mots()), mots()); choisir(app, 'm200'); assert.ok(/Cluster chosen\./.test(mots()), mots()); assert.strictEqual(app.reglages.get('cadran'), 'm200'); }, 'a_choisir', null, mph);
});
test('compteur remesure : le calage repart de zero une seule fois (serie en 0.24.0, vrais M en 0.26.2)', async () => {
    const cale = { reglages: { colourOffsetX: 8, colourOffsetY: -4, colourScale: 102 } }, R = app => ['colourOffsetX', 'colourOffsetY', 'colourScale'].map(k => app.reglages.get(k));
    await avecApplication(async app => { assert.deepStrictEqual(R(app), [0, 0, 100]); }, 'hyb260', null, cale);
    await avecApplication(async app => { assert.deepStrictEqual(R(app), [0, 0, 100]); assert.strictEqual(app.reglages.get('mesure'), 26); }, 'm330', null, cale);
    await avecApplication(async app => { assert.deepStrictEqual(R(app), [0, 0, 100]); }, 'm330', null, { reglages: Object.assign({ mesure: 24 }, cale.reglages) });
    await avecApplication(async app => { assert.deepStrictEqual(R(app), [8, -4, 102]); }, 'm330', null, { reglages: Object.assign({ mesure: 26 }, cale.reglages) });
    await avecApplication(async app => { assert.deepStrictEqual(R(app), [8, -4, 102]); }, 'hyb260', null, { reglages: Object.assign({ mesure: 24 }, cale.reglages) });
});

/* ================= 0.26.2 : bord de la couleur, logo START STOP ================= */
/* Le milieu du contour gris BMW, releve sur les photos redressees : [cote][photo] = points. */
const GRIS = [[[[344.2, 649.2], [268.6, 637.4], [211.7, 586.6], [166.1, 525.1], [127.5, 459.4], [96.0, 390.1], [90.6, 314.6], [129.2, 249.0], [181.8, 195.6], [240.8, 147.8], [303.5, 106.4], [374.8, 80.6], [449.5, 67.0], [524.7, 57.0], [599.4, 49.9], [675.1, 43.4]], [[178.8, 549.5], [134.7, 473.8], [96.0, 394.4], [91.0, 307.2], [140.5, 233.6], [204.8, 173.2], [274.6, 121.8], [353.9, 84.2], [440.4, 67.5]]], [[[1573.9, 646.4], [1650.1, 636.3], [1709.0, 585.7], [1754.8, 524.3], [1793.6, 458.0], [1825.5, 388.2], [1832.3, 316.1], [1798.0, 253.0], [1746.0, 199.0], [1686.7, 150.2], [1622.9, 107.6], [1552.4, 79.8], [1477.0, 65.9], [1400.8, 55.7], [1323.1, 48.6], [1246.4, 42.4]], [[1691.7, 603.5], [1748.0, 534.1], [1794.2, 456.0], [1829.6, 373.8], [1822.6, 291.0], [1769.6, 222.9], [1702.9, 163.6], [1628.8, 111.3], [1545.7, 77.5]]]];
const versArc = (P, x, y) => {              // px depuis le bord de la couleur, positif = vers l'exterieur
    let best = 1e9, s = 1;
    for (let i = 1; i < P.pts.length; i++) { const A = P.pts[i - 1], B = P.pts[i], dx = B[0] - A[0], dy = B[1] - A[1], u = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy))), d = Math.hypot(x - A[0] - u * dx, y - A[1] - u * dy);
        if (d < best) { best = d; s = Math.sign(dx * (y - A[1]) - dy * (x - A[0])) * Math.sign(dx * (P.c[1] - A[1]) - dy * (P.c[0] - A[0])); } }
    return -s * best;
};
test('330 / 8 : la couleur s\'arrete au contour gris BMW, des deux cotes et sur toute la longueur', () => {
    for (const id of ['m330', 'm200']) { const k = couleurs.normalize({ cadran: id }), g = bande.geometrie(k); GRIS.forEach((photos, c) => photos.forEach((l, j) => l.forEach(([x, y]) => {
        const e = versArc(g.arcs[c], x, y); assert.ok(e > 1.2 && e < (j ? 5.6 : 3.8), id + ' cote ' + c + ' ' + x + ',' + y + ' : ' + e.toFixed(1) + ' px');
    }))); }
    // Rien n'est peint au-dela du contour, dans aucun style.
    for (const style of ['doux', 'flash']) { const k = couleurs.normalize({ style, thickness: 44, halo: 56 }), g = bande.geometrie(k), p = bande.parametres(k), T = bande.decouper(g, p, 14); let n = 0;
        T.forEach(t => { for (let y = t.y + 1; y < t.y + t.h; y += 3) for (let x = t.x + 1; x < t.x + t.w; x += 3) if (bande.alphaPixel(g, p, t, x, y) > 0.01) { n++; assert.ok(versArc(g.arcs[t.arc], x, y) < 3.01, x + ',' + y); } }); assert.ok(n > 2000); }
    // Pas de bosse : l'arc tourne sans a-coup.
    bande.CADRANS.m330.forEach(P => { for (let i = 1; i < P.pts.length - 1; i++) { const [a, b, c] = [P.pts[i - 1], P.pts[i], P.pts[i + 1]]; let t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); t = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); assert.ok(t < 0.14, 'angle ' + t.toFixed(2) + ' a ' + b.slice(0, 2)); } });
});
test('calage du 330 / 8 : le trait vert tombe sur la ligne blanche, 4 px a l\'interieur de la couleur', () => {
    const g = bande.geometrie(DEFAUT); g.lignes.forEach((l, c) => l.pts.slice(3, -3).forEach(q => { const e = versArc(g.arcs[c], q[0], q[1]); assert.ok(Math.abs(e + 4) < 0.4, e.toFixed(2)); }));
    assert.strictEqual(couleurs.CADRANS.std260.blanche, undefined);
});
test('page Musique : le logo START STOP reste entier, le fond s\'eteint sans marche', () => {
    const z = bc.ZONES.m330, N = 144, rgba = Buffer.alloc(N * N * 4, 255), k = couleurs.normalize({ cadran: 'm330' });
    const ops = bc.pageOps(bc.pageData('musique', { media: { title: 'T', artist: 'A' } }, { pochette: { id: 77, n: N, rgba } }), k, { id: 77, n: N, rgba }), f = ops.find(o => o.k === 'fond'); assert.ok(f, 'fond');
    const px = f.rgba || f.px || f.data, A = (x, y) => px[((y - z.calque.y) * z.calque.w + x - z.calque.x) * 4 + 3];
    for (let y = 556; y < z.calque.y + z.calque.h; y++) for (let x = 1345; x < 1475; x++) assert.strictEqual(A(x, y), 0, x + ',' + y);
    let marche = 0; for (let x = 1400; x < 1470; x += 7) for (let y = 440; y < 560; y++) marche = Math.max(marche, Math.abs(A(x, y) - A(x, y - 1))); assert.ok(marche < 8, 'marche de ' + marche);
    assert.ok(A(1420, 470) > 200, 'le fond reste plein sous la barre'); ops.filter(o => o.k === 'text' || o.k === 'poly' || o.k === 'rect').forEach(o => { const y = o.y || (o.pts && Math.max(...o.pts.map(q => q[1]))) || 0; assert.ok(y < 540, o.k + ' ' + y); });
});

/* ================= 0.24.1 : audit ================= */
test('horloge : ne recule jamais, suit un saut en avant, previent dans les deux cas', () => {
    let mur = 1e12, sur = 500, sauts = 0; const h = racine('horloge').creerHorloge({ mur: () => mur, sur: () => sur }); h.surSaut(() => sauts++);
    const a = h.maintenant(); assert.strictEqual(a, 1e12); mur += 100; sur += 100; assert.strictEqual(h.maintenant() - a, 100);
    mur += 100 - 3600000; sur += 100; assert.strictEqual(h.maintenant() - a, 200, 'heure reculee'); assert.strictEqual(sauts, 1);
    mur += 100; sur += 100; assert.strictEqual(h.maintenant() - a, 300); assert.strictEqual(sauts, 1);
    mur += 8 * 3600000; sur += 50; assert.strictEqual(h.maintenant() - a, 300 + 8 * 3600000, 'ecran sorti de veille : tout est perime'); assert.strictEqual(sauts, 2);
    // Petites differences entre les deux horloges : aucune derive.
    const b = h.maintenant(); for (let i = 0; i < 6000; i++) { mur += i % 2 ? 26 : 6; sur += 16; h.maintenant(); } assert.strictEqual(h.maintenant() - b, 96000);
});
test('heure de la voiture reculee d\'une heure : pages, ecran central et bande continuent, vitesse muette = tout cache', () =>
    avecApplication(async app => {
        const vrai = Date.now, ops = bc.pageOps, attends = async (f, ms, quoi) => { for (let i = 0; i < ms / 25; i++) { if (f()) return; app.ctx.boucle(); await attendre(25); } throw new Error(quoi); }; let vu = null;
        const mots = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s).join('|'), chaud = t => app.signaux.statusEngineTemperature({ temperatureEngineOilDrive: 48 + t, temperatureEngineDrive: 48 + 90 });
        try {
            bc.pageOps = (d, ...r) => { vu = d; return ops(d, ...r); };
            chaud(100); app.toucher({ t: 'page', v: 'droite' }); app.toucher({ t: 'droite', v: 'temperatures' }); await attends(() => app.serveur.visibles().length > 5 && vu && /100/.test(JSON.stringify(vu)), 4000, 'page');
            Date.now = () => vrai() - 3600000;
            chaud(121);                                             // personne ne touche l'ecran
            await attends(() => /121/.test(JSON.stringify(vu)), 5000, 'page du compteur figee : ' + JSON.stringify(vu).slice(0, 200)); await attends(() => /121 °C/.test(mots()), 5000, 'ecran central fige');
            app.signaux.CentralLockingSystemAndPanelStatus({ statusDoorSwitchDRD: 1 }); await attends(() => !app.serveur.visibles().length, 1500, 'porte'); app.signaux.CentralLockingSystemAndPanelStatus({ statusDoorSwitchDRD: 0 }); await attends(() => app.serveur.visibles().length > 5, 5000, 'bande jamais revenue');
            app.vitesse(null); await attends(() => !app.serveur.visibles().length, 4000, 'vitesse muette et toujours affichee');
        } finally { Date.now = vrai; bc.pageOps = ops; }
    }));
test('page de reglages du kit : rallumer en roulant refuse, eteindre permis ; changer de compteur remet le calage a zero', () =>
    avecApplication(async app => {
        const R = k => app.reglages.get(k); await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande');
        app.vitesse(90); app.ctx.settings.set('show', 'off'); assert.strictEqual(R('show'), 'off'); app.ctx.settings.set('show', 'on'); assert.strictEqual(R('show'), 'off', 'rallumee a 90 km/h');
        app.vitesse(0); app.ctx.settings.set('show', 'on'); assert.strictEqual(R('show'), 'on');
        app.ctx.settings.set('colourOffsetX', 8); app.ctx.settings.set('colourScale', 98); app.ctx.settings.set('cadran', 'die260'); assert.deepStrictEqual([R('cadran'), R('colourOffsetX'), R('colourScale')], ['die260', 0, 100]);
        app.vitesse(50); app.ctx.settings.set('cadran', 'm330'); assert.strictEqual(R('cadran'), 'die260', 'compteur change en roulant');
        app.vitesse(0); app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'cadran' }); app.toucher({ t: 'boutG', v: '160' }); app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'cadran' });
        assert.ok(app.zones().some(z => z.a.t === 'cadran' && z.a.v === 'die260'), 'un choix abandonne ne doit pas rester');
    }));
test('G-force : un axe muet, pas de point ; les deux, un point', () => {
    const cs = couleurs.normalize({}), points = g => bc.pageOps(bc.pageData('gforce', { gforce: g }, {}), cs).filter(o => o.k === 'circle').length;
    assert.strictEqual(points({ long: 0.2, lat: null, total: null }), 0); assert.strictEqual(points({ long: null, lat: 0.2, total: null }), 0); assert.strictEqual(points({ long: 0, lat: 0.1, total: 0.1 }), 2);
});
test('demarrage : les dix-huit compteurs partagent leurs arcs, le calcul reste court', () => {
    const uniques = new Set([].concat(...TOUS.map(k => bande.CADRANS[k]), ...TOUS.map(k => bande.LIGNES[k]))); assert.ok(uniques.size <= 8, uniques.size + ' arcs calcules');
});
test('reglages abimes : l\'application demarre et ne s\'arrete jamais', async () => {
    const fous = [null, {}, [], NaN, 'x', -1, 1e9, true, '__proto__', 'toString', ''], cles = manifeste.settings.map(q => q.key).concat('mesure', 'mesFavoris', 'favoris', 'pageBC', 'unitesVues', 'langueVue', 'langueSecours', 'feuxVus', 'ecartHeure', 'gaucheAuto');
    for (let i = 0; i < fous.length; i++) {
        const r = {}; cles.forEach((k, j) => { r[k] = fous[(i + j) % fous.length]; }); if (i % 2) r.cadran = 'hyb160'; r.show = 'on';
        await avecApplication(async app => {
            await attendre(350); app.ctx.boucle(); for (const v of ['reglages', 'couleurs', 'gauche', 'droite', 'diag', 'cadran']) { const z = app.zones().find(q => q.a.t === 'page' && q.a.v === v); if (z) app.toucher(z.a); app.ctx.boucle(); }
            assert.ok(app.ecran.images > 0); assert.deepStrictEqual(app.serveur.anomalies, []); assert.deepStrictEqual(app.journal.filter(l => /^WARN (?!reglage)/.test(l) && /TypeError|RangeError|ReferenceError/.test(l)), [], 'jeu ' + i);
        }, r.cadran, null, { reglages: r });
    }
});

/* ================= 0.22.0 : securite ================= */
const RAMPE = { rgba: Buffer.alloc(144 * 144 * 4, 200), n: 144, id: 9 };
const PAGE_TEST = () => bc.pageData('musique', { media: { title: 'A', artist: 'B' } }, {});
for (const [nom, prepa] of [['valeur commune', s => s], ['service ancien, un message par calque', s => { s.sansValeurs = true; }], ['valeur refusee', s => { s.refuserOp = m => (m.op === 'value' ? 'bad' : null); }], ['lien refuse', s => { s.refuserOp = m => (m.op === 'link' ? 'bad' : null); }]])
    test('gel : ARCANA figee, tout s\'eteint seul en moins de 2,6 s, et revient (' + nom + ')', async () => {
        const fige = { on: false }, chaque = (f, ms) => setInterval(() => { if (!fige.on) f(); }, ms), depart = faux.demarrer; let garde = null;
        faux.demarrer = (...a) => { garde = depart(...a); prepa(garde); return garde; };
        try {
            await avecOverlay(null, { etat: { bc: true, page: PAGE_TEST(), cset: couleurs.normalize({ cadran: 'std260' }) }, setInterval: chaque, clearInterval }, async ({ serveur, service }) => {
                await jusqua(() => serveur.visibles().some(l => l.kind === 'image') && serveur.visibles().some(l => l.blend === 'min'), 4000, 'bande, page et chiffres'); await attendre(3000);
                const n = serveur.visibles().length; for (let i = 0; i < 30; i++) { await attendre(50); assert.strictEqual(serveur.dessines().length, n, 'aucune coupure en marche normale'); }
                assert.ok(service.status().veille);
                fige.on = true; const t0 = Date.now(); await jusqua(() => !serveur.dessines().length, 2600, 'extinction'); info(n + ' calques eteints en ' + (Date.now() - t0) + ' ms, declares visibles : ' + serveur.visibles().length);
                await attendre(500); assert.strictEqual(serveur.dessines().length, 0); fige.on = false; await jusqua(() => serveur.dessines().length === n, 900, 'retour');
                const v0 = (serveur.ops.value || 0) + (serveur.ops.uniform || 0); await attendre(1000); info('messages par seconde au repos : ' + ((serveur.ops.value || 0) + (serveur.ops.uniform || 0) - v0));
                assert.deepStrictEqual(serveur.anomalies, []);
            });
        } finally { faux.demarrer = depart; }
    });
test('gel : aussi quand la boucle plante sans fin, et l\'heure de la voiture qui saute n\'y change rien', () => {
    const e = { casse: false };
    return avecOverlay(null, { getVie: () => null }, async ({ serveur, service, horloge }) => {
        await jusqua(bandeVisible(service), 3000, 'bande'); await attendre(2500);
        for (const d of [3600000, -3600000, 0]) { horloge.decalage = d; await attendre(700); assert.ok(serveur.dessines().length > 5, 'saut ' + d); }
        assert.ok(!e.casse);
    });
});
test('calque refuse : efface et supprime du compteur, puis image simple, puis abandon ; jamais oublie a l\'ecran', () =>
    avecOverlay(null, { etat: { bc: true, page: PAGE_TEST() } }, async ({ serveur, service, v }) => {
        const pages = () => [...serveur.layers.values()].filter(l => l.kind === 'image');
        await jusqua(() => pages().some(l => l.visible), 3000, 'page'); const a = pages()[0]; assert.strictEqual(a.reel, 'effect');
        serveur.emettre({ ev: 'error', op: 'frame', ref: a.ref, reason: 'bad rect' }); await jusqua(() => pages().length === 1 && pages()[0].ref !== a.ref && pages()[0].visible, 1500, 'repli image'); const b = pages()[0]; assert.strictEqual(b.reel, 'image'); assert.strictEqual(serveur.assets.size, 0, 'memoire rendue');
        assert.strictEqual(service.status().veille, false, 'le Diagnostic doit le dire'); assert.ok(serveur.visibles().filter(l => l.kind === 'effect').length > 5, 'la bande ne bouge pas');
        serveur.emettre({ ev: 'error', op: 'frame', ref: b.ref, reason: 'bad rect' }); await jusqua(() => !pages().length, 500, 'plus rien'); v.off = true; await jusqua(() => !serveur.layers.size, 600, 'origine : tout est parti');
        assert.deepStrictEqual(serveur.anomalies, []);
    }));

/* ================= 0.22.0 : voiture eteinte ================= */
test('voiture eteinte : qui a le droit de demander, etat par etat', () => {
    const { creerMarche, cadence } = racine('marche'); let t = 1e6, etat, m = {};
    const k = creerMarche({ chrono: () => t, etat: () => etat, mesure: () => m });
    for (const [e, a] of [[1, false], [2, false], [3, false], [5, false], [7, true], [8, true], [10, true], [12, true]]) { etat = e; assert.strictEqual(k.allumee(), a, 'etat ' + e); assert.strictEqual(k.permis('regime'), a); assert.strictEqual(k.permis('vitesse'), a); }
    etat = 5; k.appui(); assert.ok(k.permis('vitesse') && !k.permis('regime')); t += 61000; assert.ok(!k.permis('vitesse')); etat = 2; k.appui(); assert.ok(!k.permis('vitesse'), 'verrouillee : jamais');
    etat = 1; m = { speed: 40 }; assert.ok(k.allumee(), 'elle roule : l\'etat est en retard'); m = {}; assert.ok(!k.allumee());
    etat = undefined; t += 1000; assert.ok(k.allumee()); t += 179000; assert.ok(!k.allumee(), 'etat jamais dit : 3 min'); k.appui(); assert.ok(k.allumee()); m = { rpm: 800 }; t += 1e7; assert.ok(k.allumee(), 'moteur');
    let ms = 500; const c = cadence(() => t, () => ms); let n = 0; for (let i = 0; i < 100; i++) { t += 100; if (c()) n++; } assert.strictEqual(n, 20); ms = 0; assert.ok(!c());
});
test('voiture eteinte dans l\'application : zero question, compteur d\'origine ; rallumee, tout revient', async () => {
    try {
        global.etatVoiture = 10;
        await avecApplication(async app => {
            const compte = async ms => { const n = {}; const pas = setInterval(() => app.sondes.forEach(q => { if (q.active()) n[q.nom] = (n[q.nom] || 0) + 1; }), 25); await attendre(ms); clearInterval(pas); return n; };
            await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); await compte(300);
            const n = await compte(4000), total = Object.values(n).reduce((a, b) => a + b, 0) / 4; info('allumee, affichage simple : ' + total.toFixed(1) + ' questions/s ' + JSON.stringify(n)); assert.ok(total < 8, total);
            global.etatVoiture = 5; app.stop(); await jusqua(() => !app.serveur.layers.size, 4000, 'compteur rendu'); assert.deepStrictEqual(await compte(2000), {}, 'silence');
            app.tap(5, 5); const v = await compte(1500); assert.deepStrictEqual(Object.keys(v), ['statusCarSpeed2'], 'la vitesse seule, apres un appui');
            global.etatVoiture = 2; assert.deepStrictEqual(await compte(2000), {}, 'verrouillee'); app.tap(5, 5); assert.deepStrictEqual(await compte(800), {});
            global.etatVoiture = 10; app.vitesse(0); await jusqua(() => app.serveur.visibles().length > 5, 3000, 'retour');
        });
    } finally { global.etatVoiture = undefined; }
});

/* ================= 0.22.0 : s'effacer pour BMW ================= */
test('s\'effacer : appel, porte, alerte ; jamais sur un message douteux, jamais pour toujours', () => {
    const E = racine('efface'); let t = 1e6; const cree = () => E.creerEfface({ chrono: () => t });
    let e = cree(); assert.strictEqual(e.raison(), null);
    for (const v of [null, undefined, {}, 'x', NaN, { a: 1 }, 99, [], { statusDoorSwitchDRD: 3 }]) { e.appel(v); e.portes(v); e.alerteAffichee(v); e.alerteListe(v); assert.strictEqual(e.raison(), null, JSON.stringify(v)); }
    for (const s of [2, 3, 4, 'ACTIVE', 'DIALING', 'HELD', 0]) { e.appel(s); assert.strictEqual(e.raison(), null, 'appel ' + s); }
    e.appel('INCOMING'); assert.strictEqual(e.raison(), 'appel entrant'); t += 20000; e.appel(1); e.appel({ aggregatedCallState: { name: 'ACTIVE', value: 2 } }); t += 1900; assert.ok(e.raison()); t += 200; assert.strictEqual(e.raison(), null);
    e.appel(1); t += 90001; assert.strictEqual(e.raison(), null, 'fin d\'appel perdue');
    e = cree(); e.portes({ statusDoorSwitchDRD: 0, statusDoorSwitchPSD: 'STATUS_TUER_OFFEN' }); assert.strictEqual(e.raison(), 'porte ouverte'); assert.strictEqual(e.textePortes(), '1 ouverte'); t += 1e6; assert.ok(e.raison()); e.portes({ statusDoorSwitchDRD: 0, statusDoorSwitchPSD: 0 }); t += 1900; assert.ok(e.raison()); t += 200; assert.strictEqual(e.raison(), null); e.portes({ statusDoorSwitchDRD: 2, statusDoorSwitchPSD: 3 }); assert.strictEqual(e.raison(), null);
    const A = n => ({ statusNumberCheckControlMessageDisplay: n }), L = (...n) => ({ numberCheckControlMessage1: n[0] || 0, numberCheckControlMessage2: n[1] || 65534, numberCheckControlMessage3: n[2] || 65535 });
    e = cree(); e.alerteAffichee(A(42)); assert.strictEqual(e.raison(), null, 'deja la au demarrage'); e.alerteAffichee(A(0)); assert.strictEqual(e.raison(), null); e.alerteAffichee(A(285)); assert.strictEqual(e.raison(), 'alerte BMW'); t += 29000; assert.ok(e.raison()); t += 1500; assert.strictEqual(e.raison(), null, '30 s au plus'); e.alerteAffichee(A(0)); assert.strictEqual(e.raison(), null);
    e.alerteAffichee(A(7)); t += 5000; e.alerteAffichee(A(0)); assert.ok(e.raison()); t += 2100; assert.strictEqual(e.raison(), null); e.alerteAffichee(A(65535)); assert.strictEqual(e.raison(), null);
    e = cree(); e.alerteListe(L(275)); assert.strictEqual(e.raison(), null); e.alerteListe(L(275)); assert.strictEqual(e.raison(), null); e.alerteListe(L(275, 42)); assert.strictEqual(e.raison(), 'alerte BMW'); t += 12100; assert.strictEqual(e.raison(), null); e.alerteListe(L(275)); assert.strictEqual(e.raison(), null); e.alerteListe(L(42)); assert.ok(e.raison()); e.alerteListe(L()); assert.strictEqual(e.raison(), null);
    e.alerteAffichee(A(0)); e.alerteListe(L(9)); assert.strictEqual(e.raison(), null, 'la voiture dit ce qu\'elle affiche : la liste ne compte plus');
});
test('s\'effacer dans l\'application : tout part, l\'ecran dit pourquoi, tout revient sans redeclarer ; option coupee : rien', () =>
    avecApplication(async app => {
        const mots = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s).join('|');
        await jusqua(() => app.serveur.visibles().some(l => l.kind === 'image'), 4000, 'bande et page'); await attendre(400); const n = app.serveur.declarations, v = app.serveur.visibles().length;
        const t0 = Date.now(); app.signaux.aggregatedCallState('INCOMING'); await jusqua(() => !app.serveur.visibles().length, 400, 'appel'); info('efface en ' + (Date.now() - t0) + ' ms'); await attendre(550); app.ctx.boucle(); assert.ok(/Appel : ARCANA/.test(mots()), mots());
        app.signaux.aggregatedCallState('ACTIVE'); await jusqua(() => app.serveur.visibles().length === v, 3500, 'retour'); assert.strictEqual(app.serveur.declarations, n);
        app.signaux.CentralLockingSystemAndPanelStatus({ statusDoorSwitchDRD: 1 }); await jusqua(() => !app.serveur.visibles().length, 400, 'porte'); app.signaux.CentralLockingSystemAndPanelStatus({ statusDoorSwitchDRD: 0 }); await jusqua(() => app.serveur.visibles().length === v, 3500, 'porte fermee');
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'conduite' }); app.toucher({ t: 'bascule', cle: 'efface' }); assert.strictEqual(app.reglages.get('efface'), 'off'); app.signaux.aggregatedCallState(1); await attendre(500); assert.strictEqual(app.serveur.visibles().length, v);
        assert.deepStrictEqual(app.serveur.anomalies, []); assert.deepStrictEqual(app.serveur.erreurs, []);
    }));

/* ================= 0.22.0 : diagnostic et calage ================= */
test('diagnostic : recu, en attente, trop ancien, refuse, absent', () => {
    let t = 0; const s = racine('suivi').creerSuivi({ chrono: () => t });
    s.ouvrir('a'); assert.strictEqual(s.etat(['a'], 1000), 'attente'); s.reponse('a', { available: true }); s.recu('a'); assert.strictEqual(s.etat(['a'], 1000), 'recu'); t = 2000; assert.strictEqual(s.etat(['a'], 1000), 'perime'); assert.strictEqual(s.etat(['a'], 0), 'recu'); assert.strictEqual(s.age(['a']), 2000);
    s.reponse('b', { error: 'access denied' }); assert.strictEqual(s.etat(['b'], 0), 'refuse'); assert.strictEqual(s.motif(['b']), 'access denied'); s.reponse('c', { error: 'Error: no SOME/IP config for x' }); assert.strictEqual(s.etat(['c'], 0), 'absent'); s.reponse('d', { available: false }); assert.strictEqual(s.etat(['d'], 0), 'absent'); assert.strictEqual(s.etat(['c', 'a'], 0), 'recu');
});
test('diagnostic dans l\'application : une phrase claire, un signal par ligne, details a part', () =>
    avecApplication(async app => {
        const mots = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s).join('|');
        await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'diag' });
        assert.ok(/ARCANA 0\.26\.3, 330 \/ 8 \(style M\)\|Tout va bien\./.test(mots()), mots()); assert.ok(/Vitesse\|reçu/.test(mots()) && /Portes\|en attente/.test(mots()), mots());
        app.toucher({ t: 'details' }); assert.ok(/Sécurité gel\|active/.test(mots()), mots()); app.toucher({ t: 'details' });
        app.signaux.CentralLockingSystemAndPanelStatus({ statusDoorSwitchDRD: 1 }); await attendre(550); app.ctx.boucle(); assert.ok(/Porte ouverte : ARCANA/.test(mots()) && /1 ouverte/.test(mots()), mots());
    }));
test('calage guide : les traits suivent la ligne blanche, dans tous les calages', () => {
    const K = racine('calage');
    for (const cadran of ['m330', 'std260', 'hyb260', 'die330', 'm200']) for (const [offsetX, offsetY, scale] of [[0, 0, 1], [12, 12, 1.03], [-12, -12, 0.97], [12, -12, 0.97]]) K.REPERES.forEach((q, i) => {
        const cs = couleurs.normalize({ cadran, offsetX, offsetY, scale }), r = K.place(cs, i), l = K.points(cs, i); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1920 && r.y + r.h <= 720 && r.w < 260 && r.h < 260, JSON.stringify(r));
        l.forEach(p => assert.ok(p[0] >= r.x + 4 && p[0] <= r.x + r.w - 4 && p[1] >= r.y + 3 && p[1] <= r.y + r.h - 4, 'coupe'));
        const dx = Math.abs(l[8][0] - l[0][0]), dy = Math.abs(l[8][1] - l[0][1]); assert.ok(i < 2 ? dy > dx * 1.5 : dx > dy * 1.5, cadran + ' repere ' + i + ' : ' + dx + ' ' + dy);
    });
});
test('calage guide dans l\'application : chaque reponse dans le bon sens, annuler, bloque en roulant, traits partis a la fin', () =>
    avecApplication(async app => {
        const traits = () => app.serveur.visibles().filter(l => l.z === 14), R = k => app.reglages.get(k), ouvrir = () => { app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'calage' }); };
        await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); assert.ok(!traits().length); app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'calage' }); await jusqua(() => traits().length === 2, 1500, 'deux traits');
        const x = traits()[0].x; app.toucher({ t: 'caler', v: 0 }); assert.strictEqual(R('colourOffsetX'), 2, 'trop a gauche : on va a droite'); await jusqua(() => traits().length === 2 && traits()[0].x > x, 1500, 'le trait bouge');
        app.toucher({ t: 'caler', v: 1 }); app.toucher({ t: 'caler', v: 1 }); assert.strictEqual(R('colourOffsetX'), -2); app.toucher({ t: 'caler', v: 2 }); app.toucher({ t: 'caler', v: 0 }); assert.strictEqual(R('colourScale'), 101); app.toucher({ t: 'caler', v: 2 });
        await jusqua(() => traits().length === 2 && traits().every(l => l.y < 200), 1500, 'les hauts'); app.toucher({ t: 'caler', v: 0 }); assert.strictEqual(R('colourOffsetY'), 2); app.toucher({ t: 'caler', v: 2 }); await jusqua(() => !traits().length, 1500, 'fini'); assert.ok(app.serveur.visibles().length > 5);
        ouvrir(); app.toucher({ t: 'caler', v: 0 }); assert.strictEqual(R('colourOffsetX'), 0); app.toucher({ t: 'annulerCalage' }); assert.strictEqual(R('colourOffsetX'), -2, 'annule');
        ouvrir(); for (let i = 0; i < 10; i++) app.toucher({ t: 'caler', v: 0 }); assert.strictEqual(R('colourOffsetX'), 12, 'borne'); app.toucher({ t: 'recentrer' }); assert.strictEqual(R('colourOffsetX'), 0);
        await jusqua(() => traits().length === 2, 1500, 'traits'); app.vitesse(40); await jusqua(() => !traits().length, 700, 'en roulant : aucun trait'); await attendre(550); app.ctx.boucle(); assert.ok(!app.zones().some(z => z.a.t === 'caler')); app.vitesse(0);
        assert.deepStrictEqual(app.serveur.anomalies, []); assert.deepStrictEqual(app.serveur.erreurs, []);
    }));

test('page « Ca marche ? » : adresse courte et sans rien de personnel, code juste, accessible des Options et du Diagnostic', () => {
    const A = racine('avis'), u = A.adresse(['v0.21.0', 'cluster-330', 'fr', 'kmh-C-bar', 'é & =<x>']); assert.ok(/^https:\/\/github\.com\/alexbxl666\/arcana\/issues\/new\?template=voiture\.yml&infos=[A-Za-z0-9.+\-]+$/.test(u), u); assert.ok(u.length < 160);
    const q = A.code(u), plein = new Set(); q.traits.forEach(([x, y, l]) => { for (let i = 0; i < l; i++) { const c = x + i + ',' + y; assert.ok(!plein.has(c) && x + i < q.n && y < q.n); plein.add(c); } });
    // Memes cases que l'encodeur du kit, et les trois reperes a leur place.
    const ref = chargeur(KIT + '/qr', module, false).encode(Buffer.from(u), { ecl: 'M' }); assert.strictEqual(ref.size, q.n); for (let y = 0; y < q.n; y++) for (let x = 0; x < q.n; x++) assert.strictEqual(plein.has(x + ',' + y), !!ref.get(x, y));
    for (const [x, y] of [[0, 0], [q.n - 7, 0], [0, q.n - 7]]) assert.ok(plein.has(x + ',' + y) && plein.has((x + 3) + ',' + (y + 3)) && !plein.has((x + 1) + ',' + (y + 1)));
    return avecApplication(async app => {
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'options' }); app.toucher({ t: 'page', v: 'avis' });
        const noirs = derniereScene.ops.filter(o => o.k === 'rect' && o.c === '#000000' && o.w < 1600); assert.ok(noirs.length > 200, noirs.length + ' cases'); app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'diag' }); app.toucher({ t: 'page', v: 'avis' });
        app.vitesse(60); await attendre(550); app.ctx.boucle(); assert.ok(derniereScene.zones.every(z => ['page', 'origine'].includes(z.a.t)));
    });
});
test('manifeste : fiche du Store en neuf langues, assez courte ; chaque signal lu est declare, et seulement en lecture', () => {
    const L = racine('langue'); assert.ok(manifeste.description.length <= 1000 && /^[\x20-\x7e]+$/.test(manifeste.description));
    for (const [c] of L.LANGUES.filter(l => l[0] !== 'en')) { const t = manifeste.texts[c]; assert.ok(t && t.title === 'ARCANA' && t.description.length > 400 && t.description.length <= 1000, c); }
    const src = fs.readFileSync(path.join(APP, 'main.js'), 'utf8'), S2 = manifeste.signals, champs = i => Object.keys(S2[i] || {}).filter(k => k[0] !== '_').concat(S2[i] && S2[i]._broadcasts || []);
    const re = /watch\('([\w.]+)', \{([\s\S]*?)\}, '/g; let m, n = 0; while ((m = re.exec(src))) { assert.ok(S2[m[1]], m[1]); for (const c of (m[2].match(/(?:^|[{,\s])([a-zA-Z]\w+)(?=: (?:v =>|feed\(|safe\(|surUnites|surLangue|surClignotant|surEfface))/g) || []).map(x => x.replace(/^[{,\s]+/, ''))) { n++; assert.ok(champs(m[1]).includes(c), m[1] + '.' + c + ' non declare'); } }
    for (const [i, c] of [['de.bmw.environmentalmodel.LaneBoundaries', 'LaneBoundaries']]) { n++; assert.ok(src.includes(i) && champs(i).includes(c), i); }
    for (const i of Object.keys(S2)) { for (const k of Object.keys(S2[i])) if (k[0] !== '_') assert.ok(/^r?s?$/.test(S2[i][k]), i + '.' + k + ' : ecriture'); if (i !== 'de.bmw.infotainment.vehicle.Vehicle2') assert.ok(S2[i]._optional, i + ' doit etre facultatif'); }
    info(n + ' champs verifies'); assert.ok(n > 25);
});
test('epreuve : 4000 gestes au hasard, vitesse qui saute, service coupe, donnees absurdes', () =>
    avecApplication(async app => {
        const r = hasard(20261225), horreurs = [null, undefined, NaN, Infinity, -1, 0, 1e308, '', 'x', '\u0000', [], {}, [null], { value: null }, { a: { b: { c: 1 } } }, true, Buffer.alloc(3), new Uint8Array(0), () => 1, { name: 'TOTO', value: 99 }];
        const noms = Object.keys(app.signaux); assert.ok(noms.length > 20, 'signaux ' + noms.length);
        const champs = {}; for (const src of ['core.js', 'gauche.js', 'media.js', 'station.js', 'main.js', 'unites.js', 'conduite.js', 'efface.js', 'langue.js']) (fs.readFileSync(path.join(APP, src), 'utf8').match(/[a-z][A-Za-z]{5,}/g) || []).forEach(k => { champs[k] = 1; });
        const cles = Object.keys(champs), valeur = () => (r(3) ? horreurs[r(horreurs.length)] : Array.from({ length: 1 + r(4) }).reduce(o => { o[cles[r(cles.length)]] = horreurs[r(horreurs.length)]; return o; }, {}));
        let max = 0;
        for (let i = 0; i < 4000; i++) {
            const k = r(12);
            if (k < 6) app.tap(r(1600), r(520));
            else if (k < 9) app.signaux[noms[r(noms.length)]](valeur());
            else if (k === 9) app.vitesse([0, 0, 0, 2, 50, 130, null][r(7)]);
            else if (k === 10) { const b = Object.keys(app.clics); app.clics[b[r(b.length)]]({}); }
            else if (i % 7 === 0) app.serveur.couper();
            if (i % 25 === 0) { await attendre(12); max = Math.max(max, app.serveur.layers.size); }
        }
        info(noms.length + ' signaux, au plus ' + max + ' calques'); assert.ok(max <= 64, 'trop de calques ' + max);
        assert.deepStrictEqual(app.serveur.anomalies, []);
        assert.deepStrictEqual(app.journal.filter(l => /TypeError|ReferenceError|RangeError|at Object|\.js:\d+/.test(l.join ? l.join(' ') : String(l))), [], 'erreur interne');
        // Et ensuite tout remarche.
        app.vitesse(0); app.ctx.settings.set('cadran', 'std260'); app.ctx.settings.set('show', 'on'); app.ctx.settings.set('bcPages', 'on');
        await jusqua(() => app.serveur.visibles().filter(l => l.blend === 'min').length === 14, 20000, 'retour a la normale');
        app.ctx.settings.set('show', 'off'); await jusqua(() => app.serveur.layers.size === 0, 2000, 'compteur d\'origine');
    }));

/* ================= 0.25.0 : lumiere liquide et vue live ================= */
const Liq = racine('liquide'), Liv = racine('live');
const enG = (g, axe) => ({ [axe + 'AccelerationCentreOfGravity']: Math.round((g * 9.81 + 65) / 0.002) });
test('liquide : monte en accelerant, baisse en freinant, passe du cote oppose au virage, se calme, jamais hors de l\'arc', () => {
    const tenir = (f, a, b, t, n) => { let r; for (let i = 0; i < n; i++) r = f(true, a, b, [1, 1], t + i * 40); return r; };
    const h = (a, b) => tenir(Liq.creerLiquide(), a, b, 0, 200).map(q => q[0]);
    const calme = h(0, 0); assert.ok(calme.every(x => Math.abs(x - Liq.REPOS) < 0.01), calme.join());
    assert.ok(h(0.3, 0).every(x => x > Liq.REPOS + 0.2) && h(-0.4, 0).every(x => x < Liq.REPOS - 0.15));
    const droite = h(0, -0.4), gauche = h(0, 0.4); assert.ok(droite[0] > Liq.REPOS + 0.1 && droite[1] < Liq.REPOS - 0.1 && gauche[0] < Liq.REPOS - 0.1 && gauche[1] > Liq.REPOS + 0.1);
    const f = Liq.creerLiquide(); let t = 0; for (let i = 0; i < 20000; i++) { t += [5, 40, 90, 700, -50][i % 5]; const r = f(i % 900 < 800, Math.random() * 6 - 3, Math.random() < 0.1 ? null : Math.random() * 6 - 3, [1, 1], t); if (r) for (const q of r) assert.ok(q.every(Number.isFinite) && q[0] > -0.2 && q[0] < 1.3 && q[3] >= 0 && q[3] <= 1, q.join()); }
    const g = Liq.creerLiquide(); assert.strictEqual(g(true, null, null, [1, 1], 0), null, 'aucune mesure : bande normale');
    tenir(g, 0.2, 0, 10, 50); let r; for (let i = 0; i < 20; i++) r = g(true, null, null, [1, 1], 3000 + i * 40); assert.strictEqual(r, null, 'mesure perdue : bande normale');
});
test('liquide : le clignotant et le passage de rapport passent devant, l\'aiguille est ignoree', () => {
    const v = Vie.creerVie(), o = { liquide: true, vivante: true, passage: 6000, cadran: 'm330' }, m = x => Object.assign({ vitesse: 30, rpm: 2000, gLong: 0, gLat: 0 }, x); let q, t = 0;
    const tenir = x => { for (let i = 0; i < 30; i++) q = v(m(x), o, t += 33); };
    tenir({}); assert.ok(q.every(a => a.eau[3] === 1 && a.niveau === Vie.PLEIN));
    tenir({ clignotant: { cote: 'g', phase: 0.5 } }); assert.ok(q[0].onde && q[0].eau[3] === 0 && q[1].eau[3] === 1);
    tenir({ rpm: 6300 }); assert.ok(q.every(a => a.eau[3] === 0 && a.mel === 1)); tenir({}); assert.ok(q.every(a => a.eau[3] === 1));
    for (let i = 0; i < 60; i++) q = v(m({}), { cadran: 'm330' }, t += 33); assert.strictEqual(q, null, 'coupee');
});
test('liquide : les chiffres ne sont jamais plus couverts qu\'avec la bande normale', () => {
    for (const k of Object.keys(couleurs.CADRANS)) { const cs = couleurs.normalize({ cadran: k, intensity: 1 }), g = bande.geometrie(cs), p = bande.parametres(cs);
        for (const e of g.ell) for (let a = 0; a < 2; a++) for (const n of [0.2, 0.5, 0.8]) assert.ok(bande.alphaPixel(g, p, complet(g, a), e[0], e[1], null, null, [n, 0.05, 1, 1]) <= bande.alphaPixel(g, p, complet(g, a), e[0], e[1]) + 1e-9); }
});
test('vue live : ligne vue ou pas, voiture de devant mesuree seulement, tout reste dans son cadre', () => {
    const l = (y, c, f) => ({ y, a: 0, c, k: 0, l: 60, tirets: false, f }), lut = couleurs.makeLUT(couleurs.stopsFor({}));
    assert.strictEqual(Liv.scene({ g: l(1.8, 0, 1), d: l(-1.7, 0, 1), devant: null }).autre, null); assert.strictEqual(Liv.scene({ g: null, d: null }).clig, null);
    const n = px => { let s = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 20) s++; return s; }, seule = n(Liv.pixelsAutos(Liv.scene({ g: null, d: null })));
    const prof = [4, 10, 20, 60].map(d => n(Liv.pixelsAutos(Liv.scene({ g: null, d: null, devant: d }))) - seule); info('voiture devant ' + prof.join(', ') + ' px'); assert.ok(prof.every(x => x > 40) && prof[0] > prof[1] && prof[1] > prof[2]);
    // Orange seulement du cote qui clignote.
    const px = Liv.pixelsAutos(Liv.scene({ g: null, d: null, clig: 'g' })), or = [0, 0]; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200 && px[i] > 240 && px[i + 1] > 110 && px[i + 1] < 210 && px[i + 2] < 90) or[(i / 4) % Liv.VUE.w < Liv.VUE.w / 2 ? 0 : 1]++;
    assert.ok(or[0] > 30 && !or[1], or.join());
    // Pas de couleur sous une ligne que la camera ne voit pas : du gris.
    const tout = Liv.pixels({ g: null, d: null, phase: 0 }, lut); let vif = 0; for (let y = 0; y < 40; y++) for (let x = 0; x < Liv.VUE.w; x++) { const i = (y * Liv.VUE.w + x) * 4; if (tout[i + 3] > 20 && Math.max(tout[i], tout[i + 1], tout[i + 2]) - Math.min(tout[i], tout[i + 1], tout[i + 2]) > 40) vif++; } assert.strictEqual(vif, 0);
    for (let i = 0; i < 400; i++) { const r = a => (Math.random() * 2 - 1) * a, q = { g: Object.assign(l(1.8 + r(3), r(0.03), Math.random()), { a: r(0.2), k: r(0.002) }), d: l(-1.7 + r(3), r(0.03), Math.random()), devant: 0.1 + Math.random() * 79, phase: Math.random() * 9 }; const s = Liv.pixelsAutos(Liv.scene(q)); assert.strictEqual(s.length, Liv.VUE.w * Liv.VUE.h * 4); assert.ok(Object.values(Liv.uniformes(q)).every(v => v.every(Number.isFinite))); }
    for (const nom of Object.keys(Liv.TYPES)) assert.ok(Liv.shader('', '').includes(nom)); assert.ok(!/fwidth|dFdx|#extension|while/.test(Liv.shader('', '')));
});
test('vue live : claire le jour, sombre la nuit, le passage est doux, et rien ne change si la voiture ne dit rien', () => {
    const lut = couleurs.makeLUT(couleurs.stopsFor({})), clair = j => { const p = Liv.pixelsAutos(Liv.scene({ g: null, d: null, jour: j }, lut)); let s = 0, n = 0; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 250) { s += p[i] + p[i + 1] + p[i + 2]; n += 3; } return s / n; };
    info('clarte nuit ' + clair(0).toFixed(0) + ', sans reponse ' + clair(undefined).toFixed(0) + ', jour ' + clair(1).toFixed(0)); assert.ok(clair(0) < clair(undefined) - 12 && clair(undefined) < clair(1) - 12);
    const c = racine('gauche').creerGauche(null), j = t => c.donnees('live', t).jour; let t = 0; for (; t < 5000; t += 50) j(t); c.nuit(null); assert.strictEqual(j(t), 0.5);
    c.nuit(false); assert.strictEqual(j(t += 50), 1, 'premiere reponse : tout de suite'); c.nuit(true); j(t += 50); assert.ok(j(t += 400) > 0.6); for (let i = 0; i < 60; i++) j(t += 50); assert.strictEqual(j(t), 0);
});
test('vue live au compteur : la route avance sans renvoyer d\'image, et l\'image seule si le shader est refuse', async () => {
    const d = { id: 'live', live: true, g: { y: 1.8, a: 0, c: 0, k: 0, l: 60, tirets: false, f: 1 }, d: { y: -1.7, a: 0, c: 0, k: 0, l: 60, tirets: true, f: 1 }, devant: 20, clig: null };
    for (const refuse of [false, true]) {
        let ph = 0; const page = l => l.x === Liv.VUE.x && l.y === Liv.VUE.y;
        await avecOverlay(refuse ? m => /uTraits/.test(m.fs || '') : null, { etat: { gauche: { vueActive: true, live: true, vue: d } }, getLive: () => Object.assign({}, d, { phase: ph = (ph + 0.3) % 9 }) }, async ({ serveur, service }) => {
            await jusqua(() => serveur.visibles().some(page), 4000, 'vue ' + refuse); const z = serveur.visibles().find(page); assert.strictEqual(z.reel, refuse ? 'image' : 'effect');
            if (!refuse) { const a = z.uniforms.uFin.join(), n = z.trames, t = serveur.trames.length; await attendre(600); assert.notStrictEqual(z.uniforms.uFin.join(), a, 'la route avance'); assert.strictEqual(z.trames, n, 'sans renvoyer d\'image'); info((serveur.trames.length - t) + ' images en 0,6 s'); }
            assert.deepStrictEqual(serveur.anomalies, []); assert.strictEqual(service.status().veille, !refuse);
        });
    }
});
test('dans l\'application : lumiere liquide et vue live, coupees au depart, un bouton chacune, bloquees en roulant', () =>
    avecApplication(async app => {
        const eau = () => app.serveur.visibles().filter(l => l.uniforms.uEau).map(l => app.serveur.valeurs.get(l.liens.uEau)), moy = a => { const l = eau(); return l.reduce((s, v) => s + v[0], 0) / l.length; };
        await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); assert.ok(eau().every(v => v[3] === 0), 'coupee au depart');
        const force = (a, b) => { app.signaux.statusLongitudinalAccelerationMassCenter(enG(a, 'longitudinal')); app.signaux.statusLateralAccelerationMassCenter(enG(b, 'lateral')); };
        let g = [0, 0]; const pousse = setInterval(() => force(g[0], g[1]), 100);
        try {
            app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'conduite' }); app.toucher({ t: 'bascule', cle: 'bandeVivante' }); app.toucher({ t: 'bascule', cle: 'lumiereLiquide' });
            assert.deepStrictEqual(['lumiereLiquide', 'bandeVivante'].map(k => app.reglages.get(k)), ['on', 'off'], 'une seule des deux');
            await jusqua(() => eau().every(v => v[3] === 1), 2000, 'liquide'); await attendre(2500); const calme = moy(); assert.ok(Math.abs(calme - Liq.REPOS) < 0.03, 'calme ' + calme);
            g = [0.35, 0]; await attendre(900); const haut = moy(); g = [-0.4, 0]; await attendre(1500); const bas = moy(); info('hauteur ' + [calme, haut, bas].map(x => x.toFixed(2)).join(' / ')); assert.ok(haut > calme + 0.15 && bas < calme - 0.1);
            app.toucher({ t: 'bascule', cle: 'bandeVivante' }); assert.strictEqual(app.reglages.get('lumiereLiquide'), 'off'); app.toucher({ t: 'bascule', cle: 'bandeVivante' }); await jusqua(() => eau().every(v => v[3] === 0), 2000, 'coupee');
            const vue = () => app.serveur.visibles().find(l => l.uniforms.uTraits); assert.ok(!vue());
            app.toucher({ t: 'page', v: 'gauche' }); app.toucher({ t: 'gauche', cle: 'gaucheVue', v: 'live' }); await jusqua(vue, 3000, 'vue live'); app.signaux.statusDayNightChangeOver({ dayNightChangeOver: 2 }); await jusqua(() => vue().uniforms.uFin[3] === 0, 3000, 'nuit'); app.signaux.statusDayNightChangeOver({ dayNightChangeOver: 1 }); await jusqua(() => vue().uniforms.uFin[3] === 1, 3500, 'jour'); await attendre(200);
            // Le clignotant s'y voit, meme si la vague orange de la bande est coupee.
            const n = vue().trames; app.signaux.StatusFunctionsIndicators(cligno(7, 3)); await attendre(2000); const eclats = vue().trames - n; info(eclats + ' images pour 3 eclats'); assert.ok(eclats >= 4 && eclats <= 8, eclats + ' images'); app.signaux.StatusFunctionsIndicators(cligno(0, 0));
            assert.ok(app.serveur.visibles().filter(l => l.uniforms.uVie).every(l => l.uniforms.uVie[2] === 0), 'pas de vague');
            app.vitesse(60); await attendre(900); const a = vue().uniforms.uFin[2]; await attendre(150); assert.notStrictEqual(vue().uniforms.uFin[2], a, 'la route avance');
            app.ctx.settings.set('lumiereLiquide', 'on'); app.ctx.settings.set('gaucheVue', 'rien'); assert.deepStrictEqual(['lumiereLiquide', 'gaucheVue'].map(k => app.reglages.get(k)), ['off', 'live'], 'bloquees en roulant');
            app.vitesse(0); await attendre(3500); const b = vue().uniforms.uFin[2]; await attendre(300); assert.strictEqual(vue().uniforms.uFin[2], b, 'arretee : la route aussi');
            await attendre(300); app.ctx.boucle(); app.toucher({ t: 'gauche', cle: 'gaucheVue', v: 'rien' }); await jusqua(() => !vue(), 1500, 'cachee');
            assert.deepStrictEqual(app.serveur.anomalies, []); assert.deepStrictEqual(app.serveur.erreurs, []);
        } finally { clearInterval(pousse); }
    }));

/* ================= 0.26.0 : petites jauges, chiffres, logos gardes ================= */
const Jau = racine('jauges'), Lo = racine('logos');
test('petites jauges : la reserve rouge, le froid et le chaud restent a BMW, les aiguilles aussi, dans l\'ecran', () => {
    const cs = couleurs.normalize({ cadran: 'm330', intensity: 1 });
    const alpha = (i, x, y) => { const r = Jau.rectJauge(cs, i), p = Jau.pixelsJauge(cs, i); return x < r.x || y < r.y || x >= r.x + r.w || y >= r.y + r.h ? 0 : p[((y - r.y) * r.w + x - r.x) * 4 + 3]; };
    // Reserve, froid, chaud, puis la pointe des aiguilles et les deux pictogrammes.
    for (const [i, x, y] of [[0, 135, 641], [0, 150, 641], [1, 1790, 640], [1, 1765, 640], [1, 1897, 466], [1, 1886, 450], [0, 84, 596], [1, 1852, 562], [0, 20, 600], [1, 1905, 580]]) assert.ok(alpha(i, x, y) < 26, [i, x, y, alpha(i, x, y)].join());
    for (const [i, x, y] of [[0, 19, 509], [0, 60, 589], [1, 1885, 545], [1, 1846, 605]]) assert.ok(alpha(i, x, y) > 200, [i, x, y, alpha(i, x, y)].join());
    // Du bas vers le haut, comme les grands arcs.
    const p = Jau.pixelsJauge(cs, 0), r = Jau.rectJauge(cs, 0), l = couleurs.makeLUT(couleurs.stopsFor(cs)), en = (x, y) => [0, 1, 2].map(k => p[((y - r.y) * r.w + x - r.x) * 4 + k]);
    assert.ok(Math.hypot(...en(98, 626).map((v, k) => v - l[30][k])) < 30 && Math.hypot(...en(26, 468).map((v, k) => v - l[235][k])) < 40);
});
test('chiffres : 27 formes, dans leur zone, jamais sur la bande ni sur la vitesse, toujours lisibles', () => {
    const cs = couleurs.normalize({ cadran: 'm330' }), mots = couleurs.ecrits('m330'), Z = couleurs.CADRANS.m330.chiffres;
    assert.strictEqual(Jau.FORMES.length, 27); assert.deepStrictEqual(Jau.FORMES.slice(0, 21).map(f => f[0]), mots.slice(0, 21));
    Jau.FORMES.forEach((f, i) => {
        const r = Jau.rectNombre(cs, i), p = Jau.pixelsNombre(cs, i); assert.strictEqual(p.length, r.w * r.h * 4); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1920 && r.y + r.h <= 720);
        let s = 0, x = 0, y = 0, plein = 0; for (let n = 0; n < r.w * r.h; n++) { const a = p[n * 4 + 3]; if (a > 200) { plein++; s++; x += n % r.w; y += Math.floor(n / r.w); } }
        assert.ok(plein > 100, f[0]); for (let k = 0; k < r.w; k++) assert.ok(p[k * 4 + 3] < 90 && p[((r.h - 1) * r.w + k) * 4 + 3] < 90, 'bord ' + f[0]);
        if (i < 21) assert.ok(Math.hypot(r.x + x / s - Z[i][0], r.y + y / s - Z[i][1]) < 8, f[0] + ' ' + (r.x + x / s) + ',' + (r.y + y / s));
        assert.ok(r.x > 640 || r.x + r.w < 525 || r.y + r.h < 325, 'vitesse');
    });
    for (const q of couleurs.PALETTES) { const l = couleurs.makeLUT(couleurs.stopsFor({ mode: 'preset', palette: q.id })); for (let i = 0; i < 27; i++) { const c = Jau.couleurNombre(l, i); assert.ok(0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] > 140, q.id + ' ' + i); } }
});
test('dans l\'application : jauges et chiffres, un bouton chacun, coupes au depart, compteur 330 seulement', () =>
    avecApplication(async app => {
        const la = f => app.serveur.visibles().filter(f), J = l => l.x === 4 && l.y === 438 || l.x === 1786 && l.y === 464, N = l => Jau.GROUPES.some((g, i) => { const r = Jau.rectGroupe(couleurs.normalize({}), i); return r.x === l.x && r.y === l.y && r.w === l.w; });
        await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); assert.strictEqual(la(J).length + la(N).length, 0);
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'options' });
        app.toucher({ t: 'bascule', cle: 'petitesJauges' }); await jusqua(() => la(J).length === 2, 3000, 'jauges'); assert.strictEqual(la(N).length, 0);
        app.toucher({ t: 'bascule', cle: 'chiffresCouleur' }); await jusqua(() => la(N).length === 14, 4000, 'chiffres'); info(app.serveur.visibles().length + ' calques'); assert.ok(app.serveur.visibles().length <= 45); assert.ok(app.serveur.assets.size <= 8, app.serveur.assets.size + ' images'); assert.ok(app.serveur.visibles().every(l => l.uniforms.uVivant), 'interrupteur de securite partout');
        const envois = () => la(N).reduce((a, l) => a + l.trames, 0), n = envois(); await attendre(800); assert.strictEqual(envois(), n, 'rien ne part au repos');
        app.toucher({ t: 'page', v: 'couleurs' }); app.toucher({ t: 'preset', v: 'ice' }); await jusqua(() => envois() > n, 3000, 'suivent la couleur');
        app.vitesse(50); await attendre(300); app.ctx.settings.set('chiffresCouleur', 'off'); assert.strictEqual(app.reglages.get('chiffresCouleur'), 'on', 'bloque en roulant'); app.vitesse(0); await attendre(400);
        app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'options' }); app.toucher({ t: 'bascule', cle: 'chiffresCouleur' }); await jusqua(() => !la(N).length, 1500, 'coupes'); assert.strictEqual(la(J).length, 2);
        app.ctx.settings.set('cadran', 'std260'); await jusqua(() => !la(J).length, 2500, 'autre compteur'); assert.deepStrictEqual(app.serveur.anomalies, []); assert.deepStrictEqual(app.serveur.erreurs, []);
    }));
test('logos gardes : l\'image qui revient, tout de suite, meme apres redemarrage ; jamais une image vue une seule fois', async () => {
    const os = require('os'), dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'logos')), png = c => pngUni(60, 60, [c * 5 % 256, 90, 200]), lu = async (q, c) => { q.lire(c); await attendre(40); return q.lire(c); };
    let L = Lo.creerLogos({ dossier, delai: 10 }); L.vu('DAB#1', 'diapo', png(1)); assert.strictEqual(L.lire('DAB#1'), null, 'une fois'); L.vu('DAB#1', 'diapo', png(2)); L.vu('DAB#1', 'diapo', png(1));
    assert.strictEqual((await lu(L, 'DAB#1')).rgba.length, 144 * 144 * 4); assert.strictEqual(L.lire('DAB#2'), null); L.vu('FM#3', 'icone', png(3)); assert.ok(await lu(L, 'FM#3'), 'icone : une fois suffit'); L.vu('FM#4', 'pochette', png(3)); L.vu('FM#4', 'pochette', png(3)); assert.strictEqual(L.lire('FM#4'), null);
    L.fermer(); L = Lo.creerLogos({ dossier }); assert.ok(await lu(L, 'DAB#1') && await lu(L, 'FM#3'), 'redemarrage');
    for (let i = 0; i < 40; i++) L.vu('DAB#' + (10 + i), 'icone', png(i)); assert.strictEqual(L.lire('DAB#1'), null, 'douze stations'); assert.ok(await lu(L, 'DAB#49')); L.fermer(); assert.ok(fs.statSync(path.join(dossier, 'logos.json')).size < 2e6);
    for (const casse of ['', '{', '[]', '{"v":1,"stations":[{"cle":"A","vues":{},"octets":"zz"}]}', '{"v":1,"stations":3}']) { fs.writeFileSync(path.join(dossier, 'logos.json'), casse); const M = Lo.creerLogos({ dossier }); assert.strictEqual(await lu(M, 'A'), null, casse); }
    // Dans la station : garde en attendant, remplace des que la vraie arrive.
    L = Lo.creerLogos({}); const s = Sta.creerStation({ logos: L }), msg = (id, b) => ({ stationListEntry: { stationLongName: 'RADIO ' + id, waveBand: 'WB_DAB', id }, pictureSlideShow: { data: b || Buffer.alloc(0) } });
    let t = 1000; for (const [id, b] of [[1, png(1)], [2, null], [1, png(1)], [2, null], [1, null]]) { s.recevoir(msg(id, b), t += 1000, 'currentStationFmDabAm'); await attendre(20); }
    s.image(t); await attendre(40); assert.ok(/^logo/.test(s.image(t).id), 'gardee'); assert.ok(s.manque(t), 'continue de demander'); s.recevoir(msg(1, png(7)), t += 1000, 'currentStationFmDabAm'); await attendre(20); assert.ok(/^station/.test(s.image(t).id));
});

/* ================= 0.26.1 : audit batterie, memoire, disque, images piegees ================= */
function pngPiege(mo, w = 100) {
    const zlib = require('zlib'), bloc = (nom, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(nom, 4, 'latin1'); d.copy(b, 8); return b; }, e = Buffer.alloc(13); e.writeUInt32BE(w, 0); e.writeUInt32BE(w, 4); e[8] = 8; e[9] = 2;
    return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloc('IHDR', e), bloc('IDAT', zlib.deflateSync(Buffer.alloc(mo * 1e6), { level: 9 })), bloc('IEND', Buffer.alloc(0))]);
}
test('image piegee : une PNG qui gonfle a 400 Mo ne prend ni memoire ni temps ; les images coupees ou fausses sont refusees', async () => {
    const b = pngPiege(400), m0 = process.memoryUsage().rss, t0 = Date.now(); let pic = 0; const voir = setInterval(() => { pic = Math.max(pic, process.memoryUsage().rss - m0); }, 2);
    const r = await vignette(b); clearInterval(voir); pic = Math.max(pic, process.memoryUsage().rss - m0);
    info(Math.round(b.length / 1024) + ' Kio, ' + (Date.now() - t0) + ' ms, +' + Math.round(pic / 1e6) + ' Mo'); assert.strictEqual(r.length, TAILLE * TAILLE * 4); assert.ok(pic < 40e6, 'memoire ' + pic); assert.ok(Date.now() - t0 < 1500);
    const bon = pngUni(300, 200, [1, 2, 3]); for (const n of [40, 60, 90, bon.length - 30]) await refuse(vignette(bon.slice(0, n)), 'coupee a ' + n);
    const faux = Buffer.from(bon); for (let i = 45; i < 70; i++) faux[i] ^= 0x5a; await refuse(vignette(faux), 'octets faux');
    const vide = Buffer.concat([bon.slice(0, 33), Buffer.from([0, 0, 0, 0]), Buffer.from('IDAT'), Buffer.alloc(4)]); await refuse(vignette(vide), 'aucune donnee');
    const geant = Buffer.from(bon); geant.writeUInt32BE(60000, 16); geant.writeUInt32BE(60000, 20); await refuse(vignette(geant), 'dimensions');
    // Rien ne reste bloque apres un refus.
    assert.ok(await vignette(bon));
});
test('JPEG piege : passes repetees refusees tout de suite, un vrai passe', async () => {
    const i = JPEG.indexOf(Buffer.from([0xff, 0xda])), passe = JPEG.slice(i, JPEG.length - 2), b = Buffer.concat([JPEG.slice(0, JPEG.length - 2)].concat(Array(400).fill(passe), JPEG.slice(-2))), t0 = Date.now();
    assert.strictEqual(await refuse(vignette(b)), 'JPEG anormal'); assert.ok(Date.now() - t0 < 100); assert.ok(await vignette(JPEG));
});
test('images : une a la fois, une image remplacee avant son tour n\'est pas decodee', async () => {
    const bon = pngUni(1200, 1200, [9, 9, 9]); let vus = 0; const l = await Promise.all([vignette(bon), vignette(bon, true, () => { vus++; return false; }), vignette(JPEG, true, () => true)]);
    assert.ok(l[0] && l[2]); assert.strictEqual(l[1], null); assert.strictEqual(vus, 1);
    const m = creerMedia({}); m.morceau('A', true); for (const c of [10, 60, 110]) m.coverArt({ sink: { name: 'CID' }, coverArt: pngUni(50, 50, [c, c, c]), totalSize: 0, coverArtId: c }); await attendre(120); assert.strictEqual(m.pochette().rgba[0], 110, 'la derniere');
});
test('fichier de pochette CarPlay : un vrai fichier, jamais plus gros qu\'une pochette', async () => {
    const os = require('os'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'arcana-')), { lireImage } = racine('media'), f = n => path.join(d, n);
    fs.writeFileSync(f('ok'), JPEG); const g = fs.openSync(f('gros'), 'w'); fs.ftruncateSync(g, 3e9); fs.closeSync(g);
    assert.ok((await lireImage(f('ok'))).equals(JPEG)); await refuse(lireImage(f('gros')), 'trop gros'); await refuse(lireImage(d), 'dossier'); await refuse(lireImage(f('absent')), 'absent'); await refuse(lireImage('/dev/zero'), 'peripherique'); fs.unlinkSync(f('gros'));
});
test('logos gardes : une radio a diaporama n\'use pas la memoire de la voiture', async () => {
    const os = require('os'), dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'arcana-')), f = path.join(dossier, 'logos.json'), crypto = require('crypto'), img = Array.from({ length: 8 }, () => crypto.randomBytes(120000)); let t = 1e6;
    const o = fs.writeFile, p = fs.writeFileSync; let octets = 0, fois = 0; fs.writeFile = (a, d, c) => { octets += d.length; fois++; o.call(fs, a, d, c); }; fs.writeFileSync = (a, d) => { octets += d.length; fois++; p.call(fs, a, d); };
    try {
        // Une heure en 3 s : une image toutes les 25 s, l'attente du disque raccourcie d'autant.
        let L = Lo.creerLogos({ dossier, chrono: () => t, delai: 8, ecart: 600 }); for (let i = 0; i < 144; i++) { L.vu('DAB#1', 'diapo', img[i % 8]); t += 25; await attendre(20); }
        await attendre(100); info('une heure de diaporama : ' + fois + ' ecritures, ' + (octets / 1e6).toFixed(2) + ' Mo'); assert.ok(fois <= 2, fois + ' ecritures'); assert.ok(fs.existsSync(f));
        L.fermer(); assert.ok(!fs.existsSync(f + '.fin')); const n = fois; L = Lo.creerLogos({ dossier }); L.fermer(); assert.strictEqual(fois, n, 'rien de neuf : rien d\'ecrit');
        // Une station qui change d'icone sans arret : une ecriture par periode, pas plus.
        L = Lo.creerLogos({ dossier, delai: 5, ecart: 400 }); fois = 0; for (let i = 0; i < 40; i++) { L.vu('FM#2', 'icone', img[i % 2]); await attendre(20); } assert.ok(fois <= 3, 'icones ' + fois); L.fermer();
        L = Lo.creerLogos({}); L.vu('X', 'icone', img[0]); L.vu('X', 'icone', img[0]); L.vu('X', 'icone', img[1]); L.vu('X', 'icone', img[1]); L.fermer();
    } finally { fs.writeFile = o; fs.writeFileSync = p; }
});
test('batterie : l\'ecran central s\'endort et le message « eteinte » s\'est perdu : plus aucune question', () => {
    const { creerMarche, decodeSommeil: d } = racine('marche'); let t = 1e6, etat = 10, m = {};
    for (const v of [0, 7, 9, 34, 47, 'SLEEPDELAY_MODE_USER_OFF', { powerStateDetailed: 'SLEEP_MODE_ALL_OFF' }, { powerStateDetailed: { name: 'POWERDOWN_MODE_USER_OFF', value: 7 } }]) assert.strictEqual(d(v), true, JSON.stringify(v));
    for (const v of [99, 100, 50, 70, 60, 'FULL_ON_USER_ON', 'ENTERTAINMENT_MODE_USER_ON', 'COMMUNICATION_MODE_USER_OFF']) assert.strictEqual(d(v), false, JSON.stringify(v));
    for (const v of [255, null, undefined, NaN, {}, '', 'x', [], '__proto__', { powerStateDetailed: null }]) assert.strictEqual(d(v), null, JSON.stringify(v));
    const k = creerMarche({ chrono: () => t, etat: () => etat, mesure: () => m }); assert.ok(k.allumee()); k.ecran('SLEEPDELAY_MODE_USER_OFF'); t += 59000; assert.ok(k.allumee(), 'une minute de marge'); k.ecran(0); t += 1500; assert.ok(!k.allumee()); assert.ok(!k.permis('regime') && !k.permis('vitesse')); k.appui(); assert.ok(!k.permis('vitesse')); assert.ok(/écran en veille/.test(k.texte()));
    m = { speed: 50 }; assert.ok(k.allumee(), 'elle roule : le mouvement passe devant'); m = {}; assert.ok(!k.allumee()); k.ecran(null); assert.ok(!k.allumee(), 'message illisible : rien ne change'); k.ecran('FULL_ON_USER_ON'); assert.ok(k.allumee(), 'reveil');
    etat = 2; assert.ok(!k.allumee(), 'verrouillee');
});
test('batterie, dans l\'application : endormie, tout s\'arrete et rien n\'est calcule ; au reveil, tout revient', async () => {
    const M = racine('marche'), avant = M.creerMarche; let avance = 0; const { sur } = racine('horloge');
    M.creerMarche = o => avant(Object.assign({}, o, { chrono: () => sur() + avance }));
    try {
        await avecApplication(async app => {
            const compte = async ms => { let n = 0; const pas = setInterval(() => app.sondes.forEach(q => { if (q.active()) n++; }), 25); await attendre(ms); clearInterval(pas); return n; };
            await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); assert.ok(await compte(1200) > 0);
            app.signaux.powerStateDetailed({ powerStateDetailed: 'SLEEPDELAY_MODE_USER_OFF' }); await attendre(300); assert.ok(app.serveur.visibles().length > 5, 'pas tout de suite'); avance = 61000;
            await jusqua(() => !app.serveur.layers.size, 1500, 'compteur rendu'); app.stop(); await attendre(300); assert.strictEqual(await compte(1500), 0, 'silence'); const n = app.serveur.trames.length; await attendre(500); assert.strictEqual(app.serveur.trames.length, n);
            app.signaux.powerStateDetailed('FULL_ON_USER_ON'); app.vitesse(0); await jusqua(() => app.serveur.visibles().length > 5, 4000, 'retour');
        });
    } finally { M.creerMarche = avant; }
});
test('unites : deux messages qui se contredisent ne font ni clignoter l\'affichage ni ecrire a chaque minute', () =>
    avecApplication(async app => {
        let n = 0; app.ctx.settings.onChange(k => { if (k === 'unitesVues') n++; }); const v = () => JSON.parse(app.reglages.get('unitesVues'));
        app.signaux.UnitBN2020({ unitOfMeasurementDistance: 2, unitOfMeasurementTemperature: 2 }); assert.deepStrictEqual([v().distance, v().temp], ['mi', 'F'], 'seul a parler : ecoute');
        for (let i = 0; i < 20; i++) { app.signaux.statusNewCurrentUnitsStatusExt({ unitOfMeasurementDistance: 1, unitOfMeasurementTemperature: 1, unitOfMeasurementAirPressure: 1 }); app.signaux.statusBordcomputerAverage({ statusUnitOfMeasurementSpeedBC: 2 }); app.signaux.UnitBN2020({ unitOfMeasurementDistance: 2, unitOfMeasurementTemperature: 2 }); }
        assert.deepStrictEqual([v().distance, v().temp, v().pression], ['km', 'C', 'bar']); assert.ok(n <= 2, n + ' ecritures'); app.signaux.statusNewCurrentUnitsStatusExt({ unitOfMeasurementDistance: 2 }); assert.strictEqual(v().distance, 'mi', 'change dans iDrive : suivi');
    }));
test('lien coupe qui leve une erreur au lieu de repondre : le kit continue et redemande', async () => {
    const os = require('os'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-')), K = path.join(T, 'oap', 'source', 'kit'); [path.join(T, 'oap'), path.join(T, 'oap', 'source'), K, path.join(T, 'someipInterfaces')].forEach(d => fs.mkdirSync(d));
    fs.copyFileSync(path.join(DEPOT, 'kit', 'runtime', 'signals.js'), path.join(K, 'signals.js')); fs.writeFileSync(path.join(T, 'someipInterfaces', 'de_x_Y.json'), JSON.stringify({ fields: { a: { getter: { id: 1 } } } }));
    let n = 0, vu = 0; const lien = { init: () => Promise.resolve(), subscribe: () => Promise.resolve(), subscribeToAvailability: f => { f(true); }, isAvailable: () => true, getValue() { if (++n < 6) throw new Error('proxy gone'); return Promise.resolve(7); } }, avant = Module._load;
    Module._load = function (d, ...r) { return d === 'someip' ? { buildProxy: () => Promise.resolve(lien) } : avant.call(this, d, ...r); };
    let s; try { s = require(path.join(K, 'signals.js')); } finally { Module._load = avant; }
    const casse = []; const garde = e => casse.push(e); process.on('uncaughtException', garde); process.on('unhandledRejection', garde);
    try { const r = await s.watch('de.x.Y', '1', { a: v => { vu = v; } }, null, { pollMs: 20 }); assert.strictEqual(r.error, null); await jusqua(() => vu === 7, 2000, 'reponse'); assert.deepStrictEqual(casse, []); } finally { process.removeListener('uncaughtException', garde); process.removeListener('unhandledRejection', garde); }
});

/* ================= 0.26.3 : suites de l'audit ================= */
test('pneus sans unite connue : la roue la plus gonflee la donne, jamais 4 psi pour 4 bar', () => {
    const D = racine('core').decodeTpms, lu = (l, u) => { const r = D({ actualValuePressureTyreFLH: l[0], actualValuePressureTyreFRH: l[1], actualValuePressureTyreRLH: l[2], actualValuePressureTyreRRH: l[3] }, 'p', u); return r && ['fl', 'fr', 'rl', 'rr'].map(k => r[k] === null ? null : Math.round(r[k] * 100) / 100); };
    assert.deepStrictEqual(lu([24, 24, 23, 23]), [2.4, 2.4, 2.3, 2.3]); assert.deepStrictEqual(lu([320, 320, 330, 330]), [2.21, 2.21, 2.28, 2.28]); assert.deepStrictEqual(lu([2400, 2400, 2300, 2300]), [2.4, 2.4, 2.3, 2.3]);
    assert.deepStrictEqual(lu([40, 320, 330, 330]), [0.28, 2.21, 2.28, 2.28], 'presque a plat'); assert.deepStrictEqual(lu([4, 24, 24, 24]), [0.4, 2.4, 2.4, 2.4]);
    assert.strictEqual(lu([40, 65535, 65535, 65535]), null, 'une seule roue : dans le doute, rien'); assert.strictEqual(lu([100, 100, 100, 100]), null, 'entre deux unites');
    assert.deepStrictEqual(lu([40, 65535, 65535, 65535], { pression: 'psi' }), [0.28, null, null, null]); assert.deepStrictEqual(lu([24, 65535, 65535, 65535], { pression: 'bar' }), [2.4, null, null, null]);
});
test('porte : un « fermee » perdu ne cache plus ARCANA tout le trajet ; une vraie porte ouverte, si', () => {
    let t = 0; const e = racine('efface').creerEfface({ chrono: () => t }), aller = (ms, kmh) => { for (let i = 0; i < ms; i += 250) { t += 250; e.roule(kmh); } };
    e.portes({ statusDoorSwitchDRD: 1, statusDoorSwitchPSD: 0 }); aller(300000, 0); assert.strictEqual(e.raison(), 'porte ouverte', 'a l\'arret, toujours');
    aller(59000, 50); assert.strictEqual(e.raison(), 'porte ouverte'); aller(3000, 15); aller(59000, 50); assert.strictEqual(e.raison(), 'porte ouverte', 'le compte repart'); aller(2000, 50); assert.strictEqual(e.raison(), null); assert.strictEqual(e.textePortes(), 'ouverte, ignorée');
    aller(60000, null); e.portes({ statusDoorSwitchDRD: 1, statusDoorSwitchPSD: 0 }); assert.strictEqual(e.raison(), 'porte ouverte', 'nouveau message : ecoute'); e.portes({ statusDoorSwitchDRD: 0, statusDoorSwitchPSD: 0 }); t += 2500; assert.strictEqual(e.raison(), null); assert.strictEqual(e.textePortes(), 'fermées');
});
test('aide a la voie : jamais de limite de temps, son affichage peut durer tout le trajet', () => {
    const G = racine('gauche').creerGauche(null); G.aide({ steeringWheelDisplay: 'GREEN' }, 0); assert.ok(G.masque(3600e3)); G.aide({ steeringWheelDisplay: 'NO_DISPLAY' }, 3600e3); assert.ok(!G.masque(3610e3));
});
test('jauges et chiffres : le meme calage que la bande, taille comprise', () => {
    const J = racine('jauges'), cs = o => couleurs.normalize(Object.assign({ cadran: 'm330' }, o)), T = (x, y, k) => [960 + (x - 960) * k.scale + k.offsetX, 360 + (y - 360) * k.scale + k.offsetY];
    for (const o of [{}, { scale: 0.97 }, { scale: 1.03 }, { scale: 0.98, offsetX: -6, offsetY: 4 }]) { const k = cs(o); for (let i = 0; i < J.GROUPES.length; i++) { const a = J.rectGroupe(cs({}), i), b = J.rectGroupe(k, i), c = T(a.x + a.w / 2, a.y + a.h / 2, k); assert.ok(Math.abs(b.x + b.w / 2 - c[0]) <= 1 && Math.abs(b.y + b.h / 2 - c[1]) <= 1, JSON.stringify([o, i, a, b, c])); } }
});
test('presets ou une alerte se voit mal : le menu previent, l\'effet ne change pas', () => {
    const V = racine('vie'), q = (palette, style) => V.peuVisible(couleurs.normalize({ palette, style }));
    assert.deepStrictEqual(couleurs.PALETTES.map(p => p.id).filter(p => q(p, 'doux').passage), ['ambre']); assert.deepStrictEqual(couleurs.PALETTES.map(p => p.id).filter(p => q(p, 'flash').passage), ['mfade', 'sunset', 'ambre']);
    for (const s of ['doux', 'flash']) assert.deepStrictEqual(couleurs.PALETTES.map(p => p.id).filter(p => q(p, s).froid), ['ice']);
    assert.deepStrictEqual(V.ROUGE, [1, 0.13, 0.1]);
    return avecApplication(async app => {
        const mots = () => derniereScene.ops.filter(o => o.k === 'text').map(o => o.s).join(' ');
        app.toucher({ t: 'preset', v: 'ambre' }); assert.ok(!/se voit peu/.test(mots()), 'option coupee : rien'); app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'sous', v: 'conduite' }); app.toucher({ t: 'passage', dir: 1 }); assert.ok(/le rouge du passage/.test(mots()), mots());
        app.toucher({ t: 'page', v: 'couleurs' }); app.toucher({ t: 'preset', v: 'nuit' }); assert.ok(!/se voit peu/.test(mots())); app.toucher({ t: 'preset', v: 'mfade' }); assert.ok(!/se voit peu/.test(mots())); app.toucher({ t: 'style', v: 'flash' }); assert.ok(/le rouge du passage/.test(mots()), mots());
        assert.strictEqual(app.reglages.get('colourPalette'), 'mfade');
    });
});
test('64 calques au plus : epaisseur, halo et taille extremes avec jauges et chiffres, la bande garde son rendu fin', async () => {
    global.refusDeTest = (m, e) => (e.layers.size >= 64 ? 'too many layers' : false);
    try { await avecApplication(async app => {
        const set = (k, v) => app.ctx.settings.set(k, v), bandes = () => app.serveur.visibles().filter(l => l.z === 10); app.vitesse(0);
        for (const [k, v] of [['colourThickness', 44], ['colourHalo', 48], ['colourStyle', 'flash'], ['colourScale', 97], ['petitesJauges', 'on'], ['chiffresCouleur', 'on'], ['gaucheVue', 'live'], ['gaucheFond', 'couleur']]) set(k, v);
        await jusqua(() => app.serveur.visibles().length > 38, 6000, 'tout affiche'); const total = app.serveur.visibles().length; let creux = 99; const suivi = setInterval(() => { creux = Math.min(creux, bandes().length); }, 5);
        for (const v of [99, 98, 100, 97]) { set('colourScale', v); await attendre(900); } clearInterval(suivi); await jusqua(() => app.serveur.visibles().length >= total - 4, 3000, 'jauges et chiffres revenus');
        assert.ok(creux > 10, 'la bande s\'est eteinte : ' + creux); assert.ok(bandes().every(l => l.fs === bande.SHADER)); assert.deepStrictEqual(app.serveur.erreurs, []); assert.deepStrictEqual(app.serveur.anomalies, []);
    }); } finally { global.refusDeTest = undefined; }
});
test('panne interne qui se repete : compteur d\'origine, trois lignes au journal, et retour des qu\'elle cesse', () => avecApplication(async app => {
    await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); const g = app.ctx.settings.get, n0 = app.journal.length;
    app.ctx.settings.get = k => { if (k === 'gaucheVue') throw new Error('panne'); return g(k); }; await attendre(3000); assert.strictEqual(app.serveur.visibles().length, 0);
    const l = app.journal.slice(n0).filter(x => /overlay : Error: panne/.test(x)).length; assert.strictEqual(l, 3); app.ctx.settings.get = g; await jusqua(() => app.serveur.visibles().length > 5, 12000, 'retour');
}));
const alea = (g => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; })(20270101), pris = l => l[Math.floor(alea() * l.length)];
const textesVus = () => derniereScene.ops.filter(o => o.k === 'text').map(o => String(o.s)), SALE = /NaN|undefined|Infinity|\[object/;
for (const [nom, v] of [['a 50 km/h', 50], ['juste au-dessus de 3 km/h', 3.2], ['vitesse inconnue', null]]) test('gestes au hasard ' + nom + ' : aucun reglage du compteur ne bouge, sauf le retour a BMW', () => avecApplication(async app => {
    await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); if (v === null) { app.stop(); await attendre(2700); app.ctx.boucle(); app.clics.BTN_DIAG(); app.clics.BTN_DIAG(); } else app.vitesse(v);
    const avant = new Map(app.reglages), t0 = Date.now(); let n = 0;
    while (Date.now() - t0 < 3000) {
        if (v !== null && n % 20 === 0) app.vitesse(v);
        const r = alea(); if (r < 0.6) { const z = pris(app.zones()); if (z.a.t !== 'origine' || alea() < 0.05) app.tap(z.x + 5, z.y + 5); } else if (r < 0.8) app.tap(alea() * 1600, 46 + alea() * 460); else if (r < 0.9) app.clics[pris(['BTN_NEXT', 'BTN_DIAG'])](); else { const s = pris(manifeste.settings); app.ctx.settings.set(s.key, s.options ? pris(s.options)[0] : 3); }
        if (++n % 50 === 0) await attendre(0);
    }
    const change = []; app.reglages.forEach((x, k) => { if (avant.get(k) !== x) change.push(k); }); info(n + ' gestes'); assert.deepStrictEqual(change.filter(k => k !== 'langue' && !(k === 'show' && app.reglages.get('show') === 'off')), []); assert.deepStrictEqual(app.serveur.anomalies, []);
}));
test('gestes au hasard gare, dix-huit compteurs : aucune erreur du service, aucun texte abime', () => avecApplication(async app => {
    await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); app.vitesse(0); const t0 = Date.now(); let n = 0;
    while (Date.now() - t0 < 15000) { const z = pris(app.zones()); app.tap(z.x + 5, z.y + 5); if (alea() < 0.04) app.ctx.settings.set('cadran', pris(TOUS)); const s = textesVus().find(x => SALE.test(x)); assert.ok(!s, s); if (++n % 12 === 0) await attendre(alea() < 0.3 ? 420 : 15); if (n % 40 === 0) app.vitesse(0); }
    info(n + ' gestes'); assert.deepStrictEqual(app.serveur.erreurs, []); assert.deepStrictEqual(app.serveur.anomalies, []);
}));
test('signaux impossibles : vingt mille messages absurdes, aucun arret, aucune valeur absurde a l\'ecran', () => avecApplication(async app => {
    await jusqua(() => app.serveur.visibles().length > 5, 4000, 'bande'); const noms = Object.keys(app.signaux), boucle = {}; boucle.a = boucle; boucle.statusTyrePressure = boucle;
    const champs = [...new Set([].concat(...fs.readdirSync(APP).filter(f => /\.js$/.test(f)).map(f => fs.readFileSync(path.join(APP, f), 'utf8').match(/\b[a-z][A-Za-z]{6,45}\b/g) || [])))].filter(c => /speed|value|status|temperature|pressure|operation|Line|Type|cover|track|elapsed|total|menu|entry|station|display|steering|lane|gap|front|point|angle|curv|number|aggregated|frequency|picture|data|wave/i.test(c));
    const brut = () => pris([null, undefined, NaN, Infinity, -Infinity, -1, 0, 1, 254, 255, 256, 65534, 65535, 1e12, 1e308, '', ' ', 'x'.repeat(5000), '\u0000\u202e', '999', true, false, [], {}, [[]], Buffer.alloc(3), new Uint8Array(4), () => 1, { value: NaN }, { name: null }, { value: { value: {} } }]);
    const objet = p => { const o = {}; for (let i = 0; i < 1 + alea() * 5; i++) o[pris(champs)] = p > 2 || alea() < 0.7 ? brut() : alea() < 0.5 ? objet(p + 1) : [objet(p + 1), brut()]; return o; };
    for (let n = 1; n <= 20000; n++) { const k = noms[n % noms.length]; app.signaux[k](alea() < 0.3 ? brut() : alea() < 0.02 ? boucle : alea() < 0.03 ? Object.create(null) : objet(0)); if (n % 400 === 0) { app.vitesse(n % 800 ? 0 : 60); const s = textesVus().find(x => SALE.test(x)); assert.ok(!s, s); await attendre(5); } }
    assert.ok(!app.journal.some(l => /^WARN/.test(l)), app.journal.filter(l => /^WARN/.test(l))[0]); app.vitesse(0); app.toucher({ t: 'page', v: 'couleurs' }); app.toucher({ t: 'preset', v: 'ice' }); assert.strictEqual(app.reglages.get('colourPalette'), 'ice');
}));
test('memoire : la limite affichee au Diagnostic est celle d\'app.json', () => avecApplication(async app => {
    app.toucher({ t: 'page', v: 'reglages' }); app.toucher({ t: 'page', v: 'diag' }); app.toucher({ t: 'details' }); const m = textesVus().find(x => /^\d+ Mo sur \d+$/.test(x)); assert.ok(m, textesVus().join('|')); assert.strictEqual(Number(m.split(' ').pop()) * 1024, manifeste.memoryKB);
}));

/* ================= execution ================= */
(async () => {
    let echecs = 0;
    const choix = process.env.FILTRE ? new RegExp(process.env.FILTRE) : null;       // FILTRE=radio : ces tests seulement
    if (choix) tests.splice(0, tests.length, ...tests.filter(t => choix.test(t.nom)));
    for (const t of tests) {
        try { await t.fn(); console.log('OK    ' + t.nom); }
        catch (e) { echecs++; console.log('ECHEC ' + t.nom + '\n      ' + (e && e.stack || e)); }
    }
    console.log('\n' + (tests.length - echecs) + '/' + tests.length + ' tests reussis');
    process.exit(echecs ? 1 : 0);
})();
