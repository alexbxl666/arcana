> Ancien projet F40 Widgets / ID8 Road, plus maintenu. Les signaux d'ARCANA sont dans
> [`docs/SIGNAUX.md`](../../docs/SIGNAUX.md).

# Signaux utilisés (lecture seule)

| Fonction | Interface / membre | Décodage | Timeout |
|---|---|---|---|
| Vitesse | `de.bmw.infotainment.vehicle.Vehicle2` / `statusCarSpeed2` | `speedVehicleCentreOfGravity` ×0,015625 km/h, 65535 invalide | 3 s |
| Régime | `de.bmw.infotainment.vehicle.CDS` / `statusEngineSpeed2` | `actualValueRPMEngineCrankshaft` ×0,25 tr/min | 3 s |
| Panneaux caméra | `de.bmw.environmentalmodel.SignRecognitionFrontCamera` / broadcast `TrafficSignRecognitionFrontCamera` | liste `trafficSign[]` : type 5 limitation, 20 STOP, 21 cédez, noms `SPEED_LIMIT`… ; `location.x` = distance m | 3,5 s |
| Fusion limitation | `de.bmw.dass.TrafficSignRecognition` / broadcast `TrafficSignRecognition` | `presentClassLimitSpeed`×5, `nextClassLimitSpeed`×5, `presentWithdrawalLimitSpeed`, `recognitionNoPassing` | 6 s |
| Feu BMW | `de.bmw.dass.driverassistanceapplications.TrafficSignDisplayControl` / `displayForesight` | `dispForesightEvent` 12 rouge, 13 rouge+orange, 14 orange, 15–18 vert | 6 s |
| Feu caméra | `de.bmw.environmentalmodel.TrafficLightRecognitionFrontCameraLegacy` / broadcast `RecognitionTrafficLightCamera` | `trafficLightColor` = code brut variable selon voiture ; appris (arrêt ≥4 s puis départ, 2 votes) ou forcé A/B ; sinon code affiché sans couleur | 2,5 s |
| Voie | `de.bmw.environmentalmodel.LaneBoundaries` / broadcast `LaneBoundaries` | `laneBoundaryFront[0]` gauche, `[1]` droite, `pointSegment1.y` écart m, angle degrés, probabilité ≥0,35 | 1,8 s |
| Voiture devant | `de.bmw.dass.GapVehicleAhead` / `GapVehicleDrivingAhead` + `DataFrontVehicle` | mètres entiers ; fin `frontVehicleGapX`/16 m préféré ; temps de suivi dès 12 km/h | 2,5 s |
| Voiture devant dans ARCANA 0.14.0 | les deux mêmes champs, `s`, interface `_optional` | dessin seulement, jusqu'à 80 m | 1,5 s |
| Carburant / autonomie | `de.bmw.infotainment.KombiIF` / `statusRangeTankStatus` (`rs`, interface `_optional`) | champs choisis par nom (variables selon voiture) : autonomie km, niveau litres ; jauge = litres / réservoir réglable 42 L standard F40 ou 50 L grand réservoir | 180 s (poll 15 s) |
| Huile / refroidissement | `de.bmw.infotainment.vehicle.CDS` / `statusEngineTemperature` (`rs`) | `temperatureEngineOilDrive` et `temperatureEngineDrive`, brut −48 °C, 255 invalide ; jauge huile 50→150 °C | 60 s (poll 2 s) |
| Régulateur / limiteur SET | `TrafficSignDisplayControl` / `displayDriverAssistanceLongitudinal` (`s`), repli `FASuS.displayDriverAssistenceSystemLongitudinalGuidance` (`s`, interface `_optional`) | `dispXCC`/`dispSLD`, consigne `valueRequestedSpeed` seulement si statut d'affichage présent ; symboles BMW au-dessus de la vitesse, verts si actif, gris standby, sans pastille | 10 s |
| État voiture | `de.bmw.infrastructure.VehicleCondition` / `VehicleCondition` | kit `awake` : laisser dormir la voiture verrouillée | — |

Mode de conduite réel depuis 0.3.9 : `FES.statusFESVehicleDynamicSwitchHMI`
déclaré `rs`, type exact des manifestes communautaires (déclaré en
broadcast, il avait fait refuser l'installation 0.2.5). Codes 1-3
SPORT (rouge), 4-6 COMFORT, 7-9 ECO PRO (bleu), 10 Adaptive.
Réglage manuel `driveMode` en repli si aucun signal.

KombiIF est `_optional` et seul `statusRangeTankStatus` est demandé
(membre déclaré `rs` par les apps communautaires installées, comme
`statusEngineTemperature` dans CDS) pour limiter le risque de refus
d'installation. Si aucun champ carburant/température n'arrive, les
jauges restent vides, l'autonomie native reste dans la strip basse,
et le Diagnostic affiche « aucune donnée » avec âge, compteur et brut.
Toutes les interfaces sauf la vitesse sont `_optional`. Aucun champ en
écriture (`w`), aucun VIN, aucune position, aucun réseau. Les valeurs
brutes et âges sont visibles sur l'écran Diagnostic.

Média texte depuis 0.4.0, sources fusionnées en 0.4.1 : `HmiMediaState/HMI_CID playerMetadata` et `MediaPlayer/CarPlayMedia currentItemMetadata`, déclarés `rs`, optionnels, titre/chanteur seulement, aucune pochette ni progression demandée.

Lane assist (local, non publie) : `DisplayDriverAssistanceLateralCoordinated.displaySteeringWheel` (`s`, optionnel, manifeste Cluster functions) — `DISPLAY_ACTIVE_GUIDING` vert actif, `DISPLAY_WARNING` orange, affiche sinon gris standby, `handsOnSymbol=DISPLAY` rouge MAINS. Repli : lignes camera `LaneBoundaries` fraiches = etat `lines` etiquete source camera, jamais presente comme guidage actif. Sans signal ni lignes : rien dessine.

Assistance comme BMW de base (Alex : epure) : petits symboles seuls au-dessus du digital vitesse, sans pastille ni fond - symbole compteur (barre oblique regulateur, LIM limiteur) + consigne `valueRequestedSpeed`, puis volant lane assist ; vert BMW `#76d626` si actif, gris standby, rouge warning/mains. Fin repere de consigne contenu dans la bande vitesse gauche au niveau exact de l'echelle (shader fx `u_set` + repli image). Les +/- au volant changent la consigne BMW, le repere suit a chaque valeur recue (uniform deduplique, aucun redessin fond).

Check Control (local, non publie) : `KombiIF.statusMenuCCMessage` (`rs`) — nouveau message liste = cutout bas-centre `740,570,580x150` (rect communaute My-Cluster, approximatif) pour laisser passer le pop-up BMW natif, jamais un message dessine par nous. Message 275 lasting : fenetre fermee apres 12 s.

Bouton BC (local, non publie) : `body.Light.IndicatorSteeringColumn` (`s`, instance 1), bit `0x40` de `operationColumnStalks`. Detection + compteur Diagnostic seulement, aucune page BC maison avant validation garee.

0.9.0 bouton BC : appui court jamais intercepté (BC natif intact).
Appui long 0,6–2 s et très long ≥ 2 s seulement si le réglage
`bcActions` est on (défaut off, validation garée d'abord ; un appui
long peut aussi réinitialiser la valeur BC native affichée).
Long Couleurs = palette suivante (garé), long Road = page temporaire
(musique/moteur/pneus/mode, 8 s), très long = Road ↔ Couleurs garé.

0.9.0 TPMS Diagnostic d'abord : `de.bmw.infotainment.vehicle.TPMS`
(`statusTyrePressure`, `statusTargetTyrePressure`,
`statusTyreTemperature`, tous `rs`, interface `_optional`,
déclaration exacte des manifestes communautaires installés).
Pression 0,1 × brut dans l'unité voiture (bar/psi/kPa convertis en
bar, ≥ 65532 = aucune donnée), température brut − 40 °C. Page Pneus
en attente tant qu'aucune pression réelle n'est reçue.

0.9.0 palette par mode : mode réel FES frais seulement (jamais le
repli manuel), mapping réglable, 3 palettes pré-rendues garées
(cache borné), application en roulant seulement si déjà pré-rendue.

HUD : aucune cible HUD cluster-render prouvée sur cette voiture,
aucun layer HUD créé, HUD BMW natif intact (ligne Diagnostic).
Waze au BC : déshéberger renégocie le layout téléphone, non fiable,
non implémenté ; bascule Road ↔ Couleurs garée à la place.

G-force + boost (local, non publie) : pages BC temporaires
`gforce` / `boost` entre Moteur et Pneus, Diagnostic d'abord,
rien invente. G-force : `de.bmw.infotainment.vehicle.CDS2`
(`statusLongitudinalAccelerationMassCenter` /
`statusLateralAccelerationMassCenter`, `rs`, interface
`_optional`), champs `longitudinal/lateralAccelerationCentreOfGravity`,
g = (brut × 0,002 − 65) / 9,81, 65535 invalide, |g| > 3 rejeté
comme implausible, fraîcheur 2 s, invalide explicite = effacé
aussitôt. Sens du signe non prouvé sur cette voiture : valeur
signée telle que reçue, mention « Sens signe a confirmer ».
Boost : `de.bmw.infotainment.drivingexcitement.FES`
`statusSwitchDriveDynamicSport2.displayBoostPressure` (`rs`,
interface déjà `_optional` ; `displaySportPowertrain` porte la
puissance sport, pas le boost), brut × 0,01, 255 invalide,
`displayMaximumValueBoostPressure` = fin d'échelle si reçue,
fraîcheur 3 s. Échelle à calibrer (unité pression voiture non
prouvée) : page affichée seulement si reçu et plausible
(0–2,54 et pas au-delà de la fin d'échelle + 0,3 si reçue),
avec mention explicite « Echelle a calibrer » et brut reçu ;
sinon page en attente. Lignes Diagnostic G-force / Boost
(valeur, âge, compteur) à côté de TPMS et HUD. Pages
rafraîchies au rythme existant (1 s), auto-effacées après 8 s.

Réglage du compteur (0.20.0) : `com.harman.infotainment.systemfunctions.tasu.tasu.InternalTasu`
(`sendTasuRequest` / `sendTasuResponse`, `_optional`), service `22` vers `0x60` uniquement :
`F150`, `3000`, `3001`. À la demande et à l'arrêt, jamais en boucle. Réponse non prouvée sur
cette voiture. `F190` (VIN) jamais demandé.
