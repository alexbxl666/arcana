# ARCANA: ambient colours for your BMW dials (iDrive 7)

![Free](https://img.shields.io/badge/price-free-2ea44f)
![MIT licence](https://img.shields.io/badge/licence-MIT-blue)
![iDrive 7](https://img.shields.io/badge/iDrive-7-1c69d4)
![ARCANA 0.5.2 beta](https://img.shields.io/badge/ARCANA-0.5.2%20beta-d93ad0)
![VIN never read](https://img.shields.io/badge/VIN-never%20read-8a3fea)
![No telemetry](https://img.shields.io/badge/telemetry-none-555)

**English** | [Français](#français)

ARCANA puts a soft band of colour along the arcs of the **stock** BMW instrument cluster. Your original numbers, needles and map stay where they are. Pick a preset or make your own fade, from the centre screen.

![ARCANA on the dials, Sunset preset with the music page](previews/arcana-hero.png)

## What you get

- **8 presets:** M fade, M stripes, Ice, Sunset, Aurora, Toxic, Mono, Nuit.
- **Your own colours:** 24 colours, as one colour or a fade between two.
- **A right-hand page on the BC button:** music, oil and boost, temperatures, tyres, G-force, drive mode, or nothing. A short press goes to the next one.
- **Your settings:** thickness, glow, intensity and alignment.
- **One touch back to stock,** even while driving.
- **Free, with no activation.** MIT licence, no VIN, no telemetry, no network, no account.

### The 8 presets

![The 8 ARCANA presets](previews/arcana-presets.png)

### The centre screen

![ARCANA menu: presets, one colour, fade, settings](previews/arcana-menu.png)

The menu is in French for now.

### The right-hand pages

![ARCANA pages: music, oil and boost, temperatures, tyres, G-force, drive mode](previews/arcana-pages.png)

*These pictures are not photos. The dial is a neutral drawing with example values; the colours, pages and menus are rendered by the app's own code.*

## Status

ARCANA is a **beta**. It is developed on one car: a 2021 BMW 118i F40, manual, iDrive 7, fully digital cluster with the 330 km/h and 8,000 rpm scale.

| Version | Result |
|---|---|
| 0.5.1 | Colour band seen working in the car, but out of line with the dials |
| 0.5.2 | Realigned from measurements in the car, right-hand pages added. Automated tests pass, **in-car check still to come** |

Other models and scales are not tested. Tell us what you see in an [issue](https://github.com/alexbxl666/f40-cluster-widgets/issues), and never post your VIN.

## Install

You need iDrive 7 with the [MGU Store](https://github.com/robertnisipeanu/mgu-store) and its **cluster-render** component.

1. Park the car, ignition on.
2. In the Store, open **Settings**, then **Add source**: `alexbxl666/f40-cluster-widgets`, branch **main**.
3. Install **ARCANA** and open it on the centre screen.
4. Touch a preset. The band should follow both arcs, with every number readable.
5. Check that the warning lights still show: unbuckle the seat belt, for example.
6. Touch **Compteur d'origine** and check that the stock cluster comes back.

Drive with it only once all of this is right.

## Good to know

- While ARCANA is on, the car removes its own right-hand media widget. That is why ARCANA draws its own pages.
- Colours and settings are locked above 3 km/h. Going back to stock always works.
- If the speed signal is lost or something fails, the band hides and the stock cluster is left.
- ARCANA only reads signals. It writes nothing to the car and does no coding.

More detail, in French: [ARCANA documentation](docs/ARCANA.md) and [signals used](docs/SIGNAUX.md).

## Also in this source: F40 Widgets

A full replacement cluster with Waze large in the centre, as two separate apps for manual (0.9.1) and automatic (0.3.1) cars. It is on hold: the latest versions have not been tested in a car. See the [F40 Widgets documentation](docs/F40-WIDGETS.md), in French.

---

## Français

**ARCANA pose une bande de couleur sur les arcs du compteur BMW d'origine.** Les chiffres, les aiguilles et la carte restent en place. Gratuit, open source, sans VIN, sans télémétrie et sans réseau.

- **8 presets,** ou tes propres couleurs : une seule, ou un dégradé entre deux.
- **Une page à droite avec le bouton BC :** musique, huile et boost, températures, pneus, G-force, mode de conduite.
- **Retour au compteur d'origine** en un appui, même en roulant.

**État : bêta.** La bande a été vue en voiture avec la 0.5.1, mais décalée. La 0.5.2 corrige le calage et ajoute les pages de droite ; elle reste à vérifier en voiture. Développé sur une 118i F40 de 2021, manuelle, échelle 330/8. Les autres modèles ne sont pas testés.

**Installer, voiture garée, contact mis :**

1. Dans le Store : **Settings**, **Add source**, `alexbxl666/f40-cluster-widgets`, branche **main**.
2. Installe **ARCANA** et ouvre-la sur l'écran central.
3. Touche un preset et vérifie que la bande suit les deux arcs, avec des chiffres bien lisibles.
4. Vérifie que les voyants s'affichent toujours, puis que **Compteur d'origine** enlève tout.

Ne roule avec que si tout est bon. Un souci ou une idée : ouvre une [issue](https://github.com/alexbxl666/f40-cluster-widgets/issues), sans jamais donner ton VIN.

---

Community project, not affiliated with or endorsed by BMW AG. Use it at your own risk. [MIT licence](LICENSE), third-party notices in [NOTICE.md](NOTICE.md).
