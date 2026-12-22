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
| État voiture | `de.bmw.infrastructure.VehicleCondition` / `VehicleCondition` | kit `awake` : laisser dormir la voiture verrouillée | — |

Mode de conduite : aucun signal demandé depuis 0.2.6. Le FES déclaré
en broadcast a fait refuser l'installation 0.2.5 sur l'unité d'Alex
(membre absent ; `_optional` ne protège que l'interface absente).
Mode affiché = réglage manuel `driveMode`, COMFORT par défaut.

Toutes les interfaces sauf la vitesse sont `_optional`. Aucun champ en
écriture (`w`), aucun VIN, aucune position, aucun réseau. Les valeurs
brutes et âges sont visibles sur l'écran Diagnostic.
