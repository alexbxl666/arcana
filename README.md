# F40 Widgets — designs de compteur sur mesure (BMW F40, iDrive 7)

Application MGU Store pour la BMW 118i F40 2021 boîte manuelle d'Alex.
**ID8 Road gratuit, sans VIN** (maquette v10 validée par Alex le
2026-12-22) : hexagone bleu/rouge plein compteur, contour bleu intérieur,
remplissage montant calculé depuis la valeur, trait blanc, graduations,
échelle 0–320 km/h, régime 0–8 en version manuelle (4,0 MANUELLE, aucun
rapport D inventé), jauges essence/huile, logo M contour, mode de
conduite, barre basse, carte Waze hébergée au centre (host + layout
`f40_widgets/road`). Galerie propre sur l'écran central : BMW d'origine
(off) + ID8 Road, structure prête pour l'ID8 M sur la même base. Les 35
designs de la 0.1.0, rejetés, sont retirés.

Lecture seule, aucun VIN, aucune télémétrie, aucun réseau, aucun codage
de calculateur. Voir `COMPATIBILITY.md` pour l'audit complet et
`docs/SIGNAUX.md` pour le détail des signaux.

## État : version 0.5.2 ID8 Road, fx uniforms + fade régime, à tester garé

0.5.2 : musique redescendue juste au-dessus de la ligne du bas (y498, plus au niveau du bonhomme GPS), ligne basse droite sans les deux flèches de la montée, plus de voile grisé central, accents musique dessinés (Yamé, plus YAM?), coupure ~2 s en grosse accélération corrigée (signature média sans source, polls désynchronisés, brut média non journalisé). 0.5.1 : musique remontée (titre caché en 0.5.0 dans le trou entre tuiles centre, tuile basse étendue y440), bas nettoyé (un seul trait cyan, plus de rails bleus parallèles le long de la montée), fenêtre centrale fumée alpha 0.45 (natif grisé intégré, total km/rue lisibles), régime/vitesse en fade lisse (shader smoothstep 22 px + lissage 55 ms, tick 33 ms, caches segments/uniforms anti RSS/tick). 0.5.0 : fx2 confirmé en voiture (maj 148), tick max 1111 ms, retard 1150 ms, RSS max 123 Mo.
0.4.9 : petite montée centrale transparente (backdrop discard sous le contour x760–1160, fenêtre strip centrale sans masque) : l'image native dessous passe entière (total km, rue), plus de bloc noir ; bas redescendu 0.4.8 conservé, pas de crash en 0.4.8. Latence encore réduite : poll vitesse/régime 100 ms (garde une lecture en vol), tick 60 ms, tuiles fps 20, blocs diff 4×2 (simulation coup de gaz 30,3 → 23,9 Ko/frame, −21 % d'upload, débit total ~égal).

0.4.7 : retour au bas d’avant 0.4.6 (côtés droits jusqu’à y616, pas de pente dès les côtés), seule petite montée centrale en deux barres courtes comme le compteur natif (x760→830, plateau 830–1090 relevé de 24 px, x1090→1160), masque strip 0.4.5 restauré (ligne/panneau/voiture natifs masqués ; autonomie, heure, ceinture, rue, N, température seuls visibles, infos du dessous pas toutes réexposées). Anti-crash/latence 0.4.6 conservés intégralement (tick 80 ms, tuiles fps 15, régime quantifié 100 tr/min, backpressure 16 Ko, others_fps 15).

0.4.6 : audit concurrents/protocole — les rapides envoient des commandes GPU/shader ou de petites mises à jour, pas du plein écran ; contour/halos/musique passés en statique (dynamique 197 ops au lieu de ~550), aucun lissage vitesse/régime, restauration/diff/copie limités aux 4 petites zones dynamiques bandes+digitaux, tuiles fps 15, tick 80 ms max 12,5 frames/s, régime quantifié 100 tr/min, rects fusionnés, backpressure 16 Ko (stabilité crash haut régime), `others_fps:15` sur le backdrop si le hello cluster-render le connaît (Waze vidéo limité à 15/s, budget upload libéré pour le régime). Bas hexagone remonté au centre (plateau y585, pentes propres), aucun masque strip : infos natives du bas restent affichées. Inclut 0.4.4 : cause latence démontrée hors voiture — signaux frais au Diagnostic 0.4.3 (régime 27 ms) mais frames arrêtées, car chaque changement de régime redessinait les 1292 opérations plein écran (995 polygones, dégradés fumés) en JS pur : 80 ms/frame en moyenne sur VM rapide en simulation coup de gaz 900→4000, bien plus sur l'unité voiture, plus l'aperçu galerie écran central rejoué 3/s sur le même thread. Correctif : fond statique mis en cache (tout sauf vitesse/régime), par frame copie du fond + ~550 ops dynamiques (bandes, contour, digitaux, musique), diff tuiles latérales seulement en cache hit et comparaison Uint32 — simulation même coup de gaz : 37 ms/frame en moyenne (2,2× plus rapide), écart pixel vs rendu complet négligeable (~2000 octets sur 5,5 Mo, bords de contour), galerie/diagnostic réduits à 1/s. Musique : tirets bleus retirés, juste voile grisé titre + chanteur. Masque centre bas resserré (x 850–1070, y ≤ 668) pour préserver total km et nom de rue. Inclut 0.4.3 : audit latence/stabilité après photos 0.4.2 — valeurs poll périmées ignorées si un push plus frais est arrivé, file cluster-render incluant le buffer socket réel (backpressure 32 Ko, jamais de frames périmées empilées), overlay 40 ms, lissage plus réactif, galerie écran central 3/s pour libérer le CPU, anti-flicker (erreur transitoire = renvoi complet sans cacher, pause crash 1 s au lieu de 10 s, watchdog 4 s), pleine résolution et dégradés fins conservés ; masque centre bas limité au-dessus du nom de rue (rue complète restaurée, voiture native masquée) ; musique premium sans icône mélodie, titre centré + chanteur en capitales espacées entre filets. Inclut 0.4.2/0.4.1 ci-dessous.
0.4.1 (photos 0.4.0 d’Alex : barre musique noire moche, seulement « Eva », restes ancien compteur en bas) : masque strip séparé opaque sur ligne native horizontale complète gauche→droite, demi-panneau rouge/blanc bas gauche entièrement masqué (plus d’encoche), trait rouge sous le M et élément bleu/blanc extrême droite, en gardant autonomie/heure/ceinture/rue/N/température natifs ; musique titre + chanteur centrée sur voile fumé dégradé sans barre noire, visible aussi Waze allumé, sources HMI/CarPlay fusionnées pour ne plus afficher un seul champ ; latence régime ~2 s corrigée (vitesse/régime relus à 80 ms au lieu de 2 s, températures à part 5 s, overlay 20/s, tuiles fps 20, diff 32×8, lissage prudent sans extrapolation). Inclut la 0.4.0 : fond carte sans Waze plus lisible, média texte (`HmiMediaState/HMI_CID playerMetadata` + `MediaPlayer/CarPlayMedia currentItemMetadata`, manifestes communautaires exacts, optionnels, aucune pochette demandée), ligne Diagnostic Média. Inclut la 0.3.9 : mode conduite réel branché (`FES.statusFESVehicleDynamicSwitchHMI` déclaré `rs`, type exact communautaire ; en broadcast il avait refusé la 0.2.5), libellé SPORT rouge / COMFORT / ECO PRO bleu dynamique, réglage manuel en repli, ligne Diagnostic. Inclut la 0.3.8 : photo voiture 0.3.7 propre mais demandes Alex + référence carte derrière digitaux — carte large 1344×500 à (288,86) sous panneaux latéraux semi-transparents en dégradé lissé vers le centre (voile local derrière digitaux, aucun rectangle dur), textes litres et température retirés (mal positionnés, jauges visuelles propres seulement, valeurs au Diagnostic), limitation 50 discrète en coin haut-gauche de la carte au lieu du milieu, régulateur/limiteur SET branchés sur signaux réels d'affichage BMW (`displayDriverAssistanceLongitudinal`, repli FASuS, manifeste exact Cluster functions, interfaces optionnelles) avec pastille SET/LIM + consigne sous le digital vitesse et ligne Diagnostic, backdrop/tuiles arrêtés à y=640 pour rendre 6 px aux voyants natifs coupés en bas à gauche. Reconnecter l'iPhone après mise à jour pour appliquer le layout 1344×500.
0.3.7 : audit complet après photo 0.3.6 (Waze encore caché par rectangles digitaux, libellés km/h et 1/min trop descendus/chevauchement COMFORT, icône MOTEUR hachée, panneaux invisibles) et vérification aperçu pixel contre photos 0.3.4-0.3.6 — zones instruments latérales opaques intégrées à l'hexagone, fenêtre carte unique 720×500 à (600,86) entre elles avec layout assorti, aucun panneau sur la carte, digitaux agrandis dans les zones, libellés juste au-dessus de la ligne supérieure (y=62), icône thermomètre + MOTEUR + °C entiers hors jauge, limitation toujours dessinée au-dessus de la carte quand le signal est présent (la 0.3.6 la filtrait), signature de redessin incluant litres et °C exacts, 4 tuiles pleine résolution couvrant zones latérales/haut/bas centre (~7,4 Mo), strip native 646-720 libre. Reconnecter l'iPhone après mise à jour pour appliquer le layout 720×500.
0.3.6 : photo voiture 0.3.5 (Waze showing mais carte rectangle coupée par panneaux digitaux noirs énormes, jauge essence coupée, libellé 1/min x 1000 coupé en deux en haut à droite — les compteurs ne montent pas trop, échelles inchangées —, doublon autonomie 295 km, jauge droite 0/1/2/1 illogique) — carte contenue 1216×500 à (352,86) entre les chevrons avec layout assorti, panneaux digitaux opaques en losange intégrés à l'hexagone, fonds diagonaux de jauges, litres seuls sans autonomie doublée (strip native), température moteur avec icône thermomètre + °C, libellé 1/min x 1000 rentré à y=120. Fallback navigation : audit protocole/producteur — le host ne déplace que l'image du producteur Maps on cluster (CarPlay/Android Auto), la navigation BMW native n'est pas un producteur cluster-render hébergeable ; sans image producteur, le backdrop dessine un fond carte discret dans la fenêtre centrale au lieu du noir, et le Diagnostic dit d'ouvrir Waze CarPlay + reconnecter l'iPhone. Reconnecter l'iPhone après mise à jour pour appliquer le nouveau layout.
0.3.5 : photo voiture 0.3.4 (régime 0,9, natif derrière disparu, strip basse native, mais transition basse coupée zone ceinture/barre bleue interrompue, aucune navigation au centre, Diagnostic tuiles 7/7, host envoyé live, layout oui, Waze idle cible panel) — backdrop arrêté à y=646 exactement (bande 646-662 à encoche supprimée, strip native entièrement libre), tuile basse élargie jointive aux tuiles latérales pour un contour bleu bas continu, Diagnostic avec layout servi/rect et raison idle explicite (host live + idle = producteur sans image : ouvrir Waze au premier plan CarPlay et reconnecter l’iPhone après mise à jour pour appliquer le layout catalogue). Jauges branchées sur signaux réels vérifiés : carburant/autonomie `KombiIF.statusRangeTankStatus` (interface optionnelle, réservoir réglable 42/50 L) et huile/refroidissement `CDS.statusEngineTemperature` (brut −48 °C) ; aucune donnée = jauge vide + Diagnostic explicite, autonomie native conservée en strip basse.
0.3.4 : audit protocole + concurrents locaux après photo 0.3.3 (figé, natif derrière les digitaux, COMFORT coupé, rectangle noir, Waze idle) — voie prouvée des thèmes plein écran : backdrop `effect` classe `content` `exclusive+contend` opaque jusqu'à y=646 + bande noire 646-662, strip native KOMBI 646-720 laissée libre (heure/autonomie/limitation/rapport/température natifs, boîtes noires rapport/mode absentes, comme Cluster Layouts/My-Cluster/Cluster-3D), tuiles image `content` pleine résolution opaques au-dessus de la carte hébergée (ancre exclusive : carte juste au-dessus du backdrop), COMFORT rentré dans sa tuile, panneaux alpha 255, file de sortie FIFO unique JSON+frames (aucun diff écrasé pendant backpressure, cause des trous figés), drain toujours armé, layer recréé réaffiché, host réémis et événements `hosting`/`host`/`budget` au Diagnostic avec file en attente. Limite plateforme prouvée : aucun champ ne supprime le natif KOMBI au-dessus du slot panel (voyants/boîtes) ; on couvre les jauges par l'opaque et on laisse la strip, pas de rustine plein 720. Cutout Check Control non ajouté : il exigerait le signal `KombiIF.statusMenuCCMessage`, membre absent possible = refus d'installation comme le FES.
0.3.3 : photo voiture 0.3.2 (qualité effondrée en demi-résolution, image figée, deux zéros vitesse, régime 0,0 pour 900 tr/min, natif visible centre/haut, rectangles noirs, diagnostic « dernière frame jamais ») — refonte rendu : masque `effect` plein panel (shader opaque hors hexagone + bande haute native, transparent dans la fenêtre carte, zéro mémoire pixel, voyants KOMBI au-dessus non couverts), tuiles image ciblées pleine résolution instruments/digitaux/signes/barre basse (~6,6 Mo de mémoire pixel, plafond partagé 16 Mo), masques digitaux élargis sur les zéros natifs, signature quantifiée (aucun redessin si rien de visible ne change), diff par blocs 32×16 par tuile au lieu du renvoi complet forcé à chaque dixième de régime qui saturait l'upload, diagnostic avec compteur de frames. Compromis honnête : les rectangles noirs et le N natif, dessinés par le KOMBI au-dessus de la classe overlay, peuvent rester visibles dans la fenêtre carte ; à confirmer en photo garée.
0.3.2 : photo voiture 0.3.1 (ancien compteur revenu, tuiles 0/4, erreur `sampling must be nearest or bilinear`) — valeur `sampling: 'linear'` remplacée par `bilinear`, seule valeur lissée acceptée par le protocole cluster-render pour un layer image ; normalisation défensive dans le client (`linear` → `bilinear`, toute autre valeur inconnue → `nearest`). Demi-résolution et mémoire pixel ~2,8 Mo inchangées. Audit des autres champs layer contre PROTOCOL.md : target/kind/class/z/rect/iw/ih/visible/opacity/fps/exclusive/contend/guide_hold/yield tous valides.
0.3.1 : photo voiture 0.3.0 (instruments affichés, heure correcte, mais régime digital resté à 0,0 pour 897 tr/min au diagnostic, Waze rectangulaire, erreur mémoire pixel périmée) — tuiles 4 bandes pleine hauteur en demi-résolution interne (~2,8 Mo de mémoire pixel, masque hexagonal complet, z relevé pour le N natif), renvoi complet des tuiles à chaque changement du dixième de régime, carte hébergée 1632×546 entre les barres haute/basse, diagnostic sans erreur périmée quand toutes les tuiles vivent. Reconnecter l’iPhone après mise à jour pour appliquer le nouveau layout carte.
0.3.0 : layer plein panel 1920x720 refusé en voiture (11 Mo de mémoire pixel service, plafond 16 Mo partagé) découpé en 5 tuiles instruments (~8,1 Mo, centre libre), première erreur service préservée au lieu du « no such layer » secondaire, tuile refusée recréée après 5 s ; 0.2.8 : correctif hello cluster-render (champ ev, pas op) constaté en voiture sur 0.2.7 ; 0.2.7 : galerie noire 0.2.6
installée — `draw.replayKit` appelait `cv.convex()`, présent sur le
Canvas compteur mais absent du Recorder écran central du kit
(seulement `quad()` 4 points) : crash à chaque frame de galerie,
titre et barre seuls. Repli en éventail de quads dégénérés quand
`convex` est absent, test de non-régression sur faux Recorder.
0.2.6 : correctif d'installation urgent — le signal FES, déclaré à
tort en broadcast, a fait refuser la 0.2.5 sur l'unité d'Alex
(`statusFESVehicleDynamicSwitchHMI` absent, `_optional` ne protège que
l'interface absente, pas le membre). FES retiré du manifeste et du
code, mode affiché en réglage manuel (COMFORT par défaut, SPORT /
ECO PRO au choix dans les réglages). Audit du manifeste : tous les
autres membres sont copiés tels quels des manifestes communautaires
qui s'installent ; `LaneChange`, déclaré mais jamais utilisé, retiré
aussi pour réduire la surface de refus.
0.2.5 : maquette v14 — petit tour intérieur bleu lumineux sur tout le
tour, y compris à droite et en bas (avant dégradé bleu → rouge,
l'original est bleu partout), segment jaune entre 6 et 7 le long de la
barre rouge extérieure (polygone exact v14) et petit segment rouge
entre 7 et 8 vu sur la photo d'origine (même géométrie décalée d'un
intervalle, non ajouté par Perplexity) ; logo M code inchangé 70×32
(la v14 l'a laissé à 85×32).
0.2.4 : maquette v13 — barres lumineuses extérieures bleue/rouge
pleines entre chiffres d'échelle et bande (polygones exacts, halos
17/22/30), bande sombre décalée vers l'intérieur, graduations
raccourcies ; logo M compressé à 70×32 (mesuré sur la photo
d'origine ; la v13 l'avait laissé à 85×32).
0.2.3 : maquette v12 — chevrons à deux angles seulement par côté
(entrée haute en angle droit, diagonales droites sans pli ; la 0.2.2
avait recopié le pli en trop des deux côtés), logo M réduit à la
taille d'origine (85×32), barre lumineuse extérieure bleue/rouge le
long des chevrons renforcée d'après la photo d'origine d'Alex.
0.2.2 : angle supplémentaire du chevron droit en miroir du gauche (v11).
0.2.1 : carte Waze plein hexagone (host 1632×720 à (144,0), derrière
les bandes opaques, jusqu'aux pointes des chevrons ; avant 1120×524) et
packaging du layout corrigé (`cluster-map-layouts.json` copié à côté du
`package.json` du package et listé dans ses `files`, mécanisme catalogue
waze-on-cluster). Le layout s'applique à la prochaine connexion du
téléphone : reconnecter l'iPhone après installation/mise à jour.

Le kit MGU App Kit (MIT, commit épinglé dans `tools/vendor_kit.sh`) est
intégré dans `kit/` avec sa licence. Tests hors voiture verts le
2026-12-22 : `node tools/test_all.js` (ID8 Road, remplissage, fail-safe),
`node tools/test_overlay.js`, aperçus régénérés, manifestes JSON valides,
pipeline de build du kit exercé de bout en bout avec un SDK factice local
(le vrai SDK BMW, non redistribuable, est fourni par l'unité au moment du
build Store). **Rien n'est encore prouvé en voiture** : l'installation et
le premier test se font garé, voir `COMPATIBILITY.md`.

Publication puis installation : pousser ce dépôt sur la branche `main`
(sans `research/`, exclu par `.gitignore`), puis dans la voiture
Store → Settings → Add source → `alexbxl666/f40-cluster-widgets`,
branche **main** (pas Releases), installer **F40 Widgets**, redémarrer
l'unité si le Store le demande.

## Utilisation dans la voiture

- Ouvrir **F40 Widgets** sur l'écran central : galerie de designs avec
  aperçu compteur M pour chacun. Toucher une carte pour la sélectionner,
  toucher encore (ou bouton **Appliquer**) pour l'appliquer tout de suite
  au compteur. Étoile en haut à droite d'une carte = favori (remonte en
  tête de galerie). Première carte = **BMW d'origine (off)**.
- **Changement bloqué en roulant** (> 3 km/h ou vitesse inconnue), sauf le
  retour off, toujours possible. Les réglages sont aussi refusés en
  roulant.
- Bouton **Diagnostic** : état cluster-render, abonnements et dernières
  valeurs brutes de chaque signal, lisible en photo.
- Réglages : design actif, on/off par fonction (panneaux, feu, voie,
  distance, shift), régime de shift, codes feu caméra (auto appris /
  forcés), mode démo (**uniquement garé**, étiqueté DEMO, coupé dès que
  la voiture bouge).

## Sécurité

- Overlay fail-safe : données périmées, erreur, watchdog ou rien à
  montrer = layer caché immédiatement. Jamais d'`exclusive`, jamais de
  contestation de slot : pop-ups BMW et Check Control gardent la main,
  voyants au-dessus du panel.
- Sans vitesse ET régime frais, le layer entier est caché : le compteur
  BMW d'origine réapparaît. Le centre reste transparent pour la carte
  hébergée ; off = unhost + layer caché.
- Aucune fausse donnée : timeout par source, voie/distance absentes =
  rien d'inventé, couleur de feu affirmée seulement si source sûre
  (prévision BMW, code appris sur cette voiture, ou forçage explicite).
- Rendu borné : 8 images/s max, rectangle modifié uniquement.
- Désactivation propre : off dans la galerie, ou désinstallation Store.

## Architecture

```
mgu-repo.json                 source repo-tree lue par le Store
apps/f40_widgets/
  app.json                    manifeste, signaux (_optional), réglages
  main.js                     galerie/diagnostic, abonnements, verrous
  presets.js                  galerie : ID8 Road (ID8 M ensuite)
  id8.js                      géométrie/instruments ID8 Road v10
  core.js                     décodage signaux, timeouts, apprentissage feu
  draw.js                     dessin en opérations (voiture + aperçus SVG)
  screens.js                  galerie + diagnostic écran central
  overlay.js                  boucle compteur fail-safe, diff pixels
  cluster_client.js           client original du protocole cluster-render
  icon.png
kit/                          MGU App Kit MIT intégré (licence dans kit/)
tools/test_all.js             tests hors voiture (node tools/test_all.js)
tools/make_previews.js        aperçu SVG de chaque design -> previews/
tools/vendor_kit.sh           récupération épinglée du kit MIT
previews/                     aperçus générés + index.html
```

## Tests

```sh
node tools/test_all.js       # noyau, presets, dessin, protocole, manifeste
node tools/make_previews.js  # régénère previews/
```

Sans SDK BMW : pas de build du package ni d'émulateur du kit ici ; le
package se valide par l'installation Store sur l'unité (build sur place)
ou avec le SDK extrait de sa propre voiture. Ce qui ne peut pas être
garanti avant le test réel F40 est listé dans `COMPATIBILITY.md`.
