# Audit fonctions — ARCANA 0.4.3

Ce qui est inclus, ce qui ne l'est pas, et pourquoi. Règle de base :
rien n'est inventé (aucun signal, aucune valeur, aucun voyant),
rien ne couvre les chiffres/voyants/centre du compteur d'origine,
aucun thème ni visuel sous licence n'est copié, gratuit sans VIN,
sans télémétrie, sans réseau.

## Inclus

### Bande couleurs sur les arceaux d'origine
Palettes Presets échantillonnées (27/20/0,75, Mono 0,65), Une
couleur, Dégradé De → Vers, roulette 24, calibration X/Y/échelle,
halo intérieur, zones des chiffres atténuées. Deux tuiles image
transparentes seules ; aucun chiffre redessiné, géométrie 330/8.

### Menu BC droit temporaire + palette à l'appui très long (0.4.0)

Bit `0x40` de `body.Light.IndicatorSteeringColumn`, détecté et
compté en Diagnostic. Appui **court** (< 600 ms) : jamais
intercepté, BC natif intact. Appui **long** (600 ms à 2 s, action
au relâchement) : page suivante du menu droit si le réglage
`bcMenu` est on (**off par défaut**) — Musique (titre/artiste,
progression seulement si position et durée réelles reçues),
Rapport (MANUELLE + régime, jamais de rapport inventé), G-force,
Huile/boost, Pneus (TPMS réel ou en attente), Températures
(huile/refroidissement/extérieur, barres palette), Mode conduite.
Design natif BMW d'origine depuis la 0.4.2 : aucune carte,
aucun fond, aucune bordure, textes blanc/gris, page ~8 s
auto-effacée, zone intérieure droite mesurée contre les chiffres
8…0 (aucun chiffre ni voyant couvert, testé). Seuls accents
palette : progression musique, barres températures, points
pneus, icône musique teintée (+ aperçu page Palette) ; rapport,
g-force, huile/boost et mode sans aucun accent (testé par
couleur d'opération). La page BC native affichée et ses
positions n'étant pas lisibles, ces pages restent dessinées par
ARCANA dans le style d'origine ; sans fond, la lisibilité sur le
centre natif est à vérifier au test garé. En roulant : page
temporaire seulement, aucun réglage. Appui **très long** (≥ 2 s)
garé uniquement : palette Presets suivante (ancien cycle conservé,
calibration jamais touchée, palette auto par mode désactivée car
choix manuel). Bouton bloqué > 10 s : rien.

Limites honnêtes : le BC natif BMW réagit aussi en parallèle — un
appui long peut réinitialiser sa valeur affichée selon le
compteur ; cette application ne peut ni l'empêcher ni le masquer,
d'où le menu off par défaut et l'activation garée. Signaux
optionnels (TPMS, g-force CDS2, boost FES, température
extérieure) déclarés `_optional`, affichés frais seulement,
absents/périmés = `--`/en attente, jamais inventés, aucune alerte
qui masque un voyant natif. **Non prouvé voiture** tant que le
test garé du README n'est pas fait (court ×3 natif intact, long =
pages, très long garé = palette, valeurs comparées au natif,
photos).

### Palette selon mode conduite réel
Signal FES déjà déclaré (`rs`, optionnel) et décodé. Option
réglable on/off, **off par défaut** : Comfort = Sunset, Sport = M,
Eco Pro = Ice (Adaptive = Sunset). Appliquée seulement si le signal
est frais ; absent ou périmé, le choix manuel est gardé. Épaisseur,
halo, intensité et calibration de l'utilisateur sont conservés. En
roulant, c'est le seul changement de couleur autorisé, parce que
seule la couleur de la bande change et que le conducteur vient de
changer de mode lui-même.

### Page Diagnostic écran central

Musique titre/artiste si le signal média est frais, régime,
températures huile/refroidissement/extérieur, boost, g-force,
pressions et températures pneus, vitesse, mode conduite, appuis
BC, page BC affichée, état du calque/abonnements. Signaux
optionnels non prouvés sur cette voiture : en attente si absents
ou périmés, jamais de valeur devinée.

### Garde anti-écran noir / fail-safe transparent
Layers créés invisibles, visibles seulement après une frame fraîche
avec vitesse fraîche : au redémarrage, compteur BMW seul d'abord.
Vitesse périmée (grâce courte puis masquage durable), erreurs
répétées, watchdog, voiture verrouillée, réglage off : calque caché,
BMW dessous. Changements manuels bloqués en roulant/vitesse
inconnue, retour BMW toujours possible. Aucune procédure de
récupération type « attendre verrouillée / débrancher la batterie »
n'est un fonctionnement normal : si le compteur restait noir, ce
serait un bug bloquant.

## Non inclus, avec raisons

### Bouton BC ouvre/ferme la carte au compteur
Le mécanisme d'hébergement de carte du service existe dans le
client protocole, mais il n'est **pas prouvé dans ce contexte
couleurs** et il est contraire au concept : héberger une carte
demande un backdrop opaque exclusif qui couvre le centre natif, un
layout dédié, et chaque ouverture/fermeture renégocie l'affichage
du téléphone (déconnexion perçue déjà constatée sur l'autre
application). S'ajoute le double effet du BC natif. Donc non inclus,
aucun appel d'hébergement dans le code, aucun fichier de layout
livré. La carte reste là où BMW et le téléphone la mettent.

### Affichage tête haute personnalisé / compte-tours au pare-brise
Aucune surface dessinable prouvée sur le HUD d'origine de cette
voiture dans cette application. Le HUD natif porte vitesse,
navigation et alertes : le couvrir, le décaler ou y afficher un
régime en retard serait pire que ne rien afficher. Le HUD BMW reste
intact. Au maximum, un jour, une vérification garée en Diagnostic
avant toute décision — pas de code à l'aveugle.

### Paroles synchronisées
Droits (textes protégés, service sous licence nécessaire), réseau
(identifier la chanson, récupérer et caler des paroles au timing
réel : faux calages garantis) et distraction (lire dans le
pare-brise en roulant). Titre/artiste au Diagnostic suffit.

### Jeux sur l'écran central
Distraction du conducteur même « pour les passagers », surface de
bugs et liaison téléphone sans rapport avec un compteur sûr. Hors
périmètre, en roulant comme argument.

### Écrans thématisés à la place de l'interface BMW/téléphone
L'écran central de **cette application** est thématisé (roulette,
aperçu des arceaux, réglages) ; remplacer l'accueil du système ou
l'interface du téléphone n'est pas notre surface et casserait des
fonctions natives (appels, navigation, réglages voiture).

### Thèmes sous licence
Personnages, logos et univers de jeux/anime protégés : non copiés,
même à titre d'« inspiration » proche. Palettes et formes
originales uniquement.

### Activation payante, code unique, VIN, télémétrie
Refusés par principe : gratuit, GPL, aucun compte, aucun VIN lu ou
envoyé, aucune donnée ne sort de la voiture.

## Ordre de validation

1. Test garé complet du README (bande, modes, BC court ×3 natif
   intact, menu BC long page par page, très long garé palette,
   auto mode, retour BMW), photos compteur + écran central +
   Diagnostic, valeurs optionnelles comparées à l'écran BMW natif.
2. Seulement ensuite petit trajet connu (page temporaire en
   roulant, aucun réglage, palette bloquée en roulant).
3. Toute autre surface seulement après preuve garée.
