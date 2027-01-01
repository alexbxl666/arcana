# Notices

- Code de cette application (`apps/arcana/`, `tests/`, `archive/f40-widgets/`,
  `tools/`) : original,
  Copyright (C) 2026 Alex,
  licence GNU GPL v3 ou ultérieure (GPL-3.0-or-later, voir `LICENSE`) depuis le
  25 décembre 2026. Les versions publiées avant cette date l'étaient sous MIT.
- `kit/` : MGU App Kit de cauliflowermossgrape/idrive7-apps, licence MIT
  (voir `kit/LICENSE-MIT.txt`), intégré depuis le dossier `kit/`
  d'eroobeeroo/idrive7-cluster-info au commit
  `9c4553532b1f5a1cf1e19d42ad2a614ff0c7f691` épinglé dans
  `tools/vendor_kit.sh`, qui remet les modifications ci-dessous (texte dans
  `tools/kit-arcana.patch`). Ses polices gardent leurs licences propres dans
  `kit/runtime/fonts`. Deux modifications. `kit/runtime/signals.js` : un signal qui échoue
  d'un coup n'arrête plus l'application (0.26.1). Polices : lettres accentuées, grecques et
  cyrilliques ajoutées à `label.json`, `bold.json` et `light.json` (dont la
  taille 110, limitée aux chiffres, est retirée) par
  `tools/ajoute_accents.py`, depuis Ubuntu Sans (Copyright 2011, 2022, 2023
  Canonical Ltd, Ubuntu Font Licence 1.0), la police déjà utilisée par le kit.
- Ajoutés au kit en 0.21.0, du même projet cauliflowermossgrape/idrive7-apps et sous la
  même licence MIT : `kit/runtime/qr.js` (code à scanner, copié sans modification),
  `kit/tools/test_fit_to_unit.py`, et la fonction `fit_to_unit` dans `kit/tools/build.py`
  (retire à l'installation les signaux que la voiture n'a pas). La lecture de l'heure du
  compteur, dans `gauche.js`, est réécrite d'après la méthode de son `carclock.js`.
- `apps/arcana/jpeg_js.js` : décodeur de jpeg-js 0.4.4, copié sans
  modification. Copyright (c) 2014 Eugene Ware, licence BSD-3-Clause ;
  décodeur d'origine Copyright 2011 notmasteryet, licence Apache-2.0
  (http://www.apache.org/licenses/LICENSE-2.0). Texte BSD dans
  `apps/arcana/NOTICE`.
- Protocole cluster-render : `cluster_client.js` est une
  réimplémentation originale d'après `native/cluster-render/PROTOCOL.md`
  de robertnisipeanu/idrive-apps (document et client amont sous
  MPL-2.0). Aucun fichier amont n'est copié.
- Noms de signaux SOME/IP : faits d'interface observés dans les projets
  ouverts Road Sight / HUD Blindspot (Raslin777), Cluster Info
  (eroobeeroo), Cluster functions (TheoneLT83), Meridian (Drake1804) et idrive7-apps
  (cauliflowermossgrape) ; aucun code de ces projets n'est repris pour les lire.
  Speed Shift (code fermé) n'a pas été utilisé.
- Réglage de la carte : `centre.js` est écrit d'après le protocole de l'outil
  waze-on-cluster de robertnisipeanu/idrive-apps (GPL-3.0). Aucun fichier
  n'est copié.
- Projet non affilié à BMW AG. Usage sur sa propre voiture, à ses risques.
