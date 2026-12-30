# ARCANA

Une bande de couleur sur les arcs du compteur BMW d'origine (iDrive 7). Aucun chiffre n'est
redessiné : le centre, les voyants et les aiguilles BMW restent dessous, et tout ce qui n'est pas
la bande est transparent. Gratuit, licence GPL-3.0.

![Vraie photo, voiture garée, carte floutée](../previews/arcana-car.jpg)

## Fonctions (0.26.0)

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
| **Réglages > Options** | Page de droite, palette par BC, plus douce la nuit, langue, unités, « Ça marche ? » |
| **Réglages > Compteur** | Le dernier nombre de chaque arc : 18 compteurs d'origine. Le 330 / 8 est vu en voiture, les autres sont à l'essai |
| **Réglages > Diagnostic** | L'état de chaque signal, puis les détails. En français ou en anglais |

L'interrupteur **Couleurs**, en haut à droite de chaque page, rend le compteur d'origine d'un appui,
même en roulant.

Si plusieurs options de conduite parlent en même temps, un arc n'en montre qu'une, dans cet ordre :
passage de rapport, clignotant, moteur froid.

![Options de conduite, simulation posée sur une vraie photo](../previews/arcana-driving.jpg)

*Simulation : le vrai dessin d'ARCANA posé sur une photo, avec des vitesses d'exemple.*

## Nouveautés ARCANA 0.26.0

Essayée sur ordinateur seulement : pas encore vue en voiture.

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
- **Nouveaux noms de presets** : Braise, Tricolore, Glacier, Horizon, Boréal et Volt remplacent M fade, M stripes, Ice,
  Sunset, Aurora et Toxic. Les couleurs et tes réglages ne changent pas.

## Nouveautés ARCANA 0.25.0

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

## Nouveautés ARCANA 0.24.2

- **Élément Route plus calme** (`gauche.js`) : les deux lignes restent toujours dessinées, en gris. Une ligne
  s'éclaire quand la caméra la voit depuis 0,6 s, et s'éteint en douceur après 1,5 s sans elle. Une ligne non vue
  suit sa voisine, à la largeur de la voie. Avant, une rue sinueuse faisait passer de deux lignes à une, puis à l'autre.
- **Nouveau dessin de la route** : au compteur, chaque pixel est calculé. Lignes nettes, tirets réguliers de 3 m, et
  une lueur de la couleur de la bande au bord des lignes vues, à la place du fond uni.
- **Voiture de devant** : gris foncé, elle attire moins l'œil. Feux gris. Rouges, ils pouvaient faire croire qu'elle freinait ; ARCANA ne le sait pas.

## Nouveautés ARCANA 0.24.1

Corrections trouvées en relisant le code. Aucune nouveauté, rien ne change à l'écran.

- **Heure de la voiture corrigée après le démarrage** (`horloge.js`) : si elle reculait, les pages du compteur et
  l'écran central pouvaient garder d'anciennes valeurs, le temps du recul. ARCANA compte maintenant avec une horloge
  qui ne recule jamais. Seule la page Horloge lit encore l'heure de la voiture.
- **Démarrage plus court** (`bande.js`) : les 18 compteurs de la 0.24.0 refaisaient les mêmes calculs. Mesuré sur
  ordinateur : 0,03 s au lieu de 0,12 s.
- **Une erreur imprévue ne peut plus arrêter ARCANA depuis une minuterie** (`main.js`) : BMW peut effacer les réglages
  d'une application qui s'arrête seule. Aucun cas connu.
- **Page de réglages du Store** : rallumer ARCANA en roulant est refusé, l'éteindre reste permis. Changer de
  compteur y remet aussi le calage à zéro.
- **G-force** : si un des deux capteurs se tait, le point disparaît au lieu de se placer à zéro.
- **Choix du compteur** : un choix commencé puis abandonné ne reste plus sélectionné.

## Nouveautés ARCANA 0.24.0

- **18 compteurs d'origine iDrive 7** (`couleurs.js`) : à gauche 330, 260 ou 200 km/h, 200 ou 160 mph ; à
  droite 8 (M), 7 (4 cylindres), 7 un peu avant le bout (6 cylindres), 6 (diesel), 100 (« Power » sans BOOST,
  hybride léger et iX3) ou BOOST (hybride rechargeable). On touche les deux derniers nombres, le compteur se
  dessine avec tous ses chiffres, puis « C'est le mien ».
- **Comment ils sont mesurés :** dix-neuf photos de voitures différentes, redressées. La ligne blanche de série
  y est la même partout (écart médian de 0,3 à 0,6 px), les huit nombres de gauche et les graduations aussi.
  Onze compteurs sont vus en photo ; les sept autres assemblent un cadran de gauche et un cadran de droite déjà
  mesurés (260 / 7 avant le bout, 330 avec 7 au bout, 6, 100 ou BOOST, 160 avec 6 ou 100).
  Les photos viennent de pages publiques et ne sont pas dans ce dépôt.
- **Place exacte sur l'écran corrigée** pour tous les compteurs de série : une photo où l'on voit à la fois le
  bord de l'écran et des dessins d'ARCANA de taille connue donne les vrais pixels. Sur l'hybride de la 0.23.0,
  la bande était environ 20 px trop à droite côté gauche. Le calage d'un compteur de série repart donc de zéro,
  une seule fois. Le 330 / 8 ne change pas.
- **Rien de caché :** sur tous les compteurs de série, la bande est posée sur l'anneau de couleur BMW. La ligne
  du bord, les graduations, les chiffres, READY, OFF, CHARGE et BOOST restent visibles.
- **Compteur en miles :** la bande suit aussi l'aiguille de gauche.
- **Vues Sport et Track des vraies M :** pas prises en charge, le compte-tours y passe au centre. Alpina 340 : pas mesuré.
- **Pas encore vus en voiture**, sauf le 330 / 8.

## Nouveautés ARCANA 0.23.0

- **Compteur des hybrides rechargeables** (`hyb260`, dans `couleurs.js`) : 260 à gauche, « Power » à droite.
  Suite au premier retour d'une autre voiture, une Série 3 G20 330e : les découpes prévues pour les chiffres
  d'un compte-tours tombaient à côté de 100, 80, 60, 40, 20, CHARGE et BOOST.
- **Comment il est mesuré :** ARCANA était affichée sur la photo. La place de ses découpes et de sa page
  G-force est connue au pixel, elles ont donc servi à redresser l'image. Tout le compteur y est dessiné 2 %
  plus petit que sur la F40 ; les graduations retombent aux mêmes endroits à 0,2 % près.
- **Rien de caché sur ce compteur :** la bande commence 17 px à l'intérieur de la ligne blanche, pile sur
  l'anneau de couleur BMW. La ligne du bord, bleue jusqu'à la vitesse possible en électrique, et les
  graduations restent visibles. Les mots CHARGE, BOOST, OFF et READY sont dégagés aussi.
- **Preset « Ambre BMW »** : l'ambre des instruments BMW, demandé par ce conducteur.
- **Bas des arcs du 260 et de l'hybride :** un fondu arrondi au lieu d'un angle droit (`PIED`, `COIN`).
- **L'arc de droite ne suit pas l'aiguille** sur ce compteur : la voiture n'envoie pas la puissance à ARCANA.
- Changer de compteur remet le calage à zéro : celui d'un autre compteur ne vaut rien.
- **Pas encore revu en voiture.**

## Nouveautés ARCANA 0.22.0

Correction des risques trouvés en relisant tout le code, et une nouveauté : ARCANA s'efface pour BMW.

- **Si ARCANA se fige, tout s'éteint seul** (`overlay.js`, `bande.js`, `horloge.js`). Chaque dessin porte
  une heure limite, repoussée toutes les 0,4 s. C'est le service de dessin qui fait avancer l'heure, pas
  ARCANA : figée, elle ne la repousse plus, et il ne reste aucun pixel après 2 s environ. Les pages, avant
  de simples images, passent par un programme graphique pour en profiter.
- **Calque refusé** : caché et supprimé tout de suite. Avant, il pouvait rester affiché.
- **Clignotants** (`conduite.js`) : quatre signaux écoutés au lieu d'un, et l'état relu chaque seconde. Si la
  voiture bat la mesure, 2 s de silence éteignent la vague. Sinon, 60 s au plus d'un côté et 5 min en
  détresse, au lieu de 20 min.
- **Voiture éteinte, zéro question** (`marche.js`). Contact coupé, seule la vitesse est demandée, dans la
  minute qui suit un appui sur l'écran d'ARCANA. Verrouillée : jamais. Allumée, seulement ce qui est
  affiché : 3 questions par seconde en affichage simple, contre 35 avant.
- **S'efface pour BMW** (`efface.js`), allumé au départ : appel qui sonne, porte ouverte, alerte affichée.
  Une alerte ne cache pas ARCANA plus de 30 s. Se coupe dans Réglages > Conduite.
- **Diagnostic** (`suivi.js`) : une phrase en haut, puis chaque signal : reçu, en attente, trop ancien,
  refusé, absent. Le reste est dans « Détails ».
- **Calage guidé** (`calage.js`) : Réglages > Bande. Des traits verts au compteur, trois questions, aucun
  chiffre à comprendre. À l'arrêt seulement.
- **Trait de la limite de vitesse retiré**, avec son signal.
- Demande `cluster-render` 0.8.19 ou plus récent.
- **Pas encore vu en voiture.** Vérifié sur ordinateur : tests automatiques avec Node 8, vrai service de
  dessin avec un écran simulé, programme graphique comparé à la référence.

## Nouveautés ARCANA 0.21.0

- **Langue et unités de la voiture** (`langue.js`, `langues.js`, `unites.js`) : neuf langues, km/h
  ou mph, °C ou °F, bar, kPa ou psi, Nm ou lb-ft. Réglages > Options pour choisir à la main. Les sept
  langues ajoutées n'ont pas été relues par des natifs : un mot faux se corrige dans une seule ligne
  de `langues.js`.
- **Limite de vitesse** (retirée en 0.22.0) : un trait blanc à la limite que BMW affiche déjà.
  Jamais de rouge : la voiture lit parfois mal un panneau. C'est un rappel,
  pas une alarme : le panneau de la route fait toujours foi.
- **Clignotants** (`conduite.js`, `vie.js`) : une vague orange, du centre vers le côté où l'on tourne,
  au rythme de la voiture. Les deux côtés avec les feux de détresse.
- **Horloge** : l'heure que le compteur affiche lui-même, donc juste hors d'Europe aussi. Tant
  qu'elle n'est pas connue, le cadran reste sans aiguilles.
- **Une phrase quand on allume une option :** ce qu'elle fait, ou que la voiture n'a pas encore envoyé
  l'information.
- **S'installe sur plus de voitures** (`kit/tools/build.py`) : un signal que la voiture n'a pas est
  retiré à l'installation, au lieu de faire refuser toute l'application.
- **Installation plus légère :** la voiture ne télécharge que l'application et son kit, 1,5 Mo au lieu
  de 6 (`shared`, dans `mgu-repo.json`). Une page de documentation corrigée ne compte plus comme une
  mise à jour.
- **« Ça marche ? »** (`avis.js`) : un code à scanner ouvre un formulaire GitHub avec la version, le
  compteur, la langue et les unités déjà écrits. La voiture n'envoie rien.
- Compteur en mph : la question du premier démarrage porte sur l'arc de droite (8 ou 7). Pas de trait
  de limite ni d'aiguille suivie à gauche tant que ses graduations ne sont pas relevées.
- **Radio :** le nom de la station et son initiale sur les couleurs en cours. Musique : la pochette de l'album.
- **Pas encore vu en voiture.** Vérifié sur ordinateur : tests automatiques avec Node 8, la version de
  la voiture, et programme graphique comparé à la référence.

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

## Sécurité

- **Rien d'opaque hors de la bande et des pages.** Aucun masque sur le compteur, aucune carte hébergée.
- **Pas d'écran noir :** un calque est créé invisible, et montré seulement une fois tout son contenu reçu.
  Au redémarrage, on repart du compteur BMW seul.
- **ARCANA figée : tout s'éteint seul** en 2 s environ, sans elle.
- **Voiture éteinte : aucune question,** elle peut s'endormir.
- **Un doute, et tout se cache :** vitesse perdue, erreurs répétées, service coupé, surveillance qui se
  déclenche, voiture verrouillée.
- **Réglages bloqués au-dessus de 3 km/h,** ou si la vitesse est inconnue. Le retour au compteur
  d'origine marche toujours. En roulant, seules changent les couleurs demandées avant : options de
  conduite, mode, pochette.
- **Lumière fixe pour les rouges.** Seuls les clignotants bougent, avec ceux de la voiture.
- **Lecture seule :** aucun codage, aucun VIN, aucune position, aucune télémétrie, aucun réseau.

Ce qui n'est volontairement pas inclus, et pourquoi : [`AUDIT-FONCTIONS.md`](AUDIT-FONCTIONS.md).
Signaux lus : [`SIGNAUX.md`](SIGNAUX.md). Voitures : [`COMPATIBILITY.md`](COMPATIBILITY.md).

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
python3 kit/tools/build.py arcana          # paquet installable, dans dist/ (il faut le dossier oap-sdk)
python3 kit/tools/test_fit_to_unit.py      # adaptation aux signaux de la voiture
```

`apps/arcana/` : `main.js` (signaux, réglages, saisies), `core.js` (décodage et péremption),
`overlay.js` (compteur), `bande.js` et `vie.js` (bande et effets), `conduite.js` (clignotants),
`efface.js` (s'effacer), `marche.js` (questions à la voiture), `calage.js`, `suivi.js`,
`gauche.js`, `bc.js`, `centre.js` (les trois parties), `screens.js` (écran central), `couleurs.js`,
`langue.js`, `langues.js`, `unites.js`, `media.js`, `station.js`, `avis.js`, `compteur.js`,
`cluster_client.js` (protocole de dessin). `kit/` : kit de construction, licence MIT.

Projet non affilié à BMW AG. Usage sur sa propre voiture, à ses risques.
