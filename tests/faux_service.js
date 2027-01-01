// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * Faux service cluster-render : memes trames que le client, meme modele
 * d'erreurs observe (ref deja prise, layer inconnu, refus a la demande).
 * Il garde la trace de ce qui serait reellement a l'ecran.
 */
const net = require('net'), fs = require('fs'), os = require('os'), path = require('path');

let numero = 0;
function chemin() {
    const nom = 'arcana-test-' + process.pid + '-' + (++numero);
    return process.platform === 'win32' ? '\\\\.\\pipe\\' + nom : path.join(os.tmpdir(), nom + '.sock');
}

function demarrer(refuser) {
    const sockPath = chemin();
    try { fs.unlinkSync(sockPath); } catch (e) { /* absent */ }
    const etat = { path: sockPath, layers: new Map(), erreurs: [], declarations: 0, anomalies: [], ops: {}, assets: new Map(), valeurs: new Map(), trames: [], socket: null };
    const serveur = net.createServer(sock => {
        etat.socket = sock; etat.layers = new Map(); etat.assets = new Map(); etat.valeurs = new Map();
        let buf = Buffer.alloc(0);
        const emettre = o => {
            const b = Buffer.from(JSON.stringify(o)), m = Buffer.alloc(5 + b.length);
            m.writeUInt32LE(b.length + 1, 0); m[4] = 0x4a; b.copy(m, 5);
            if (!sock.destroyed) sock.write(m);
        };
        const erreur = (op, ref, reason) => { etat.erreurs.push({ op, ref, reason }); emettre({ ev: 'error', op, ref, reason }); };
        etat.emettre = emettre;
        sock.on('error', () => {});
        sock.on('data', d => {
            buf = Buffer.concat([buf, d]);
            while (buf.length >= 5) {
                const len = buf.readUInt32LE(0);
                if (buf.length < 4 + len) break;
                const type = buf[4], corps = buf.slice(5, 4 + len);
                buf = buf.slice(4 + len);
                if (type === 0x46) { trame(corps, erreur); continue; }
                message(JSON.parse(corps.toString()), emettre, erreur);
            }
        });
    });
    function trame(corps, erreur) {
        const ref = corps.readUInt32LE(0), n = corps.readUInt16LE(12), l = etat.layers.get(etat.assets.has(ref) ? etat.assets.get(ref).layer : ref);
        if (!l) return erreur('frame', ref, 'no such layer');
        let attendu = 0;
        for (let i = 0; i < n; i++) attendu += corps.readUInt16LE(18 + i * 8) * corps.readUInt16LE(20 + i * 8) * 4;
        const pixels = corps.length - 14 - n * 8;
        if (pixels !== attendu) etat.anomalies.push('trame ' + ref + ' : ' + pixels + ' octets au lieu de ' + attendu);
        let alphaMax = 0;
        for (let i = 14 + n * 8 + 3; i < corps.length; i += 4) if (corps[i] > alphaMax) alphaMax = corps[i];
        l.alphaMax = alphaMax;
        l.trames++; if (etat.assets.has(ref)) for (const o of etat.layers.values()) if (o !== l && o.uniforms.uPage && o.uniforms.uPage[0] === ref) o.trames++; etat.trames.push({ ref, octets: pixels });
    }
    function message(m, emettre, erreur) {
        if (m.op === 'hello') return emettre(Object.assign({ ev: 'hello', targets: 'panel' }, etat.ancien ? {} : etat.sansValeurs ? { render_state: 1 } : { render_state: 1, values: 1 }));
        etat.ops[m.op] = (etat.ops[m.op] || 0) + 1;
        const refusOp = m.op !== 'layer' && etat.refuserOp && etat.refuserOp(m);
        if (refusOp) return erreur(m.op, m.ref, refusOp);
        if (m.op === 'asset') { if (etat.assets.has(m.ref) || etat.layers.has(m.ref)) return erreur('asset', m.ref, 'ref in use'); if (etat.assets.size >= 16) return erreur('asset', m.ref, 'too many assets'); etat.assets.set(m.ref, { w: m.w, h: m.h, layer: null }); return; }
        if (m.op === 'value') { etat.valeurs.set(m.ref, m.type === 'vec4' || /\d \S/.test(m.v) ? String(m.v).split(' ').map(Number) : Number(m.v)); return; }
        if (m.op === 'drop' && etat.assets.has(m.ref)) { if (etat.layers.has(etat.assets.get(m.ref).layer)) etat.anomalies.push('asset ' + m.ref + ' supprime avant son calque'); etat.assets.delete(m.ref); return; }
        if (m.op === 'layer') {
            etat.declarations++;
            if (etat.layers.has(m.ref)) return erreur('layer', m.ref, 'ref in use');
            const refus = refuser && refuser(m, etat);     // true ou motif en toutes lettres
            if (refus) {
                return erreur('layer', m.ref, typeof refus === 'string' ? refus
                    : m.kind === 'effect' ? 'shader compile failed' : "the service's pixel memory is full");
            }
            etat.layers.set(m.ref, { ref: m.ref, kind: /uPage/.test(m.fs || '') ? 'image' : m.kind, reel: m.kind, ne: Date.now(), fps: m.time_fps || 0, lien: null, fs: m.fs, blend: m.blend || 'alpha', z: m.z, x: m.x, y: m.y, w: m.w, h: m.h, iw: m.iw, ih: m.ih,
                visible: m.visible, uniforms: m.time_fps ? { u_time: [0] } : {}, trames: 0 });
            return;
        }
        if (m.op === 'drop') return void etat.layers.delete(m.ref);
        const l = etat.layers.get(m.ref);
        if (!l) return erreur(m.op, m.ref, 'no such layer');
        if (m.op === 'bind') { const q = etat.assets.get(m.asset); if (!q) return erreur('bind', m.ref, 'no such asset'); q.layer = m.ref; l.iw = q.w; l.ih = q.h; l.uniforms[m.sampler] = [m.asset]; return; }
        if (m.op === 'link') { if (!etat.valeurs.has(m.value)) return erreur('link', m.ref, 'no such value'); if (m.name === 'uVivant') l.lien = m.value; else (l.liens = l.liens || {})[m.name] = m.value; return; }
        if (m.op === 'uniform') {
            // Comme le vrai service : sans "type", seuls les 4 premiers nombres sont
            // gardes, SANS erreur (panne vue en voiture avec la 0.5.0).
            const v = String(m.v).split(' ').map(Number), largeur = { float: 1, vec2: 2, vec3: 3, vec4: 4, mat4: 16 }[m.type];
            if (m.type !== undefined && (!largeur || v.length % largeur || v.length > 1024)) return erreur('uniform', m.ref, 'whole elements of its type');
            l.uniforms[m.name] = m.type ? v : v.slice(0, 4);
            (l.types = l.types || {})[m.name] = m.type || null;
            // Le moteur ignore un tableau dont la taille n'est pas celle du shader.
            const d = new RegExp('uniform (\\w+) ' + m.name + '(?:\\[(\\d+)\\])?;').exec(l.fs || '');
            const attendu = d && { float: 1, vec2: 2, vec3: 3, vec4: 4 }[d[1]] * (d[2] ? +d[2] : 1);
            if (d && (l.uniforms[m.name].length !== attendu || (d[2] && m.type !== d[1]))) {
                etat.anomalies.push('uniform ' + m.name + ' ignore par le moteur : ' + l.uniforms[m.name].length + ' nombres au lieu de ' + attendu);
            }
        }
        else if (m.op === 'set') {
            // Fail-safe : un layer ne doit devenir visible qu'avec tout son contenu.
            if (m.visible && l.kind === 'effect' && Object.keys(l.uniforms).length < (l.fs.match(/uniform \w+ \w+/g) || []).length) etat.anomalies.push('layer ' + m.ref + ' montre sans tous ses uniforms');
            if (m.visible && l.kind === 'image' && !l.trames) etat.anomalies.push('layer ' + m.ref + ' montre sans image');
            l.visible = m.visible;
        }
    }
    serveur.listen(sockPath);
    /* Ce qui est vraiment dessine : le shader s'eteint de lui-meme passe son heure limite.
     * L'horloge est celle du service : elle avance meme si l'application est figee. */
    etat.dessines = () => etat.visibles().filter(l => {
        if (l.reel !== 'effect' || !/uVivant/.test(l.fs)) return true;
        const temps = l.fps ? Math.floor((Date.now() - l.ne) / 1000 * l.fps) / l.fps : 0;
        return temps + l.uniforms.uNaissance[0] <= (l.lien !== null ? etat.valeurs.get(l.lien) : l.uniforms.uVivant[0]);
    });
    etat.visibles = () => [...etat.layers.values()].filter(l => l.visible);
    etat.memoireImage = () => [...etat.layers.values()].reduce((s, l) => s + (l.kind === 'image' ? l.iw * l.ih * 8 : 0), 0);
    etat.couper = () => etat.socket && etat.socket.destroy();
    etat.fermer = () => { etat.couper(); serveur.close(); };
    return etat;
}

module.exports = { demarrer };
