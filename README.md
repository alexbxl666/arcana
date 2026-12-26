# ARCANA: ambient colours for your BMW dials (iDrive 7)

![Free](https://img.shields.io/badge/price-free-2ea44f)
![GPL-3.0 licence](https://img.shields.io/badge/licence-GPL--3.0-blue)
![iDrive 7](https://img.shields.io/badge/iDrive-7-1c69d4)
![ARCANA 0.20.0](https://img.shields.io/badge/ARCANA-0.20.0-d93ad0)
![VIN never read](https://img.shields.io/badge/VIN-never%20read-8a3fea)
![No telemetry](https://img.shields.io/badge/telemetry-none-555)

**English** | [Français](#français)

ARCANA puts a soft band of colour along the arcs of the **stock** BMW instrument cluster. Your original numbers, needles and map stay where they are. Pick a preset or make your own fade, from the centre screen.

![ARCANA on a drawn digital cluster: colour band, trip on the left, music on the right, and four other combinations](previews/arcana-hero.png)

## What you get

- **8 presets:** M fade, M stripes, Ice, Sunset, Aurora, Toxic, Mono, Nuit.
- **Your own colours:** 24 colours, as one colour or a fade between two.
- **Colours from the music:** the band and the left side can take the colours of the cover of the song playing. Off by default.
- **A right-hand page on the BC button:** music or radio with the cover or station logo on its own blurred background, oil and boost, temperatures, tyres, G-force, drive mode, or nothing. A short press goes to the next one.
- **The left side, your way:** a soft background (cover or your colours) and one item on top: road (with the car ahead, if your car reports it), trip, smoothness, clock or torque. Off by default. It hides when the car reports its lane assist on the cluster.
- **The middle, your way:** stock BMW, phone map only, or map with turns. Needs [Maps on cluster](https://github.com/robertnisipeanu/idrive-apps). Waze on CarPlay may not show its turns.
- **A band that follows the drive,** four options, all off by default: it lights up as far as each needle, turns steady red at the shift point you set, stays blue on the right while the oil is cold (under 70 °C), and takes its own colours in Comfort, Sport and Eco Pro.
- **Soft or Vivid:** the same colours, calm or strong, with one button.
- **Two clusters:** the 330 km/h M or Alpina style, and the stock 260 km/h F40, now with every option (experimental). Its orange ring fades out so your colour stands out. You pick yours on first launch.
- **Smooth:** colours cross-fade, the band draws itself in at start, and it is softer at night.
- **Your settings:** thickness, glow, intensity and alignment.
- **Two favourites:** save the look you like, and bring it all back with one touch.
- **Nothing to launch:** it starts with the car and remembers everything you chose.
- **One touch back to stock,** even while driving.
- **Free, with no activation.** GPL-3.0 licence, no VIN, no telemetry, no network, no account.

### The 8 presets

![The 8 ARCANA presets](previews/arcana-presets.png)

### The centre screen

Everything starts on the left: pick Colour, Left, Centre, Right or Settings, then choose in the frame at the bottom. The open menu is filled with your colour, and the active choice has a white outline. The drawing shows your real values, live.

![ARCANA menu: presets, fade, left side, right side, settings](previews/arcana-menu.png)

The menu is in English and French: touch **English** on the first screen. Then touch the cluster that matches yours, by looking at the last number on the left-hand arc.

### The driving options

![ARCANA driving options: follows the needle, shift light, cold engine, colours for each drive mode](previews/arcana-driving.png)

The drawing shows what your settings do right now. Here the engine idles with cold oil: the left arc waits for the speed, the right one is blue.

### The right-hand pages

![ARCANA pages: music, oil and boost, temperatures, tyres, G-force, drive mode](previews/arcana-pages.png)

![Soft and Vivid styles side by side](previews/arcana-styles.png)

![ARCANA left side: road, trip, smoothness, clock, torque](previews/arcana-left.png)

*These pictures are not photos. The dials are drawings with example values; the colours, pages and menus are rendered by the app's own code.*

## Status

**It works in the car.** It was tried parked on 26 December 2026, up to version 0.18.1: colour band, driving options, menu, covers, station name, stock radio list and back to stock all work. It is developed on one car, so other cars remain to be confirmed: a 2021 BMW 118i F40, manual, iDrive 7, fully digital cluster with the 330 km/h and 8,000 rpm scale.

| Version | Result |
|---|---|
| 0.5.1 | Colour band seen working in the car, but out of line with the dials |
| 0.14.0 | Realigned from measurements in the car; right-hand pages, covers, fades, left side and Soft / Vivid styles added, on both the 330 and the stock 260 km/h clusters. New centre-screen menu, two favourites, choice of the middle, and the car ahead on the road. **Seen working in the car, parked:** the band follows both arcs of the 330 cluster, numbers and warning lights stay readable, music page with cover and time, band in the cover's colours, live values. **Still to be checked:** driving, the road view with lane lines and a car ahead, the choice of the middle, the radio station's name and logo, and the 260 cluster |
| 0.15.1 | Follow-up to that check: the left side lights up with the cover's colours, the radio station shows when the car sends its name, wider word spacing, cover moved clear of the 5, band starting exactly at 0 on the right, and ARCANA's own icon. Seen parked with 0.16.0; the test radio station does not send its name this way, so it is still missing |
| 0.16.0 | Driving options: band that follows the needles, shift light, cold engine, colours for each drive mode. Scales measured on photos of both clusters. **Seen working in the car, parked,** on the 330 cluster: all four options, left side lit by the cover, stock radio list opening normally, back to stock. **Still to be checked:** driving, and the 260 cluster |
| 0.16.1 | Band filled right up to the first and last marks of the 330 cluster, and a Diagnostics page listing the car's radio signal names, to look for the station name. Seen parked: 330 end right, 8 end about 5 px too long |
| 0.16.2 | Band end at the 8 trimmed, and station name read from the car's tuner. Seen parked: the message arrives, the name was not recognised |
| 0.17.0 | New menu, all on the left. Station name read from the real message seen in the car, and its logo when the car sends one. Left end of the band straightened. **Seen working in the car, parked:** menu, both ends of the band, station name with song and artist, back to CarPlay. The station logo does not arrive this way |
| 0.18.0 | The console knob goes through every button: turn, then press. A tile with the station's initial when no logo arrives. Automated tests pass, **not seen in the car yet** |
| 0.18.1 | The station logo is no longer dropped when it arrives before the station name, or in pieces out of order. Seen parked: station name, song, artist and the initial tile work; the logo still does not arrive |
| 0.19.0 | Radio on FM, DAB and AM: band and frequency shown, station alone when it sends no text, and every picture the tuner can send is now read (icon, DAB+ slideshow, cover). Automated tests pass, **these additions are not seen in the car yet** |
| 0.20.0 | Diagnostics page "Cluster": reads how the cluster is set up (style, scale), only when you ask and only when parked. First step towards recognising the cluster by itself; for now you still choose 330 or 260. It asks the cluster three read-only questions, never the VIN, and changes nothing. Automated tests pass, **not seen in the car yet** |

The stock 260 km/h layout was measured on photos of a real F40 cluster, but ARCANA has not been tried on one yet. Tell us what you see in an [issue](https://github.com/alexbxl666/arcana/issues), and never post your VIN.

## Will it work on my BMW?

It is **not only for the F40**. ARCANA should run on other iDrive 7 BMWs with the fully digital 12.3-inch cluster (3 Series G20, 5 Series G30 facelift, X3, X5 and others), but only an F40 has been tried so far.

- **Two separate screens**, not one curved panel: iDrive 8 and later do not work.
- **A digital cluster** that can show the map between the dials.
- **Left dial up to 330:** everything. **Up to 260:** everything too, experimental. **Another scale:** not calibrated yet.

Full list, risks and how to report your car: **[COMPATIBILITY.md](docs/COMPATIBILITY.md)**

## Install

You need iDrive 7 with the [MGU Store](https://github.com/robertnisipeanu/mgu-store) and its **cluster-render** component.

1. Park the car, ignition on.
2. In the Store, open **Settings**, then **Add source**: `alexbxl666/arcana`, branch **main**.
3. Install **ARCANA** and open it on the centre screen.
4. Touch **English**, then your cluster, then a preset. The band should follow both arcs, with every number readable.
5. Check that the warning lights still show: unbuckle the seat belt, for example.
6. Turn off **Colours**, top right, and check that the stock cluster comes back.

Drive with it only once all of this is right.

## Good to know

- While ARCANA is on, the car removes its own right-hand media widget. That is why ARCANA draws its own pages.
- Colours and settings are locked above 3 km/h. Going back to stock always works.
- If the speed signal is lost or something fails, the band hides and the stock cluster is left.
- The shift light only follows the number you choose: ARCANA does not know your engine's limit. If the revs or the oil temperature are missing, the band simply stays normal.
- The car ahead is a drawing, not a warning. Never use it to judge your distance.
- ARCANA only reads the car's signals and does no coding. If you choose something for the middle, it sets the Maps on cluster tool, nothing else.

More detail, in French: [ARCANA documentation](docs/ARCANA.md) and [signals used](docs/SIGNAUX.md).

---

## Français

**ARCANA pose une bande de couleur sur les arcs du compteur BMW d'origine.** Les chiffres, les aiguilles et la carte restent en place. Gratuit, open source, sans VIN, sans télémétrie et sans réseau.

- **8 presets,** ou tes propres couleurs : une seule, ou un dégradé entre deux.
- **Couleurs de la pochette :** la bande peut suivre la chanson en cours. Éteint par défaut.
- **Une bande qui suit la conduite,** quatre options, coupées au départ : elle s'allume jusqu'à chaque aiguille, devient rouge fixe au régime de passage que tu choisis, reste bleue à droite tant que l'huile est froide (moins de 70 °C), et prend ses propres couleurs en Comfort, Sport et Eco Pro.
- **Doux ou Flash :** les mêmes couleurs, calmes ou fortes, avec un seul bouton.
- **Deux compteurs :** le 330 style M ou Alpina, et le 260 de série, maintenant avec toutes les options (à l'essai). Son anneau orange s'éteint pour laisser ressortir ta couleur. Tu choisis au premier lancement.
- **Une page à droite avec le bouton BC :** musique ou radio avec la pochette ou le logo de la station sur son propre flou, huile et boost, températures, pneus, G-force, mode de conduite.
- **Le côté gauche au choix :** un fond doux (pochette ou tes couleurs) et un élément par-dessus : route (avec la voiture de devant, si la tienne l'envoie), trajet, souplesse, horloge ou couple. Éteint par défaut.
- **Le milieu au choix :** BMW d'origine, carte du téléphone seule, ou carte avec virages. Il faut [Maps on cluster](https://github.com/robertnisipeanu/idrive-apps). Waze en CarPlay peut ne pas montrer ses virages.
- **Deux favoris** : garde l'ambiance que tu aimes et remets-la d'un appui.
- **Rien à lancer** : elle démarre avec la voiture et retrouve tous tes choix.
- **Retour au compteur d'origine** en un appui, même en roulant.

**Pas seulement la F40 :** les autres BMW en iDrive 7 avec le même compteur 100 % numérique devraient marcher, mais personne ne les a encore essayées. [Vérifie ta voiture ici](docs/COMPATIBILITY.md#quelles-bmw-peuvent-utiliser-arcana-).

**État : ça marche en voiture,** vérifié à l'arrêt, moteur tournant, le 26 décembre 2026 sur le compteur 330 : la bande suit les deux arcs, les chiffres et les voyants restent lisibles, la musique s'affiche avec sa pochette et la bande en prend les couleurs. La 0.14.0 apporte aussi les pages de droite, la pochette, le fondu, le côté gauche, les styles Doux / Flash, un nouveau menu, deux favoris, le choix du milieu et la voiture de devant, sur les compteurs 330 et 260 ; restent à vérifier : en roulant, la route avec les lignes et une voiture devant, le choix du milieu, le nom et le logo de la radio, et le compteur 260. La 0.15.1 corrige les détails vus pendant cet essai (gauche éclairée avec la pochette, nom de la radio si la voiture l'envoie, espaces entre les mots) et apporte l'icône d'ARCANA. La 0.16.0 ajoute les options de conduite (suivi de l'aiguille, passage de rapport, moteur froid, couleurs par mode). La 0.16.0 a été vue en voiture, à l'arrêt, avec ses quatre options. Jusqu'à la 0.18.1, essayé et fonctionnel à l'arrêt : bande jusqu'aux bouts, menu à gauche, nom de la radio avec titre et artiste. La 0.19.0 améliore la radio en FM et en DAB et cherche le logo de la station à d'autres endroits ; cet ajout n'a pas encore été vu en voiture. La 0.20.0 ajoute une page de Diagnostic qui lit le réglage du compteur, à la demande et à l'arrêt, sans rien modifier et sans demander le VIN ; pas encore vue en voiture. Tu choisis toujours 330 ou 260. Développé sur une 118i F40 de 2021, manuelle, échelle 330/8. Les autres modèles ne sont pas testés.

**Installer, voiture garée, contact mis :**

1. Dans le Store : **Settings**, **Add source**, `alexbxl666/arcana`, branche **main**.
2. Installe **ARCANA** et ouvre-la sur l'écran central.
3. Touche ton compteur, puis un preset, et vérifie que la bande suit les deux arcs, avec des chiffres bien lisibles.
4. Vérifie que les voyants s'affichent toujours, puis que l'interrupteur **Couleurs**, en haut à droite, enlève tout.

Ne roule avec que si tout est bon. Un souci ou une idée : ouvre une [issue](https://github.com/alexbxl666/arcana/issues), sans jamais donner ton VIN.

---

Community project, not affiliated with or endorsed by BMW AG. Use it at your own risk. 

Copyright (C) 2026 Alex. Licensed under the [GNU GPL v3 or later](LICENSE): you may use, change and share this code, but if you distribute your version you must keep the copyright notices, publish its source code and use the same licence. Third-party notices are in [NOTICE.md](NOTICE.md).
