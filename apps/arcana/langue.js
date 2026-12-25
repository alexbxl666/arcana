// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * langue.js - textes anglais. Le francais est la langue source : un texte
 * sans traduction reste en francais, il ne disparait jamais. Les titres de
 * musique ne passent pas ici.
 */
const MOTS = {
    // menu
    'Couleurs': 'Colours', 'Réglages': 'Settings', 'Diagnostic': 'Diagnostics', 'Bande active': 'Band on', 'Compteur d\'origine': 'Stock cluster',
    'Compteur': 'Stock', 'd\'origine': 'cluster', 'Remettre': 'Colours', 'les couleurs': 'back on', 'À régler': 'To set up',
    'La bande suit les couleurs de la pochette.': 'The band follows the cover\'s colours.', 'Couleurs de la chanson en cours': 'Colours of this song',
    'Pochette sans couleur vive': 'No bright colour in this cover', 'Pas encore de pochette': 'No cover yet', 'Elles changent avec la musique.': 'They change with the music.',
    'Ta couleur habituelle reste affichée.': 'Your usual colour stays on.',
    'Doux': 'Soft', 'Flash': 'Vivid', 'Flash : couleurs vives et fortes.': 'Vivid: bright, strong colours.', 'Doux : couleurs plus calmes.': 'Soft: calmer colours.',
    'Une couleur': 'One colour', 'Dégradé': 'Fade', 'Presets': 'Presets', 'Bas': 'Low', 'Haut': 'High', 'point mort': 'neutral',
    'Épaisseur': 'Thickness', 'Halo': 'Glow', 'Intensité': 'Intensity', 'Calage horizontal': 'Move left or right', 'Calage vertical': 'Move up or down', 'Échelle': 'Size',
    'Menu droit (BC)': 'Right page (BC)', 'Palette (BC 2 s)': 'Preset (BC 2 s)', 'Selon conduite': 'By drive mode', 'Douce la nuit': 'Softer at night',
    'Oui': 'Yes', 'Non': 'No', 'Recentrer': 'Re-centre', 'En pause': 'Paused', 'Les réglages reviennent à l\'arrêt.': 'Settings come back when you stop.',
    'Un appui sur une couleur l\'applique aussitôt.': 'Touch a colour to apply it at once.', 'S\'applique aussitôt.': 'Applied at once.',
    'Quel compteur as-tu ?': 'Which cluster do you have?', 'Regarde le dernier chiffre, tout en haut de l\'arc de gauche.': 'Look at the last number, at the top of the left-hand arc.',
    'Style M ou Alpina': 'M or Alpina style', 'F40 de série, à vérifier': 'Stock F40, experimental', 'Touche ton compteur.': 'Touch your cluster.',
    'Une photo de cet écran suffit. Aucun VIN, rien n\'est envoyé.': 'A photo of this screen is enough. No VIN, nothing is sent.',
    'Gauche': 'Left side', 'Fond': 'Background', 'Par-dessus': 'On top', 'Sans': 'None', 'Ma couleur': 'My colour', 'Rien': 'Nothing', 'Route': 'Road', 'Trajet': 'Trip',
    'Souplesse': 'Smoothness', 'Horloge': 'Clock', 'Couple': 'Torque', 'Rien par-dessus': 'Nothing on top', 'Le compteur d\'origine seul.': 'Just the stock cluster.',
    'Les lignes vues par ta caméra.': 'The lines your camera sees.', 'Durée, distance et moyenne.': 'Time, distance and average.', 'Pleine quand tu conduis en douceur.': 'Full when you drive gently.',
    'Trotteuse à ta couleur.': 'Second hand in your colour.', 'La force du moteur, en direct.': 'The engine\'s pull, live.', 'S\'efface dès que la voiture': 'Hides as soon as the car',
    'affiche son aide à la voie.': 'shows its lane assist.', 'Valeurs d\'exemple': 'Example values', 'lignes en attente': 'waiting for lines', 'distance': 'distance', 'moyenne': 'average', 'souplesse': 'smoothness',
    // messages
    'Couleurs remises.': 'Colours back on.', 'Touche une case pour enregistrer cette couleur.': 'Touch a slot to save this colour.',
    'Case vide : touche + puis cette case.': 'Empty slot: touch + then this slot.',
    'BC : palette bloquée en roulant.': 'BC: presets are locked while driving.', 'Réglages bloqués en roulant.': 'Settings are locked while driving.',
    'Compteur indisponible : affichage d\'origine.': 'Cluster not available: stock display.', 'Bande recentrée.': 'Band re-centred.', 'Compteur d\'origine.': 'Stock cluster.',
    // couleurs
    'Rouge': 'Red', 'Corail': 'Coral', 'Orange': 'Orange', 'Ambre': 'Amber', 'Jaune': 'Yellow', 'Citron': 'Lemon', 'Anis': 'Lime', 'Vert': 'Green', 'Émeraude': 'Emerald',
    'Menthe': 'Mint', 'Turquoise': 'Turquoise', 'Cyan': 'Cyan', 'Ciel': 'Sky', 'Azur': 'Azure', 'Bleu': 'Blue', 'Nuit': 'Night', 'Indigo': 'Indigo', 'Violet': 'Violet',
    'Pourpre': 'Purple', 'Magenta': 'Magenta', 'Fuchsia': 'Fuchsia', 'Rose': 'Pink', 'Framboise': 'Raspberry', 'Blanc chaud': 'Warm white',
    // pages du compteur
    'Huile / boost': 'Oil / boost', 'Pneus': 'Tyres', 'G-force': 'G-force', 'Mode conduite': 'Drive mode', 'Palette': 'Preset',
    'HUILE': 'OIL', 'EAU': 'COOLANT', 'EXTÉRIEUR': 'OUTSIDE', 'BOOST': 'BOOST', 'Aucun titre': 'No song', 'Titre en cours': 'Now playing', 'Aucune mesure reçue': 'No reading yet',
    'signal accélération en attente': 'waiting for the car', 'boost en attente du signal': 'waiting for the car', 'Aucune pression reçue': 'No pressure yet',
    'signal TPMS en attente': 'waiting for the car', 'le voyant BMW veille toujours': 'the stock warning still works', 'mode en attente du signal': 'waiting for the car',
    'suivante : bouton BC 2 s, garé': 'next: hold BC 2 s, parked',
    // diagnostic
    'Rendu': 'Drawing', 'Calque': 'Layers', 'Mémoire image': 'Image memory', 'Envois': 'Sent', 'Dernière erreur': 'Last error', 'Masquages': 'Hidden', 'Feux caméra': 'Traffic lights',
    'Cible': 'Target', 'Vitesse': 'Speed', 'Régime': 'Revs', 'Températures': 'Temperatures', 'Média': 'Media',
    'Mode / jour': 'Mode / day', 'Bouton BC': 'BC button', 'Pochette': 'Cover', 'Signaux refusés': 'Refused signals'
};
const MODELES = [
    [/^Compteur : (\d+)$/, (m, a) => 'Cluster: ' + a], [/^Jusqu'à (\d+)$/, (m, a) => 'Up to ' + a],
    [/^Compteur (\d+) choisi\..*$/, (m, a) => 'Cluster ' + a + ' chosen. Check that the band follows the arcs.'],
    [/^Enregistré dans la case (\d)\.$/, (m, a) => 'Saved in slot ' + a + '.'],
    [/^Appliqué : (.+?)\.( Palette selon conduite coupée\.)?$/, (m, a, b) => 'Applied: ' + traduire(a, 'en') + '.' + (b ? ' Drive mode presets off.' : '')],
    [/^(Bloqué|Verrouillé) : en roulant \((\d+) km\/h\).*$/, (m, a, b) => 'Locked: driving (' + b + ' km/h). Stop to change colours.'],
    [/^(Bloqué|Verrouillé) : vitesse inconnue.*$/, () => 'Locked: speed unknown.'],
    [/^(Fond|Élément) : (.+)\.$/, (m, a, b) => (a === 'Fond' ? 'Background: ' : 'On top: ') + nom(b) + '.'],
    [/^(.+) : (activé|désactivé)\.$/, (m, a, b) => nom(a) + ': ' + (b === 'activé' ? 'on' : 'off') + '.'],
    [/^(.+) : (-?\d+ (?:px|%))$/, (m, a, b) => nom(a) + ': ' + b],
    [/^Palette (.+)$/, (m, a) => 'Preset ' + nom(a)],
    [/^(.+) > (.+)$/, (m, a, b) => nom(a) + ' > ' + nom(b)],
    [/^(.+) \(mode conduite (.+)\)$/, (m, a, b) => nom(a) + ' (drive mode ' + b + ')']
];
// Valeurs du Diagnostic : mot a mot.
const VALEURS = [['en attente', 'waiting'], ['aucune', 'none'], ['aucun', 'none'], ['calques', 'layers'], ['affiché', 'shown'], ['caché', 'hidden'], ['connexion', 'connection'],
    ['PAS PRÊT', 'NOT READY'], ['prêt', 'ready'], ['dernier', 'last'], ['âge', 'age'], ['jamais', 'never'], ['tr/min', 'rpm'], ['appuis', 'presses'], ['nuit', 'night'], ['jour', 'day'],
    ['manuel', 'manual'], ['service présent, aucun feu vu', 'service there, no light seen'], ['service absent', 'no such service'], ['suites', 'pairs'], ['lignes', 'lines'], ['perdues', 'lost'], ['aide', 'assist'], ['affichée', 'shown'], ['cachée', 'hidden'], ['Pochette', 'Cover'], ['pochette', 'cover'], ['page Musique', 'page Music'], ['page Huile / boost', 'page Oil / boost'], ['page Températures', 'page Temperatures'], ['page Pneus', 'page Tyres'], ['page Mode conduite', 'page Drive mode'], ['page Aucune', 'page None'], ['mode conduite', 'drive mode'], ['temps OK', 'time OK'], ['sans temps', 'no time'], ['pour ce titre', 'for this song'], ['OUI, écran', 'YES, screen'], ['OUI', 'YES'], ['trop grosse', 'too large'], ['illisible', 'unreadable'], ['Kio', 'KiB']];
const aPart = m => new RegExp('(^|[^A-Za-zÀ-ÿ])' + m.replace(/\//g, '\\/') + '(?![A-Za-zÀ-ÿ])', 'g');
const REGLES = VALEURS.map(([a, b]) => [aPart(a), '$1' + b]);
const nom = s => (Object.prototype.hasOwnProperty.call(MOTS, s) ? MOTS[s] : s);

function traduire(s, langue) {
    s = String(s);
    if (langue !== 'en') return s;
    if (Object.prototype.hasOwnProperty.call(MOTS, s)) return MOTS[s];
    for (const [r, f] of MODELES) if (r.test(s)) return s.replace(r, f);
    return s;
}
function valeurDiag(s, langue) { return langue === 'en' ? REGLES.reduce((t, [r, b]) => t.replace(r, b), String(s)) : String(s); }
module.exports = { traduire, valeurDiag, MOTS };
