# F40 Widgets + ARCANA — compteur et couleurs pour BMW F40 (iDrive 7)

![Gratuit](https://img.shields.io/badge/prix-gratuit-2ea44f)
![Licence MIT](https://img.shields.io/badge/licence-MIT-blue)
![Sans VIN](https://img.shields.io/badge/VIN-jamais%20lu-8a3fea)
![Sans télémétrie](https://img.shields.io/badge/t%C3%A9l%C3%A9m%C3%A9trie-aucune-555)
![ARCANA 0.5.2](https://img.shields.io/badge/ARCANA-0.5.2-d93ad0)
![F40 Widgets 0.9.0](https://img.shields.io/badge/F40%20Widgets-0.9.0-3290f5)

**Deux applications gratuites et open source pour BMW Série 1 F40,
via le mgu Store.** Fait pour le peuple : pas de paiement, pas
d'activation, **aucune récupération de VIN**, aucune télémétrie,
aucun compte à créer. Le code est public, sous licence MIT —
lisez-le, essayez-le, remontez les bugs, proposez des améliorations.

Développé sur une **BMW 118i F40 de 2021, boîte manuelle, iDrive 7,
sans HUD**.

| Application | Ce qu'elle fait | Version |
|---|---|---|
| **ARCANA** | Couleurs dégradées sur les arceaux du compteur **d'origine**, chiffres BMW intacts, menu de droite (musique, pneus, températures) au bouton BC | 0.5.2 |
| **F40 Widgets** | Compteur ID8 Road complet, Waze en grand au centre | 0.9.0 manuelle / 0.3.0 auto |

> Projet communautaire, non affilié à BMW AG. À installer et tester
> **voiture garée**, sur votre propre voiture et à vos risques. Le
> retour au compteur BMW d'origine reste toujours disponible.
> **ARCANA 0.5.2 : bande shader pleine résolution, zéro mémoire pixel, repli image pleine résolution découpé sans flou** (0.4.3 corrigeait le premier test garé de la 0.4.2 (calque
> refusé mémoire pixel, écran coupé) : tests hors voiture verts,
> retest garé à faire (procédure plus bas).

---

## ARCANA — les arceaux prennent la couleur, le compteur reste BMW

Une bande dégradée posée sur les arcs du compteur d'origine
(échelle 330 / compte-tours 8), **sans redessiner aucun chiffre** :
centre, bas, voyants et graduations BMW restent entièrement
visibles dessous. Hors bande, le calque est 100 % transparent.

![ARCANA — compteur Sunset et Nuit](previews/arcana-compteur-sunset-nuit.svg)

*Rendus d'exemple générés par le même code que l'application, pas
des photos.*

### L'écran central, violet et rose, facile au contrôleur

Menu à gauche, grande roulette de pastilles, onglets
**One colour / Hue / Presets**, rangées **From / To**, aperçu des
deux arcs en direct avec **0** et **N** (manuelle), presets en
pilules, boutons **CLUSTER OFF / Settings** :

![ARCANA — écran central violet](previews/arcana-ecran-central-violet.svg)

### 8 palettes Presets, un appui

**M fade · M stripes · Ice · Sunset · Aurora · Toxic · Mono · Nuit**
— échantillonnées, 8 stops du bas vers le haut de l'arceau,
épaisseur 27 px, halo 20 px, intensité 75 % (Mono 65 %), zones des
chiffres atténuées pour rester lisibles :

![ARCANA — les 8 palettes Presets](previews/arcana-presets-8.svg)

### Ou ta propre couleur : roulette Hue De → Vers

24 couleurs nommées à la roulette, rangées De/Vers synchronisées,
aperçu en direct — ou **One colour**, une seule teinte sur toute la
bande :

![ARCANA — roulette Hue De vers Vers](previews/arcana-roulette-hue.svg)

### Fonctions ARCANA

- **Presets / One colour / Hue** : trois modes, choix garé au
  contrôleur iDrive ou au tactile, application en direct.
- **Calibration** : épaisseur, halo, intensité, décalages X/Y,
  échelle — réglés garé, pour que la bande suive exactement tes arcs.
- **Menu BC droit** (commodo gauche, réglage **off par défaut**,
  à activer garé) : **appui court = BC natif BMW inchangé**,
  **appui long** = page temporaire (~8 s) **design natif
  d'origine, aucun redesign** — aucune carte, aucun fond, textes
  blanc/gris — Musique, Rapport **N/MANUELLE**, G-force,
  Huile/boost, Pneus, Températures, Mode conduite. **Seuls
  accents palette** : progression musique, barres températures,
  points pneus, icône musique teintée. Valeurs absentes =
  en attente, rien d'inventé. **Appui très long garé** = palette
  suivante. Les pages BC natives changent en parallèle,
  l'application ne peut ni les empêcher ni les masquer.
- **Palette selon mode conduite réel** (option, off par défaut) :
  Comfort = Sunset, Sport = M, Eco Pro = Ice, signal frais
  seulement, aucun mode inventé.
- **Diagnostic** écran central : musique titre/artiste, régime,
  températures, vitesse, mode, appuis BC, état du calque.
  Pressions pneus non disponibles, jamais de valeur inventée.
- **CLUSTER OFF** : retour compteur BMW d'origine immédiat, à tout
  moment, même en roulant.

![ARCANA — menu BC natif, musique/rapport/pneus/températures](previews/arcana-menu-bc-natif.svg)

### Sécurité ARCANA

- Calque transparent hors bande et hors page BC temporaire :
  aucun fond opaque, aucune carte, aucun chiffre redessiné,
  aucun faux voyant ; menu BC en design natif, seuls accents
  palette listés ci-dessus.
- Anti-écran noir : layers invisibles jusqu'à une frame fraîche
  avec vitesse fraîche ; au redémarrage, compteur BMW seul.
- Vitesse périmée, erreurs répétées, watchdog, voiture verrouillée :
  le calque se cache, compteur BMW seul. Jamais de rendu figé
  présenté comme réel.
- Réglages bloqués en roulant ou vitesse inconnue (sauf retour
  BMW/off).
- Lecture seule : aucun signal écrit vers la voiture, **aucun VIN
  lu, aucune télémétrie, aucun réseau, aucune activation**.

Détail complet, limites et raisons des exclusions :
[docs/ARCANA.md](docs/ARCANA.md).

### Installer ARCANA (mgu Store)

1. Dans le Store, ajoute la source
   `alexbxl666/f40-cluster-widgets` si ce n'est pas déjà fait.
2. Cherche **ARCANA** dans la liste des applications de la source.
3. **Installer**, voiture garée, contact mis.
4. Ouvre ARCANA sur l'écran central : l'écran violet s'ouvre sur
   Presets, la bande Sunset doit suivre les deux arceaux, chiffres
   330/8 lisibles.
5. Essaie les 8 presets, l'onglet Hue à la roulette, puis
   **Settings** pour calibrer si la bande ne suit pas les arcs.
6. **CLUSTER OFF** = compteur BMW seul, vérifie-le, puis rallume
   à l'arrêt.
7. Petit trajet connu seulement si tout est propre garé.

Prérequis : compteur tout digital iDrive 7, Store débloqué, service
cluster-render. Géométrie mesurée pour l'échelle 330/8 : calibre
garé si besoin.

---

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

---

## F40 Widgets — compteur ID8 Road

## Manuelle ou automatique ?

Deux applications **séparées** dans la même source du Store, pour ne jamais
saboter la version manuelle testée :

- **[Boîte manuelle — F40 Widgets 0.9.0](#boîte-manuelle--f40-widgets)** :
  libellé `MANUELLE`, aucun rapport D inventé.
- **[Boîte automatique — F40 Widgets Auto 0.3.0](#boîte-automatique--f40-widgets-auto)** :
  rapport `P` / `R` / `N` / `D1`, `D2`… **réel seulement**, lu depuis le
  signal de boîte de la voiture. Aucun rapport deviné depuis le régime et
  la vitesse : signal absent ou périmé = aucun rapport précis affiché.

Installez **une seule** des deux, celle de votre boîte.

> Projet communautaire, non affilié à BMW AG. À installer et tester
> **voiture garée**, sur votre propre voiture et à vos risques. Le retour
> au compteur BMW d'origine reste toujours disponible dans la galerie.

## À quoi ça ressemble

Exemple de rendu avec Waze en grand au centre (simulation, pas une photo) :

![ID8 Road — exemple avec Waze](previews/id8-road-waze-exemple.svg)

Rendus de la maquette ID8 Road v14 (ville et autoroute) :

![ID8 Road — rendu ville](previews/id8-road-v14-ville.svg)

![ID8 Road — rendu autoroute](previews/id8-road-v14-autoroute.svg)

## Nouveautés 0.9.0 / Auto 0.3.0

- **Bouton BC du commodo** (réglage **off par défaut**, à activer
  après test garé) : l'**appui court reste 100 % natif** (pages
  ordinateur de bord d'origine, jamais intercepté). **Appui long**
  (0,6 à 2 s, action au relâchement) : en mode Couleurs, palette
  suivante (garé uniquement) ; en ID8 Road, page d'info temporaire
  suivante. **Appui très long** (2 s et plus) : bascule
  Road ↔ Couleurs, garé uniquement (> 3 km/h ou vitesse inconnue =
  bloqué, retour BMW d'origine toujours possible à l'écran central).
  Attention : un appui long BC peut aussi réinitialiser la valeur
  BC native affichée selon le compteur — d'où le défaut off.
- **Pages d'info temporaires** (carte droite épurée, auto-effacée
  après 8 s, vitesse/panneaux/Waze/voyants toujours visibles) :
  **Musique** (titre/artiste seulement, aucune parole affichée),
  **Moteur** (régime, `MANUELLE` sans rapport inventé — rapport
  réel en automatique —, huile/refroidissement, carburant),
  **Pneus**, **Mode / palette**. En mode Couleurs, la carte est
  temporaire en haut à droite et ne couvre jamais durablement le
  centre, le bas ou les voyants.
- **Pressions pneus TPMS en Diagnostic d'abord** : signal optionnel
  lu en lecture seule, pressions/cibles/températures affichées
  seulement si la voiture les envoie réellement ; sinon page Pneus
  « en attente du signal », jamais de valeur inventée.
- **Palette liée au mode de conduite réel** (réglage off par
  défaut) : mapping réglable SPORT / COMFORT / ECO PRO à l'écran
  central. Les 3 palettes sont **pré-rendues garées** (cache borné
  à 3) : une bascule de mode en roulant n'applique que du déjà
  prêt, aucun calcul lourd ; non pré-rendue = différée à l'arrêt.
  Le repli manuel de mode ne déclenche jamais la palette.
- **Garde anti-écran-noir renforcée** : watchdog à 2,5 s, erreurs
  de rendu persistantes dès 5 = effacement complet, retour BMW
  d'origine forcé et message à l'écran central, jamais un rendu
  figé présenté comme réel.
- **Non fait, en toute honnêteté** : fermer/rouvrir Waze au bouton
  BC par déshébergement — cela renégocie le layout du téléphone
  (déconnexion CarPlay perçue), donc pas fiable ; la bascule très
  long Road ↔ Couleurs garée est la voie sûre. Compte-tours HUD :
  aucune cible HUD prouvée sur cette voiture, aucun layer HUD créé,
  le HUD BMW natif reste intact (ligne Diagnostic dédiée).

![Nouveautés 0.9.0 — page BC temporaire et palettes par mode](previews/nouveautes-0.9.0.svg)

*Rendu d'exemple simulé, pas une photo. Tests hors voiture verts ;
premier essai **voiture garée** : mise à jour Store, Diagnostic
(BC compté, TPMS), activer les appuis longs BC dans les réglages,
tester court/long/très long à l'arrêt, retour Off vérifié.*

## Nouveautés 0.8.1 / Auto 0.2.1

- **Palettes échantillonnées sur captures réelles** : Sunset, Ice,
  Aurora, Toxic, M et Mono en 8 stops du bas vers le haut de
  l'arceau, épaisseur 27 px, halo 20 px, intensité 75 % par défaut
  (Mono 65 %). Chiffres d'origine toujours lisibles, zones chiffres
  atténuées.
- **Roulette de couleurs** sur l'écran central : 24 pastilles
  nommées en cercle, tournable au contrôleur iDrive (Suivant tourne
  la roulette quand elle a le focus, Appliquer valide) et au tactile
  direct sur chaque pastille.
- **Trois modes** : **Une couleur** (bande unie), **Dégradé**
  (rangées **De** / **Vers** synchronisées avec la roulette, du bas
  vers le haut de l'arceau) et **Presets** (les 6 palettes).
  Aperçu miniature des deux arceaux mis à jour en direct.
- Réglages épaisseur, halo, intensité et calibration inchangés,
  bloqués en roulant ou vitesse inconnue, retour BMW d'origine
  toujours possible. ID8 M toujours en pause.

![Nouveautés 0.8.1 — roulette De/Vers sur l'écran central et compteur Sunset](previews/nouveautes-0.8.1.svg)

*Rendu d'exemple simulé, pas une photo. Tests hors voiture verts ;
premier essai **voiture garée** : mise à jour dans le Store, mode
Couleurs, essayer Presets puis Dégradé à la roulette, photo compteur
+ écran central, calibration des arceaux, retour Off / Road vérifié.*

## Nouveautés 0.8.0 / Auto 0.2.0

- **Mode Couleurs** : une bande dégradée seule, posée sur les arceaux
  du compteur d'origine (géométrie 330 / 8). Aucun chiffre redessiné,
  centre, bas et voyants BMW intacts, calque 100 % transparent hors
  bande. Six palettes : **Sunset, Ice, Aurora, Toxic, M, Mono**.
- **Écran central facile** : aperçu miniature des deux arceaux aux
  mêmes couleurs, grosses pastilles de palettes, réglages épaisseur,
  halo, intensité et calibration (décalage X/Y, échelle), au
  contrôleur iDrive ou au tactile. Changements bloqués en roulant
  ou vitesse inconnue, retour BMW d'origine toujours possible.
- **ID8 M en pause** : retiré du sélecteur car loin d'être prêt.
  Le code est conservé mais inaccessible ; un réglage existant
  ID8 M migre automatiquement vers ID8 Road.
- Sélecteur : **BMW d'origine (off) / ID8 Road / Couleurs**
  (automatique : ID8 Road Automatique / Couleurs).

![Nouveautés 0.8.0 — écran central Couleurs, palettes et aperçu arceaux](previews/nouveautes-0.8.0.svg)

*Rendu d'exemple simulé, pas une photo. Tests hors voiture verts ;
premier essai **voiture garée** : mise à jour dans le Store, mode
Couleurs, photo compteur + écran central, calibration des arceaux,
retour Off / Road vérifié. La géométrie des arceaux est mesurée sur
photo redressée : un ajustement garé sera probablement nécessaire
avant de rouler avec.*

## Nouveautés 0.7.6 / Auto 0.1.3

Trois corrections issues de retours en conditions réelles :

- **Panneau de limitation persistant** : c'est l'état affiché par BMW
  qui passe en premier, plus le panneau caméra brut qui disparaissait
  quelques mètres après le panneau. La limitation reste affichée
  jusqu'au prochain panneau ou une fin de limitation explicite
  (bornée à 10 min / 10 km), comme le compteur d'origine.
- **Limiteur / régulateur lisible** : la cible réelle s'affiche à
  gauche, au niveau exact de l'échelle — 30, 31, 32, appui long 40 —
  jamais un incrément « +1 ». Ligne verte épaisse à hauteur exacte de
  la consigne, qui suit les +/− au volant.
- **Lane assist honnête** : logo vert uniquement quand le guidage est
  réellement actif et à partir de 70 km/h. En dessous, ou quand le
  système est indisponible (pluie, lignes perdues), aucun logo :
  pas de vert trompeur à basse vitesse.

![Nouveautés 0.7.6 — panneau persistant, cible limiteur et ligne verte, lane assist actif](previews/nouveautes-0.7.6.svg)

*Rendu d'exemple simulé, pas une photo. Tests hors voiture verts
(21 159 assertions + overlay + automatique) ; premier essai
**voiture garée**, la version n'est pas présentée comme prouvée en
roulant tant qu'elle n'a pas été validée garée sur la voiture.*

## Boîte manuelle — F40 Widgets

## Ce que ça fait

Un compteur plein écran dans l'esprit ID8 Road, adapté à une F40
manuelle :

- hexagone bleu/rouge plein compteur, contour intérieur bleu lumineux,
  chevrons à deux angles par côté, barres extérieures lumineuses ;
- échelle vitesse **0–320 km/h** (km/h uniquement, aucun mph) et
  compte-tours **0–8**, remplissage montant calculé depuis la valeur
  réelle, trait blanc à hauteur exacte, graduations ;
- régime digital type **4,0 MANUELLE** — aucun rapport D1–D8 inventé,
  c'est une boîte manuelle ;
- **carte Waze en grand au centre**, hébergée derrière les instruments,
  côtés fumés en dégradé, localisation centrée au milieu, carte jusqu'aux
  lignes bleues du bas à gauche et à droite ;
- bas transparent sous la montée centrale : les informations natives BMW
  dessous (voiture, ceinture, total km, rue, heure, autonomie, N,
  température extérieure) restent visibles ;
- jauges essence et température moteur visuelles, logo M en contour
  discret, mode de conduite réel SPORT / COMFORT / ECO PRO ;
- **panneau de limitation reconnu** affiché en coin discret quand le
  signal de la voiture le fournit ;
- **régulateur / limiteur** : pastille SET/LIM, consigne et flèche de
  consigne sur l'échelle quand le signal est actif (point vert confirmé
  en voiture sur la F40 de développement) ;
- **feu tricolore** petit et discret, affiché uniquement quand une source
  réelle de la voiture le signale, et qui disparaît proprement dès qu'il
  n'y a plus de feu — aucun feu inventé ;
- **musique** titre + chanteur en haut au milieu, juste sous le cadre
  bleu, visible en même temps que Waze, accents et apostrophes corrects ;
- galerie sur l'écran central : **BMW d'origine (off)** + **ID8 Road** + **Couleurs**,
  avec page Diagnostic lisible en photo.

## Boîte automatique — F40 Widgets Auto

Même compteur ID8 Road, même Waze en grand au centre, mêmes panneaux, feu
réel, régulateur/limiteur, musique et bas transparent — dans une
**application séparée** (`apps/f40_widgets_auto/`), avec son propre
manifeste. La version manuelle ci-dessus reste intacte.

Différences :

- libellé de rapport **`P` / `R` / `N` / `D1`, `D2`…** à la place de
  `MANUELLE`, uniquement depuis les signaux réels
  `VehicleInformation.statusGearboxDrive` et, en repli,
  `DataPowerTrain2` ;
- **aucun rapport deviné** : pas d'estimation régime/vitesse, pas de faux
  `D3`/`D4`. Si seul `D` est connu, seul `D` s'affiche ; si le signal est
  absent ou périmé, aucun rapport précis ne s'affiche ;
- shift lights **désactivés par défaut** en automatique ;
- rapport visible dans la page **Diagnostic** (valeur, âge, brut) pour les
  retours d'essai.

Version **0.3.0** : tests hors voiture verts, **pas encore testée sur une
vraie F40 automatique**. Premier essai **garé** : installer **F40 Widgets
Auto**, vérifier `P` puis `R`/`N`/`D` à l'arrêt, photo compteur +
Diagnostic, retour BMW d'origine vérifié. Retours bienvenus en issue
GitHub — **sans jamais envoyer votre VIN**.

## ID8 M — en pause

La vue **ID8 M** est **en pause** depuis la 0.8.0 : loin d'être
prête, elle est retirée du sélecteur. Le code reste dans le dépôt
mais inaccessible depuis la galerie et les réglages.

## Gratuit, sans VIN, open source

- **100 % gratuit.** Pas de licence par voiture, pas d'activation, pas de
  fonction verrouillée derrière un paiement.
- **Aucun VIN récupéré, lu ou envoyé.** L'application ne demande pas le
  VIN, ne l'affiche pas et ne le transmet nulle part.
- **Aucune télémétrie, aucun réseau applicatif, aucun compte.**
- **Lecture seule** : aucun codage de calculateur, aucune écriture dans
  la voiture.
- **Open source sous licence MIT** (voir `LICENSE`) : usage, copie,
  modification et redistribution libres, avec le copyright conservé.

## Installation (mgu Store)

Prérequis : une BMW F40 iDrive 7 débloquée avec le mgu Store,
cluster-render et Maps on cluster installés (Waze/Maps dans le combiné).

1. Dans la voiture, ouvrir le **Store**.
2. **Settings → Add source** → `alexbxl666/f40-cluster-widgets`,
   branche **main** (pas Releases).
3. Installer **F40 Widgets** (manuelle) **ou F40 Widgets Auto**
   (automatique), redémarrer l'unité si le Store le demande.
4. Ouvrir l'application installée sur l'écran central, choisir **ID8 Road**
   (ou **ID8 Road Automatique**),
   puis reconnecter l'iPhone/CarPlay pour appliquer le layout carte.
5. **Tester garé d'abord** : photo du compteur, page Diagnostic,
   coups de gaz à l'arrêt, retour **BMW d'origine (off)** vérifié.
   Ne roulez pas avec tant que le test garé n'est pas propre sur votre
   voiture.

Compatibilité : manuelle prouvée sur la F40 de développement ci-dessus.
Automatique 0.3.0 pas encore prouvée sur une vraie F40 automatique.
Sur une autre configuration, ce n'est pas garanti : les signaux
panneaux/feu/voie/rapport dépendent de ce que votre voiture publie
réellement. Voir
`COMPATIBILITY.md` pour l'audit complet et `docs/SIGNAUX.md` pour le
détail des signaux.

## Retours, essais et bugs bienvenus

Vous l'essayez ? Les retours sont ouverts et bienvenus, surtout :

- modèle exact, année, boîte, options utiles (HUD, caméra, assistance) ;
- version installée (visible dans le Store / Diagnostic) ;
- photo du compteur garé et photo de la page **Diagnostic** ;
- ce qui marche, ce qui ne marche pas, et comment le reproduire.

Ouvrez une **issue GitHub** sur ce dépôt pour remonter un bug ou un
retour d'essai. **N'envoyez jamais votre VIN**, ni photo de document,
ni coordonnée personnelle dans une issue : ils ne servent à rien ici.
Les bugs remontés proprement seront regardés et corrigés quand c'est
possible, sans promesse de délai — c'est un projet communautaire gratuit.

## Sécurité

- Changement de design **bloqué en roulant** (> 3 km/h ou vitesse
  inconnue), sauf le retour au compteur BMW d'origine, toujours possible.
- Fail-safe : données périmées, erreur ou watchdog = compteur maison
  caché immédiatement, compteur BMW d'origine de retour.
- Aucune fausse donnée : panneau, feu, voie ou consigne absents =
  rien d'inventé à l'écran.
- Mode démo uniquement garé, étiqueté DEMO, coupé dès que la voiture
  bouge.
- Désactivation propre : **BMW d'origine (off)** dans la galerie, ou
  désinstallation depuis le Store.

## Architecture

```
mgu-repo.json                 source repo-tree lue par le Store
apps/f40_widgets/             MANUELLE 0.9.0
apps/f40_widgets_auto/        AUTOMATIQUE 0.3.0, app séparée, même base
  app.json                    manifeste, signaux (_optional), réglages
  main.js                     galerie/diagnostic, abonnements, verrous
  presets.js                  galerie : ID8 Road + Couleurs (ID8 M en pause)
  couleurs.js                 mode Couleurs : bande dégradée sur arceaux d'origine
  bc.js                       bouton BC : appuis longs, pages temporaires
  id8.js                      géométrie/instruments ID8 Road
  core.js                     décodage signaux, timeouts, apprentissage feu
  draw.js                     dessin en opérations (voiture + aperçus SVG)
  screens.js                  galerie + diagnostic écran central
  overlay.js                  boucle compteur fail-safe, diff pixels
  fx.js                       régime/vitesse en layers effect (uniforms)
  cluster_client.js           client original du protocole cluster-render
  icon.png
kit/                          MGU App Kit MIT intégré (licence dans kit/)
tools/test_all.js             tests hors voiture (node tools/test_all.js)
tools/test_overlay.js         tests overlay
previews/                     aperçus générés
COMPATIBILITY.md              audit de compatibilité
docs/SIGNAUX.md               détail des signaux
NOTICE.md                     attributions et licences tierces
```

## Tests

```sh
node tools/test_all.js
node tools/test_overlay.js
node tools/test_auto.js
```

Tests hors voiture verts : manuelle 0.9.0 (assertions noyau +
régressions 0.7.6 + Couleurs/roulette + BC/pages/TPMS/mode/watchdog),
overlay (bascule Road/Couleurs, page BC, erreurs persistantes),
automatique (rapport réel + Couleurs + BC/TPMS). Le package
se valide ensuite par l'installation Store sur l'unité (build sur place).

## Licence et copyright

Copyright © 2026 Alex.

Code de cette application sous **licence MIT** (voir `LICENSE`) :
utilisation, copie, modification, fusion, publication, distribution et
sous-licence libres, à condition de conserver l'avis de copyright et
l'avis de permission. Logiciel fourni « tel quel », sans garantie
d'aucune sorte.

Le kit intégré dans `kit/` garde sa propre licence MIT et ses
attributions (voir `NOTICE.md`). Projet non affilié à BMW AG ; BMW, M et
les noms associés appartiennent à leurs propriétaires respectifs.
