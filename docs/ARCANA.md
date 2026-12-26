# ARCANA

Bande colorée gratuite sur les arceaux du compteur d'origine d'une
BMW F40 (iDrive 7, échelle 330 km/h / compte-tours 8) : une palette
dégradée posée sur les arcs existants, **sans redessiner aucun
chiffre**. Le centre, le bas, les voyants et les chiffres BMW restent
entièrement visibles dessous : hors bande, le calque est 100 %
transparent. Application séparée, uniquement le concept couleurs.

![Palettes Presets](../previews/arcana-presets.png)

## Fonctions

- **Presets** : 8 palettes (M fade, M stripes, Ice, Sunset, Aurora,
  Toxic, Mono, Nuit), échantillonnées, 8 stops du bas vers le haut, épaisseur 27 px,
  halo 20 px, intensité 0,75 par défaut (Mono 0,65).
- **One colour** et **Hue De → Vers** : roulette de 24 couleurs
  nommées sur l'écran central, rangées De/Vers synchronisées,
  aperçu des deux arceaux en direct aux mêmes couleurs.
- **Calibration** : épaisseur, halo, intensité, décalages X/Y,
  échelle — réglés garé sur l'écran central, zones des chiffres
  d'origine atténuées pour rester lisibles.
- **Menu BC droit** (commodo gauche, réglage `Menu BC droit`,
  **off par défaut**, à activer garé) : **appui long** (0,6 à 2 s,
  action au relâchement) = page suivante temporaire (~8 s,
  auto-effacée) dans la zone intérieure droite du compte-tours,
  sans couvrir les chiffres 8…0 ni la strip basse/voyants.
  **Design natif BMW d'origine, aucun redesign** (0.4.2) : aucune
  carte, aucun fond, aucune bordure, textes blanc/gris comme les
  pages d'origine, compteur BMW visible dessous. **Seuls accents
  colorés palette par-dessus** : barre de progression musique,
  barres températures, points pneus, icône musique teintée (et
  l'aperçu de la page Palette, dont c'est le contenu). Pages :
  Musique (icône teintée, titre/artiste, progression seulement si
  position et durée réelles sont reçues, sinon piste sans
  remplissage ni pourcentage inventé), Rapport (**N**,
  **MANUELLE** et régime, aucun accent, jamais de rapport
  inventé), G-force, Huile/boost (barres natives), Pneus
  (pressions/températures si le signal TPMS réel arrive, sinon
  « en attente », points colorés aux roues reçues seulement),
  Températures (huile, refroidissement, extérieur, barres
  palette), Mode conduite. Signaux frais seulement : absent ou
  périmé = `--`/en attente. En roulant : page temporaire
  seulement, aucun réglage. Limite : la page BC native affichée
  et ses positions ne sont pas lisibles, ces pages restent donc
  dessinées par ARCANA dans le style d'origine ; l'appui court
  garde les vraies pages natives BMW, inchangées.
- **Bouton BC, appuis** : **appui court jamais intercepté**, le BC
  natif BMW garde son comportement ; **appui très long** (≥ 2 s)
  **garé seulement** = palette Presets suivante (ancien cycle
  conservé, désactivable). Le BC natif réagit aussi en parallèle
  (un appui long peut réinitialiser sa valeur affichée selon le
  compteur) : cette application ne peut ni l'empêcher ni le
  masquer, d'où le menu off par défaut. *Non prouvé voiture : à
  valider garé (voir test garé plus bas).*
- **Couleurs selon le mode de conduite réel** (option, off par défaut) :
  chaque mode a son choix (Sunset, M et Ice au départ), appliqué seulement
  si le signal du mode est frais ; absent ou périmé, le choix manuel
  est gardé, aucun mode n'est inventé. Un appui BC (choix manuel)
  désactive cette option.
- **Page Diagnostic** sur l'écran central : musique titre/artiste
  (si le signal est frais), régime, températures
  huile/refroidissement/extérieur, boost, g-force, pressions et
  températures pneus, vitesse, mode conduite, compteur d'appuis BC,
  page BC affichée, état du calque et des abonnements signaux.
  Signaux optionnels (TPMS, g-force, boost, extérieur) non prouvés
  sur cette voiture : absents ou périmés = en attente, jamais de
  valeur inventée.
- **Retour BMW d'origine** : réglage `Bande couleurs` sur off, à tout
  moment, même en roulant.

## Nouveautés ARCANA 0.20.0

- Diagnostic > **Compteur** (`compteur.js`) : lit le réglage d'affichage du compteur, à la
  demande et à l'arrêt seulement. But : reconnaître plus tard le compteur sans poser la question.
- Trois lectures (service `22`) au seul module `0x60` : `F150`, `3000`, `3001`, par le lien en
  lecture seule du kit (`readonly-diag.js`). Aucune écriture, aucune session, VIN (`F190`) jamais
  demandé ; une suite d'octets qui ressemble à un VIN est masquée.
- Jusqu'à 8 lectures gardées dans la voiture ; la page montre les octets qui changent entre elles.
- La place du réglage dans ces octets n'est pas encore connue : rien n'est choisi tout seul.
- Pas encore vu en voiture.

## Nouveautés ARCANA 0.19.0

- **Radio FM, DAB et AM** (`station.js`) : l'onde ou la fréquence s'affiche en bas de la page.
  Une station FM sans texte s'affiche seule, jamais avec la chanson CarPlay en pause. Un nom
  FM qui défile est stabilisé.
- **Image de la station** : icône, puis image de l'écran BMW, puis diaporama DAB+
  (`pictureSlideShow`, au plus une image toutes les 20 s), puis pochette. Lue dans
  `TunerFmAmDab` et `TunerFmAmDabMetadata`, avec 5 s pour répondre. PNG de toutes les
  profondeurs, entrelacé ou non, et JPEG. Sans image : l'initiale.
- `HmiMediaState.menu` (`rs`) : confirme que la source est la radio, n'enlève jamais rien.
- Essai garé du 26 décembre 2026 jusqu'à la 0.18.1. Les ajouts de la 0.19.0 restent à voir en voiture.

## Nouveautés ARCANA 0.18.1

- **Logo de la radio** : le compteur d'origine l'affiche, la voiture l'a donc. `HmiMediaState.coverArt`
  est maintenant gardé s'il arrive avant le nom de la station, si un message vide passe au
  milieu, ou si les morceaux arrivent dans le désordre. Le logo d'une autre station ou une
  pochette d'avant la radio n'est jamais repris.
- Signaux radio : derniers messages d'image reçus, et écrans connus de la voiture.
- Pas encore vue en voiture.

## Nouveautés ARCANA 0.18.0

- **Molette de la console** : tourner va d'un bouton à l'autre (menu de gauche, sous-menus,
  choix), appuyer choisit, pousser saute au bouton le plus proche. Elle utilise les cibles du
  kit (`screens.cibles`). « Suivant » et « Diagnostic » quittent la barre du bas ; le
  Diagnostic reste dans Réglages. En roulant, seuls le menu et le retour à l'origine restent.
- **Radio sans logo** : l'initiale de la station sur les couleurs en cours, jamais une imitation
  du logo. En voiture, `stationIconPicture` arrive vide (0 octet).
- Signaux radio : tout ce que le tuner sait donner.
- Pas encore vue en voiture.

## Nouveautés ARCANA 0.17.0

- **Menu à gauche** : Couleur, Gauche, Centre, Droite, Réglages. Les sous-menus de Réglages sont
  au-dessus des choix, les choix dans un cadre en bas. Menu ouvert rempli de la couleur en
  cours, choix actif encadré de blanc. Les 24 couleurs sont sur deux rangées.
- **Station** : `stationListEntry.stationLongName`, message relevé en voiture. Logo dans
  `stationIconPicture.data`, aussi cherché dans `TunerFmAmDabMetadata`, affiché seulement si
  c'est un PNG ou un JPEG. Diagnostic > Signaux radio : ligne « Image ».
- Haut de l'arc gauche : bout vertical, 4 px plus loin. Points des pneus en blanc.
- Essai garé du 26 décembre 2026 : menu, bouts de la bande et nom de la station validés.

## Nouveautés ARCANA 0.16.2

- Bout de la bande au 8 raccourci de 5 px.
- **Nom de la station** (`station.js`) : lu dans `TunerFmAmDab`, champs `currentStationFmDabAm`
  et `currentStationFmDab` (`rs`, interface `_optional`). Affiché seulement si l'écran dit
  qu'il n'y a pas de temps, que ce n'est pas la chanson CarPlay, et si le nom date de moins
  de 30 s. Message brut visible dans Diagnostic > Signaux radio.
- Pas encore vue en voiture.

## Nouveautés ARCANA 0.16.1

- Bande pleine jusqu'aux graduations 0, 330 et 8 du compteur 330 ; haut de l'arc gauche
  remonté de 3 px.
- Diagnostic > **Signaux radio** (`catalogue.js`) : noms des signaux radio de la voiture, lus
  à la demande dans `/etc/oap/someip/someip-interfaces.json`, à l'arrêt seulement. Aucune
  valeur, rien de personnel, rien d'envoyé. But : trouver où est le nom de la station.
- Pas encore vue en voiture.

## Nouveautés ARCANA 0.16.0 (options de conduite)

Réglages > **Conduite**. Tout est coupé au départ ; rien ne change sans un choix.

- **Suit l'aiguille** (`vie.js`) : la bande est pleine jusqu'à la vitesse à gauche et
  jusqu'au régime à droite, puis plus sombre (32 %). La place de chaque graduation est
  relevée sur photos redressées, pour le 330 et le 260.
- **Passage de rapport** : de 2000 à 7000 tr/min. L'arc de droite rougit sur les 500 derniers
  tours, puis les deux arcs sont rouges. Lumière fixe, jamais de clignotement : le rouge
  s'éteint 200 tr/min plus bas. ARCANA ne connaît pas la limite du moteur.
- **Moteur froid** : arc de droite bleu jusqu'à 50 °C d'huile, fondu, plus rien à 70 °C.
- **Couleurs par mode** : Comfort, Sport et Eco Pro ont chacun un preset, un favori ou les
  couleurs choisies à la main. L'épaisseur et le halo ne changent pas en roulant.
- Mesure absente ou périmée : bande normale. Aucun nouveau signal demandé à la voiture.
- 20 mises à jour par seconde au plus, et seulement pour les morceaux de bande près de
  l'aiguille. En repli image, la bande reste normale.
- Essai garé du 26 décembre 2026 (330) : les quatre options marchent. Reste à voir en roulant.

## Nouveautés ARCANA 0.15.1

- Icône d'ARCANA dans le menu des applications (`apps/arcana/icon.png`, dessin original).

## Nouveautés ARCANA 0.15.0 (retours de l'essai en voiture)

- **Couleurs de la pochette** : le côté gauche s'éclaire avec la bande, et une
  lueur s'ajoute sous la vitesse, très transparente (38 % au plus) pour laisser
  voir les symboles BMW. Un choix fait à la main à gauche est respecté.
- **Radio** : certaines stations arrivent comme une chanson. Si l'écran dit qu'il
  n'y a pas de temps et donne un texte en plus, la station s'affiche en gros,
  avec titre et artiste dessous. Sinon rien n'est deviné.
- Diagnostic : ligne « Écran média », les textes reçus tels quels.
- Espace entre les mots élargi, pochette dégagée du 5, début de la bande au 0 à droite.
- Pas encore vue en voiture.

## Nouveautés ARCANA 0.14.0 (centre et voiture devant)

- **Page Centre** (`centre.js`) : BMW d'origine, carte seule, ou carte et virages.
  ARCANA ne dessine pas la carte : elle règle l'outil « Maps on cluster » de
  robertnisipeanu, qui doit être installé. Sans choix, elle n'envoie rien.
- La ligne de cet outil n'accepte qu'une application à la fois. ARCANA l'ouvre,
  règle, attend la confirmation et la libère. La page dit ce que l'outil a
  vraiment répondu. Avec Cluster functions, qui garde la ligne, le réglage peut
  être refusé.
- **Virages** : dessinés par l'application du téléphone si le CarPlay de la
  voiture le permet, sinon par l'outil. Waze n'envoie pas ses virages en
  CarPlay : avec lui, seul le premier cas peut marcher, sans garantie.
- **Voiture de devant** dans l'élément Route, si la voiture envoie
  `GapVehicleAhead`. Aucune distance chiffrée au compteur : c'est un dessin, pas
  une alerte. Elle disparaît après 1,5 s sans mesure.
- Diagnostic : ligne « Centre », et « devant » dans la ligne « Gauche ».
- Essai garé du 26 décembre 2026 : la bande suit les deux arcs du 330, musique et
  pochette affichées, couleurs de la pochette sur la bande, outil de la carte joint,
  signal de la voiture de devant reçu (« personne »). Pas encore vus : les choix de la
  page Centre, une voiture dessinée, et tout le reste en roulant.

## Nouveautés ARCANA 0.13.0 (nouveau menu)

- **Le compteur est le menu** : il est dessiné en grand sur l'écran central. On
  touche la partie à changer (gauche, couleur, droite), les choix s'affichent en
  bas. Fond noir : la seule couleur est celle de l'utilisateur.
- **Vraies valeurs** : les deux côtés du dessin montrent ce que le compteur
  affiche au même moment (heure, musique, pneus...), jamais un exemple.
- **Page de droite au doigt**, en plus du bouton BC.
- **Deux favoris**, sur la page Couleur : couleurs, Doux ou Flash, pochette,
  épaisseur, halo et intensité. Vide, un appui enregistre ; plein, un appui remet
  tout. « Remplacer » pour en changer. Le calage n'en fait pas partie. Les
  anciennes cases « Mes couleurs » deviennent les deux favoris.
- **Copie de secours des réglages** (`sauvegarde.js`) : chaque choix est déjà
  écrit aussitôt et relu au démarrage. Si une coupure de courant abîme ce
  fichier, la copie prend le relais.
- Rien d'autre à lancer : `startType` vaut `autostart`.
- Écran central relu deux fois par seconde au lieu de soixante.
- Police fine complète (accents, et lettres à toutes les tailles), dégradés sans
  rayures malgré l'agrandissement de 1,165 de la voiture.

## Nouveautés ARCANA 0.12.0 (relecture complète)

Affichage :
- **Accents partout**, dans le menu, au compteur et dans les titres de musique
  (aussi le grec et le cyrillique). Les lettres sont ajoutées aux polices du kit
  par `tools/ajoute_accents.py`.
- Largeur des textes mesurée au lieu d'être estimée : plus de texte coupé à tort.
- Compteur 330 : « Huile », « Températures » et « Pneus » débordaient de la
  partie grise ; recentrés. Points des pneus décollés des chiffres.
- Dégradé : « Haut » est maintenant en haut et « Bas » en bas.
- Les presets et la roulette montrent les couleurs Flash quand Flash est choisi.
- Page Réglages alignée sur les autres, aperçu plus lisse.
- Durée en heures pour les longs morceaux (1:23:45).

Fonctionnement :
- G-force cinq fois par seconde, boost deux fois (une seule avant).
- Un message disparaît après 7 s : « Bloqué » ne reste plus affiché à l'arrêt.
- Musique arrêtée : le titre s'efface après 20 s au lieu de 15 minutes.
- 260 : les chiffres ne clignotent plus au changement de style ; si leur
  teinte est refusée en roulant, l'anneau d'origine revient aussitôt.
- Mono reste blanc en Flash.
- Diagnostic : une ancienne erreur réparée n'est plus en rouge. Les feux ne
  sont plus enregistrés chaque minute.
- Code inutilisé retiré.

Contrôles hors voiture : tests passés aussi avec Node 8, la version de la voiture ;
programmes graphiques compilés et comparés pixel par pixel ; plus de 10 000
positions vérifiées ; 4 000 gestes au hasard avec coupures.
**À essayer en voiture.**

## Nouveautés ARCANA 0.11.0

- **Bouton Doux / Flash** sur la page Couleurs. Doux : couleurs habituelles.
  Flash : même teinte, plus vive, plus large et plus forte. Bloqué en roulant.
- **Compteur 260 : l'anneau orange s'éteint** sous la bande et les chiffres
  prennent sa teinte (mélange `min` de cluster-render : les chiffres BMW ne
  sont ni redessinés ni cachés). Le 0, la lueur du bas et le centre de
  l'aiguille restent d'origine ; le bout de l'aiguille passe sous la bande.
  Mélange refusé ou service trop ancien : affichage simple, orange visible.
- **La bande va jusqu'au bout des arcs** sur les deux compteurs.
- Sur le 330, les chiffres restent blancs. **À essayer en voiture.**

## Nouveautés ARCANA 0.10.0

- **Compteur 260 de série : toutes les options.** Pages de droite (musique,
  radio, pochette, pneus, températures...) et côté gauche (fond et élément),
  comme sur le 330.
- Positions relevées sur deux photos redressées d'une vraie F40 de série.
  La page de droite prend la place exacte du widget musique d'origine, avec
  une ombre douce dessous, car elle est à cheval sur le bord de la carte.
- **À essayer en
  voiture.** Rien ne change sur le 330.

## Nouveautés ARCANA 0.9.0

- **Page Gauche** dans le menu : un fond (pochette floue ou couleurs de la
  bande) et un élément par-dessus (route, trajet, souplesse, horloge,
  couple). Tout est éteint par défaut. Compteur 330 seulement.
- Tout reste au-dessus de la vitesse d'origine, qui s'élargit à trois
  chiffres. Ligne blanche, chiffres et panneau restent dégagés.
- Le côté gauche s'efface dès que la voiture annonce l'affichage de son
  aide à la voie (`displaySteeringWheel`), et revient 3 s après.
- Route : lignes de la caméra, jamais complétées ni devinées. Ce n'est pas
  une aide à la conduite.
- Vérifié par tests automatiques, pas encore en voiture.

## Nouveautés ARCANA 0.8.0

- **Page Musique refaite d'après le widget d'origine** : pochette nette sur
  son propre flou, titre, artiste, temps écoulé, barre à coupe en biais.
  Les chiffres du compte-tours restent dégagés.
- **Page Radio** : station, titre en cours annoncé par la station, fréquence
  et logo, quand la voiture les donne. Pas de barre de temps.
- L'écran central décide de ce qui joue : une chanson CarPlay en pause ne
  s'affiche plus pendant la radio.
- Vérifié par tests automatiques, pas encore en voiture.

## Nouveautés ARCANA 0.7.1 et 0.7.2

- Diagnostic, ligne **Feux caméra** : note si la caméra signale des feux
  tricolores et avec quels codes. Rien n'est affiché au compteur : ces codes
  ne sont pas documentés et changent d'une voiture à l'autre. Seuls des
  compteurs sont gardés, sans lieu ni heure. La 0.7.2 dit aussi si la
  caméra propose ce service, même sans feu devant.

## Nouveautés ARCANA 0.7.0

- Onglet **Pochette** (éteint par défaut) : la bande prend deux couleurs de
  la pochette en cours, rendues plus lumineuses, avec le fondu habituel.
  Sans pochette, ou si elle est grise, la couleur choisie reste affichée.
  Choisir une autre couleur l'éteint. Comme la palette selon conduite, elle
  peut changer en roulant ; les réglages, eux, restent bloqués.
- Tests hors voiture verts, essai en voiture à faire.

## Nouveautés ARCANA 0.6.1

- Menu et pages en **anglais** ou en français (bouton sur l'écran de choix
  du compteur). Les titres de musique ne sont jamais traduits.
- **Recentrer** : remet le calage à zéro d'un seul appui.
- La dernière page choisie au bouton BC revient au démarrage suivant.
- Aperçu plus lisse dans le menu. Rien de changé sur les arcs.

## Nouveautés ARCANA 0.6.0

- **Choix du compteur** au premier lancement : 330 / 8 (style M ou Alpina,
  mesuré en voiture) ou 260 / 7 (série, relevé sur un visuel, à vérifier).
  Aucun signal connu ne donne le type de compteur, d'où la question. Rien
  n'est dessiné avant la réponse. Pas de pages de droite sur le 260 : le
  rapport et le mode y sont affichés au même endroit.
- **Pochette** (`HmiMediaState.coverArt`, ou fichier nommé par CarPlay) et
  **temps de lecture**. Jamais une pochette sous un autre titre. Rien n'est
  enregistré.
- **Fondu** de 0,5 s entre deux couleurs, apparition en 0,9 s.
- **Nuit** : bande 30 % plus douce selon le signal jour / nuit de la voiture.
- **Mes couleurs** : trois cases autour de la roulette, « + » pour enregistrer.
- Bouton BC : second chemin (`KombiIF.statusKombiSelection`) si le commodo
  ne répond pas.
- Tests hors voiture verts, essai en voiture à faire.

## Nouveautés ARCANA 0.5.2

- Arcs, zones des chiffres et menu recalés d'après un essai en voiture ;
  calage par pas de 2 px et 1 %.
- Menu de droite permanent : musique ou radio, huile/boost, températures,
  pneus, G-force, mode, puis page vide. Un appui **court** sur BC passe à la
  page suivante. Remplace le menu temporaire décrit plus bas : la voiture
  retire son propre widget de droite dès qu'un calque couvre le compteur.
- Bouton « moins » des réglages lisible, titres accentués lisibles.
- Diagnostic : indique si la voiture fournit une pochette, sans contenu.
- Tests hors voiture verts, essai en voiture à faire.

## Nouveautés ARCANA 0.5.1

- Correction : la bande restait invisible sur le compteur alors que le Diagnostic
  affichait 16 calques sans erreur. Les tableaux envoyés au shader partaient sans
  leur type et le service n'en gardait que 4 nombres. Tests hors voiture verts,
  essai en voiture à faire.

## Nouveautés ARCANA 0.5.0

Refonte du moteur d'affichage, après reproduction de trois pannes
bloquantes de la 0.4.5 contre un faux service de rendu :

- **Page BC indépendante** : déclarée seulement si le menu BC est
  activé ; si sa couche image est refusée (mémoire pleine), la bande
  couleurs s'affiche quand même. En mode shader menu BC off, la
  mémoire image tombe à **0 octet**.
- **Repli qui s'affiche vraiment** : si le shader est refusé, le
  repli en tuiles pleine résolution (~28 tuiles, ~1,15 Mio) est
  visible, sans boucle d'erreur de référence ; repli intermédiaire
  shader compact (6 calques) si le nombre de calques est limité.
- **Fail-safe reconnexion** : après une coupure, rien ne réapparaît
  sans vitesse fraîche, et le retour au compteur d'origine coupe
  toujours la bande. Vitesse périmée : masquage en 2,5 s.
- **Shader allégé** : petits rectangles au plus juste sur la bande,
  surface calculée 213 104 px au lieu de 1 238 400, tracé à 0,20 px
  de la courbe, précision sûre même sans highp.
- **Écran central refait** : menu Couleurs / Réglages / Diagnostic,
  presets en barres dégradées, aperçu des vrais arceaux (0 km/h, N
  manuelle), roulette 24 pastilles sans recouvrement, sélection
  immédiate sans Appliquer, épaisseur et halo conservés quand on
  change de preset, bouton Compteur d'origine toujours visible,
  tout dans la zone visible de l'écran.
- Page BC rapport : plus de « N » en dur, régime réel seulement,
  aucun rapport inventé.

Tests hors voiture : 33/33, dont les trois pannes reproduites.
**Non prouvée en voiture** : retest garé requis (procédure plus bas).

## Nouveautés ARCANA 0.4.5

- **Repli pleine résolution, sans flou** : si le service refuse
  l'effet shader, la bande bascule sur des tuiles image découpées
  au plus juste sur la bande réelle (grille 48 px, rognées à
  l'alpha) : ~26 tuiles, ~1,25 Mio aux réglages par défaut,
  ~1,82 Mio au maximum épaisseur/halo, page BC incluse à part.
  La demi-résolution 0.4.3 disparaît.
- **Shader allégé** : précision highp si le GPU la propose et
  rejet radial précoce, la plupart des pixels hors anneau ne
  testent aucun segment.
- Page BC déclarée dès le démarrage, mémoire pixel réservée
  avant que le plafond partagé se remplisse.

## Nouveautés ARCANA 0.4.4

- **Bande pleine qualité, sans compromis** : la bande couleurs est désormais un shader dessiné par le service à la résolution native du compteur, zéro mémoire pixel. Fini l'erreur « pixel memory is full » et fini la demi-résolution. Si le service refuse l'effet, repli automatique en image, compteur BMW toujours intact dessous. Page BC en pleine résolution.

## Nouveautés ARCANA 0.4.3

Correctifs du premier test garé en voiture (0.4.2 : calque refusé,
« the service's pixel memory is full », tuiles 0/2, boutons haut
droite coupés) :

- **Mémoire pixel bornée** : les deux tuiles image passent en
  demi-résolution (360×320 étirées en 720×640, bilinear), soit
  ~1,8 Mo au lieu de ~7,4 Mo du plafond pixel partagé (16 Mo, déjà
  occupé par la carte et les autres applications). La bande
  dégradée et le halo restent doux ; une seule palette pré-rendue
  à la fois, comme avant.
- **Écran central dans la zone visible** : tout le contenu (menu,
  roulette, presets, curseurs, boutons CLUSTER OFF / Settings,
  Diagnostic) reste dans la zone réellement affichée par le kit
  plein écran, plus rien de coupé à droite ni en haut.
- **Sélection immédiate, sans bouton Appliquer** : toucher une
  couleur, un preset ou un mode l'active tout de suite ; avec le
  bouton **Suivant**, arriver sur un preset ou un mode l'applique
  aussitôt, la roulette tourne et applique, un curseur augmente
  d'un pas. Le retour BMW d'origine (CLUSTER OFF) reste toujours
  accessible, réglages toujours bloqués en roulant.

Tests hors voiture verts (475 assertions), **à retester garé** :
mettre à jour dans le Store garé, ouvrir ARCANA, photo compteur +
écran central + Diagnostic (tuiles 2/2, erreur « aucune » attendues),
toucher deux presets et vérifier la bande sur les arceaux, puis
CLUSTER OFF = compteur BMW seul.

## Nouveautés 0.4.2

Menu BC en **design natif BMW d'origine, aucun redesign** : la
carte semi-transparente, sa bordure colorée, les titres et textes
colorés de la 0.4.0/0.4.1 sont supprimés. Musique, Rapport
(N/MANUELLE), Pneus et Températures (et G-force, Huile/boost,
Mode) s'affichent en blanc/gris d'origine, sans fond, compteur
BMW visible dessous. Seuls accents palette : barre de
progression musique, barres températures, points pneus, icône
musique teintée. Halo, palettes, écran central violet et
robustesse 0.4.1 inchangés. Tests hors voiture verts, **non
testée en voiture** : au test garé, vérifier en plus la
lisibilité sans fond sur le centre natif affiché (carte/rapport
d'origine dessous) et l'absence de chevauchement gênant.

![Menu BC natif — musique, rapport, pneus, températures](../previews/arcana-menu-bc-natif.svg)

## Nouveautés 0.4.1

Robustesse lancement : un service compteur, un signal ou un canvas
qui refuse au démarrage ne tue plus l'application (écran central et
Diagnostic vivants, compteur BMW seul dessous, aucun écran noir).
Watchdog 2,5 s, erreurs persistantes = retour BMW forcé avec pause
qui double (pas de scintillement en boucle), anti-latence si la file
d'envoi est pleine, backoff si les envois sont refusés, handlers
écran/tactile protégés, réglages anti-réentrance. Tests de crash
simulés hors voiture.

## Nouveautés 0.4.0

Menu BC droit temporaire (voir Fonctions) : appui long = page
suivante (Musique, Rapport MANUELLE, G-force, Huile/boost, Pneus,
Températures, Mode conduite), carte semi-transparente zone
intérieure droite ~8 s, accents palette, aucun chiffre/voyant
couvert, réglage off par défaut. *(Design remplacé en 0.4.2
par le natif sans carte, voir plus haut.)* Appui court BC natif jamais
intercepté ; appui très long garé = palette suivante. Signaux
optionnels TPMS/g-force/boost/température extérieure déclarés en
optionnel et affichés frais seulement, sinon en attente.
Progression musique seulement si position/durée réelles reçues.

![Menu BC droit natif, page Musique](../previews/arcana-menu-bc-musique.svg)

## Nouveautés 0.3.1

Huitième preset **Nuit** (bleu nuit vers violet puis rose, 8 stops,
27/20/0,75) : la grille Presets 4×2 est pleine, plus d'emplacement
vide. Palettes échantillonnées inchangées.

## Nouveautés 0.3.0

Écran central refait dans le style violet/rose : fond violet
profond dégradé, menu vertical gauche (Themes, Couleurs
sélectionné en pilule rose, Carte, Reglages), grande roulette de
pastilles jointives avec disque central couleur + nom, onglets
pilules One colour / Hue / Presets (actif rose), rangées From/To,
grand aperçu des deux arcs avec 0 à gauche et N à droite
(manuelle), presets en pilules 3 points + nom (sélection rose
pleine, M fade et M stripes ajoutés), texte explicatif en bas,
boutons Cluster off / Settings en haut à droite. Calibration
accessible via Settings/Reglages, réglages bloqués en roulant,
contrôleur et tactile, fail-safe inchangé. Adapté au canvas
central réel 1600x520.

![Écran central violet](../previews/arcana-ecran-central-violet.svg)

## Nouveautés 0.2.0

Écran central premium : fond bleu nuit, roulette de couleurs à
reflet avec anneau lumineux, onglets Une couleur / Dégradé /
Presets en capsule, rangées De/Vers synchronisées, cartes Presets
à bande dégradée, aperçu des arceaux avec halo, curseurs fins
épaisseur/halo/intensité, bouton **Calage** pour les décalages
X/Y et l'échelle, focus en liseré bleu pâle, voile « Réglages en
pause » en roulant (retour Diagnostic toujours accessible).
Adapté à la taille réelle du canvas central du kit (1600x520).
Halo, palettes, bouton BC et fail-safe inchangés.

![Écran central premium](../previews/arcana-ecran-central-premium.svg)

![Écran central](../previews/couleurs-ecran-central.svg)

![Diagnostic](../previews/couleurs-diagnostic.svg)

## Sécurité / fail-safe

- Calque transparent hors bande et hors carte BC temporaire :
  aucun backdrop opaque, aucun masque, aucun hébergement de carte.
  La carte BC (semi-transparente, ~8 s) reste dans la zone
  intérieure droite, sans couvrir chiffres ni voyants.
- Anti-écran noir : les layers sont créés invisibles et ne deviennent
  visibles qu'après une frame fraîche envoyée avec une vitesse
  fraîche. Au redémarrage de l'application, on repart du compteur
  BMW seul.
- Vitesse périmée durablement, erreurs de dessin répétées, watchdog,
  voiture verrouillée : le calque est caché, compteur BMW seul.
- Changements de réglages bloqués en roulant ou vitesse inconnue
  (sauf retour BMW/off). En roulant, seule la palette automatique
  par mode conduite peut changer la couleur de la bande, si l'option
  est activée : aucun élément ne bouge.
- Lecture seule : aucun réglage ni signal écrit vers la voiture (Diagnostic > Compteur pose des
  questions de lecture, à la demande), aucun VIN lu,
  aucune télémétrie, aucun réseau, aucune activation, aucun compte.
  Gratuit, licence GPL v3 ou ultérieure.

Ce qui n'est volontairement pas inclus (carte au compteur via BC,
affichage tête haute, paroles, jeux, thèmes sous licence) et
pourquoi : voir `docs/AUDIT-FONCTIONS.md`.

## Installation (Store)

Dépôt installable via le Store : `mgu-repo.json` déclare
`apps/arcana` (id `arcana`, version 0.20.0) et le build
`kit/tools/build.py` du kit inclus dans `kit/` (licence MIT, voir
`NOTICE.md`). Ajouter la source du dépôt dans le Store, installer
« ARCANA », puis régler garé sur l'écran central.

Prérequis : compteur tout digital iDrive 7 avec Store débloqué et
service cluster-render, comme l'application déjà installée sur la
voiture d'Alex (mêmes déclarations de signaux, sous-ensemble
couleurs). Géométrie des arceaux mesurée pour l'échelle 330/8 :
calibrer garé (décalages/échelle) si la bande ne suit pas les arcs.

## Test garé (avant tout usage en roulant)

1. Installer, ouvrir ARCANA sur l'écran central, voiture garée,
   contact mis : la bande Sunset doit suivre les deux arceaux, chiffres
   330/8 lisibles, centre et voyants intacts. Photo compteur + écran.
2. Tester Presets (8 palettes), Une couleur, Dégradé De/Vers à la
   roulette, puis calibration si besoin.
3. Bouton BC : ouvrir le Diagnostic, appuyer 3 fois **court** sur BC
   à l'arrêt : le compteur d'appuis doit passer à 3, les pages
   natives BMW doivent changer comme d'origine, aucune palette ne
   doit changer. Puis activer garé le réglage `Menu BC droit` et
   faire des appuis **longs** (0,6 à 2 s) : les pages Musique,
   Rapport, G-force, Huile/boost, Pneus, Températures, Mode doivent
   défiler à droite (~8 s chacune, chiffres 8…0 et voyants
   visibles), noter ce que le BC natif fait en même temps (valeur
   réinitialisée ?). Appui **très long** (≥ 2 s) garé : palette
   suivante. Photo compteur + Diagnostic (pressions/extérieur/g/
   boost reçus ou en attente, à comparer à l'écran BMW natif).
4. Option palette par mode conduite : l'activer garé, passer
   Comfort/Sport/Eco Pro à l'arrêt, vérifier Sunset/M/Ice et la source
   affichée au Diagnostic.
5. Retour BMW : réglage off, le compteur d'origine doit revenir
   immédiatement et entièrement. Puis on, la bande revient.
6. Seulement ensuite, petit trajet connu : aucun réglage possible
   en roulant, appui long BC = page temporaire seulement, appui
   très long sans effet palette en roulant, bande stable.

Tant que ce test garé n'est pas fait, rien n'est présenté comme
prouvé en voiture.

## Développement

```sh
node tools/test_all.js        # tests hors voiture (couleurs, BC,
                              # mode conduite, fail-safe, manifeste)
node tools/render_previews.js # régénère les aperçus SVG
python3 kit/tools/build.py arcana   # build installable
```

Structure : `apps/arcana/` (main, core signaux/décisions,
couleurs palettes/roulette/rendu, bc menu droit, overlay tuiles
transparentes, screens écran central, cluster_client protocole),
`kit/` (kit de
build/runtime, MIT), `previews/` (rendus SVG générés, aucune photo),
`docs/AUDIT-FONCTIONS.md` (inclus/exclus et raisons).

Projet non affilié à BMW AG. Usage sur sa propre voiture, à ses risques.
