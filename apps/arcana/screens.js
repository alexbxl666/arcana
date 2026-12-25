// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * screens.js - ecran central 1600x520.
 * composer(etat) -> { ops, zones } : le dessin ET les zones tactiles
 * viennent de la meme description, ils ne peuvent pas diverger.
 * Tout tient dans la zone visible x 24..1540, y 46..506.
 */
const draw = require('./draw');
const couleurs = require('./couleurs');
const bande = require('./bande');
const gauche = require('./gauche');
const { traduire, valeurDiag } = require('./langue');

let langue = 'fr';           // posee par composer(), le temps d'un dessin

const W = 1600, H = 520;
const SURE = { x0: 24, y0: 46, x1: 1540, y1: 506 };

const C = {
    fond: '#170c36', surface: '#2b1a5c', surface2: '#3d2779', texte: '#ffffff', doux: '#cdc2f4',
    rose: '#ff5fae', encre: '#1c0a35', ambre: '#ffc45c', vert: '#52e3a4', rouge: '#ff7a85', verre: '#06030f'
};

// Cles de reglage et paliers identiques a app.json.
const PARAMS = [
    { cle: 'colourThickness', champ: 'thickness', nom: 'Épaisseur', unite: ' px', paliers: [12, 16, 20, 24, 27, 30, 36, 44] },
    { cle: 'colourHalo', champ: 'halo', nom: 'Halo', unite: ' px', paliers: [0, 10, 20, 26, 36, 48] },
    { cle: 'colourIntensity', champ: 'intensity', nom: 'Intensité', unite: ' %', paliers: [40, 55, 65, 75, 85, 100], pct: true },
    { cle: 'colourOffsetX', champ: 'offsetX', nom: 'Calage horizontal', unite: ' px', paliers: [-12, -10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12] },
    { cle: 'colourOffsetY', champ: 'offsetY', nom: 'Calage vertical', unite: ' px', paliers: [-12, -10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12] },
    { cle: 'colourScale', champ: 'scale', nom: 'Échelle', unite: ' %', paliers: [97, 98, 99, 100, 101, 102, 103], pct: true }
];
const BASCULES = [
    { cle: 'bcPages', nom: 'Menu droit (BC)' },
    { cle: 'bcCycle', nom: 'Palette (BC 2 s)' },
    { cle: 'driveModeAuto', nom: 'Selon conduite' },
    { cle: 'nightDim', nom: 'Douce la nuit' }
];
const valeurParam = (p, cset) => Math.round(p.pct ? cset[p.champ] * 100 : cset[p.champ]);


function texte(o, s, x, y, taille, couleur, opt) {
    opt = opt || {};
    let t = draw.lisible(traduire(s, langue));
    if (opt.max) t = draw.tronquer(t, taille, opt.max, opt.gras);
    const largeur = opt.max || Math.ceil(draw.largeur(t, taille, opt.gras));
    o.text(t, x, y, taille, couleur, { align: opt.align, font: opt.gras ? 'bold' : 'label' });
    o.list[o.list.length - 1].mw = largeur;
}
function bouton(o, zones, r, action, fond, rayon) {
    o.rrect(r.x, r.y, r.w, r.h, rayon === undefined ? r.h / 2 : rayon, fond);
    zones.push({ x: r.x, y: r.y, w: r.w, h: r.h, a: action });
}
const melange = (a, b, k) => '#' + [0, 1, 2].map(i => Math.round(a[i] * (1 - k) + b[i] * k).toString(16).padStart(2, '0')).join('');
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const clair = h => { const [r, g, b] = rvb(h); return 0.299 * r + 0.587 * g + 0.114 * b > 150; };

/* ---------- apercu : les vrais arceaux, a l'echelle ---------- */
function apercu(o, cset, box, bouts) {
    o.rrect(box.x, box.y, box.w, box.h, 24, C.verre);
    const g = bande.geometrie(cset), p = bande.parametres(cset);
    const s = Math.min((box.w - 40) / 1870, (box.h - 24) / 660);
    const ox = box.x + box.w / 2 - 966 * s, oy = box.y + box.h / 2 - 345 * s;
    const X = x => Math.round((ox + x * s) * 10) / 10, Y = y => Math.round((oy + y * s) * 10) / 10;
    const lut = couleurs.makeLUT(couleurs.stopsFor(cset)), noir = rvb(C.verre);
    // Meme profil que la bande : coeur puis halo, en tranches, du plus profond au bord.
    const large = p.th + p.halo, N = bouts ? 5 : Math.max(9, Math.min(16, Math.round(large / 5)));
    const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // Bouts recoupes finement : le fondu des extremites se voit.
    const fins = new Map(g.arcs.map(arc => {
        const l = [arc.pts[0]];
        for (let i = 1; i < arc.pts.length; i++) {
            const a = arc.pts[i - 1], b = arc.pts[i], n = a[2] < 0.02 ? 4 : 1;
            for (let j = 1; j <= n; j++) l.push([0, 1, 2].map(c => a[c] + (b[c] - a[c]) * j / n));
        }
        return [arc, l];
    }));
    for (let k = N - 1; k >= 0; k--) {
        const dd = (k + 0.5) * large / N;
        const profil = dd < p.th ? 1 - p.pente * lisse(0, p.th, dd) : (1 - p.pente) * (1 - lisse(p.th, large, dd));
        for (const arc of g.arcs) {
            for (let i = 0; i < fins.get(arc).length - 1; i++) {
                const a = fins.get(arc)[i], b = fins.get(arc)[i + 1], prog = (a[2] + b[2]) / 2;
                const fondu = Math.min(1, prog / 0.02);
                if (fondu < 0.06) continue;
                let nx = -(b[1] - a[1]), ny = b[0] - a[0];
                const l = Math.hypot(nx, ny) || 1;
                const sens = nx * (arc.c[0] - a[0]) + ny * (arc.c[1] - a[1]) >= 0 ? 1 : -1;
                nx *= sens * dd / l; ny *= sens * dd / l;
                o.line(X(a[0] + nx), Y(a[1] + ny), X(b[0] + nx), Y(b[1] + ny), Math.max(2.5, large / N * s * 1.5),
                    melange(noir, lut[Math.round(prog * 255)], Math.min(1, fondu * p.intensite * profil * 1.25)));
            }
        }
    }
    if (bouts) {                    // choix du compteur : le maximum de chaque echelle
        [[bouts[0], g.arcs[0]], [bouts[1], g.arcs[1]]].forEach(([t, arc]) => {
            const f = arc.pts[arc.pts.length - 1];
            texte(o, t, X(f[0]), Y(f[1]) + 42, 28, C.texte, { align: 'center', gras: true });
        });
        return;
    }
    // Repos a l'arret : 0 km/h, point mort : vrai pour toutes les boites.
    [['0', 'km/h', g.arcs[0]], ['N', 'point mort', g.arcs[1]]].forEach(([gros, petit, arc]) => {
        const x = X(arc.c[0]), y = Y(arc.c[1]);
        texte(o, gros, x, y + 14, 56, C.texte, { align: 'center', gras: true });
        texte(o, petit, x, y + 46, 20, C.doux, { align: 'center' });
    });
}

/* ---------- colonne de gauche ---------- */
function rail(o, zones, e) {
    texte(o, 'ARCANA', 24, 82, 32, C.texte, { gras: true, max: 190 });
    texte(o, e.page === 'cadran' && !e.cadran ? 'À régler' : e.actif ? 'Bande active' : 'Compteur d\'origine', 24, 108, 18, e.actif && e.cadran !== null ? C.vert : C.ambre, { max: 190 });
    [['couleurs', 'Couleurs'], ['gauche', 'Gauche'], ['reglages', 'Réglages'], ['diag', 'Diagnostic']].forEach(([id, nom], i) => {
        const r = { x: 24, y: 126 + i * 68, w: 192, h: 58 }, choisi = e.page === id;
        bouton(o, zones, r, { t: 'page', v: id }, choisi ? C.rose : C.surface);
        texte(o, nom, r.x + 24, r.y + 37, 23, choisi ? C.encre : C.texte, { gras: choisi, max: 160 });
    });
}
// Toujours dessine en dernier : le retour a l'origine n'est jamais masque.
function retourOrigine(o, zones, e) {
    const r = { x: 24, y: 422, w: 192, h: 84 };
    bouton(o, zones, r, { t: 'origine' }, e.actif ? C.surface2 : C.vert, 22);
    o.srrect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 21, 2, C.texte);
    const encre = e.actif ? C.texte : C.encre;
    texte(o, e.actif ? 'Compteur' : 'Remettre', 120, 457, 22, encre, { align: 'center', gras: true, max: 170 });
    texte(o, e.actif ? 'd\'origine' : 'les couleurs', 120, 486, 22, encre, { align: 'center', gras: true, max: 170 });
}
function barreEtat(o, e, dx) {
    o.rrect(724 + dx, 454, 816 - dx, 52, 26, C.surface);
    const msg = e.verrou ? 'Verrouillé : ' + e.verrou : e.message ||
        (e.page === 'cadran' ? 'Touche ton compteur.' : e.page === 'reglages' || e.page === 'gauche' ? 'S\'applique aussitôt.' : 'Un appui sur une couleur l\'applique aussitôt.');
    texte(o, msg, 1132 + dx / 2, 487, 20, e.verrou || e.alerte ? C.ambre : C.texte, { align: 'center', max: 780 - dx });
}
function voile(o, x, y, w, h, avecTexte) {
    o.rrect(x, y, w, h, 20, draw.alpha(C.fond, 0.88));
    if (!avecTexte) return;
    const cx = x + w / 2, cy = y + h / 2;
    o.srrect(cx - 30, cy - 62, 60, 46, 10, 3, C.ambre);
    o.arc(cx, cy - 62, 17, 21, -90, 90, C.ambre);
    texte(o, 'En pause', cx, cy + 30, 34, C.texte, { align: 'center', gras: true, max: w - 40 });
    texte(o, 'Les réglages reviennent à l\'arrêt.', cx, cy + 64, 20, C.doux, { align: 'center', max: w - 40 });
}

const COINS = [[264, 136], [264, 482], [676, 482]];

/* ---------- page Couleurs ---------- */
const ROUE = { x: 470, y: 309, r: 166, dot: 20 };
const pastille = i => {
    const a = i / couleurs.WHEEL.length * Math.PI * 2 - Math.PI / 2;
    return { x: ROUE.x + ROUE.r * Math.cos(a), y: ROUE.y + ROUE.r * Math.sin(a) };
};
function pageCouleurs(o, zones, e) {
    const cset = e.cset, ton = h => (cset.style === 'flash' ? couleurs.vive(h) : h);      // les pastilles suivent Doux ou Flash
    [['solid', 'Une couleur', 240, 134], ['fade', 'Dégradé', 380, 102], ['preset', 'Presets', 488, 98], ['pochette', 'Pochette', 592, 108]].forEach(([id, nom, x, w]) => {
        const r = { x, y: 46, w, h: 54 }, choisi = e.pochetteAuto ? id === 'pochette' : cset.mode === id;
        bouton(o, zones, r, { t: 'mode', v: id }, choisi ? C.rose : C.surface);
        texte(o, nom, x + w / 2, 80, 19, choisi ? C.encre : C.texte, { align: 'center', gras: choisi, max: w - 12 });
    });

    if (e.pochetteAuto) {
        // Deux pastilles tirees de l'image en cours, et ce qui se passe sans image.
        const d = e.duo;
        o.rrect(240, 112, 460, 394, 24, C.surface);
        [['Haut', 1, 200], ['Bas', 0, 324]].forEach(([nom, i, y]) => {
            const hex = d ? d[i] : C.surface2;
            o.circle(470, y, 54, hex);
            texte(o, nom, 470, y + 8, 24, d && clair(hex) ? C.encre : C.texte, { align: 'center', gras: true, max: 96 });
        });
        texte(o, d ? 'Couleurs de la chanson en cours' : e.chanson ? 'Pochette sans couleur vive' : 'Pas encore de pochette', 470, 424, 23, C.texte, { align: 'center', gras: true, max: 430 });
        texte(o, d ? 'Elles changent avec la musique.' : 'Ta couleur habituelle reste affichée.', 470, 460, 20, C.doux, { align: 'center', max: 430 });
    } else if (cset.mode === 'preset') {
        couleurs.PALETTES.forEach((pal, i) => {
            const r = { x: 240 + (i % 2) * 235, y: 112 + Math.floor(i / 2) * 101, w: 225, h: 89 };
            const choisi = cset.palette === pal.id;
            bouton(o, zones, r, { t: 'preset', v: pal.id }, choisi ? C.rose : C.surface, 20);
            const lut = couleurs.makeLUT(couleurs.stopsFor({ mode: 'preset', palette: pal.id, style: cset.style }));
            o.rrect(r.x + 14, r.y + 14, r.w - 28, 30, 8, C.verre);
            o.degrade(r.x + 18, r.y + 18, r.w - 36, 22, r.w - 36, lut);
            texte(o, pal.name, r.x + r.w / 2, r.y + 73, 23, choisi ? C.encre : C.texte, { align: 'center', gras: choisi, max: r.w - 16 });
        });
    } else {
        const bout = cset.mode === 'fade' ? e.bout : 'from';
        couleurs.WHEEL.forEach((c, i) => {
            const d = pastille(i), hex = ton(c[1]);
            if (cset[bout] === i) o.arc(d.x, d.y, ROUE.dot + 2, ROUE.dot + 6, 0, 360, C.texte);
            o.circle(d.x, d.y, ROUE.dot, hex);
            zones.push({ x: d.x - 21, y: d.y - 21, w: 42, h: 42, r: 21.5, a: { t: 'pastille', v: i } });
        });
        if (cset.mode === 'solid') {
            const nom = couleurs.WHEEL[cset.from][0], hex = ton(couleurs.WHEEL[cset.from][1]);
            o.circle(ROUE.x, ROUE.y, 100, hex);
            texte(o, nom, ROUE.x, ROUE.y + 9, 27, clair(hex) ? C.encre : C.texte, { align: 'center', gras: true, max: 180 });
        } else {
            // Dans le meme sens que l'arc : le haut en haut.
            [['to', 'Haut', ROUE.y - 58], ['from', 'Bas', ROUE.y + 58]].forEach(([id, nom, y]) => {
                const hex = ton(couleurs.WHEEL[cset[id]][1]);
                if (e.bout === id) o.arc(ROUE.x, y, 52, 57, 0, 360, C.texte);
                o.circle(ROUE.x, y, 48, hex);
                texte(o, nom, ROUE.x, y + 8, 23, clair(hex) ? C.encre : C.texte, { align: 'center', gras: true, max: 84 });
                zones.push({ x: ROUE.x - 52, y: y - 52, w: 104, h: 104, r: 52, a: { t: 'bout', v: id } });
            });
        }
    }

    if (cset.mode !== 'preset' && !e.pochetteAuto) {
        // Mes couleurs : 3 cases dans les coins de la roulette, et + pour enregistrer.
        COINS.forEach(([x, y], i) => {
            const f = (e.favoris || [])[i];
            if (f) {
                o.circle(x, y, 24, ton(couleurs.WHEEL[f.mode === 'fade' ? f.to : f.from][1]));
                if (f.mode === 'fade') o.circle(x, y, 13, ton(couleurs.WHEEL[f.from][1]));
            } else {
                o.circle(x, y, 24, C.surface);
                texte(o, String(i + 1), x, y + 8, 21, C.doux, { align: 'center', max: 30 });
            }
            if (e.memo) o.arc(x, y, 20, 24, 0, 360, C.ambre);
            zones.push({ x: x - 24, y: y - 24, w: 48, h: 48, r: 24, a: { t: 'favori', v: i } });
        });
        o.circle(676, 136, 24, e.memo ? C.ambre : C.surface2);
        texte(o, '+', 676, 147, 32, e.memo ? C.encre : C.texte, { align: 'center', gras: true, max: 30 });
        zones.push({ x: 652, y: 112, w: 48, h: 48, r: 24, a: { t: 'memo' } });
    }
    apercu(o, cset, { x: 724, y: 46, w: 816, h: 396 });
    const auto = String(e.source).indexOf('mode conduite') === 0 ? ' (' + e.source + ')' : '';
    texte(o, couleurs.themeName(cset) + auto, 1132, 82, 22, C.doux, { align: 'center', max: 420 });
    // Doux ou Flash : la meme couleur, plus ou moins forte.
    o.rrect(982, 372, 300, 58, 29, C.surface);
    [['doux', 'Doux'], ['flash', 'Flash']].forEach(([id, nom], i) => {
        const r = { x: 986 + i * 147, y: 376, w: 145, h: 50 }, choisi = cset.style === id;
        bouton(o, zones, r, { t: 'style', v: id }, choisi ? C.rose : C.surface);
        texte(o, nom, r.x + r.w / 2, r.y + 33, 22, choisi ? C.encre : C.texte, { align: 'center', gras: choisi, max: 130 });
    });
    if (e.verrou) { voile(o, 232, 46, 480, 460, true); voile(o, 976, 366, 312, 70, false); }
}

/* ---------- page Gauche : fond et element, chacun de son cote ---------- */
// Operations du compteur (1920x720) ramenees a l'echelle de l'apercu.
function reduites(ops, s, ox, oy) {
    const X = v => ox + v * s, Y = v => oy + v * s;
    return ops.map(p => {
        const q = Object.assign({}, p);
        if (p.pts) q.pts = p.pts.map(a => [X(a[0]), Y(a[1])]);
        if (p.x !== undefined) { q.x = X(p.x); q.y = Y(p.y); }
        if (p.x1 !== undefined) { q.x1 = X(p.x1); q.y1 = Y(p.y1); q.x2 = X(p.x2); q.y2 = Y(p.y2); }
        for (const k of ['w', 'h', 'r', 'r0', 'r1', 'size', 'lw']) if (p[k] !== undefined) q[k] = p[k] * s;
        if (q.k === 'text') q.mw = Math.ceil(draw.largeur(q.s, q.size, q.font === 'bold'));
        return q;
    });
}
const TEXTES_GAUCHE = {
    rien: ['Rien par-dessus', 'Le compteur d\'origine seul.'], route: ['Route', 'Les lignes vues par ta caméra.'],
    trajet: ['Trajet', 'Durée, distance et moyenne.'], souplesse: ['Souplesse', 'Pleine quand tu conduis en douceur.'],
    horloge: ['Horloge', 'Trotteuse à ta couleur.'], couple: ['Couple', 'La force du moteur, en direct.']
};
function pageGauche(o, zones, e) {
    const vue = e.gaucheVue || 'rien', fondChoisi = e.gaucheFond || 'non', cset = e.cset;
    texte(o, 'Fond', 240, 72, 20, C.doux, { max: 200 });
    gauche.FONDS.forEach(([id, nom], i) => {
        const r = { x: 240 + i * 156, y: 84, w: 148, h: 58 }, choisi = fondChoisi === id;
        bouton(o, zones, r, { t: 'gauche', cle: 'gaucheFond', v: id }, choisi ? C.rose : C.surface);
        texte(o, nom, r.x + 74, r.y + 37, 20, choisi ? C.encre : C.texte, { align: 'center', gras: choisi, max: 136 });
    });
    texte(o, 'Par-dessus', 240, 176, 20, C.doux, { max: 300 });
    gauche.VUES.forEach(([id, nom], i) => {
        const r = { x: 240 + (i % 2) * 235, y: 188 + Math.floor(i / 2) * 108, w: 225, h: 98 }, choisi = vue === id;
        bouton(o, zones, r, { t: 'gauche', cle: 'gaucheVue', v: id }, choisi ? C.rose : C.surface, 20);
        texte(o, nom, r.x + 112, r.y + 58, 25, choisi ? C.encre : C.texte, { align: 'center', gras: choisi, max: 200 });
    });
    // Apercu : la moitie gauche du compteur, valeurs d'exemple.
    o.rrect(724, 46, 816, 396, 24, C.verre);
    const s = 0.6, ox = 700, oy = 28, lut = couleurs.makeLUT(couleurs.stopsFor(cset));
    const Z = gauche.zone(cset), P = Z.plage;
    const teintes = fondChoisi === 'couleur' ? lut : fondChoisi === 'pochette' && e.duo ? couleurs.makeLUT(couleurs.stopsFor(couleurs.normalize({ mode: 'duo', duo: e.duo }))) : null;
    for (let e4 = 86; e4 < 378; e4++) {                 // lignes entieres de l'ecran : pas de rayures
        const y = (e4 - oy) / s;
        const xs = [];
        P.forEach((a, i) => { const b = P[(i + 1) % P.length], m = y + 0.5 / s; if ((a[1] > m) !== (b[1] > m)) xs.push(a[0] + (b[0] - a[0]) * (m - a[1]) / (b[1] - a[1])); });
        xs.sort((a, b) => a - b);
        const k = Math.max(0, Math.min(1, (Z.bas - y) / 140));
        for (let i = 0; i + 1 < xs.length; i += 2) {
            const c = teintes ? melange([38, 40, 46], teintes[Math.round(150 + 100 * k)].map(v => v * 0.5), k) : '#26282e';
            o.rect(ox + xs[i] * s, e4, (xs[i + 1] - xs[i]) * s, 1, c);
        }
    }
    const arc = bande.geometrie(couleurs.normalize(Object.assign({}, cset, { offsetX: 0, offsetY: 0, scale: 1 }))).arcs[0];
    for (let i = 1; i < arc.pts.length; i++) {
        const a = arc.pts[i - 1], b = arc.pts[i];
        o.line(ox + a[0] * s, oy + a[1] * s, ox + b[0] * s, oy + b[1] * s, 9, couleurs.lutHex(lut, (a[2] + b[2]) / 2));
    }
    // La vitesse d'origine, a trois chiffres : on voit que rien ne la touche.
    o.rect(ox + Z.vitesse.x0 * s, oy + 411 * s, (Z.vitesse.x1 - Z.vitesse.x0) * s, 2, C.texte);
    texte(o, '120', ox + Z.vitesse.droite * s, oy + 396 * s, 52, C.texte, { align: 'right', gras: true });
    texte(o, 'km/h', ox + Z.vitesse.unite * s, oy + 392 * s, 18, C.texte);
    if (vue !== 'rien') reduites(gauche.vueOps(Object.assign({ langue }, gauche.EXEMPLES[vue]), cset), s, ox, oy).forEach(p => o.list.push(p));
    const [titre, detail] = TEXTES_GAUCHE[vue];
    texte(o, titre, 1180, 170, 30, C.texte, { gras: true, max: 340 });
    texte(o, detail, 1180, 204, 20, C.doux, { max: 350 });
    texte(o, 'S\'efface dès que la voiture', 1180, 262, 19, C.doux, { max: 350 });
    texte(o, 'affiche son aide à la voie.', 1180, 288, 19, C.doux, { max: 350 });
    texte(o, 'Valeurs d\'exemple', 1180, 410, 18, C.ambre, { max: 340 });
    if (e.verrou) voile(o, 232, 46, 480, 460, true);
}

/* ---------- page Reglages ---------- */
function pageReglages(o, zones, e) {
    PARAMS.forEach((p, i) => {
        const y = 46 + i * 77;
        o.rrect(240, y, 460, 68, 18, C.surface);
        texte(o, p.nom, 258, y + 28, 19, C.doux, { max: 220 });
        const v = valeurParam(p, e.cset);
        texte(o, v + p.unite, 258, y + 58, 27, C.texte, { gras: true, max: 200 });
        [[-1, '–', 528], [1, '+', 614]].forEach(([dir, signe, x]) => {
            const r = { x, y: y + 6, w: 76, h: 56 };
            bouton(o, zones, r, { t: 'pas', cle: p.cle, dir }, C.surface2, 16);
            texte(o, signe, x + 38, y + 46, 36, C.texte, { align: 'center', gras: true, max: 40 });
        });
    });
    apercu(o, e.cset, { x: 724, y: 46, w: 816, h: 316 });
    BASCULES.forEach((b, i) => {
        const r = { x: 724 + i * 206, y: 372, w: 198, h: 72 }, on = !!e.bascules[b.cle];
        bouton(o, zones, r, { t: 'bascule', cle: b.cle }, on ? C.rose : C.surface, 20);
        texte(o, b.nom, r.x + 99, r.y + 30, 19, on ? C.encre : C.texte, { align: 'center', max: 186 });
        texte(o, on ? 'Oui' : 'Non', r.x + 99, r.y + 58, 21, on ? C.encre : C.doux, { align: 'center', gras: true, max: 186 });
    });
    if (e.verrou) { voile(o, 232, 46, 480, 460, true); voile(o, 724, 372, 816, 72, false); }
}

/* ---------- choix du compteur (premier lancement, puis Reglages) ---------- */
function pageCadran(o, zones, e) {
    texte(o, 'Quel compteur as-tu ?', 240, 84, 34, C.texte, { gras: true, max: 700 });
    texte(o, 'Regarde le dernier chiffre, tout en haut de l\'arc de gauche.', 240, 118, 21, C.doux, { max: 900 });
    const l = { x: 240, y: 454, w: 230, h: 52 };
    bouton(o, zones, l, { t: 'langue' }, C.surface2);
    texte(o, langue === 'en' ? 'Français' : 'English', l.x + l.w / 2, l.y + 33, 21, C.texte, { align: 'center', max: 210 });
    [['m330', '330', '8', 'Style M ou Alpina'], ['std260', '260', '7', 'F40 de série, à vérifier']].forEach(([id, gauche, droite, nom], i) => {
        const r = { x: 240 + i * 656, y: 140, w: 644, h: 300 }, choisi = e.cadran === id;
        bouton(o, zones, r, { t: 'cadran', v: id }, choisi ? C.rose : C.surface, 24);
        const cs = couleurs.normalize(Object.assign({}, e.cset, { cadran: id, offsetX: 0, offsetY: 0, scale: 1 }));
        apercu(o, cs, { x: r.x + 14, y: r.y + 14, w: r.w - 28, h: 206 }, [gauche, droite]);
        texte(o, 'Jusqu\'à ' + gauche, r.x + 24, r.y + 264, 28, choisi ? C.encre : C.texte, { gras: true, max: 240 });
        texte(o, nom, r.x + r.w - 24, r.y + 264, 21, choisi ? C.encre : C.doux, { align: 'right', max: 340 });
    });
}

/* ---------- page Diagnostic : [libelle, valeur, alerte] ---------- */
function pageDiag(o, e) {
    const lignes = e.diag || [];
    lignes.slice(0, 22).forEach(([nom, valeur, alerte], i) => {
        const col = i < 11 ? 0 : 1, y = 76 + (i % 11) * 37;
        const x = col ? 900 : 240;
        texte(o, nom, x, y, 19, C.doux, { max: 170 });
        texte(o, valeurDiag(valeur, langue), x + 176, y, 20, alerte ? C.rouge : C.texte, { max: 460 });
    });
    texte(o, 'Une photo de cet écran suffit. Aucun VIN, rien n\'est envoyé.', 240, 496, 19, C.doux, { max: 700 });
}

function composer(e) {
    langue = e.langue === 'en' ? 'en' : 'fr';
    const o = draw.ops(), zones = [];
    o.rect(0, 0, W, H, C.fond);
    if (e.page === 'cadran') pageCadran(o, zones, e);
    else if (e.page === 'reglages') pageReglages(o, zones, e);
    else if (e.page === 'gauche') pageGauche(o, zones, e);
    else if (e.page === 'diag') pageDiag(o, e);
    else pageCouleurs(o, zones, e);
    if (e.page === 'reglages' && !e.verrou) {
        const r = { x: 724, y: 454, w: 230, h: 52 };
        bouton(o, zones, r, { t: 'page', v: 'cadran' }, C.surface2);
        texte(o, 'Compteur : ' + (e.cset.cadran === 'std260' ? '260' : '330'), r.x + r.w / 2, r.y + 33, 20, C.texte, { align: 'center', max: 214 });
        const q = { x: 966, y: 454, w: 160, h: 52 };
        bouton(o, zones, q, { t: 'recentrer' }, C.surface2);
        texte(o, 'Recentrer', q.x + q.w / 2, q.y + 33, 20, C.texte, { align: 'center', max: 144 });
        barreEtat(o, e, 414);
    } else if (e.page !== 'diag') barreEtat(o, e, 0);
    rail(o, zones, e);
    retourOrigine(o, zones, e);
    // Anneau du controleur iDrive (Suivant).
    const cibles = focusables(zones, e.page);
    if (e.focus !== null && e.focus !== undefined && cibles[e.focus]) {
        const z = cibles[e.focus];
        if (z.r) o.arc(z.x + z.w / 2, z.y + z.h / 2, z.r - 1, z.r + 3, 0, 360, C.ambre);
        else {
            const fx = Math.max(SURE.x0 + 2, z.x - 3), fy = Math.max(SURE.y0 + 2, z.y - 3);
            o.srrect(fx, fy, Math.min(SURE.x1 - 2, z.x + z.w + 3) - fx,
                Math.min(SURE.y1 - 2, z.y + z.h + 3) - fy, 14, 3, C.ambre);
        }
    }
    return { ops: o.list, zones };
}
// Ordre du controleur : contenu de la page, puis les autres pages.
function focusables(zones, page) {
    const contenu = zones.filter(z => z.a.t !== 'page' && z.a.t !== 'origine' && z.a.t !== 'bascule' && z.a.t !== 'favori' && z.a.t !== 'memo' && z.a.t !== 'style' && !(z.a.t === 'pas' && z.a.dir < 0));
    return contenu.concat(zones.filter(z => z.a.t === 'page' && z.a.v !== page));
}
function toucher(zones, x, y) {
    const z = zones.find(q => q.r ? Math.hypot(x - q.x - q.w / 2, y - q.y - q.h / 2) <= q.r
        : x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
    return z ? z.a : null;
}

module.exports = { W, H, SURE, C, PARAMS, BASCULES, valeurParam, composer, focusables, toucher };
