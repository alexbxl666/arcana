# Which BMWs can run ARCANA?

*Version française plus bas. Last checked: 31 December 2026, ARCANA 0.26.1.*

**Short answer:** ARCANA is confirmed in one car, a 1 Series F40, and a 3 Series G20 330e has tried it. It is not limited to them: other iDrive 7 BMWs with the same fully digital cluster should be able to run it. Until an owner tries one, "should" is all we can say.

**It already works in your car?** That is the most useful thing you can tell us: [fill in the short form](https://github.com/alexbxl666/arcana/issues/new?template=voiture.yml), or scan the code in **Settings > Options > Does it work?**

## Check your car in one minute

You need **four yeses**:

1. **iDrive 7.** The centre screen and the cluster are two separate screens. One long curved panel is iDrive 8 or later: not supported.
2. **A fully digital 12.3-inch cluster** (BMW Live Cockpit Professional). The map can show between the dials. Real needles with a small screen in the middle (Live Cockpit Plus): not supported.
3. **The MGU Store and cluster-render** can be installed on your car.
4. **A cluster from this list.** Look at the last number at the top of each dial:

| Left dial ends at | Right dial ends at | Typical car | ARCANA |
|---|---|---|---|
| **330 km/h** | 8 | M cars, or coded to the M / Alpina style | **Seen in the car** (F40), parked and driving |
| **330 km/h** | 7, just before the end | M340i, M440i | Experimental |
| **260 km/h** | 7 | 4-cylinder petrol | Experimental |
| **260 km/h** | 6 | Diesel | Experimental |
| **260 km/h** | 100, "Power" | Mild hybrid, for example 330d | Experimental |
| **260 km/h** | BOOST or eBOOST, "Power" | Plug-in hybrid: 330e, 530e, X5 45e | Experimental, moved in 0.24.0. Tried by one owner before the fix |
| **160 mph** | 7, 6, 100 or BOOST | The same cars, in miles | Experimental |
| **200 mph** | 8 | M cars in miles | Experimental |
| **200 km/h** | 100, "ePower" | Electric iX3 (G08) | Experimental |
| 340 km/h (Alpina), or anything else | | | Not measured yet |

"Experimental" means: measured on photos of real cars (eleven clusters seen in photos, the other seven combine a left and a right dial already measured), checked on a computer, not confirmed by an owner. With a "Power" dial the right arc does not follow the needle.

ARCANA cannot tell which cluster you have, so it asks once: touch the last number of each dial, compare the drawing with your car, then **That is mine**. To change it later: **Settings > Cluster**. If the band is slightly off: **Settings > Band > Guided alignment**.

**Cluster coded with BimmerCode or a similar app?** That is fine. The test car is a 118i whose cluster is coded to the M / Alpina style. ARCANA draws on top of the cluster your car shows and changes no coding. Just pick the scale you see.

The body matters less than these four points. Two identical models can have different clusters.

**Language and units** follow the car: nine languages, km/h or mph, °C or °F, bar, kPa or psi. **Missing signals** no longer block the installation since 0.21.0: if your car does not send something, ARCANA installs without it and shows nothing in its place.

**Automatic gearbox:** should work, not tested yet. Nothing in ARCANA depends on the gearbox, but only a manual car is confirmed. What to check: the selector position and the gear on your cluster must stay readable.

## By model

| Model | iDrive 7 | ARCANA |
|---|---|---|
| **1 Series F40** | 2019 to 2024 | **Tried in one car** (118i, 2021, 330 cluster): 0.23.0 and 0.25.0 seen working while driving, on 28 and 29 December 2026. The 260 cluster is still to be checked |
| 2 Series Gran Coupé F44 | since 2020 | Should work, closest to the F40. Untested |
| 3 Series G20, G21, G28 | before the 2022 facelift | **Tried in one 330e** (G20, December 2026): installs and shows, cut-outs misplaced on the Power dial. That cluster was added in 0.23.0 and moved to its exact place in 0.24.0, waiting for the owner to confirm. Other engines: untested |
| 4 Series G22, G23, G26 (not i4) | before the curved screen | Should work, with the bottom-strip warning below. Untested |
| 2 Series Coupé G42 | first cars only | Should work. Untested |
| 5 Series G30, G31, 6 Series GT G32 | from the 2020 facelift | Should work. Untested |
| 7 Series G11, G12 | from the 2019 facelift | Should work. Untested. *Other MGU apps run on a G12* |
| 8 Series G14, G15, G16 | since 2018 | Should work. Untested. *Another cluster app runs on a G15* |
| Z4 G29 | since 2018 | Should work. Untested |
| X3 G01, X4 G02 | from about the end of 2019 | Should work. Untested |
| X5 G05, X6 G06, X7 G07 | before the curved screen | Should work. Untested. *Other cluster apps run on a G05* |
| M cars (M3, M4, M5, M8, X3 M to X6 M) | iDrive 7 cars only | **Be careful.** Different dials, see below |
| iX3 G08 | first generation | Experimental: its cluster is in the list. Untested |
| Other electric cars (i4, iX, i7) | | **Does not work:** iDrive 8 or later |
| Any car with iDrive 8, 8.5 or 9 | | **Does not work** |
| iDrive 6 or older (NBT, EVO) | | **Does not work** |

"Should work" means: same system, same kind of 1920 x 720 cluster and the same drawing service. It is a deduction, not a test. Dates change with the market and the build month, so trust the four checks above, not the year.

## Known risks on other cars

- **Black boxes.** On some M cars and on the G22, other projects saw black boxes when an app covered the strip at the bottom of the cluster. ARCANA only draws thin bands, but their ends come close to that strip. If you see a black box: turn off **Colours** in the ARCANA menu, then restart the head unit.
- **Turn signals, calls, alerts and open doors** depend on what your car sends. The Diagnostics page says what is really received.
- **M cars in Sport or Track view:** the rev counter moves to the centre. ARCANA cannot see that change: its band stays on the outer arcs. Turn off **Colours**, or stay in Road view.
- **Missing values.** A page shows `--` when a car does not send a value. Nothing is made up.

## Tried it? Tell us

Try it **parked first**. Then, in the car, open **Settings > Options > Does it work?** and scan the code with your phone: a short form opens with your version, cluster, language and units already filled in. Or [open the form here](https://github.com/alexbxl666/arcana/issues/new?template=voiture.yml).

What helps most: the model and year, what works, what does not, and a photo of the cluster and of the Diagnostics page. **Never post your VIN**, and hide street names on the map.

---

# Quelles BMW peuvent utiliser ARCANA ?

**En bref :** ARCANA est confirmée sur une seule voiture, une Série 1 F40, et une Série 3 G20 330e l'a essayée. Elle n'est pas limitée à elles : les autres BMW en **iDrive 7** avec le **même compteur 100 % numérique** devraient pouvoir l'utiliser. Tant qu'un propriétaire n'a pas essayé, on ne peut pas dire mieux que « devrait ».

**Il faut quatre oui :**

1. **iDrive 7 :** l'écran central et le compteur sont deux écrans séparés. Un seul grand écran incurvé, c'est iDrive 8 ou plus : ça ne marche pas.
2. **Compteur 12,3 pouces tout numérique :** la carte peut s'afficher entre les cadrans. De vraies aiguilles avec un petit écran au milieu : ça ne marche pas.
3. **Le MGU Store et cluster-render** s'installent sur ta voiture.
4. **Un compteur de la liste :** regarde le dernier nombre en haut de chaque arc. À gauche 330, 260 ou 200 km/h, 200 ou 160 mph ; à droite 8, 7, 6 (diesel), 100 ou BOOST (cadran « Power »). Le **330 / 8** est vu en voiture, à l'arrêt et en roulant. Les autres sont **à l'essai** : mesurés sur des photos de vraies voitures, pas encore confirmés par un propriétaire. Alpina 340 : pas encore mesuré.

**Compteur codé avec BimmerCode ou une appli du même genre ?** Aucun souci : celui de la voiture d'essai l'est, en style M / Alpina. ARCANA dessine par-dessus le compteur que ta voiture affiche et ne change aucun codage. Choisis simplement les nombres que tu vois.

**Langue et unités :** celles de la voiture. **Un signal manque ?** Depuis la 0.21.0, ça ne bloque plus l'installation : ARCANA s'installe sans cette fonction.

**Boîte automatique :** devrait fonctionner, pas encore testé. Rien dans ARCANA ne dépend de la boîte, mais seule une manuelle est confirmée. À vérifier : la position (D, N, R) et le rapport affichés sur ton compteur doivent rester lisibles.

Le tableau par modèle est plus haut. Prudence sur les **M** et la **G22** : d'autres projets y ont vu des carrés noirs en bas du compteur. Essaie toujours **garé d'abord**.

**Tu l'as essayée ?** Dans la voiture, ouvre **Réglages > Options > Ça marche ?** et scanne le code avec ton téléphone. Ou [ouvre le formulaire ici](https://github.com/alexbxl666/arcana/issues/new?template=voiture.yml). Ne publie jamais ton VIN, et cache les noms de rue.

---

## Sources

- iDrive 7 models: [incartec, 8 Series and MGU list](https://incartec.co.uk/BMW/BMW-8-Series-G14-G15-G16-2018-Onwards), [incartec, X3 G01](https://incartec.co.uk/BMW/BMW-X3-G01-2018), [BimmerDrive, What is MGU](https://bimmerdrive.com/blogs/bmw-carplay/what-is-bmw-mgu), Wikipedia: [iDrive](https://en.wikipedia.org/wiki/IDrive), [F40](https://en.wikipedia.org/wiki/BMW_1_Series_(F40)), [G20](https://en.wikipedia.org/wiki/BMW_3_Series_(G20)), [G22](https://en.wikipedia.org/wiki/BMW_4_Series_(G22)), [G30](https://en.wikipedia.org/wiki/BMW_5_Series_(G30))
- Cluster types: [Pocket-lint, Live Cockpit](https://www.pocket-lint.com/cars/news/bmw/146565-bmw-live-cockpit-bmw-operating-system-7-0-infotainment)
- Cars tried by other projects, and the black boxes: [idv7lol](https://github.com/ALMSTRA/idv7lol), [Meridian](https://github.com/Drake1804/meridian-cluster), [bmwcluster](https://github.com/barinOdUa/bmwcluster), [cruzen991/Cluster](https://github.com/cruzen991/Cluster), [bimmer-lab](https://github.com/bimmer-lab/apps), [alexp50/bmw-apps](https://github.com/alexp50/bmw-apps)
- The F44, G42 and G02 rows, the diesel note and the M list are general knowledge, not taken from one of these pages. Corrections are welcome.
