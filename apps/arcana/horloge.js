// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * horloge.js - des millisecondes qui ne reculent jamais. L'heure de la voiture, elle, peut
 * etre corrigee d'un coup apres le demarrage : elle ne sert jamais a mesurer une duree de securite.
 */
module.exports = { sur: () => { const h = process.hrtime(); return h[0] * 1000 + h[1] / 1e6; } };
