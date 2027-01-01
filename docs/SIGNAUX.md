# Signaux lus par ARCANA

*0.26.3. Lecture seule : aucun champ en écriture, aucun VIN, aucune position, aucun réseau.*

ARCANA écoute des messages que la voiture s'envoie déjà à elle-même (SOME/IP). `r` veut dire
« lire la valeur », `s` « être prévenu quand elle change ». Tout est `_optional` sauf la vitesse :
une voiture qui n'a pas un signal garde tout le reste. Une valeur absente, invalide ou trop vieille
n'est jamais remplacée par une estimation.

*In English: every signal ARCANA reads, what it is for, how it is decoded and when it is considered
stale. Read only.*

## Toujours lus

| Pour | Interface / champ | Accès | Décodage | Périmé après |
|---|---|---|---|---|
| Vitesse (sécurité) | `infotainment.vehicle.Vehicle2` / `statusCarSpeed2` | rs | `speedVehicleCentreOfGravity` × 0,015625 km/h ; 65535 invalide | 2,5 s, puis tout se cache |
| Régime | `infotainment.vehicle.CDS` / `statusEngineSpeed2` | rs | × 0,25 tr/min | 3 s |
| Huile, liquide | `infotainment.vehicle.CDS` / `statusEngineTemperature` | rs | brut − 48 °C ; 255 invalide | 60 s |
| Extérieur | `infrastructure.EnvironmentalInformation` / `ExteriorTemperature` | s | × 0,5 − 40 °C ; 255 invalide | 5 min |
| Mode de conduite | `infotainment.drivingexcitement.FES` / `statusFESVehicleDynamicSwitchHMI` | rs | 1 à 3 Sport, 4 à 6 Comfort, 7 à 9 Eco Pro, 10 Adaptive | 5 min |
| Boost | `…FES` / `statusSwitchDriveDynamicSport2` | rs | `displayBoostPressure`, dans l'unité de la voiture ; 255 invalide | 5 s |
| Couple | `…FES` / `statusActualValueTorque2` | rs | × 0,5 − 1023,5 Nm ; frein moteur = 0 | 2 s |
| G-force | `infotainment.vehicle.CDS2` / `status…AccelerationMassCenter` (2) | rs | (brut × 0,002 − 65) / 9,81 ; plus de 3 g : rejeté | 3 s |
| Pneus | `infotainment.vehicle.TPMS` / pressions, cibles, températures | rs | 0,1 × brut dans l'unité de la voiture ; unité inconnue : celle qui convient à la roue la plus gonflée, sinon rien ; température brut − 40 | 10 min |
| Jour ou nuit | `infotainment.vehicle.Vehicle` / `statusDayNightChangeOver` | rs | 1 jour, 2 nuit | non |
| Voiture allumée ou non | `infrastructure.VehicleCondition` / `VehicleCondition`, ou `vehicleConditionNoCrc` | s | 7, 8, 10, 12 : allumée. 1, 2, 3 : garée. 5 : contact coupé, quelqu'un à bord | non |
| Écran central en veille | `infotainment.lifecycle.lifecycle.Lifecycle` / `powerStateDetailed`, instance `Front` | rs | 0, 7, 9, 34, 47 : il s'endort. Au bout d'une minute, ARCANA se tait | non |

Toutes les interfaces commencent par `de.bmw.`, sauf mention contraire.

## Langue, unités et heure (0.21.0)

| Pour | Interface / champ | Accès | Décodage |
|---|---|---|---|
| Langue de l'écran | `infotainment.hmi.hmicontext.HMIContext` / `currentDisplayLanguage`, instance `HMI_CID` | rs | nom allemand : `FRANZOESISCH`, `DEUTSCH`, `SPANISCH__US`… Langue sans traduction : anglais |
| Unités | `infotainment.vehicle.Vehicle` / `statusNewCurrentUnitsStatusExt` | rs | température 1 °C, 2 °F ; pression 1 bar, 2 kPa, 3 psi ; distance 1 km, 2 miles |
| Unités, autres sources | `…EnvironmentalInformation` / `UnitBN2020`, `infotainment.KombiIF` / `statusBordcomputerAverage` | rs | mêmes codes |
| Heure | `infotainment.KombiIF` / `statusShowTimeDate` | rs | l'heure que le compteur affiche. L'horloge interne est en UTC : la différence donne le fuseau et l'heure d'été |
| Heure, en secours | `infotainment.KombiIF` / `timeDateUTC` | rs | fuseau choisi dans iDrive (Europe seulement) |

Ce que la voiture a dit est gardé dans les réglages d'ARCANA pour le démarrage suivant. À la main :
Réglages > Options.

## Quand ARCANA pose une question

Une question (`r`) réveille un calculateur. ARCANA n'en pose que si la voiture est allumée, et seulement
pour ce qui est affiché : vitesse 2 fois par seconde et régime 1 fois (10 fois avec « Suit l'aiguille »),
G-force, boost et couple si leur page est montrée (G-force 10 fois avec « Lumière liquide »,
vitesse 4 fois avec « Vue live »). Voiture éteinte : aucune, sauf la vitesse dans la
minute qui suit un appui sur l'écran d'ARCANA, contact coupé. Verrouillée, ou écran central en veille : jamais.

## Clignotants (coupés au départ)

| Interface / champ | Accès | Sert à |
|---|---|---|
| `body.Light` / `StatusFunctionsIndicators` | rs | le côté, ou les deux (détresse) ; relu chaque seconde tant que la vague est là. Verrouillage et alarme ne comptent pas |
| `body.Light` / `StatusFunctionsIndicators2` | s | le même message, redit à chaque éclat |
| `body.Light` / `Indicators` | s | la lampe elle-même : le rythme |
| `infotainment.vehicle.CDS2` / `statusIndicate` | s | le voyant du compteur : le rythme |

- **Extinction :** dès le message « éteint ». S'il se perd : 2 s après le dernier éclat ; si la voiture ne
  redit rien, 60 s au plus d'un côté, 5 min en détresse.
- Pas encore confirmés en voiture. Les codes viennent de projets ouverts (voir `NOTICE.md`), pas d'une mesure sur la voiture d'essai.

## S'effacer pour BMW (allumé au départ)

| Pour | Interface / champ | Accès | Décodage |
|---|---|---|---|
| Appel | `infotainment.connectivity.telephony.ConnectivityAggregator` / `aggregatedCallState` | rs | 1 : ça sonne. Ni numéro ni nom ne sont lus. 90 s au plus |
| Portes | `body.DoorsWindowsRoofMirrors` / `CentralLockingSystemAndPanelStatus` | rs | `statusDoorSwitch…` = 1 : ouverte. Ignorée après une minute au-dessus de 20 km/h |
| Alerte affichée | `infotainment.vehicle.Vehicle2` / `statusDisplayedCCMessage` | rs | son numéro, 0 = aucune. 30 s au plus |
| Alerte, en secours | `infotainment.KombiIF` / `statusMenuCCMessage` | rs | un nouveau numéro dans la liste : 12 s |

Pas encore vus en voiture.

## Musique et radio

| Pour | Interface / champ | Accès |
|---|---|---|
| Titre, artiste | `infotainment.hmi.hmimediastate.HmiMediaState` / `playerMetadata`, instance `HMI_CID` | rs |
| Pochette, temps, source | la même / `coverArt`, `trackProgress`, `menu` | rs |
| CarPlay | `infotainment.entertainment.mediaplayer.MediaPlayer` / `currentItemMetadata`, `currentItemTime`, `playerState`, instance `CarPlayMedia` | rs |
| Station de radio | `[infotainment.]tuner.fmamdab.tunerfmamdab.TunerFmAmDab` / `currentStationFmDabAm`, `currentStationFmDab`, `currentStationAm` | rs |
| Image de la station | `…TunerFmAmDabMetadata` / mêmes champs | rs |

Les pochettes restent en mémoire. Les logos de douze radios sont gardés dans le dossier d'ARCANA, dans la voiture
(`logos.json`), pour revenir tout de suite. Rien n'est envoyé. Une image trop lourde, trop grande ou anormale est ignorée.

## Côté gauche

| Pour | Interface / message | Accès | Périmé après |
|---|---|---|---|
| Lignes de la route | `environmentalmodel.LaneBoundaries` / broadcast `LaneBoundaries` | s | 1 s |
| Voiture de devant | `dass.GapVehicleAhead` / `GapVehicleDrivingAhead`, `DataFrontVehicle` | s | 1,5 s ; jusqu'à 80 m |
| Aide à la voie | `dass.driverassistanceapplications.DisplayDriverAssistanceLateralCoordinated` / `displaySteeringWheel` | s | tant qu'elle s'affiche, tout le côté gauche s'efface |

## Bouton BC

`body.Light` / `IndicatorSteeringColumn` (`s`), bit `0x40` de `operationColumnStalks` : vrai tant que le
bouton est tenu. Second chemin : `infotainment.KombiIF` / `statusKombiSelection`, quand le compteur
change lui-même de page. L'appui garde aussi son effet BMW d'origine : ARCANA ne peut pas l'empêcher.

## Diagnostic seulement

| Pour | Interface | Quand |
|---|---|---|
| Réglage du compteur | `com.harman.infotainment.systemfunctions.tasu.tasu.InternalTasu` | à la demande, à l'arrêt : service `22` vers `0x60`, trois lectures (`F150`, `3000`, `3001`). `F190` (VIN) jamais demandé |

## Ce qui sort d'ARCANA

- **Vers le compteur :** des images et des effets, par le service `cluster-render`. Rien vers les calculateurs.
- **Vers l'outil Maps on cluster :** le choix de la page Centre, seulement si tu en fais un.
- **Vers Internet :** rien. Le code à scanner de la page « Ça marche ? » est une image ; c'est le téléphone qui ouvre le formulaire.
- **Compte BMW :** le kit de construction déclare, pour toutes les applications du Store, l'accès au nom et à l'identifiant
  du compte de la voiture. ARCANA ne les lit jamais.
