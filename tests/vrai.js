// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * ARCANA contre le vrai service cluster-render, compile pour un ordinateur, avec un ecran simule : rien ne doit
 * etre refuse, tout est montre, puis rendu a BMW. Chaque ligne doit finir par « erreurs 0 ».
 *     HOTE=/chemin/vers/cluster-render/build/host/host_service node tests/vrai.js
 * Le service vient de robertnisipeanu/idrive-apps (native/cluster-render, make host).
 */
const { spawn } = require('child_process'), fs = require('fs'), os = require('os');
const Module = require('module'), path = require('path'), ch = Module._load, APP = path.join(__dirname, '..', 'apps', 'arcana'), KIT = process.env.ARCANA_KIT || path.join(__dirname, '..', 'kit', 'runtime'), S = path.join(os.tmpdir(), 'arcana-vrai-' + process.pid + '.sock');
Module._load = function (d, p, ...r) { if (d === './kit/canvas') return ch.call(this, KIT + '/canvas', p, ...r); if (d === './kit/fonts') return ch.call(this, KIT + '/fonts', p, ...r); return ch.call(this, d, p, ...r); };
const { ClusterClient } = require(path.join(APP, 'cluster_client')), { startOverlay } = require(path.join(APP, 'overlay')), bc = require(path.join(APP, 'bc')), g = require(path.join(APP, 'gauche')), c = require(path.join(APP, 'couleurs'));
try { fs.unlinkSync(S); } catch (e) {}
const p = spawn(process.env.HOTE, [S]); let j = ''; p.stdout.on('data', d => j += d); p.stderr.on('data', d => j += d);
const dort = ms => new Promise(r => setTimeout(r, ms));
const etat = () => new Promise(ok => { const q = new ClusterClient('essai', S), e0 = q._event.bind(q); q._event = ev => { e0(ev); if (ev.ev === 'hello') q.send({ op: 'status' }); if (ev.ev === 'status') { q.close(); ok(ev.text.split('\n')); } }; q.connect(); });
(async () => {
    await dort(600);
    for (const cadran of ['m330', 'm200', 'std260', 'six330', 'die160', 'doux260', 'doux200', 'hyb160', 'hyb260']) {
        const vie = require(path.join(APP, 'vie')).creerVie(), LIVE = t => Object.assign({}, g.EXEMPLES.live, { phase: t / 100 % 9 }); const w = [], v = { off: null, cede: null, cal: null }, img = { id: 1, n: 144, rgba: Buffer.alloc(144 * 144 * 4, 180) };
        const s = startOverlay({ client: new ClusterClient('arcana', S), log: { info() {}, warn: m => w.push(m) }, isOff: () => v.off, cede: () => v.cede, bcEnabled: () => true, getPochette: () => img,
            getColourSettings: () => ({ settings: c.normalize({ cadran }), source: 'manuel' }),
            getVie: t => vie({ vitesse: 50, rpm: 2000, gLong: 0.3 * Math.sin(t / 500), gLat: 0.2 }, { liquide: true, cadran }, t), getLive: t => LIVE(t), getModel: () => ({ speedKmh: 0, moving: false, calage: v.cal, bcPage: bc.pageData('musique', { media: { title: 'Titre', artist: 'Artiste' } }, { pochette: img }), jauges: true, nombres: true, gauche: { fondActif: true, vueActive: true, live: true, fond: img, vue: g.EXEMPLES.live } }) });
        const dire = async q => { const l = await etat(), a = l.filter(x => /^layer/.test(x)); console.log(cadran, q, '| montres', a.filter(x => /: shown/.test(x)).length, '/', a.length, '| erreurs', a.filter(x => /error/i.test(x)).length, '| veille', s.status().veille, '|', w.filter(x => !/overlay/.test(x)).join(' ; ')); return l; };
        await dort(3500); const l = await dire('normal'); if (cadran === 'm330') console.log(l.filter(x => /^layer/.test(x)).slice(-2).join('\n'));
        v.cal = { etape: 0 }; await dort(1500); await dire('calage'); v.cal = null; v.cede = 'porte ouverte'; await dort(1000); await dire('porte'); v.cede = null; await dort(1500); await dire('retour'); v.off = 'x'; await dort(1000); await dire('origine'); s.stop(); await dort(800);
    }
    console.log(j.split('\n').filter(x => /error|warn|refus/i.test(x)).slice(0, 10).join('\n')); p.kill(); process.exit(0);
})();
