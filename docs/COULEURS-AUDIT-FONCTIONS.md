# Audit fonctions — F40 Couleurs 0.1.0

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

### Bouton BC : cycle des palettes Presets, à l'arrêt seulement
Bit `0x40` de `body.Light.IndicatorSteeringColumn`, déjà détecté et
compté en Diagnostic dans l'application installée. Ici, un appui
(front montant, tenu compté une fois, debounce 400 ms) avance à la
palette suivante **uniquement à l'arrêt** : bloqué en roulant,
vitesse inconnue, affichage off, ou réglage BC off. La calibration
n'est jamais touchée. Si la palette automatique par mode conduite
est active, l'appui BC est un choix manuel et la désactive.

Limites honnêtes : les pages BC natives BMW changent aussi à chaque
appui, en parallèle — cette application ne peut ni l'empêcher ni le
masquer, et ne le prétend pas. L'action cycle est nouvelle : **non
prouvée voiture** tant que le test garé du README n'est pas fait
(3 appuis, compteur Diagnostic à 3, effet natif noté, photo).

### Palette selon mode conduite réel
Signal FES déjà déclaré (`rs`, optionnel) et décodé. Option
réglable on/off, **off par défaut** : Comfort = Sunset, Sport = M,
Eco Pro = Ice (Adaptive = Sunset). Appliquée seulement si le signal
est frais ; absent ou périmé, le choix manuel est gardé. Épaisseur,
halo, intensité et calibration de l'utilisateur sont conservés. En
roulant, c'est le seul changement de couleur autorisé, parce que
seule la couleur de la bande change et que le conducteur vient de
changer de mode lui-même.

### Page Diagnostic écran central (à la place d'un menu au compteur)
Musique titre/artiste si le signal média est frais, régime,
températures huile/refroidissement, vitesse, mode conduite, appuis
BC, état du calque/abonnements. Pressions pneus : **non
disponibles** — aucun signal TPMS n'est déclaré dans `app.json`
ni lu par le noyau actuel, et il n'est pas prouvé sur cette voiture.
Ajouter un champ manifeste non prouvé peut faire refuser
l'installation ; l'ordre sûr, si on le fait un jour, est Diagnostic
seul d'abord, valeurs comparées à l'écran BMW natif, puis seulement
un affichage. Jamais de pression inventée ou périmée présentée
comme réelle, jamais d'alerte qui masque le voyant natif.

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

### Menu/pages maison à droite du compteur
Évalué et refusé pour cette version : à droite se trouvent le
compte-tours, ses chiffres et des voyants ; il n'existe pas de zone
sûre prouvée où poser un panneau sans couvrir chiffres, voyants ou
informations centrales natives, et les pages BC natives occupent
déjà cet espace. Un panneau opaque contredirait la règle « compteur
d'origine intact dessous ». Remplacé par la page Diagnostic sur
l'écran central, lisible garé, sans risque au compteur. À
réévaluer seulement avec une zone prouvée par photo garée et un
retour BMW immédiat démontré.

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

1. Test garé complet du README (bande, modes, BC ×3, auto mode,
   retour BMW), photos compteur + écran central + Diagnostic.
2. Seulement ensuite petit trajet connu.
3. Éventuels ajouts futurs, dans l'ordre : pressions pneus en
   Diagnostic seul si le manifeste passe et valeurs comparées au
   natif ; toute autre surface seulement après preuve garée.
