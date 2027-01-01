# ARCANA

Une bande de couleur sur les arcs du compteur BMW d'origine (iDrive 7). Les
chiffres peuvent prendre tes couleurs, si tu le demandes. Le centre, les voyants et les aiguilles BMW restent dessous, et tout ce qui n'est pas
la bande est transparent. Gratuit, licence GPL-3.0.

![Vraie photo, voiture garée, carte et pochette floutées](../previews/arcana-car.jpg)

## Fonctions (0.26.3)

Le menu est sur l'écran central : une partie à gauche, ses choix dans le cadre du bas. Au doigt, ou
avec la molette de la console.

| Partie | Ce qu'on y choisit |
|---|---|
| **Couleur** | 9 presets, une couleur parmi 24, un dégradé entre deux, ou les couleurs de la pochette. Doux ou Flash. Deux favoris |
| **Gauche** | Vue live (ta voiture sur la route), route (avec la voiture de devant), trajet, souplesse, horloge ou couple ; fond de la pochette, de la bande, ou aucun |
| **Centre** | BMW d'origine, carte seule, ou carte et virages (il faut l'outil Maps on cluster) |
| **Droite** | Musique ou radio, huile et boost, températures, pneus, G-force, mode, ou rien. Aussi au bouton BC |
| **Réglages > Bande** | Épaisseur, halo, intensité, et le calage sur les arcs, à la main ou guidé |
| **Réglages > Conduite** | Lumière liquide, suit l'aiguille, clignotants, passage de rapport, moteur froid : coupés au départ. S'efface pour BMW : allumé |
| **Réglages > Modes** | Une ambiance pour Comfort, Sport et Eco Pro |
| **Réglages > Options** | Page de droite, palette par BC, plus douce la nuit, petites jauges, chiffres, langue, unités, « Ça marche ? » |
| **Réglages > Compteur** | Le dernier nombre de chaque arc : 18 compteurs d'origine. Le 330 / 8 est vu en voiture, les autres sont à l'essai |
| **Réglages > Diagnostic** | L'état de chaque signal, puis les détails. En français ou en anglais |

L'interrupteur **Couleurs**, en haut à droite de chaque page, rend le compteur d'origine d'un appui,
même en roulant.

Si plusieurs options de conduite parlent en même temps, un arc n'en montre qu'une, dans cet ordre :
passage de rapport, clignotant, moteur froid.

![La bande suit l'aiguille, puis les deux arcs deviennent rouges](../previews/arcana-shift.gif)

*Simulation : le vrai dessin d'ARCANA, avec un trajet d'exemple.*

## Dernières nouveautés

### 0.26.3, petits textes plus grands et deuxième relecture complète

Vérifiée sur ordinateur, pas encore vue en voiture.

- **Petits textes** (`gauche.js`, `bc.js`). Les mots gris du compteur étaient trop petits pour être lus d'un coup d'œil.
  Ils font maintenant presque tous 22 px ou plus : trajet, souplesse, couple, huile, températures, pneus, radio.
- **Pneus** (`unites.js`). Si la voiture ne dit pas son unité, c'est la roue la plus gonflée qui la donne. Un pneu presque
  à plat ne peut plus s'afficher « 4 bar » à la place de 4 psi. Dans le doute, rien n'est affiché.
- **Porte** (`efface.js`). Si le message « porte fermée » se perd, ARCANA revient après une minute au-dessus de 20 km/h
  au lieu de rester cachée tout le trajet.
- **Réglages extrêmes** (`overlay.js`). Bande très épaisse, grand halo, jauges et chiffres en même temps : la limite de
  64 calques du compteur est respectée, la bande garde son rendu fin.
- **Taille** (`jauges.js`). Les jauges et les chiffres suivent la taille choisie dans Réglages > Bande, comme la bande.
- **Journal** (`overlay.js`). Une panne qui se répète écrit trois lignes, pas des centaines.
- **Presets et alertes** (`vie.js`). Sur une bande rouge ou orange, le rouge du passage de rapport se voit peu ; sur une
  bande bleue, le bleu du moteur froid aussi. Le menu le dit maintenant. Les effets ne changent pas.
- **Mémoire.** Le Diagnostic montre la mémoire utilisée et la limite donnée au Store.
- **Feux tricolores.** ARCANA ne les écoute plus du tout : ils ne servaient à rien.
- **Essais publiés.** Tous les essais automatiques sont dans `tests/`, hors de l'application installée.

### 0.26.2, bord net et symbole START STOP

Compteur 330 / 8 seulement. Vérifiée sur ordinateur et sur photos, pas encore vue en voiture.

- **Bord de la couleur** (`couleurs.js`). Les deux arcs sont remesurés sur quatre photos redressées. À droite, la couleur
  dépassait le contour gris BMW, jusqu'à 10 px entre le 3 et le 4 ; à gauche elle ondulait un peu. Elle s'arrête
  maintenant juste à l'intérieur de ce contour, des deux côtés. Un calage déjà fait repart de zéro, une seule fois.
- **Symbole START STOP** (`bc.js`). Le fond de la page Musique couvrait le haut du mot START. Il s'éteint maintenant en
  douceur avant ce symbole.
- **Calage guidé** (`bande.js`). Le trait vert tombe maintenant pile sur la ligne blanche du 330.

### 0.26.1, relecture complète : batterie, écran, mémoire, sécurité

Rien ne change à l'écran. Vérifiée sur ordinateur, pas encore vue en voiture.

- **Images piégées** (`media.js`). Une radio DAB+ ou une chanson envoie son image. Une petite image fabriquée exprès
  pouvait gonfler à plusieurs centaines de Mo et faire arrêter ARCANA. Elle est maintenant lue par petits bouts, une
  seule à la fois, et abandonnée dès que quelque chose n'est pas normal.
- **Moins d'écritures** (`logos.js`). Une radio qui fait défiler des images faisait réécrire le fichier des logos sans
  arrêt : environ 280 Mo par heure. Il n'est plus écrit que si un logo change, et au plus toutes les dix minutes.
- **Batterie** (`marche.js`). Si le message « voiture éteinte » se perd, ARCANA écoute aussi la mise en veille de
  l'écran central, et se tait au bout d'une minute.
- **Unités** (`main.js`). Deux messages de la voiture qui se contredisent ne font plus changer l'affichage sans arrêt.
- **Lien coupé** (`kit/runtime/signals.js`). Un signal qui échoue d'un coup ne peut plus arrêter l'application.

### 0.26.0

Vérifiée sur ordinateur, pas encore vue en voiture.

- **Petites jauges** (`jauges.js`, Réglages > Options, coupé au départ) : essence et huile prennent la couleur de la bande.
  La réserve rouge, le froid bleu et le chaud rouge restent ceux de BMW, et les aiguilles restent visibles.
- **Chiffres** (`jauges.js`, Réglages > Options, coupé au départ) : une couche de couleur à la forme exacte de chaque
  nombre se pose sur celui de BMW, avec une légère lueur autour : un écart d'un pixel ne montre pas de bord blanc.
  La vitesse en grand, l'heure et les températures ne changent pas.
- Ces deux options n'existent que pour le compteur 330 / 8, le seul mesuré en voiture : trois photos, qui se recoupent
  à un tiers de pixel.
- **Logo de la radio** (`logos.js`) : une station envoie son image quand elle veut. ARCANA garde celle qui revient, pour
  douze stations, et la remontre tout de suite. Une image reçue sur le moment passe toujours devant. Tout reste dans le
  dossier d'ARCANA, dans la voiture. Une station lente est aussi interrogée plus longtemps (24 s au lieu de 8).
- **Nouveaux noms de presets** : Glacier, Horizon, Boréal et Volt remplacent Ice,
  Sunset, Aurora et Toxic. Les couleurs et tes réglages ne changent pas.

### 0.25.0

Deux options, coupées au départ. Vues en voiture en roulant le 29 décembre 2026 (118i, compteur 330).

- **Lumière liquide** (`liquide.js`, Réglages > Conduite) : la couleur monte dans les arcs quand la voiture accélère,
  redescend quand elle freine, et passe du côté opposé au virage. Elle suit les forces mesurées par la voiture ; sans
  mesure, la bande redevient normale. Le clignotant et le passage de rapport passent devant. Elle remplace
  « Suit l'aiguille » : allumer l'une éteint l'autre.
- **Vue live** (`live.js`, Gauche) : ta voiture vue de derrière, sur la route que la caméra voit. Les lignes et les
  virages suivent la caméra, la voiture de devant est placée à la distance mesurée, le clignotant clignote sur ta voiture.
  - Une ligne que la caméra ne voit pas est grise, comme sur l'élément Route.
  - Les voitures des autres voies ne sont pas dessinées : ARCANA ne les connaît pas.
  - Les feux de la voiture de devant sont gris : ARCANA ne sait pas si elle freine.
  - Les pointillés défilent à la vraie vitesse, mais leur place exacte sur la chaussée n'est pas mesurée.
  - Jour ou nuit : la voiture le dit (`statusDayNightChangeOver`). Le jour, route et voiture claires ; la nuit, tout
    s'assombrit et la voiture prend un reflet de la couleur de la bande.
  - C'est un dessin, pas une aide à la conduite.
- Les deux s'effacent comme le reste : mesure perdue, ARCANA figée, appel, alerte ou porte ouverte.

Les versions d'avant sont dans l'[historique](HISTORIQUE.md).

## Les 18 compteurs : comment ils sont mesurés

- **330 / 8 :** relevé sur des photos de la voiture d'essai, et vu en voiture.
- **Les autres :** dix-neuf photos de voitures différentes, redressées. La ligne blanche de série y est la même partout
  (écart médian de 0,3 à 0,6 px), les huit nombres de gauche et les graduations aussi. Onze compteurs sont vus en photo ;
  les sept autres assemblent un cadran de gauche et un cadran de droite déjà mesurés. Les photos viennent de pages
  publiques et ne sont pas dans ce dépôt.
- **Rien de caché :** la bande est posée sur l'anneau de couleur BMW. La ligne du bord, les graduations, les chiffres,
  READY, OFF, CHARGE et BOOST restent visibles.
- **Cadran « Power » :** l'arc de droite ne suit pas l'aiguille, la voiture n'envoie pas la puissance à ARCANA.
- **Pas pris en charge :** les vues Sport et Track des vraies M, où le compte-tours passe au centre, et l'Alpina 340.

## Sécurité

- **Rien d'opaque hors de la bande et des pages.** Aucun masque sur le compteur, aucune carte hébergée.
- **Pas d'écran noir :** un calque est créé invisible, et montré seulement une fois tout son contenu reçu.
  Au redémarrage, on repart du compteur BMW seul.
- **ARCANA figée : tout est fait pour s'éteindre seul** en 2 s environ, sans elle. Vérifié sur ordinateur, jamais
  provoqué en voiture. Diagnostic > Détails, « Sécurité gel », dit si la voiture le permet.
- **Voiture éteinte : aucune question,** elle peut s'endormir. ARCANA écoute l'état de la voiture et la mise en veille
  de l'écran central.
- **Écran :** ARCANA ne règle ni la luminosité ni le rétroéclairage. Elle dessine là où BMW affiche déjà ses cadrans, et
  rien de plus clair que le blanc de BMW.
- **Très peu de choses écrites dans la voiture :** tes réglages et leur copie de secours, les logos de douze radios, la
  lecture du compteur si tu la demandes, et un petit journal (512 Ko au plus). Rien ne sort de la voiture.
- **Images reçues :** taille, mémoire et durée limitées. Une image anormale est ignorée.
- **Un doute, et tout se cache :** vitesse perdue, erreurs répétées, service coupé, surveillance qui se
  déclenche, voiture verrouillée.
- **Réglages bloqués au-dessus de 3 km/h,** ou si la vitesse est inconnue. Le retour au compteur
  d'origine marche toujours. En roulant, seules changent les couleurs demandées avant : options de
  conduite, mode, pochette.
- **Lumière fixe pour les rouges.** Seuls les clignotants bougent, avec ceux de la voiture.
- **Lecture seule :** aucun codage, aucun VIN, aucune position, aucune télémétrie, aucun réseau.

Signaux lus : [`SIGNAUX.md`](SIGNAUX.md). Voitures : [`COMPATIBILITY.md`](COMPATIBILITY.md).

## Ce qu'ARCANA ne fait pas, et pourquoi

- **Carte dessinée par ARCANA :** l'outil Maps on cluster le fait déjà. ARCANA le règle, rien de plus.
- **Affichage tête haute :** celui de BMW porte la vitesse et les alertes. Il reste intact.
- **Paroles des chansons :** textes protégés, réseau nécessaire, et on ne lit pas en conduisant.
- **Feux tricolores et panneaux :** leurs codes changent d'une voiture à l'autre, et une erreur serait dangereuse.
- **Thèmes de jeux, de films ou de marques :** jamais. Les couleurs et les formes sont originales.
- **Compte, activation, VIN, télémétrie :** jamais.

## Installation

Dans le Store de la voiture : **Réglages**, **Ajouter une source**, `alexbxl666/arcana`, branche
**main**, puis installer **ARCANA**. Il faut un iDrive 7 avec le MGU Store et `cluster-render`, et un
compteur 100 % numérique. Le Store construit l'application dans la voiture avec `kit/tools/build.py`.

## Essai garé, avant de rouler

1. Contact mis, ouvrir ARCANA, toucher son compteur, puis un preset : la bande suit les deux arcs, les
   chiffres se lisent, les voyants aussi. Si elle est décalée : Réglages > Bande.
2. Couper **Couleurs** en haut à droite : le compteur d'origine revient aussitôt. Rallumer.
3. Réglages > Conduite : allumer **Clignotants**, puis mettre le clignotant gauche, le droit, et les
   feux de détresse. Tout doit s'éteindre avec eux.
   Ouvrir une porte : ARCANA disparaît, puis revient 2 s après l'avoir fermée, si la voiture le signale.
4. Appui court sur **BC** : la page de droite change.
5. Réglages > Diagnostic : la phrase du haut dit si tout va bien. Dans « Détails », « Sécurité gel »
   doit dire « active ».
6. Ensuite seulement, un petit trajet connu.

## Développement

```sh
node tests/test.js                         # tous les essais, dix minutes environ, Node 8.9 ou plus
FILTRE=radio node tests/test.js            # seulement ceux dont le nom contient « radio »
python3 kit/tools/build.py arcana          # paquet installable, dans dist/ (il faut le dossier oap-sdk)
python3 kit/tools/test_fit_to_unit.py      # adaptation aux signaux de la voiture
```

`apps/arcana/` : `main.js` (signaux, réglages, saisies), `core.js` (décodage et péremption),
`overlay.js` (compteur), `bande.js` et `vie.js` (bande et effets), `conduite.js` (clignotants),
`efface.js` (s'effacer), `marche.js` (questions à la voiture), `calage.js`, `suivi.js`,
`gauche.js`, `bc.js`, `centre.js` (les trois parties), `screens.js` (écran central), `couleurs.js`,
`langue.js`, `langues.js`, `unites.js`, `media.js`, `station.js`, `avis.js`, `compteur.js`,
`liquide.js`, `live.js`, `jauges.js`, `logos.js`, `cluster_client.js` (protocole de dessin).

`tests/` : `test.js` (les essais), `faux_service.js` (un faux `cluster-render`, qui refuse ce que le vrai refuse), `vrai.js`
(les mêmes dessins envoyés au vrai service compilé sur ordinateur, `HOTE=chemin/host_service node tests/vrai.js`). Rien de
tout cela n'est installé dans la voiture.

`kit/` : kit de construction, licence MIT. `sh tools/vendor_kit.sh --verifie` le compare à son origine ; les
modifications d'ARCANA sont dans `tools/kit-arcana.patch`.

Projet non affilié à BMW AG. Usage sur sa propre voiture, à ses risques.
