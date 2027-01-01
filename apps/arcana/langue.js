// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * langue.js - la langue de l'affichage. Elle suit celle de la voiture (0.21.0), ou un
 * choix fait a la main. Le francais est la langue source, l'anglais est ici, sept autres
 * sont dans langues.js. Un texte sans traduction s'affiche en anglais, a defaut en
 * francais : il ne disparait jamais. Les titres de musique ne passent pas ici.
 */
const autres = require('./langues');
const LANGUES = [['fr', 'Français'], ['en', 'English'], ['de', 'Deutsch'], ['es', 'Español'], ['it', 'Italiano'], ['pt', 'Português'], ['nl', 'Nederlands'], ['pl', 'Polski'], ['ru', 'Русский']];
/* Noms que la voiture donne a sa langue (HMIContext.currentDisplayLanguage) : FRANZOESISCH,
 * DEUTSCH, SPANISCH__US... Une langue que nous n'avons pas : l'anglais. Un nombre ou rien :
 * null, on garde la derniere langue connue. */
const VOITURE = [[/^FRANZ/, 'fr'], [/^DEUTSCH/, 'de'], [/^SPAN/, 'es'], [/^ITALIEN/, 'it'], [/^PORTUG/, 'pt'], [/^(NIEDERL|FLAEM)/, 'nl'], [/^POLN/, 'pl'], [/^RUSS/, 'ru'], [/^[A-Z][A-Z_]{3,}$/, 'en']];
function deVoiture(v) {
    const x = v && typeof v === 'object' ? (v.name !== undefined ? v.name : v.value !== undefined ? v.value : v.currentDisplayLanguage) : v, s = String(x === undefined || x === null ? '' : x).toUpperCase();
    if (/UNGUELTIG|UNBEFUELLT|INVALID|UNFILLED|UNKNOWN|UNDEFINED/.test(s)) return null;
    const l = VOITURE.find(q => q[0].test(s));
    return l ? l[1] : null;
}
const connue = code => LANGUES.some(l => l[0] === code);
const nomLangue = code => (LANGUES.find(l => l[0] === code) || LANGUES[1])[1];

const MOTS = {
    // menu
    'Modes': 'Modes', 'Langue (auto)': 'Language (auto)', 'Unités': 'Units', 'Unités (auto)': 'Units (auto)', 'Ça marche ?': 'Does it work?', 'Dis-le': 'Tell us', 'Style': 'Style', 'Oui': 'On', 'À choisir': 'To choose', 'Fond à gauche': 'Left background',
    'Ça marche dans ta voiture ?': 'Does it work in your car?', 'Scanne ce code avec ton téléphone.': 'Scan this code with your phone.',
    'Un formulaire GitHub s\'ouvre, version et compteur déjà remplis. Dis ce qui marche et ce qui cloche.': 'A GitHub form opens with your version and cluster already filled in. Tell us what works and what does not.',
    'La voiture n\'envoie rien. Pas de VIN, et cache le nom de ta rue si tu ajoutes une photo.': 'The car sends nothing. No VIN please, and hide your street name if you add a photo.',
    'Couleurs': 'Colours', 'Couleur': 'Colour', 'Droite': 'Right', 'Origine': 'Stock', 'Bande': 'Band', 'Options': 'Options', 'Langue': 'Language', 'Remplacer': 'Replace', 'Touche le favori à remplacer.': 'Touch the favourite to replace.', 'Les deux': 'Both', 'Réglages': 'Settings', 'Diagnostic': 'Diagnostics', 'Couleurs de la chanson en cours': 'Colours of this song',
    'Pochette sans couleur vive': 'No bright colour in this cover', 'Pas encore de pochette': 'No cover yet',
    'Doux': 'Soft', 'Flash': 'Vivid',
    'Une couleur': 'One colour', 'Dégradé': 'Fade', 'Presets': 'Presets', 'Bas': 'Bottom', 'Haut': 'Top',
    'Épaisseur': 'Thickness', 'Halo': 'Glow', 'Intensité': 'Intensity', 'Gauche-droite': 'Left or right', 'Haut-bas': 'Up or down', 'Taille': 'Size',
    'Page de droite': 'Right page', 'Palette par BC (2 s)': 'Preset by BC (2 s)', 'Plus douce la nuit': 'Softer at night', 'Petites jauges': 'Small gauges', 'Chiffres': 'Numbers',
    'Essence et huile prennent tes couleurs.': 'Fuel and oil take your colours.', 'Les chiffres prennent tes couleurs. Vérifie qu\'ils tombent juste.': 'The numbers take your colours. Check that they line up.',
    'Réglage du compteur': 'Cluster setting', 'Relire': 'Read again', 'Compteur': 'Cluster', 'Lecture': 'Reading', 'Gardées': 'Kept', 'Module F150': 'Module F150', 'Ce qui change': 'What changes', 'il faut deux lectures': 'needs two readings', 'rien': 'nothing', 'Réglage 3000': 'Setting 3000', 'Réglage 3001': 'Setting 3001', 'Lecture seule : rien n\'est modifié. Aucun VIN demandé.': 'Read only: nothing is changed. No VIN asked for.', 'pas encore lu': 'not read yet', 'lecture…': 'reading…', 'à l\'arrêt seulement': 'only when parked', 'le compteur ne donne pas son réglage': 'the cluster does not give its setting',
    'Signaux radio': 'Radio signals', 'Station': 'Station', 'Message': 'Message', 'Octets tuner': 'Tuner bytes', 'Octets fiche': 'Detail bytes', 'Non lue': 'Unreadable', 'Tuner': 'Tuner', 'Source': 'Source', 'Écran BMW': 'BMW screen', 'aucune image reçue': 'no picture received', 'Image': 'Picture', 'reçue, nom non reconnu': 'received, name not recognised', 'Noms de signaux seulement, rien de personnel.': 'Signal names only, nothing personal.',
    'Conduite': 'Driving', 'Suit l\'aiguille': 'Follows needle', 'Clignotants': 'Turn signals', 'Passage de rapport': 'Shift light', 'Moteur froid': 'Cold engine', 'Couleurs par mode': 'Colours by mode', 'Comfort': 'Comfort', 'Sport': 'Sport', 'Eco Pro': 'Eco Pro', 'Non': 'Off', 'Mes couleurs': 'My colours',
    'La couleur s\'arrête à l\'aiguille.': 'The colour stops at the needle.', 'S\'efface pour BMW': 'Makes way for BMW', 'ARCANA disparaît pendant un appel, une alerte ou une porte ouverte.': 'ARCANA disappears during a call, an alert or an open door.',
    'Appel : ARCANA s\'efface.': 'Call: ARCANA steps aside.', 'Porte ouverte : ARCANA s\'efface.': 'Door open: ARCANA steps aside.', 'Alerte BMW : ARCANA s\'efface.': 'BMW alert: ARCANA steps aside.',
    'Lumière liquide': 'Liquid light', 'La couleur bouge quand tu accélères, freines et tournes.': 'The colour moves as you accelerate, brake and turn.',
    'Orange du côté où tu tournes. Essaie !': 'Amber on the side you turn. Try it!',
    'Les deux arcs deviennent rouges à ce régime.': 'Both arcs turn red at this engine speed.', 'Arc de droite bleu tant que l\'huile est froide.': 'Right arc stays blue while the oil is cold.',
    'Avec cette couleur, le rouge du passage se voit peu.': 'With this colour, the red shift light is hard to see.', 'Avec cette couleur, le bleu du moteur froid se voit peu.': 'With this colour, the cold engine blue is hard to see.',
    'Un appui court sur BC change la page de droite.': 'A short press on BC changes the right page.', 'Garé, garde BC appuyé 2 s : palette suivante.': 'Parked, hold BC for 2 s: next preset.',
    'Recentrer': 'Re-centre', 'En pause': 'Paused', 'Les réglages reviennent à l\'arrêt.': 'Settings come back when you stop.',
    'Vitesse inconnue : rien ne change par prudence.': 'Speed unknown: nothing changes, to be safe.',
    'Quel compteur as-tu ?': 'Which cluster do you have?', 'Choisis le dernier nombre, tout en haut de chaque arc.': 'Pick the last number, at the very top of each arc.', 'C\'est le mien': 'That is mine', 'au bout': 'at the end', 'avant le bout': 'before the end',
    'Relevé sur des photos, à l\'essai. Vérifie à l\'arrêt.': 'Measured on photos, experimental. Check while parked.',
    'Une photo de cet écran suffit. Aucun VIN, rien n\'est envoyé.': 'A photo of this screen is enough. No VIN, nothing is sent.',
    'Gauche': 'Left', 'Sans fond': 'Plain', 'Ma couleur': 'My colour', 'Rien': 'Nothing', 'Vue live': 'Live view', 'Route': 'Road', 'Trajet': 'Trip',
    'Souplesse': 'Smoothness', 'Horloge': 'Clock', 'Couple': 'Torque', 'Musique': 'Music', 'Huile': 'Oil', 'Mode': 'Mode', 'aucune ligne en vue': 'waiting for lines', 'distance': 'distance', 'moyenne': 'average', 'souplesse': 'smoothness',
    // calage guide
    'Calage guidé': 'Guided alignment', 'Calage enregistré.': 'Alignment saved.', 'Calage remis comme avant.': 'Alignment put back.', 'C\'est le maximum de ce côté.': 'That is the limit on this side.', 'Annuler': 'Cancel', 'C\'est bon': 'It is right',
    'Les deux traits verts sont décalés :': 'Both green lines are shifted:', 'Regarde les côtés du compteur. Chaque trait vert doit couvrir la ligne blanche.': 'Look at the sides of the cluster. Each green line must cover the white line.', 'Vers la gauche': 'To the left', 'Vers la droite': 'To the right',
    'Les traits verts sont :': 'The green lines are:', 'Un trait à l\'intérieur de la ligne blanche : trop petit. À l\'extérieur : trop grand.': 'A line inside the white line: too small. Outside: too large.', 'Trop à l\'intérieur': 'Too far inside', 'Trop à l\'extérieur': 'Too far outside',
    'En haut, les traits verts sont :': 'At the top, the green lines are:', 'Regarde le haut du compteur. Chaque trait vert doit couvrir la ligne blanche.': 'Look at the top of the cluster. Each green line must cover the white line.', 'Trop haut': 'Too high', 'Trop bas': 'Too low',
    // centre
    'Centre': 'Centre', 'BMW d\'origine': 'Stock BMW', 'Carte seule': 'Map only', 'Carte + virages': 'Map + turns', 'Tel quel': 'Unchanged', 'Virage': 'Turn',
    'Il faut Maps on cluster, dans le Store.': 'Needs Maps on cluster, from the Store.',
    'Une autre appli garde la commande de la carte.': 'Another app is keeping control of the map.',
    'La voiture refuse l\'accès à la carte.': 'The car refuses access to the map.', 'L\'outil de la carte ne répond pas.': 'The map tool does not answer.',
    'ARCANA ne change rien tant que tu ne choisis pas.': 'ARCANA changes nothing until you choose.', 'Envoi à l\'outil de la carte…': 'Asking the map tool…',
    'La carte du téléphone est cachée.': 'The phone map is hidden.', 'La carte du téléphone, sans message.': 'The phone map, with no message.',
    'Les virages sont dessinés par l\'appli du téléphone.': 'The phone app draws its own turns.', 'Virages de l\'outil : pas avec Waze en CarPlay.': 'Turns from the map tool: not with Waze on CarPlay.',
    // messages
    'Couleurs par mode coupées.': 'Colours by drive mode are off.',
    'BC : palette bloquée en roulant.': 'BC: presets are locked while driving.', 'Réglages bloqués en roulant.': 'Settings are locked while driving.',
    'Compteur indisponible : affichage d\'origine.': 'Cluster not available: stock display.', 'Bande recentrée.': 'Band re-centred.', 'Compteur d\'origine.': 'Stock cluster.', 'Compteur choisi. Vérifie que la bande suit les arcs.': 'Cluster chosen. Check that the band follows the arcs.',
    // couleurs
    'Rouge': 'Red', 'Corail': 'Coral', 'Orange': 'Orange', 'Ambre': 'Amber', 'Jaune': 'Yellow', 'Citron': 'Lemon', 'Anis': 'Lime', 'Vert': 'Green', 'Émeraude': 'Emerald',
    'Menthe': 'Mint', 'Turquoise': 'Turquoise', 'Cyan': 'Cyan', 'Ciel': 'Sky', 'Azur': 'Azure', 'Bleu': 'Blue', 'Nuit': 'Night', 'Ambre BMW': 'BMW amber', 'Glacier': 'Glacier', 'Horizon': 'Horizon', 'Boréal': 'Boreal', 'Volt': 'Volt', 'Indigo': 'Indigo', 'Violet': 'Violet',
    'Pourpre': 'Purple', 'Magenta': 'Magenta', 'Fuchsia': 'Fuchsia', 'Rose': 'Pink', 'Framboise': 'Raspberry', 'Blanc chaud': 'Warm white',
    // pages du compteur
    'Huile / boost': 'Oil / boost', 'Pneus': 'Tyres', 'G-force': 'G-force', 'Mode conduite': 'Drive mode', 'Palette': 'Preset',
    'HUILE': 'OIL', 'EAU': 'COOLANT', 'EXTÉRIEUR': 'OUTSIDE', 'BOOST': 'BOOST', 'Aucun titre': 'No song', 'Titre en cours': 'Now playing', 'Aucune mesure reçue': 'No reading yet',
    'signal accélération en attente': 'waiting for the car', 'boost en attente du signal': 'waiting for the car', 'Aucune pression reçue': 'No pressure yet',
    'signal TPMS en attente': 'waiting for the car', 'le voyant BMW veille toujours': 'the stock warning still works', 'mode en attente du signal': 'waiting for the car',
    'suivante : bouton BC 2 s, garé': 'next: hold BC 2 s, parked',
    // diagnostic
    'Rendu': 'Drawing', 'Calque': 'Layers', 'Mémoire image': 'Image memory', 'Envois': 'Sent', 'Dernière erreur': 'Last error', 'Masquages': 'Hidden', 'Mémoire': 'Memory',
    'Cible': 'Target', 'Vitesse': 'Speed', 'Régime': 'Revs', 'Températures': 'Temperatures', 'Média': 'Media',
    'Mode / jour': 'Mode / day', 'Diagnostic, détails': 'Diagnostics, details', 'Détails': 'Details', 'Signaux': 'Signals', 'Aucun VIN, rien n\'est envoyé.': 'No VIN, nothing is sent.', 'Sécurité gel': 'Freeze safety', 'Voiture': 'Car',
    'reçu': 'received', 'en attente': 'waiting', 'trop ancien': 'too old', 'refusé': 'refused', 'absent': 'missing',
    'Extérieur': 'Outside', 'Boost': 'Boost', 'Appel': 'Call', 'Portes': 'Doors', 'Alertes BMW': 'BMW alerts', 'Jour ou nuit': 'Day or night', 'Langue, unités': 'Language, units', 'Heure': 'Time', 'Aide à la voie': 'Lane assist', 'Lignes, devant': 'Lines, ahead',
    'Tout va bien.': 'All is well.', 'Compteur d\'origine : ARCANA est coupée.': 'Stock cluster: ARCANA is off.', 'Voiture éteinte : ARCANA ne demande rien.': 'Car off: ARCANA asks nothing.', 'Le service qui dessine ne répond pas.': 'The drawing service does not answer.', 'Pas de vitesse : ARCANA reste cachée.': 'No speed: ARCANA stays hidden.', 'Affichée, mais sans la sécurité contre le gel.': 'Shown, but without the freeze safety.', 'Écran média': 'Media screen', 'Bouton BC': 'BC button', 'Pochette': 'Cover', 'Signaux refusés': 'Refused signals'
};
/* Textes a trou : $1 repris tel quel, ~1 traduit a son tour. */
const MODELES = [
    [/^Compteur (\d+)$/, 'compteur', 'Cluster: $1'], [/^Jusqu'à (\d+)$/, 'jusqua', 'Up to $1'],
    [/^Compteur (\d+) choisi\..*$/, 'choisi', 'Cluster $1 chosen. Check that the band follows the arcs.'],
    [/^Favori (\d)$/, 'favori', 'Favourite $1'], [/^Favori (\d) enregistré\.$/, 'enregistre', 'Favourite $1 saved.'],
    [/^Selon conduite : (.+)$/, 'mode', 'By drive mode: $1'],
    [/^Tout s'affiche\. Signaux refusés : (\d+)$/, 'refuses', 'Everything shows. Refused signals: $1'], [/^Rien n'est affiché : (.+)$/, 'rienVu', 'Nothing is shown: $1'],
    [/^Palette (.+)$/, 'palette', 'Preset ~1'],
    [/^(.+) > (.+)$/, 'fondu', '~1 > ~2']
];
// Valeurs du Diagnostic : mot a mot.
const VALEURS = [['non disponible', 'not available'], ['active', 'on'], ['allumée', 'on'], ['éteinte', 'off'], ['aucune question', 'no question asked'], ['état jamais reçu', 'state never received'], ['écran en veille', 'screen asleep'], ['état', 'state'], ['huile', 'oil'], ['eau', 'coolant'], ['fermées', 'closed'], ['ouvertes', 'open'], ['ignorée', 'ignored'], ['Mo sur', 'MB of'], ['ouverte', 'open'], ['illisible', 'unreadable'], ['sonne', 'ringing'], ['liste', 'list'], ['rythme OK', 'beat OK'], ['lampe', 'lamp'], ['compteur d\'origine demande', 'stock cluster asked'], ['voiture eteinte', 'car off'], ['appel entrant', 'incoming call'], ['porte ouverte', 'door open'], ['alerte BMW', 'BMW alert'], ['vitesse inconnue ou perimee', 'speed unknown or too old'], ['en préparation', 'getting ready'], ['en attente', 'waiting'], ['aucune', 'none'], ['aucun', 'none'], ['calques', 'layers'], ['affiché', 'shown'], ['caché', 'hidden'], ['connexion', 'connection'],
    ['PAS PRÊT', 'NOT READY'], ['prêt', 'ready'], ['dernier', 'last'], ['âge', 'age'], ['jamais', 'never'], ['tr/min', 'rpm'], ['appuis', 'presses'], ['nuit', 'night'], ['jour', 'day'],
    ['manuel', 'manual'], ['lignes', 'lines'], ['devant', 'ahead'], ['personne', 'nobody'], ['perdue', 'lost'], ['tel quel', 'unchanged'], ['outil', 'tool'], ['absent', 'missing'], ['arrêté', 'stopped'], ['muet', 'silent'], ['ligne occupée', 'line busy'], ['accès refusé', 'access refused'], ['carte seule', 'map only'], ['carte et virages', 'map and turns'], ['virages appli', 'app turns'], ['non', 'no'], ['perdues', 'lost'], ['aide', 'assist'], ['affichée', 'shown'], ['cachée', 'hidden'], ['Pochette', 'Cover'], ['pochette', 'cover'], ['page Musique', 'page Music'], ['page Huile / boost', 'page Oil / boost'], ['page Températures', 'page Temperatures'], ['page Pneus', 'page Tyres'], ['page Mode conduite', 'page Drive mode'], ['page Aucune', 'page None'], ['mode conduite', 'drive mode'], ['temps OK', 'time OK'], ['sans temps', 'no time'], ['pour ce titre', 'for this song'], ['OUI, écran', 'YES, screen'], ['OUI', 'YES'], ['gauche', 'left'], ['droite', 'right'], ['les deux', 'both'], ['éteints', 'off'], ['masquée', 'hidden'], ['AV', 'front'], ['AR', 'rear'], ['lignes GD', 'lines LR'], ['lignes G-', 'lines L-'], ['lignes -D', 'lines -R'], ['voiture', 'car'], ['choisi', 'chosen'], ['trop grosse', 'too large'], ['Kio', 'KiB']];
const aPart = m => new RegExp('(^|[^A-Za-zÀ-ÿ])' + m.replace(/\//g, '\\/') + '(?![A-Za-zÀ-ÿ])', 'g');
// Les phrases d'abord, les mots ensuite.
const REGLES = VALEURS.sort((x, y) => y[0].length - x[0].length).map(([a, b]) => [aPart(a), '$1' + b]);
const a = (t, k) => Object.prototype.hasOwnProperty.call(t, k);

function traduire(s, langue) {
    s = String(s);
    if (!langue || langue === 'fr') return s;
    const mots = langue === 'en' ? MOTS : autres.MOTS[langue];
    if (mots && a(mots, s)) return mots[s];
    for (const [motif, cle, anglais] of MODELES) {
        const m = motif.exec(s);
        if (!m) continue;
        const trou = langue === 'en' ? anglais : (autres.MODELES[langue] || {})[cle];
        if (trou) return trou.replace(/([$~])(\d)/g, (tout, signe, i) => (signe === '~' ? traduire(m[i], langue) : m[i]));
    }
    return langue === 'en' ? s : traduire(s, 'en');
}
/* Diagnostic : en francais, sinon en anglais pour tous. Une photo se lit alors partout. */
const langueDiag = langue => (!langue || langue === 'fr' ? 'fr' : 'en');
function valeurDiag(s, langue) { return langueDiag(langue) === 'en' ? REGLES.reduce((t, [r, b]) => t.replace(r, b), String(s)) : String(s); }

/* La page de reglages du kit : memes mots que le menu, dans la langue du moment. */
const REGLAGES = { show: 'Bande', cadran: 'Compteur', langue: 'Langue', unites: 'Unités', colourMode: 'Couleur', colourFrom: 'Bas', colourTo: 'Haut', colourPalette: 'Presets', colourThickness: 'Épaisseur', colourHalo: 'Halo',
    colourStyle: 'Style', colourIntensity: 'Intensité', colourOffsetX: 'Gauche-droite', colourOffsetY: 'Haut-bas', colourScale: 'Taille', bcCycle: 'Palette par BC (2 s)', bcPages: 'Page de droite', driveModeAuto: 'Couleurs par mode',
    modeComfort: 'Comfort', modeSport: 'Sport', modeEco: 'Eco Pro', bandeVivante: 'Suit l\'aiguille', lumiereLiquide: 'Lumière liquide', efface: 'S\'efface pour BMW', clignotants: 'Clignotants', passage: 'Passage de rapport', moteurFroid: 'Moteur froid', nightDim: 'Plus douce la nuit', petitesJauges: 'Petites jauges', chiffresCouleur: 'Chiffres',
    coverAuto: 'Pochette', gaucheFond: 'Fond à gauche', gaucheVue: 'Gauche', centre: 'Centre' };
const VALEURS_REGLAGES = { on: 'Oui', off: 'Non', a_choisir: 'À choisir', solid: 'Une couleur', fade: 'Dégradé', preset: 'Presets', doux: 'Doux', flash: 'Flash', non: 'Sans fond', pochette: 'Pochette', couleur: 'Ma couleur', rien: 'Rien', live: 'Vue live', route: 'Route', trajet: 'Trajet',
    souplesse: 'Souplesse', horloge: 'Horloge', couple: 'Couple', tel: 'Tel quel', origine: 'BMW d\'origine', carte: 'Carte seule', virages: 'Carte + virages', manuel: 'Mes couleurs', fav1: 'Favori 1', fav2: 'Favori 2' };
function traduireReglages(schema, langue) {
    for (const s of schema || []) {
        if (a(REGLAGES, s.key)) s.label = traduire(REGLAGES[s.key], langue);
        // Numeros de couleur : illisibles la-bas, la roue du menu fait la meme chose.
        if (s.key === 'colourFrom' || s.key === 'colourTo') s.hidden = true;
        for (const o of s.options || []) if (a(VALEURS_REGLAGES, o[0]) && s.key !== 'langue' && s.key !== 'unites') o[1] = traduire(VALEURS_REGLAGES[o[0]], langue);
    }
}
module.exports = { LANGUES, deVoiture, connue, nomLangue, traduire, valeurDiag, langueDiag, traduireReglages, REGLAGES, VALEURS_REGLAGES, MOTS };
