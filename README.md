# ARCANA: ambient colours for BMW iDrive 7

![ARCANA in a BMW 118i F40: a soft orange to violet band along both arcs of the stock digital cluster, with the song playing on the right](previews/arcana-car.jpg)

*Real photo, parked. The map and the album cover are blurred on purpose.*

![Free](https://img.shields.io/badge/price-free-2ea44f)
![GPL-3.0 licence](https://img.shields.io/badge/licence-GPL--3.0-blue)
![iDrive 7](https://img.shields.io/badge/iDrive-7-1c69d4)
![ARCANA 0.26.3](https://img.shields.io/badge/ARCANA-0.26.3-d93ad0)
![9 languages](https://img.shields.io/badge/languages-9-f28c28)
![VIN never read](https://img.shields.io/badge/VIN-never%20read-8a3fea)
![No telemetry](https://img.shields.io/badge/telemetry-none-555)

**English** | [Français](#français)

ARCANA puts a soft band of colour along the arcs of the **stock** BMW instrument cluster, and lets it move with your driving. Your original numbers, needles and map stay where they are. Pick a preset or make your own fade, from the centre screen. It speaks the language of your car and uses its units.

> **Free, open source and still getting better.** Updates bring improvements, and fixes when you report a problem. Got an idea? [Tell me here](https://github.com/alexbxl666/arcana/issues/new?template=idee.yml). Something wrong? [Report it here](https://github.com/alexbxl666/arcana/issues/new?template=voiture.yml). Enjoy!

## See it move

| | |
|---|---|
| ![Both arcs turn red at the shift point](previews/arcana-shift.gif) | ![Liquid light: the colour rises, drops and swings with the car](previews/arcana-liquid.gif) |
| **Follows your needles, then both arcs turn red** at the engine speed you choose | **Liquid light and live view:** the colour moves with your acceleration, braking and bends |
| ![Amber runs along the arc on the side you turn](previews/arcana-signals.gif) | ![Presets with matching gauges and numbers](previews/arcana-colours.gif) |
| **Turn signals** on the band and on your car in the live view | **Presets,** here with the new matching gauges and numbers |

*Simulations made with ARCANA's own drawing code and an example drive. The colours are placed on a real photo. Matching gauges and numbers have not been seen in the car yet.*

**[Install it](#install)** · **[Will it work on my BMW?](docs/COMPATIBILITY.md)** · **[It works in my car / it does not](https://github.com/alexbxl666/arcana/issues/new?template=voiture.yml)**

## What you get

- **9 presets:** M fade, M stripes, Glacier, Horizon, Boreal, Volt, Mono, Night, BMW amber. Soft or Vivid, with one button.
- **Your own colours:** 24 colours, as one colour or a fade between two.
- **Colours from the music:** the band and the left side can take the colours of the cover of the song playing.
- **A right-hand page on the BC button:** music with its album cover, radio with the station name and its logo when the station sends one, oil and boost, temperatures, tyres, G-force, drive mode, or nothing.
- **Live view** *(new)*: your car from behind, on the road the camera sees. Bends, lane lines, the car ahead at its measured distance, your turn signals, day and night.
- **Matching gauges and numbers** *(new)*: the small fuel and oil gauges, and the numbers, can take your colours. 330 cluster only for now.
- **The left side, your way:** live view, road, trip, smoothness, clock or torque, on a soft background or none.
- **The middle, your way:** stock BMW, phone map only, or map with turns. Needs [Maps on cluster](https://github.com/robertnisipeanu/idrive-apps). Waze on CarPlay may not show its turns.
- **Two favourites, nothing to launch:** it starts with the car and remembers everything.
- **One touch back to stock,** even while driving.
- **Free, with no activation.** GPL-3.0 licence, no VIN, no telemetry, no network, no account.

![Live view on the left of the cluster, real photo](previews/arcana-live.jpg)

*Real photo, parked, ARCANA 0.25.0: the live view. The grey lines mean the camera sees no lane line yet.*

![Gauges and numbers in the colours of the band, two presets](previews/arcana-match.jpg)

*Simulation: the app's own drawing placed on a real photo. Not yet seen in the car.*

![The band in the colours of the song's cover, real photo](previews/arcana-car-cover.jpg)

*Real photo again: the band has taken the red of the cover (blurred here).*

## While you drive

All off until you switch them on, except the last one:

- **Liquid light** *(new)*: the colour moves like a liquid. It rises when you accelerate, drops when you brake and swings to the outside of a bend, from the forces the car measures.
- **Follows the needles:** the band lights up as far as your speed and your revs.
- **Turn signals:** amber runs along the arc, towards the side you turn, in time with the car.
- **Shift light:** both arcs turn steady red at the engine speed you choose.
- **Cold engine:** the right arc stays blue while the oil is under 70 °C (158 °F).
- **Colours by drive mode:** one look each for Comfort, Sport and Eco Pro.
- **Makes way for BMW:** ARCANA disappears by itself while a call rings, an alert shows or a door is open, if your car reports it. On from the start.

The animations at the [top of this page](#see-it-move) show most of them.

## Status

Developed on one car: a 2021 BMW 118i F40, manual, iDrive 7, fully digital cluster coded to the 330 km/h M / Alpina style.

| State | Functions |
|---|---|
| **Seen working in the car,** driven on 28 and 29 December 2026, last with 0.25.0 (118i, 330 cluster) | Colour band on both arcs, presets and fades, menu, covers, station name, live view, left side making way for the lane assistant, liquid light, follows the needles, shift light, cold engine, colours by drive mode, back to stock |
| **Seen, but not every time** | Radio station logo: some stations send it at once, some after 20 seconds, some never. Since 0.26.0 ARCANA remembers it |
| **New in 0.26, tested on a computer only** | Matching fuel and oil gauges, matching numbers, remembered station logos. 0.26.1 is a full check of battery, screen, memory and security. 0.26.2 stops the colour exactly at the grey outline of the 330 dials and leaves the START STOP symbol whole. 0.26.3 has larger small texts and the fixes of a second full check |
| **Tested on a computer only** | **18 stock iDrive 7 clusters:** petrol, diesel, mild hybrid, plug-in hybrid, iX3, km/h and mph, measured on photos of real cars |
| **First report from another BMW** | A 3 Series G20 330e: ARCANA installs and shows, but its cut-outs did not match the hybrid Power dial. 0.23.0 added that cluster, 0.24.0 puts it in its exact place. Waiting for his answer |
| **Nobody has confirmed yet** | Turn signals on the band, making way for a call, an alert or an open door, guided alignment, the freeze protection in a real car, every cluster other than 330 / 8, radio on FM and AM |

What changed in each version is in the [history](docs/HISTORIQUE.md) (French).

**Tried it?** In the car, open **Settings > Options > Does it work?** and scan the code with your phone: a short form opens with your version and cluster already filled in. The car itself sends nothing. Or [open the form here](https://github.com/alexbxl666/arcana/issues/new?template=voiture.yml). Never post your VIN.

**You like it?** A star on this page helps other owners find it.

## Will it work on my BMW?

It is **not only for the F40**. ARCANA should run on other iDrive 7 BMWs with the fully digital 12.3-inch cluster (3 Series G20, 5 Series G30 facelift, X3, X5 and others), but only an F40 and a G20 have been tried so far. Since 0.21.0, a signal your car does not have no longer stops the installation: ARCANA installs without that one function.

- **Two separate screens,** not one curved panel: iDrive 8 and later do not work.
- **A digital cluster** that can show the map between the dials.
- **18 stock clusters:** 330, 260 or 200 km/h, 200 or 160 mph, with a rev counter to 8, 7 or 6 (diesel) or a hybrid "Power" dial. ARCANA shows them, you touch the last number of each dial. The 330 / 8 is seen in the car; the others are measured on photos and experimental until an owner confirms. A "Power" dial does not follow the needle.
- **A cluster coded with BimmerCode is fine.** The test car has one. ARCANA draws on top of whatever cluster your car shows and changes no coding.

Full list, risks and how to report your car: **[COMPATIBILITY.md](docs/COMPATIBILITY.md)**

## Install

You need iDrive 7 with the [MGU Store](https://github.com/robertnisipeanu/mgu-store) and its **cluster-render** component.

1. Park the car, ignition on.
2. In the Store, open **Settings**, then **Add source**: `alexbxl666/arcana`, branch **main**.
3. Install **ARCANA** and open it on the centre screen.
4. Touch the cluster that matches yours, then a preset. The band should follow both arcs, with every number readable.
5. Check that the warning lights still show: unbuckle the seat belt, for example.
6. Turn off **Colours**, top right, and check that the stock cluster comes back.

Drive with it only once all of this is right.

## The menu

Everything starts on the left: pick Colour, Left, Centre, Right or Settings, then choose in the frame at the bottom. The drawing shows your real values, live.

![ARCANA menu: presets, fade, left side, right side, driving options, options](previews/arcana-menu.png)

The menu follows your car: English, French, German, Spanish, Italian, Portuguese, Dutch, Polish and Russian. Another language shows in English. You can also choose by hand in **Settings > Options**. Only the French comes from a native speaker, so corrections are welcome: each word is one line in [`langues.js`](apps/arcana/langues.js).

![The nine ARCANA presets](previews/arcana-presets.jpg)

![ARCANA pages: music, oil and boost, temperatures, tyres, G-force, drive mode](previews/arcana-pages.jpg)

![ARCANA left side: live view, road, trip, smoothness, clock, torque](previews/arcana-left.jpg)

*The presets, pages, left side and menus are drawn by the app's own code, with example values. Presets, pages and left side are placed on a real photo.*

## Good to know

- While ARCANA is on, the car removes its own right-hand media widget. That is why ARCANA draws its own pages.
- Colours and settings are locked above 3 km/h. Going back to stock always works.
- If the speed signal is lost or something fails, the band hides and the stock cluster is left. If ARCANA itself freezes, its drawings are made to go out by themselves in about 2 seconds: tested on a computer, never provoked in a car. **Settings > Diagnostics > Details** says if your car supports it.
- **Car off, ARCANA silent.** Once the car says it is switched off, or its centre screen goes to sleep, ARCANA asks it nothing, so it can go to sleep.
- **Kind to the car.** ARCANA does not touch the brightness or the backlight, and writes very little to the car's storage: your settings and their backup, the logos of twelve stations, the reading of your cluster if you ask for it, and a small log (512 KB at most). Nothing leaves the car.
- **The band is not on the lines?** **Settings > Band > Guided alignment** asks three simple questions, parked.
- The shift light only follows the number you choose: ARCANA does not know your engine's limit. With a red or orange band it shows less: the menu tells you.
- The live view and the car ahead are drawings, not warnings. Never use them to judge your distance. Cars in other lanes are not shown: ARCANA does not know them.
- If your car does not send a value, ARCANA shows nothing for it. **Settings > Diagnostics** shows each signal: received, waiting, too old, refused or missing.
- ARCANA only reads the car's signals and does no coding. If you choose something for the middle, it sets the Maps on cluster tool, nothing else.

More detail: [documentation](docs/ARCANA.md) and [signals used](docs/SIGNAUX.md), in French.

---

## Français

Les animations sont [en haut de la page](#see-it-move) : passage de rapport en rouge, lumière liquide, clignotants et couleurs.

**ARCANA pose une bande de couleur sur les arcs du compteur BMW d'origine.** Les chiffres, les aiguilles et la carte restent en place. Elle prend la langue et les unités de ta voiture. Gratuit, open source, sans VIN, sans télémétrie et sans réseau.

> **Gratuite, open source, et elle continue de s'améliorer.** Les mises à jour apportent des améliorations, et des corrections si tu me signales un souci. Une idée ? [Dis-la-moi ici](https://github.com/alexbxl666/arcana/issues/new?template=idee.yml). Un problème ? [Signale-le ici](https://github.com/alexbxl666/arcana/issues/new?template=voiture.yml). Profites-en bien !

- **9 presets :** M fade, M stripes, Glacier, Horizon, Boréal, Volt, Mono, Nuit, Ambre BMW, ou tes propres couleurs : une seule, ou un dégradé entre deux. Style Doux ou Flash.
- **Couleurs de la pochette :** la bande peut suivre la chanson en cours.
- **Une page à droite avec le bouton BC :** musique avec la pochette de l'album, radio avec le nom de la station et son logo quand elle l'envoie, huile et boost, températures, pneus, G-force, mode de conduite.
- **Vue live** *(nouveau)* : ta voiture vue de derrière, sur la route que la caméra voit. Virages, lignes, voiture de devant à sa distance mesurée, clignotants, jour et nuit.
- **Jauges et chiffres assortis** *(nouveau)* : les petites jauges essence et huile, et les chiffres, peuvent prendre tes couleurs. Compteur 330 seulement pour l'instant.
- **Le côté gauche au choix :** vue live, route, trajet, souplesse, horloge ou couple.
- **Le milieu au choix :** BMW d'origine, carte du téléphone seule, ou carte avec virages. Il faut [Maps on cluster](https://github.com/robertnisipeanu/idrive-apps). Waze en CarPlay peut ne pas montrer ses virages.
- **Deux favoris,** rien à lancer, et retour au compteur d'origine en un appui, même en roulant.

**En roulant,** six options, coupées au départ sauf la dernière :

- **Lumière liquide** *(nouveau)* : la couleur bouge comme un liquide. Elle monte quand tu accélères, descend quand tu freines et passe à l'extérieur du virage, d'après les forces mesurées par la voiture.
- **Suit l'aiguille :** la bande s'allume jusqu'à ta vitesse et ton régime.
- **Clignotants :** l'orange file le long de l'arc, du côté où tu tournes, au rythme de la voiture.
- **Passage de rapport :** les deux arcs deviennent rouges au régime que tu choisis.
- **Moteur froid :** l'arc de droite reste bleu tant que l'huile est sous 70 °C.
- **Couleurs par mode :** une ambiance pour Comfort, Sport et Eco Pro.
- **S'efface pour BMW :** ARCANA disparaît toute seule quand un appel sonne, qu'une alerte s'affiche ou qu'une porte est ouverte, si ta voiture le signale.

**Sécurité.** Si ARCANA se fige, ses dessins sont faits pour s'éteindre seuls en 2 secondes environ : vérifié sur ordinateur, jamais provoqué en voiture. Voiture éteinte, ou écran central en veille, elle ne demande plus rien. Elle ne touche pas à la luminosité. Elle écrit très peu dans la voiture : tes réglages et leur copie, les logos de douze radios, la lecture du compteur si tu la demandes, et un petit journal (512 Ko au plus). Rien ne sort de la voiture. Bande décalée ? **Réglages > Bande > Calage guidé** pose trois questions simples, à l'arrêt.

**État.** Développé sur une 118i F40 de 2021, manuelle, compteur codé en 330 km/h style M / Alpina.

- **Vu en voiture, en roulant les 28 et 29 décembre 2026, en dernier avec la 0.25.0 (compteur 330) :** la bande sur les deux arcs, les presets, le menu, les pochettes, le nom de la radio, la vue live, le côté gauche qui s'efface pour l'aide à la voie, la lumière liquide, le suivi de l'aiguille, le passage de rapport, le moteur froid, les couleurs par mode et le retour à l'origine.
- **Vu, mais pas à chaque fois :** le logo de la radio. Certaines stations l'envoient tout de suite, d'autres après 20 secondes, d'autres jamais. Depuis la 0.26.0, ARCANA s'en souvient.
- **Nouveau en 0.26, testé sur ordinateur seulement :** les petites jauges et les chiffres assortis, les logos de radio gardés. La 0.26.1 est une relecture complète (batterie, écran, mémoire, sécurité). La 0.26.2 arrête la couleur pile au contour gris du 330 et laisse le symbole START STOP entier. La 0.26.3 agrandit les petits textes et corrige ce qu'une deuxième relecture complète a trouvé.
- **Testé sur ordinateur seulement :** 18 compteurs d'origine iDrive 7 (essence, diesel, hybride léger, hybride rechargeable, iX3, en km/h et en mph), mesurés sur des photos de vraies voitures. On touche le dernier nombre de chaque arc pour choisir le sien.
- **Premier retour d'une autre BMW :** une Série 3 G20 330e. ARCANA s'installe et s'affiche, mais ses découpes ne tombaient pas sur le cadran « Power ». La 0.23.0 a ajouté ce compteur, la 0.24.0 le met à sa place exacte. On attend sa réponse.
- **Pas encore confirmé :** les clignotants sur la bande, l'effacement pour un appel, une alerte ou une porte ouverte, le calage guidé, la protection si ARCANA se fige dans une vraie voiture, tous les compteurs autres que le 330 / 8, la radio FM et AM.

**Pas seulement la F40 :** les autres BMW en iDrive 7 avec le même compteur 100 % numérique devraient marcher. Un compteur codé avec BimmerCode convient : celui de la voiture d'essai l'est. [Vérifie ta voiture ici](docs/COMPATIBILITY.md#quelles-bmw-peuvent-utiliser-arcana-).

**Installer, voiture garée, contact mis :**

1. Dans le Store : **Réglages**, **Ajouter une source**, `alexbxl666/arcana`, branche **main**.
2. Installe **ARCANA** et ouvre-la sur l'écran central.
3. Touche ton compteur, puis un preset, et vérifie que la bande suit les deux arcs, avec des chiffres bien lisibles.
4. Vérifie que les voyants s'affichent toujours, puis que l'interrupteur **Couleurs**, en haut à droite, enlève tout.

Ne roule avec que si tout est bon.

**Tu l'as essayée ?** Dans la voiture : **Réglages > Options > Ça marche ?**, puis scanne le code avec ton téléphone. Ou [ouvre le formulaire ici](https://github.com/alexbxl666/arcana/issues/new?template=voiture.yml). Ne donne jamais ton VIN. Elle te plaît ? Une étoile sur cette page aide les autres à la trouver.

---

Community project, not affiliated with or endorsed by BMW AG. Use it at your own risk.

Copyright (C) 2026 Alex. Licensed under the [GNU GPL v3 or later](LICENSE): you may use, change and share this code, but if you distribute your version you must keep the copyright notices, publish its source code and use the same licence. Third-party notices are in [NOTICE.md](NOTICE.md).
