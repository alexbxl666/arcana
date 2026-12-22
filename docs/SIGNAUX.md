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
| Carburant / autonomie | `de.bmw.infotainment.KombiIF` / `statusRangeTankStatus` (`rs`, interface `_optional`) | champs choisis par nom (variables selon voiture) : autonomie km, niveau litres ; jauge = litres / réservoir réglable 42 L standard F40 ou 50 L grand réservoir | 180 s (poll 15 s) |
| Huile / refroidissement | `de.bmw.infotainment.vehicle.CDS` / `statusEngineTemperature` (`rs`) | `temperatureEngineOilDrive` et `temperatureEngineDrive`, brut −48 °C, 255 invalide ; jauge huile 50→150 °C | 60 s (poll 2 s) |
| Régulateur / limiteur SET | `TrafficSignDisplayControl` / `displayDriverAssistanceLongitudinal` (`s`), repli `FASuS.displayDriverAssistenceSystemLongitudinalGuidance` (`s`, interface `_optional`) | `dispXCC`/`dispSLD`, consigne `valueRequestedSpeed` seulement si statut d'affichage présent ; pastille SET/LIM verte si actif, grise standby | 10 s |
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
