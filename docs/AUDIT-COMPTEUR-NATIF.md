# Audit compteur natif F40 vs F40 Widgets (local 0.7.4+, non publie)

Demande Alex 2026-12-22 22:37 : lane assist quand il s'active, check de
tout ce qui apparait dans le compteur de base pour le remettre dans la
meme DA, barre limite au niveau exact, couleur barre activee, +/-
volant. Aucun signal invente, aucune publication sans validation.

## Integre maintenant (local, tests verts, a valider visuellement)

| Element | Signal reel | Rendu |
|---|---|---|
| Lane assist actif/standby/warning/mains | `DisplayDriverAssistanceLateralCoordinated.displaySteeringWheel` | Vrai symbole BMW d'alerte de sortie de voie : auto vue de dessus inclinee entre ligne pointillee a gauche et ligne pleine a droite, au-dessus de la vitesse a la suite des symboles regulateur/limiteur, auto blanc perle, lignes vert sauge actif / gris standby / rouge warning, sans pastille ni halo (Alex 23h00 : le volant, c'est pas ca ; 23h25 : moins de vert piquant), Road + M |
| Lignes de voie detectees (repli) | `LaneBoundaries` camera, frais 1,8 s | Meme symbole auto/lignes, vert si 2 lignes, gris si 1 ; etiquete `lines/camera`, pas "actif" invente |
| Barre limite SET/LIM | `valueRequestedSpeed` (longitudinal/FASuS) | Vrais pictogrammes BMW ID7 au-dessus de la vitesse (petit cadran ouvert + LIM accole pour le limiteur, cadran + consigne pour le regulateur), blanc perle `#e9eef3` dominant, vert sauge desature `#6db35f` seulement en fin trait actif et repere, gris standby, sans pastille + fin repere dans la bande gauche au niveau exact, suit les +/- volant, shader fx `u_set` + repli image, Road + M |
| Petit compteur consigne +/- | Changement reel de `valueRequestedSpeed`, meme fonction/source | Correction Alex 23h32 : BMW ne montre pas l'ecart. Le petit compteur a gauche, au-dessus de la vitesse actuelle en grand, montre la vitesse CIBLE elle-meme qui monte ou baisse (90 -> 91 -> 100, puis 99 -> 90), agrandie en blanc perle 1,6 s pendant le reglage puis revenue en petit au meme endroit, sans pastille, lane assist stable, volatile seulement, Road + M |
| Check Control pop-up | `KombiIF.statusMenuCCMessage` | Cutout bas-centre seulement quand un nouveau message est liste : le pop-up BMW natif passe, rien dessine par nous |
| Bouton BC commodo | `body.Light.IndicatorSteeringColumn` bit 0x40 | Detection + compteur Diagnostic seulement ; pages BC maison apres validation garee |

Exemple visuel active : `previews/assist_lane_lim.png` (LIM 90 actif,
54 km/h, lane assist actif, Road haut / M bas, carte simulee) +
zoom symbole `previews/assist_lane_lim_zoom.png` +
sequence cible `previews/assist_setspeed_adjust.png` +
plein compteur annote `previews/assist_cible_plein_compteur_annote.png`
(actuelle 87 en grand a gauche, cible 100 agrandie juste au-dessus,
repere bande gauche au niveau 100).

## Deja present avant cet audit

Vitesse, regime, mode conduite reel, panneaux limitation/STOP/cedez/
fin/interdiction depasser, feu reel seulement (foresight BMW ou
camera apprise), voiture devant + distance, SET/LIM symboles BMW,
shift lights, jauges essence/huile visuelles, musique titre/chanteur,
Waze centre, bas transparent : strip native libre (heure, autonomie,
temperature exterieure, rue, N/rapport, ceinture, icones assistance
strip) — prouve sur photos voiture Alex 0.3.7 a 0.6.0.

## Classe prouve / probable / a tester

### Prouve sur la voiture d'Alex
- Vitesse, regime, panneaux, carburant 23 L, temperatures, media
  texte, limiteur point vert lime actif, Waze host centre, strip
  native basse visible, latence reglee garee 0.5.3.
- Aucun champ ne supprime le natif KOMBI : on couvre en opaque ou
  on rouvre en cutout/transparent.

### Probable (communaute installee, pas encore vu sur sa F40)
- Voyants KOMBI au-dessus du panel content : clignotants, pleins
  phares, antibrouillard, DSC, frein, airbag, start/stop, etc.
  Ne pas les redessiner : doublon probable. A confirmer gare
  (clignotants + pleins phares photo).
- Symbole volant lateral present sur son unite (manifeste Cluster
  functions, app refusee pour un autre champ extendedLaneGuiding).
- Bit BC 0x40 et liste Check Control presents (manifestes
  Cluster functions / My-Cluster / Button-Tester).
- Fenetre Check Control 740,570,580x150 approximative (photo
  communaute), a mesurer porte ouverte garee.
- Suggestion de rapport manuelle, triangle avertissement, niveau
  carburant bas, service, lave-glace : strip native / Check Control.
- Angle mort : LED retroviseurs + eventuel symbole compteur ;
  signal lateral collision vu surtout sur G05, non ajoute (etage).

### A tester gare, dans cet ordre, un changement a la fois
1. Installation locale : si refus manifeste, retirer un signal a la
   fois (suspects : lateral, puis body.Light, puis statusMenuCCMessage).
   Un refus ne change rien, l'ancienne version reste.
2. Diagnostic photo : lane assist brut, Check Control, compteur BC.
3. BC : appuyer 3 fois, compteur Diagnostic doit passer a 3.
4. Check Control : porte ouverte garee, pop-up BMW visible dans la
   fenetre bas-centre, photo pour recaler le rect si besoin.
5. Clignotants + pleins phares : voyants natifs visibles par-dessus ?
6. Lane assist + barre LIM : seulement en roulant normalement,
   regard rapide / photo passager ou a l'arrivee. +/- volant :
   barre deplacee au nouveau niveau ; petit compteur a gauche
   agrandi 1,6 s montrant la cible qui monte ou baisse, jamais
   l'ecart.

## Manquants connus, non integres (etages, pas en paquet)

- Pages BC maison (regime -> musique -> trajet/autonomie) :
  detection prete, affichage apres validation BC garee.
- Alerte franchissement cote gauche/droite + angle mort compteur :
  signal `AssistedDrivingViewLateralCollisionAvoidance` vu sur G05,
  risque manifeste F40, audit + test separes.
- Pressions pneus TPMS, conso/trajet BC, pochette/progression media,
  carte appel, fleches navigation BMW (non hebergeable, Waze remplace),
  HUD (separe, intact).
- Automatique 0.1.1 intacte : cet audit vise la manuelle d'Alex,
  aucun portage auto sans demande.

## Tests

`test_all` 21 150 assertions, `test_overlay` OK, `test_auto` 31.
Hors voiture seulement : rien n'est presente comme fonctionnel en
voiture avant validation visuelle d'Alex puis test gare propre.
