// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * avis.js - le code a scanner de la page « Ton avis » (0.21.0).
 *
 * Il ouvre, sur le telephone, un formulaire GitHub ou la version, le compteur, la langue
 * et les unites sont deja ecrits. Rien d'autre n'y figure : ni VIN, ni position, ni
 * identifiant. La voiture n'envoie rien : elle affiche seulement une image.
 */
const { encode } = require('./kit/qr');
const ADRESSE = 'https://github.com/alexbxl666/arcana/issues/new?template=voiture.yml&infos=';
const MARQUE = /[^A-Za-z0-9.\-]/g;

const adresse = infos => ADRESSE + infos.map(x => String(x).replace(MARQUE, '')).filter(Boolean).join('+');
let memo = { texte: '', qr: null };
/* -> { n, traits: [[x, y, longueur]] } : les cases noires, reunies par lignes. */
function code(texte) {
    if (memo.texte === texte) return memo.qr;
    const q = encode(Buffer.from(texte, 'latin1'), { ecl: 'M' }), traits = [];
    for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) {
        if (!q.get(x, y)) continue;
        let l = 1; while (x + l < q.size && q.get(x + l, y)) l++;
        traits.push([x, y, l]); x += l;
    }
    memo = { texte, qr: { n: q.size, traits } };
    return memo.qr;
}
module.exports = { adresse, code };
