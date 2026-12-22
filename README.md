# F40 Widgets — designs de compteur sur mesure (BMW F40, iDrive 7)

Application MGU Store pour la BMW 118i F40 2021 boîte manuelle d'Alex.
Elle garde son compteur M codé BimmerCode et ajoute par-dessus, dans la
zone centrale uniquement : panneaux reconnus avec distance (STOP,
cédez-le-passage, limitation, interdiction de dépasser/fin, prochaine
limitation), petit feu, lignes de voie, voiture devant + distance et
shift lights adaptés à la boîte manuelle. **35 designs** dans une galerie
sur l'écran central, appliqués immédiatement, sans réinstallation.

Lecture seule, aucun VIN, aucune télémétrie, aucun réseau, aucun codage
de calculateur. Voir `COMPATIBILITY.md` pour l'audit complet et
`docs/SIGNAUX.md` pour le détail des signaux.

## État : version 0.1.0 testée hors voiture, pas encore testée en voiture

Le kit MGU App Kit (MIT, commit épinglé dans `tools/vendor_kit.sh`) est
intégré dans `kit/` avec sa licence. Tests hors voiture verts le
2026-12-22 : `node tools/test_all.js` (3211 assertions, 35 presets),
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
- Le layer ne couvre que x 560..1360 du panel 1920×720 : arcs M,
  limitation bas gauche, N/température bas droite physiquement intacts.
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
  presets.js                  35 designs = paramètres, un seul noyau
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
