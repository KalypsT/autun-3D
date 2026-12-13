# Avancement

## Phase : maquette réaliste — quartier du Champ de Mars

| Étape | État |
|---|---|
| 1. Accès et couverture des sources, `docs/SOURCES.md` | ✅ validée |
| 2. Chaîne de données : relief, volumes et toits LiDAR, rues, arbres | ✅ fusionnée (PR #1) |
| 3. Fiches façade (estimées) + générateur + matières | ✅ faite, en attente de ton avis |
| **Étape 1 bis : toute la zone Autun centre, 2,25 km², par tuiles** | ✅ faite, à tester sur téléphone |
| 4.1 Se balader à pied : commandes tactiles, caméra, collisions | ✅ faite, à tester sur téléphone |
| 4.2 Vélo, puis voiture (conduite réaliste) | ✅ faite (vélo, voiture D24, moto D25, puis étape V) |
| 4.3 Circulation, passants, pigeons | ✅ faite (étapes J2 et J3) |
| 4.4 Jour/nuit, plaque de rue, vue du ciel, KTX2, optimisation | en partie : jour/nuit et carte faits ; plaques de rue et KTX2 à faire |

### Étape 3 (26 octobre 2026)

Fait :
- **Fiches façade** : 353 fiches JSON validées par `docs/facade-fiche.schema.json` (`tools/data/build_facades.py`). Époque et matériaux viennent de la BDNB et de BD TOPO, les niveaux de la hauteur LiDAR, 93 commerces nommés d'OpenStreetMap sont placés sur leur mur de rue. Chaque mur est qualifié (rue, cour, mitoyen). Toutes « estimées » (confiance 0,3 à 0,75) : aucune photo libre sur la zone.
- **Générateur** (`src/render/facades.ts`) : travées, fenêtres, volets, portes, vitrines et enseignes, balcons en fer forgé, corniches, bandeaux, soubassements. 5 300 fenêtres, 197 portes, 85 vitrines, 157 balcons, en sprites à relief (atlas de 2 pages).
- **Matières** : enduit et pierre de taille, tuile plate, tuile mécanique, ardoise, zinc, toit-terrasse ; sols en textures CC0 (asphalte, pavés, gravier, herbe, trottoir, dallage) avec assombrissement près des murs ; ciel en dégradé, brume, jupe sous le relief.
- **Toits** : 27 bâtiments passent en toit maillé sur le LiDAR quand les plans échouent (D11).
- Tests : 15 (relief, soleil, triangulation des toits, fiches, planificateur de façades).

Défauts connus :
- Hôtel de ville et théâtre : toits irréguliers (à modéliser à la main d'après photos, étape suivante). → Fait : hôtel de ville en D123 à D126 (façade sur le Champ de Mars), théâtre municipal en D223 à D226.
- Le kiosque à musique forme une bosse sur le terrain (classé « sol » par le LiDAR).
- Arbres : couronnes en blobs plats, sans essence.
- Très près d'un mur, les sprites (≈ 55 px/m) sont un peu flous ; pas de LOD.
- Ombres : une seule carte, bords en escalier ; pas d'occlusion ambiante autre que sur le sol.
- Textures non compressées (KTX2 à faire) ; chargement ≈ 1,1 s de génération sur PC + décodage des PNG/JPEG.
- Les fenêtres ne s'allument pas encore la nuit.
- Largeurs de rues et trottoirs estimés (voir étape 2).

### Étape 4.1 (26 octobre 2026) : se balader à pied

Fait :
- `src/core/` (logique pure, sans rendu) : collisions (`collision.ts`), piéton (`player.ts`), caméra à la troisième personne (`camera-rig.ts`), obstacles du monde (`world.ts`) ; 27 tests dont un test d'intégration sur les vraies données.
- `src/input/controls.ts` : joystick flottant, regard au doigt, clavier, souris ; `src/game/game.ts` : boucle à pas fixe 60 Hz, soleil et ombres qui suivent le joueur, personnage articulé provisoire.
- Le viewer à caméra libre reste disponible avec `?view=` ou `?cam=` (captures, diagnostic) ; sans paramètre, c'est le jeu.
- Test tactile automatisé (`tools/play.sh`) : marche à mi-poussée 0,9 m/s, course à fond 5 m/s, regard au doigt.

Pas encore fait / limites :
- Pas de saut, pas d'escaliers ni de portes : on marche à plat sur le relief. Les passages couverts (Balthus, de la Terrasse) sont bloqués.
- Pas de recentrage automatique de la caméra derrière le personnage.
- Performances sur téléphone non mesurées : en navigateur logiciel le jeu tourne à 13-80 images/s selon l'instant, ce qui ne dit rien du téléphone.
- Personnage en blocs, sans visage ni vêtements d'Autun.

### Agrandissement : 2,25 km² par tuiles (26 octobre 2026)

Fait :
- **Zone** : 6 × 6 tuiles de 250 m alignées sur le Lambert-93, de la cathédrale Saint-Lazare au nord-ouest à la rue du Théâtre romain au sud (1,5 × 1,5 km, quatre dalles LiDAR HD). 3 486 bâtiments, 5 519 arbres, 522 voies, 351 murs et grilles, 464 éléments de mobilier.
- **Données par tuile** (`tools/data/build_tiles.py`) : `public/data/tiles/<col>_<ligne>.json` (bâtiments, fiches, arbres, murs, mobilier, 3 Ko à 1,2 Mo), `lod.json` (silhouettes simplifiées, 0,5 Mo), `world.json` (grille). Relief (4,7 Mo) et cartes de sol (1,4 Mo, 1 m par pixel) restent globaux.
- **Client** : `TileManager` charge en détail les tuiles à moins de 210 m (déchargées au-delà de 300 m), les autres sont des silhouettes à toit plat (un maillage par tuile). Relief par morceaux de 250 m à trois niveaux de pas (2, 5, 12 m) avec jupes. Atlas de façades rempli à la demande (3 pages de 2048, la plus ancienne est recyclée quand tout est plein ; les tuiles concernées se reconstruisent). Collisions étiquetées par tuile, retirées au déchargement.
- **Corrigé** : murs, murets, grilles (barreaux à transparence, piliers) et mobilier urbain (bancs, poubelles, bornes, boîtes aux lettres, toilettes, fontaines, feux) sont maintenant dessinés ; ils étaient seulement des obstacles invisibles.
- **Corrigé** : champs classés « gravier » par erreur (loin des routes et des bâtiments : herbe), parkings en asphalte par défaut.
- Téléchargements : l'API OpenStreetMap par blocs de 500 m remplace Overpass quand celui-ci coupe les connexions ; BDNB complète de la commune (5 823 groupes).
- Tests : 42 (données réelles sur les 36 tuiles).

Mesures (navigateur logiciel, PC) :
- Autour de la place : 6 à 8 tuiles détaillées, ≈ 170 000 à 320 000 triangles, 80 à 150 appels de dessin.
- Toute la zone en détail (test extrême) : 710 000 triangles, 490 appels, construction 14 s.
- **Rien n'est mesuré sur téléphone.** Les budgets (appels de dessin, triangles, mémoire des atlas ≈ 130 Mo) sont des estimations à vérifier.

Limites / à faire :
- Pas de LOD des arbres (absents des tuiles lointaines) ; silhouettes sans pente de toit.
- Une tuile se construit d'un bloc (≈ 100-300 ms sur PC) : à lisser si ça saccade sur téléphone.
- Les façades restent estimées ; monuments à modéliser (hôtel de ville, théâtre, cathédrale, monuments romains). → Faits depuis : hôtel de ville (D123 à D126), théâtre municipal (D223 à D226), cathédrale (D127 à D132), portes romaines et temple de Janus (D95 et suivantes), théâtre romain (D133 à D136).
- Ajouter de la vie : passants, circulation, pigeons (étape 4.3).
- Fidélité des sols (parking du centre-ville, cours de lycée) : à revoir sur photos / orthophoto.

### Direction artistique : essai « conte peint » (26 octobre 2026)

Après test sur téléphone (carte correcte, mais lenteurs, scintillement des fenêtres, esthétique faible), on change de parti pris : garder la cartographie réelle, mais des façades imaginées, en aplats et volumes simples, sans textures.
- `?style=conte` : murs en aplats avec ombre au pied, fenêtres/volets/portes/vitrines/enseignes en volumes (`src/render/stylized.ts`), toits à pans nets avec trame douce, sols en palette, arbres à deux boules, lumière dorée (`src/render/style.ts`). Les silhouettes lointaines utilisent la même palette (`lod.json` porte l'époque et la clé de hachage).
- Sans paramètre, le rendu texturé reste inchangé pour comparer. Pas encore mesuré sur téléphone.
- À faire si le style plaît : monuments modélisés à la main, enseignes, détails (cheminées fumantes, lanternes), ciel et nuages, suppression de l'ancien rendu.

### Repartir de zéro : bâtiments propres + trois ambiances (26 octobre 2026)

- **Bâtiments** (`tools/data/build_roofs.py`) : seules l'emprise et la hauteur BD TOPO servent. Les toits sont générés (quatre pans ou deux pans avec pignons, plateau au-delà de 4,6 m de montée), sans relevé LiDAR : plus de trous ni d'éclats. 727 toits plats, 1 844 à quatre pans, 915 à deux pans.
- **Ambiances** (`?style=affiche|jouets|nuit`, `src/render/style.ts`) : même géométrie, palettes, lumière, ciel et surimpression différents. Les fenêtres s'allument la nuit.
- À choisir ensuite : une direction, puis finitions (sol, ciel, monuments, détails), puis suppression de l'ancien rendu texturé.

### Affiche par défaut, nettoyage (26 octobre 2026)

- Le style « affiche » est le rendu par défaut ; `?style=nuit` donne la nuit. Le rendu texturé réaliste et ses ressources sont supprimés (D17).
- Prochaines étapes : rues, trottoirs, bordures et places dessinés en géométrie (aujourd'hui seulement une carte de couleurs de sol), puis ciel, lampadaires, enseignes, arbres, cycle jour/nuit.

### Sols en vecteurs, ciel, lampadaires (26 octobre 2026)

- `tools/data/build_ground.py` : chaussées (largeurs BD TOPO), trottoirs de 2,2 m, places et parkings (OSM + sol minéral de la carte), passages piétons (207), lignes axiales, lampadaires (914, tous les 30 m sur les trottoirs). Découpés par tuile dans `tiles/*.json` (champ `ground`).
- Client (`src/render/ground.ts`) : polygones triangulés et posés sur le relief, bordure de 15 cm avec liseré clair, marquages en blanc ; un seul maillage « sol » par tuile.
- Ciel en trois teintes avec nuages en aplats (ombre rosée) ; arbres jaunes et orange par endroits ; enseignes avec lettres suggérées ; lampadaires et lanternes allumées la nuit.
- Enseignes : le nom du commerce s'affiche (atlas de noms de 192 cases, recyclé en anneau) ; lampadaires orientés vers la chaussée ; trottoirs prioritaires sur les places (bords nets).
- Parkings : pas de trottoir à l'intérieur, places marquées le long des allées ; personnage aux couleurs de l'affiche (veste vermillon, écharpe moutarde, bonnet bleu-vert).
- Pelouses (OSM, ~1 km² dans la zone), terrains de sport, eau, 24 haies, 14 remparts (hauteur 6 m, épaisseur 1,3 m, avec collisions).
- Lignes d'arrêt : abandonnées pour l'instant (les nœuds « stop » d'OSM ne sont jamais en bout de voie, le sens d'approche est inconnu).
- À revoir : bandes cyclables, mobilier orienté, ombres et couleurs par rue, mesures sur téléphone.

### Cycle jour/nuit (26 octobre 2026)

- Horloge de jeu (départ 16 h, un jour en 20 minutes) : jour « affiche », couchant orangé, crépuscule violet avec étoiles, nuit bleue ; les fenêtres et les lampadaires s'allument progressivement ; l'heure s'affiche dans le panneau de debug (touche F). Voir D19.
- À faire : lune visible, réverbères plus lumineux, ciel de pluie ?, vélo puis voiture (4.2), circulation et passants (4.3), monuments.

### Corrections du 26 octobre (retour de test)

- **Feux tricolores** : ils sont posés de part et d'autre de la chaussée (au bord, sur le trottoir), avec potence vers la route, au lieu de l'axe de la voie (`roadside_signals` dans `build_tiles.py`).
- **Grilles** : les clôtures et portails mesurés à 0 m par le LiDAR (barreaux trop fins) prennent une hauteur type (1,8 m et 2,4 m) ; `tools/data/manual.json`.
- **Escalier de l'hôtel de ville** : le relief LiDAR y forme un talus lisse de 4,4 m ; la zone est déclarée dans `manual.json` (`stairs`) et dessinée en marches de 17 cm (colonnes de 50 cm, relief lissé). Rendu encore anguleux : à affiner (marches orientées, paliers, rampes). → Remplacé en D125 par un vrai perron (marches, palier, murs d'échiffre, rampes, lampadaires) ; on y marche encore sur la pente du relief, sous les marches.
- **Champ de Mars** : les allées de parking OSM (`service=parking_aisle`) et les voies « Place du Champ de Mars » ne sont plus des rues avec trottoirs mais un grand parking en enrobé avec places marquées.
- Diagnostic : `?skip=furn,walls,misc,wall,place,stairs` masque des familles de géométrie d'une tuile ; `?hide=` masque des maillages.
- Non élucidé : un long ruban de corniche croise parfois la vue depuis un point de la rue Jondeau (≈ −62, 70) ; il vient des corniches/bandeaux des façades (`planFacades`), pas des feux. À reprendre si on le revoit en jeu.

### Banc de test et vélo (26 octobre 2026)

- **Banc de test** (`?bench=1`, D20) : parcours fixe de 2,6 km dans les rues à 50 puis 90 km/h, arrêts avec et sans ombres, en définition réduite ; rapport à copier ou télécharger (images/s, 1 % le plus lent, à-coups, constructions de tuiles, appels, triangles, mémoire). `?bench=court` sert seulement à vérifier le déroulé.
- Mesures indépendantes de l'appareil (conteneur sans carte graphique) : ≈ 70 appels de dessin à l'arrêt sur la place, ≈ 750 000 triangles avec ombres (≈ 530 000 sans : la carte d'ombres en coûte ≈ 220 000), géométrie ≈ 50 à 75 Mo, textures ≈ 26 Mo. **Une tuile se construit en 140 à 330 ms** (processeur de PC) : à vitesse de voiture, chaque nouvelle tuile fera un à-coup ; c'est l'objet de l'étape « chargement à vitesse ».
- **Vélo** (D21) : physique réaliste (pneus, inertie, pente réelle, chocs par impulsions), vélos garés aux 12 parkings à vélos (un à 25 m du départ, indicateur 🚲 en haut à droite), bouton Monter/Descendre, pédales tactiles, caméra de poursuite, cycliste penché sur le guidon qui pédale, inclinaison dans les virages. `?ride=velo` : départ sur un vélo.
- Tests : 58.
- À faire : trottinette, chargement à vitesse (anticipation, construction étalée), voiture, moto. Mesures sur téléphone à rapporter (`?bench=1`).

![Vélo garé](docs/captures/etape5-velo-parking.jpg)
![Vélo de profil](docs/captures/etape5-velo-profil.jpg)
![Virage](docs/captures/etape5-velo-virage.jpg)

### Trottinette (26 octobre 2026)

- Trottinette électrique de location (D22) : bridée à 25 km/h, petites roues, freins plus faibles ; une au bout de chaque rangée de vélos ; conducteur debout. `?ride=trottinette` : départ dessus. Tests : 62.

![Trottinette](docs/captures/etape5-trottinette.jpg)

### Chargement à vitesse et voiture (26 octobre 2026)

- **Tuiles en tranches** (D23) : la construction d'une tuile rend la main toutes les 4 ms (`?budget=`) ; ses maillages apparaissent un par image ; les tuiles vers lesquelles on roule sont chargées d'abord (3 s d'anticipation). Banc court : la plus longue interruption passe de 963 ms (d'un bloc) à une vingtaine de millisecondes au plus.
- **Voiture** (D24) : citadine à traction avant (0 à 100 km/h en ≈ 12 s, freinage ≈ 0,9 g, sous-virage, roulis de caisse), garée sur 30 % des 1 163 places de stationnement retrouvées dans le marquage au sol ; toutes les voitures garées sont dessinées en deux appels. Escaliers infranchissables en voiture. `?ride=voiture` : départ au volant.
- Tests : 74.
- À faire : moto ; mesures sur téléphone (`?bench=1`) ; pousser les véhicules garés lors d'un choc (avec la circulation).

![Voitures garées](docs/captures/etape5-voitures-garees.jpg)
![Voiture](docs/captures/etape5-voiture.jpg)

### Moto (26 octobre 2026) — étape 1 terminée

- Moto de moyenne cylindrée (D25), garée par deux sur quelques places de stationnement ; pilote assis, inclinaison dans les virages. `?ride=moto`. Tests : 77.
- L'étape 1 (véhicules libres) est complète : vélo, trottinette, voiture, moto, chargement à vitesse. Reste à régler au doigt sur téléphone (commandes, caméra) et à mesurer (`?bench=1`).

![Moto](docs/captures/etape5-moto.jpg)

### Premier rapport du banc sur téléphone (26 octobre 2026, version 7131cd3)

Honor Magic 8 Pro (Adreno 840), Chrome 155, tenu en portrait, rendu 633 × 1 230 px (densité plafonnée à 1,5 sur 2,975), ombres 2048.
- **60 i/s sur toutes les phases**, y compris à 50 et 90 km/h ; 1 % le plus lent ≥ 54 i/s. Le navigateur cadence à 60 Hz : le banc bute sur la synchronisation de l'écran et ne mesure donc pas la marge restante.
- À-coups : un seul > 50 ms (66 ms, pendant une construction de tuile) sur 2,6 km. Tuiles : 140 à 200 ms de travail en moyenne, étalées sur 28 à 40 images, plus longue tranche 24-26 ms.
- 40 à 87 appels de dessin, 0,5 à 1,26 M triangles, géométrie 49-85 Mo, textures 26 Mo, JavaScript 88 Mo.
- Conclusion : cibles de D20 atteintes avec une marge inconnue mais vraisemblablement large. À mesurer en chargeant davantage (définition native, ombres 4096, rayon de détail plus grand) avant de décider de relever les réglages par défaut.
- Deux passages plus chargés (définition native, ombres 4096, puis détail à 400 m) restent à 60 i/s. Réglages par défaut relevés (D26) : définition ×2,5, ombres 4096, détail 300 m.

### Retour d'essai des véhicules (27 octobre 2026)

- Freinage refait (D27) : report de charge, roues qui se bloquent sans ABS, glissades, traces de pneus ; pression qui monte tant qu'on appuie.
- Direction : braquage borné par l'adhérence à haute vitesse, braquage moins brusque, course du doigt progressive.
- Repères des véhicules : un par type (vélo, trottinette, moto, voiture).
- Tests : 79.

![Freinage roues bloquées, trace au sol](docs/captures/etape5-freinage-trace.jpg)

### Deuxième retour d'essai (27 octobre 2026)

- Feux tricolores et troncs sortis de la chaussée, couronnes au-dessus des rues relevées à 4 m ou réduites (D28, `tools/data/roadside.py`, tuiles corrigées sans tout régénérer).
- Direction plus vive ; l'arrière peut décrocher en virage serré, et se rattrape en relâchant ou en contre-braquant.
- Tests : 81.

![Arbres d'alignement](docs/captures/etape5-arbres-alignement.jpg)

### Troisième retour d'essai : ABS et frein à main (27 octobre 2026)

- Voiture et moto avec ABS : freiner ne bloque plus les roues, on peut freiner en tournant. Frein à main en voiture pour la faire pivoter (D29).
- Deux-roues stables : ils ne dérapent plus ni ne se retournent en freinant ou en tournant.
- Voiture plus maniable en ville (20-40 km/h).
- Tests : 84.

![Frein à main : la voiture pivote, traces des roues arrière](docs/captures/etape5-frein-a-main.jpg)

### Agrandissement vers la commune entière, étape A : tout par tuile (27 octobre 2026)

La commune fait 61,6 km² (27 fois la zone actuelle) ; avant d'agrandir la carte, on retire tout ce qui était chargé d'un bloc (D30).
- **Données** : relief fin (`terrain/<id>.bin`), sols fins (`ground/<id>_{a,b}.png`), sols grossiers par super-tuile de 1 km (`ground/s<i>_<j>_*.png`) et silhouettes (`lod/<id>.json`) par tuile ; relief grossier global à 8 m (72 ko). Au démarrage, le jeu ne charge plus que `world.json` (9 ko) et `terrain/coarse.bin` (72 ko), contre ≈ 7,8 Mo avant (relief, sols, silhouettes, rues). Ensuite tout arrive à la demande, par ordre de proximité, dans le sens de la marche.
- **Vérifié** : mêmes altitudes qu'avant (écart 0,00000 m sur 50 000 points) ; même image à l'écran (0,2 % des pixels diffèrent de plus de 40/765 sur la vue aérienne, 0,04 % sur la place) ; parcours en téléportation sur 1,2 km sans erreur, blocs de relief chargés puis libérés (28 → 19), 34 silhouettes en mémoire, tuiles détaillées chargées et déchargées comme avant.
- **Corrigé au passage** : les obstacles des tuiles déchargées restaient en mémoire (fuite qui aurait grossi sans fin en roulant dans toute la commune).
- Tests : 94 (relief par tuile : repli sur le grossier, absence de couture à chaque frontière de tuile, mêmes altitudes qu'avant, un seul chargement par bloc ; recyclage des obstacles).
- (Voir l'étape B ci-dessous : l'anneau a été fabriqué.)

### Étape B (27 octobre 2026) : l'anneau de 9 km²

La carte couvre maintenant 3 × 3 km autour de la mairie : 144 tuiles de 250 m, 5 972 bâtiments, 38 195 arbres, rendus avec les mêmes rues, trottoirs, mobilier, enseignes et façades que le centre.
- **Chaîne par blocs** (D31) : blocs de 2 × 2 km sur une grille mondiale stable (identifiants absolus `24_32`), la mémoire ne dépend plus de la taille du monde. Le bloc central refabriqué de bout en bout redonne les données publiées (bâtiments 3 487 / 3 486, murs et mobilier identiques) ; les trois autres blocs ont été fabriqués ensuite.
- **Poids** : 43 Mo pour l'anneau (4,8 Mo/km²) ; démarrage 2,4 Mo ; un tour complet de l'anneau 6,9 Mo. Extrapolation à la commune dans D31.
- **Vérifié dans un navigateur** (sans carte graphique : seuls les octets reçus et l'absence d'erreur comptent) : parcours par téléportation aux quatre coins de l'anneau, au centre et à l'ouest, sans erreur ; captures des nouveaux quartiers. **Pas encore mesuré sur téléphone** : le site n'est publié par GitHub Pages que depuis `main`, donc après la fusion d'une PR.
- Tests : 100.
- **Reste** : mesure sur téléphone (`?bench=1`), puis étape C (commune entière, relief fin à 2 m en campagne, forêts, limites du monde).

### Cadrage des fonctions de jeu (27 octobre 2026)

L'agrandissement à la commune est reporté (D32) ; on ajoute d'abord les fonctions de jeu, dans l'ordre J1 à J7 de `docs/ROADMAP.md` : interface, carte et sauvegarde ; navigation et passants ; circulation ; police ; armes et violence ; argent et objectifs ; sons. Le prompt de l'étape J1 est dans `docs/ROADMAP.md`.


### Étape J1 (27 octobre 2026) : interface, carte et sauvegarde

Fait (décisions D33 à D35) :
- **Interface en jeu** : horloge sous la minimap (haut à gauche), bouton pause à côté du plein écran (haut à droite), pastilles des véhicules en colonne dessous ; zone santé / arme / recherche prévue en haut au centre, vide (`body.layout` la montre pour les captures). Joystick et pédales n'ont pas bougé.
- **Menu pause** (⏸, Échap, P ; en voiture comme à pied) : reprendre, carte, réglages, lieux notés, sauvegarde. La pause fige les véhicules, le soleil et l'horloge ; le rendu continue à 4 Hz derrière le menu (coupé sous la carte). Réglages en direct, enregistrés localement : définition, ombres, rayon de détail, sensibilité de la caméra, minimap ; les paramètres d'URL restent prioritaires (réglage grisé).
- **Minimap** (canvas 2D rond, rayon 180 m, 16 Hz, tourne avec la caméra ou nord fixe) : routes, trottoirs, eau, pelouses, bâtiments, joueur, véhicules garés proches, repère (flèche au bord et distance hors champ). Coût chronométré (`Minimap.cost`) dans le panneau de debug et dans le rapport du banc.
- **Carte agrandie** : tout l'anneau, déplacement et pincement, noms de rues, lieux par catégorie avec filtres, fiche au tap, joueur et direction ; appui long = pose ou retire le repère, visible sur la minimap et dans le monde (colonne et losange).
- **Données** (`tools/data/build_map.py`, 1,3 Mo, aucune tuile régénérée) : 9 images de 1 km à 1 m et 2 m par pixel, vue d'ensemble à 4 m, `places.json` (271 lieux en 14 catégories dont `perso`, 246 rues nommées). `tools/data/places_perso.json` pour tes propres lieux.
- **Notes de lieu** (menu pause) : position, direction, heure, texte et capture (IndexedDB) ; copier le texte ou télécharger le JSON.
- **Sauvegarde locale** : position, caméra, véhicule conduit, véhicules déplacés, heure et jour, repère ; à la pause, en quittant la page, toutes les 30 s ; « Nouvelle partie ». Les paramètres de test (`?at=`, `?h=`…) coupent la sauvegarde.
- Tests : 146 (conversion monde/carte, zoom et déplacement, repère, sauvegarde et réglages, notes, véhicules déplacés, départ de partie, horloge). `tools/ui.sh` rejoue les écrans en tactile.

Mesuré ici (`?bench=court`, conteneur sans carte graphique : le rendu logiciel occupe les mêmes cœurs, les chiffres sont donc pessimistes) : mise à jour de la minimap à 0,21-0,33 ms en moyenne (pire cas 0,6 à 4,5 ms, lors d'à-coups du rendu logiciel), soit moins de 0,1 ms par image à 16 Hz ; objectif d'1 ms tenu en moyenne. Le banc (`?bench=1`) et le viewer (`?view=`) fonctionnent toujours.

À vérifier sur le téléphone : coût réel de la minimap (`?debug`, puis `?bench=1` : ligne « Minimap » de chaque phase), ressenti de l'appui long (520 ms) et du pincement, clavier virtuel pendant la saisie d'une note (paysage), lisibilité de la minimap au soleil.

Constats : aucun commissariat dans l'anneau d'après OpenStreetMap (la gendarmerie est à ≈ 270 m à l'est de la zone) ; commerces et monuments très denses au centre (icônes omises en vue d'ensemble quand elles se recouvrent).

![HUD : minimap, horloge, zones santé / arme / recherche (pointillés), pause et plein écran](docs/captures/j1-hud-zones.jpg)
![Repère hors de la minimap : flèche sur le bord et distance](docs/captures/j1-hud-repere-loin.jpg)
![En voiture : l'interface ne gêne pas les pédales](docs/captures/j1-hud-voiture.jpg)
![Menu pause](docs/captures/j1-pause-menu.jpg)
![Réglages](docs/captures/j1-pause-reglages.jpg)
![Noter ce lieu](docs/captures/j1-pause-note-formulaire.jpg)
![Lieux notés](docs/captures/j1-pause-notes-liste.jpg)
![Sauvegarde](docs/captures/j1-pause-sauvegarde.jpg)
![Carte agrandie](docs/captures/j1-carte.jpg)
![Appui long : le cercle se remplit, puis le repère est posé](docs/captures/j1-carte-appui.jpg)
![Carte zoomée au pincement](docs/captures/j1-carte-zoom.jpg)
![Fiche d'un lieu](docs/captures/j1-carte-fiche.jpg)
![Filtres des lieux](docs/captures/j1-carte-filtres.jpg)
![Le repère dans le monde : colonne et losange](docs/captures/j1-jeu-repere-monde.jpg)

### Étape P (27 octobre 2026) : personnages et compteur — compteur de vitesse

Fait :
- **Compteur de vitesse** (`#speedo`, `src/ui/speedo.ts`, partie pure `src/core/speedo.ts`) : en bas au centre, seulement au volant (voiture, moto, vélo, trottinette). Chiffres en km/h, arc jaune moutarde qui passe au vermillon au-delà de 85 % de la vitesse maximale du véhicule (`spec.topSpeed`). Masqué en pause. L'indice de départ (« Joystick à gauche… ») est caché au volant pour ne pas passer sous le compteur. Le DOM n'est touché que quand la valeur affichée change.
- Tests : 5 (conversion, marche arrière, bornes de la fraction, vitesse maximale nulle, tous les véhicules). 151 tests au total.
- Captures : `tools/ui.sh <dossier> speedo` (voiture, voiture à fond, pause, vélo). Le rendu logiciel est trop lent pour accélérer vraiment : le scénario impose le vecteur vitesse à chaque image.

À voir sur téléphone : lisibilité des chiffres au soleil, place par rapport aux pouces (pédales à droite, joystick flottant à gauche).

- **Recette de personnage** (`src/core/character.ts`, logique pure) : sexe, âge (adulte, senior), taille, corpulence (4), teint (6), coiffure (9) et couleur (10), haut (9 dont gilet de chantier et tablier), bas (6), chaussures (3), chapeau (casque, béret, bonnet, casquette, chapeau), lunettes, sac, écharpe, barbe. Tirage déterministe par graine avec des poids vraisemblables (≈ 52 % de femmes, ≈ 28 % de seniors, hommes 1,78 m et femmes 1,65 m en moyenne, cheveux gris surtout chez les seniors, tenues de ville / sport / travail cohérentes : gilet fluo avec pantalon de travail et bottes, casque seulement avec gilet, pas de jupe pour les hommes). Les recettes ne stockent que des indices de palette. Lecture défensive (`parseRecipe`, champ par champ, taille bornée, version). `bodyDims` donne les mesures du corps (segments, largeurs, voûte des seniors) d'après des proportions anthropométriques, pour que le rendu et les tests s'accordent.
- Tests : 15 de plus (déterminisme, bornes et cohérence sur 3 000 graines, distribution, couverture de toutes les pièces, variété : sur 1 000 graines aucune recette identique, 0,03 % de paires qui partagent 15 critères sur 19 ou plus, sérialisation, mesures). 166 tests au total.

- **Prototypes de rendu** (nouvelle page `?proto=1`, `src/game/proto.ts`) : la même foule dessinée de trois façons, sur le même squelette (13 os, `src/core/character-rig.ts`), le même catalogue de 53 pièces (`src/core/character-kit.ts`, formes dans `src/render/character-parts.ts`, deux niveaux de détail : ≈ 1 350 triangles de près, ≈ 340 au loin) et la même pose de marche, pour que seule la façon de dessiner change :
  - **A, peau et os** (`crowd-skinned.ts`) : un `SkinnedMesh` par personnage, couleurs cuites dans les sommets. Un appel de dessin par personnage.
  - **B, instances et nuanceur** (`crowd-shader.ts`) : un seul appel de dessin pour toute la foule ; géométrie universelle (toutes les pièces), texture de données (13 matrices, couleurs, masque de pièces par personnage), peau faite dans le nuanceur de sommets.
  - **C, pièces groupées** (`crowd-parts.ts`) : un `InstancedMesh` par pièce du catalogue ; le processeur copie les matrices d'os dans les instances.
  Les trois donnent la même image (captures comparées). La série mesure, pour 50, 100 et 200 personnages (et 100 sans ombres des personnages) : fluidité, travail réel par image avec `gl.finish` (la limite de 60 Hz masque ce que vaut une image), coût du processeur (mise à jour, envoi du dessin), appels de dessin, triangles, mémoire. Rendu logiciel : la série tourne sans erreur, mais ses chiffres n'ont aucune valeur pour le téléphone (seuls les appels de dessin et les triangles se comparent : A ≈ 420 appels à 200 personnages, C ≈ 280, B ≈ 140 comme sans foule ; B envoie ≈ 3× plus de triangles, dont des dégénérés).
  - `?proto=look&r=A|B|C&n=24&seed=…` : rangée de personnages immobiles ou en marche (vue de face, `turn=3.14` de dos, `dist`, `gap`, `eye`) ; `tools/proto.sh <dossier> nom:requête …` pour les captures et l'essai court `proto=court`.
- Le panneau de rapport du banc est devenu `src/game/report-panel.ts`, partagé avec les prototypes.

**À faire sur le téléphone** : ouvrir `https://kalypst.github.io/autun-3D/?proto=1` (paysage, batterie chargée, mode économie d'énergie coupé), laisser tourner ≈ 2 minutes sans toucher l'écran, « Copier le rapport » et le coller dans la conversation. Le choix de l'approche (D37) se fera sur ces chiffres.

- **Mesure sur téléphone (Adreno 840)** : 60,3 i/s partout, même à 200 personnages avec les trois approches. Coût de la foule à 200 : A +5,4 ms, C +3,0 ms, **B +2,1 ms** (un seul appel de dessin). **B retenue** (D37) : tableau complet et limites dans `docs/DECISIONS.md`.

- **Le joueur sur B** (D37) : `src/render/player-model.ts` réécrit sur la fabrique des passants (recette, 53 pièces, **un seul appel de dessin** au lieu de ≈ 10). À pied : marche et course (`walkPose`, phase de pas tirée de la distance parcourue). Sur véhicule : `src/core/character-pose.ts`, cinématique inverse à deux segments (bras vers les poignées, jambes vers les pédales, repose-pieds ou plateau, coudes et genoux du côté voulu, pieds à plat) ; le bassin est posé sur la selle (vélo, moto) ou entre les pieds (trottinette). Les véhicules exposent leurs **points d'appui** (`anchors` : poignées qui suivent le guidon, pieds qui suivent les pédales) ; le vélo a maintenant un vrai pédalier qui tourne (`setCrank`). En voiture, le conducteur reste caché.
- Approches A et C supprimées ; `?proto=1` ne mesure plus que B (50, 100, 200, 300 personnages, et 200 sans ombres des personnages). `?proto=riders&heading=1.57&steer=0.5&seed=3` affiche un vélo, une moto et une trottinette avec leur conducteur, pour juger les poses de près.
- Tests : 195 (7 de plus pour la cinématique inverse : longueurs conservées, cibles atteintes, pieds à plat, genoux vers l'avant, morphologies extrêmes).

- **Écran « Apparence »** (D38) : nouveau panneau du menu pause avec aperçu du personnage (dessiné par le moteur du jeu, sans second contexte WebGL ; glisser pour tourner), tous les choix de la recette, « Hasard » et « Par défaut ». Appliqué tout de suite en jeu, enregistré localement à part de la partie (`autun3d.appearance`, survit à « nouvelle partie »). `applyAppearance` garde la recette cohérente (couleurs admises par pièce, fluo réservé au gilet, pas d'écharpe sous un tablier). Captures : `tools/ui.sh <dossier> appearance` (écran, modifications, hasard, retour en jeu, rechargement).
- Tests : 205 (10 de plus : toutes les combinaisons haut × bas × chaussures × chapeau, bornes de la taille, passage gilet → haut ordinaire, stockage illisible, interdit ou plein, tirage aléatoire, libellés).

- **Banc de foule** : `?bench=1&crowd=100` ajoute au banc deux arrêts avec 100 personnages animés devant la caméra (avec puis sans ombres des personnages) ; `&soak=10` ajoute 10 minutes d'endurance avec cette foule (une phase par minute, puis une ligne « Endurance : x i/s la première minute, y la dernière »). Le rapport donne par phase : effectif, répartition près / loin, durée de la mise à jour de la foule, appels de dessin, triangles, mémoire. Les phases de rues restent sans foule.
- **Galerie** : `?view=characters` aligne 24 recettes (une sur trois en marche) ; un appui sur l'écran en tire 24 autres (`seed=`, `n=`, `dist=`, `gap=`, `eye=` en options).
- Tests : 206 (endurance).
- Feuille de route et prompt de J2 mis à jour (étape P faite, budget de foule mesuré, idées notées).

Étape P terminée, à tester sur téléphone. et de ses poses (pédalage, assis, trottinette), banc de foule (`?bench=1&crowd=N`), galerie `?view=characters`.

### Étape P : mesure du banc de foule sur téléphone (27 octobre 2026, version c1a485b)

`?bench=1&crowd=100&soak=10`, en paysage, Adreno 840 : 60,1 à 60,4 i/s dans les 19 phases, **endurance de 10 minutes avec 100 personnages sans aucune perte (60,3 i/s première et dernière minute)**, mise à jour de la foule 0,7 à 0,8 ms par image. Détail et réserves dans D37 (mémoire JavaScript arrondie par le navigateur, accroc de mise en route des ombres des personnages). **L'étape P est validée sur téléphone côté performances** ; reste le retour de l'utilisateur sur l'aspect (poses sur véhicules, écran Apparence, première image du jeu).

### Étape J2 : navigation et passants

**J2-1 (27 octobre 2026) : liste de voies partagée** (code de la chaîne de données seulement ; aucune donnée publiée n'a changé)
- `tools/data/streets_lib.py` : la construction de la liste de voies (OpenStreetMap + largeurs BD TOPO) est sortie de `build_streets.py`, pour servir aussi à la navigation. Nouveaux champs par voie : `osm` (étiquettes conservées : accès, pont, tunnel, couche, rond-point, trottoir, service…) et `bd` (attributs du tronçon BD TOPO le plus proche : vitesse, voies, niveau, sens, importance, accès piéton).
- Classes par niveau (`streets_lib.classes`) : 0 = celles que le sol dessinait avant J2 ; 1 = avec les routes principales (`primary`, 69 voies dans l'anneau, et `road`, 1) ; 2 = pour la navigation, avec en plus les pistes (`track`, 51) et les voies cyclables (`cycleway`, 11), dont le sol vient déjà de l'orthophoto. `STREET_LEVEL` dans `build_streets.py` choisit le niveau du sol (voir D39 et J2-0).
- `fetch.py --only routes` (tronçons BD TOPO seuls) ; `fetch.py` crée maintenant le dossier de l'extrait OpenStreetMap.
- **Vérifié** : l'ancien code (copié de `HEAD`) et `build_street_list(extra=False)` donnent exactement la même liste de voies, champ par champ, sur les quatre blocs de l'anneau (1 153, 293, 245 et 117 voies).
- Cadrage de J2 : D39. Feuille de route mise à jour.

**J2-0 (27 octobre 2026) : routes principales dessinées** (sol et tuiles régénérés)
- `STREET_LEVEL = 1` dans `build_streets.py` : le sol dessine maintenant `primary` et `road` (chaussée, ligne centrale, trottoirs, lampadaires, passages piétons). Chaîne complète rejouée sur les 4 blocs de l'anneau (`build_all.py 3,4 2,4 3,3 2,3`, ≈ 1 h 20 dont les téléchargements IGN et OpenStreetMap).
- **Résultat** : sol asphalte sur 100 % des points échantillonnés des routes principales (10,6 % avant) ; les autres classes ne changent pas (98 à 100 % sur les rues dessinées).
- **Ce qui a changé dans le dépôt** : 81 tuiles (sol 80, mobilier 41, arbres 23, fiches 14 : les trois dernières viennent de la dérive d'OpenStreetMap entre les deux fabrications, pas du changement de classes), 107 images de poids de sols, `world.json` (taille des tuiles). **Bâtiments et relief fin inchangés** ; le relief grossier a été refabriqué (74 octets différents sur 284 ko, bruit de quantification) et **laissé tel qu'il était**. Poids ajouté ≈ **5 Mo compressés** (estimé 15 Mo : le relief fin n'est pas refait).
- Tests 206/206, typecheck et lint au vert. Captures : avenue de la République et rue de Gaillon.

**J2-2 (27 octobre 2026) : données de navigation** (`tools/data/build_nav.py`, `nav_lib.py`, `public/data/nav/`, D40)
- Étape autonome, 12 s, déterministe : 9 fichiers par super-tuile de 1 km, **236 ko compressés** (756 ko en JSON) pour l'anneau.
- **Graphe piéton** : 317 km de files (trottoirs des deux côtés, décalées point par point pour rester à plus de 0,5 m des murs ; une file au milieu des rues étroites et de service ; chemins, escaliers, rues piétonnes), 466 passages marqués (dont les feux) et 1 182 traversées implicites en bout de rues calmes, coins de carrefour, **17 ha de places** (maillage de 8 m sur le Champ de Mars et les autres espaces publics, sans traversée de chaussée), 97,1 % de la longueur dans un seul réseau. Files dans un bâtiment : 0,06 % de la longueur.
- **Graphe routier** pour J3 : 2 277 arêtes (classe, voies, vitesse, sens unique, ponts, ronds-points), nœuds avec feux, stops, cédez-le-passage, passages piétons, approches de panneaux (298) et restrictions de virage (15).
- **Points d'intérêt** : 746 (488 commerces, 58 bancs, 51 restaurants, 21 arrêts de bus, 85 spots à pigeons, fontaines, lieux de culte…). `foot` et `zone` par arête.
- Coutures entre super-tuiles : 719 portails, 0 sans jumeau. Tests : 7 de plus (`src/data/nav-data.test.ts` : fichiers, indices, coutures, files hors bâtiments, connexité, passages, graphe routier).
- `fetch.py` garde maintenant les relations de restriction de virage. Outil de contrôle : `tools/data/nav_debug.py` (image des files sur les sols de tuiles).
- Aucun changement dans le jeu : le client charge ces données en J2-3.

**J2-3 (27 octobre 2026) : client de navigation** (D41)
- `src/data/nav.ts` (décodage), `src/core/nav-graph.ts` (graphe piéton raccordé entre super-tuiles : `next`, `nearest`, `pointAt`, `polyline`), `src/game/nav-manager.ts` (chargement à 400 m, retrait à 650 m, anticipation en roulant), `src/render/nav-debug.ts` (recouvrement).
- **`?nav=1`** (jeu ou viewer) : les files, passages, coins, places, nœuds et points d'intérêt s'affichent sur le relief ; `?nav=all` ajoute le graphe routier. Sans le paramètre, le jeu ne charge rien de plus.
- Tests : 222 (9 de plus).

**J2-4 (27 octobre 2026) : prototype de simulation et banc de mesure** (D42 ; **à mesurer sur le téléphone**)
- `src/core/pedestrians.ts` : passants qui suivent le graphe piéton (marche aléatoire pondérée par la fréquentation), trois paliers de mise à jour, évitement entre eux et du joueur, attente aux passages devant un véhicule, arrêts, naissance et disparition dans une couronne autour du joueur (décalée à grande vitesse), reproductible. `Colliders.resolveInto` (sans allocation), `CrowdState.alive`, `CrowdRigs.assign`.
- Banc : `?bench=1&crowd=N&sim=1` (+ `&tiers=0`, `&avoid=0`) mesure la simulation pendant tout le parcours. Viewer : `?view=…&sim=N&warm=20`.
- Micro-mesure sur PC : 0,05 ms par pas à 150 passants (budget 2 ms) ; la simulation ne devrait pas être le plafond.
- Tests : 229 (7 de plus).

**J2-5 (27 octobre 2026) : passants dans le jeu** (D43 ; à tester sur téléphone)
- Les passants vivent dans le jeu : ils marchent sur les trottoirs et les places, traversent aux passages quand ton véhicule n'arrive pas, s'arrêtent un moment, s'évitent et t'évitent à pied, naissent hors de vue autour de toi et disparaissent loin, selon l'heure (nuit presque vide, midi plein, soirée animée au centre) et le quartier (centre, résidentiel, périphérie).
- Réglage **Foule** dans les réglages du menu pause (Aucune, Peu, Normale, Dense) ; `?peds=0` coupe les passants ; la pause les fige. `?debug` affiche passants, cible, coût.
- Pas encore : choc physique avec le joueur et les véhicules (J2-6), pigeons (J2-7), vêtements selon l'heure (J2-8).
- Tests : 240 (11 de plus).

**J2-6 (27 octobre 2026) : chocs, esquives, klaxon** (D44 ; à tester sur téléphone)
- **Véhicules** : un passant percuté à plus de 12,6 km/h est projeté, tombe, reste à terre quelques secondes, se relève et reprend sa route ; plus lentement il trébuche ; au pas il est poussé. Le véhicule perd 10 à 30 % de sa vitesse, sans dégât. Les passants sur la trajectoire d'un véhicule rapide sautent de côté.
- **À pied** : bousculer un passant ralentit un instant ; courir dedans le fait trébucher.
- **Klaxon** (bouton en conduisant, touche H ; sonnette à vélo et en trottinette) : les passants devant sursautent, ceux de près s'écartent. Sans son pour l'instant (J7).
- Poses de trébuchement et de chute (tous les morphotypes, jamais sous le sol), entrées pour J4/J5 (`events`, `impact`, `queryCircle`, `applyImpulse`).
- Tests : 250 (10 de plus).

**J2-7 (27 octobre 2026) : pigeons** (D45 ; à tester sur téléphone)
- Des volées de 2 à 7 pigeons sur les places, les parvis et près des bancs : ils picorent et marchent, le jour seulement (7 h à 20 h 30). Ils s'envolent quand tu approches (à pied, au véhicule en marche, au klaxon, ou quand un passant les frôle), volent à 3-6 m puis se posent plus loin ; la nuit tombée ils partent. Jusqu'à 40 oiseaux (suit le réglage Foule), un seul appel de dessin en plus ; `?pigeons=N` pour forcer le nombre ; `?debug` donne le coût.
- Pas encore : sons (J7), vêtements selon l'heure (J2-8).
- Tests : 262 (12 de plus).

**J2-8 (27 octobre 2026) : vêtements selon l'heure** (D46)
- Les passants s'habillent selon la fraîcheur de l'heure : vestes, pulls, écharpes et bonnets la nuit et le matin ; t-shirts, shorts et lunettes de soleil l'après-midi. Même personne, mêmes couleurs, seules les couches changent.
- Tests : 265 (3 de plus).

**J2-10 (27 octobre 2026) : bilan** (D47)
- Le banc `?bench=1&crowd=100&sim=1` inclut les pigeons ; `&soak=10` pour l'endurance. J2-9 (portes) laissée de côté. Reste à faire de ton côté : fusionner les PR et lancer les mesures du téléphone listées en D47.


**Pigeons allégés (27 octobre 2026)** (D48) : après la mesure du téléphone (1,2 ms par image), recalcul des sommets 3 fois plus rapide, portée de 100 m, envoi partiel à la carte graphique. Tests : 266.

**Foule : boucle de renouvellement corrigée (27 octobre 2026)** (D49) : à l'arrêt, les passants naissaient et disparaissaient en boucle (20 par seconde) ; corrigé, test de régression. Endurance 10 minutes sur téléphone : 60,3 i/s constants, mémoire stable.

**V-0 (27 octobre 2026) : catalogue de véhicules** (D50)
- Le cadrage de l'étape V est fixé (vitesses plafonnées à 200 et 210 km/h, placement par zone, pas de garage, vieille voiture sans ABS). Le catalogue (`src/core/vehicle-catalog.ts`) réunit pour chaque modèle un identifiant, une famille, un nom, une fiche physique avec coque et une palette ; les quatre véhicules existants y sont migrés sans changer de comportement. La sauvegarde passe en version 2 (les anciennes sont migrées). `?ride=` accepte un identifiant du catalogue.
- Tests : 277.

**V-1 (27 octobre 2026) : vitesse** (D51)
- Les chocs des véhicules sont testés à chaque sous-pas, avec assez de sous-pas pour ne jamais avancer de plus que le plus petit rayon de la coque entre deux tests : une moto à 250 km/h ne traverse plus les murs fins (68 % de traversées avant). Rien ne change à vitesse normale.
- `TileManager.solidAt(x, y)` et banc `?bench=1&fast=200` : un trajet à la vitesse voulue, et un compteur « chargement en retard » sur tous les trajets (images où les obstacles de la tuile sous le véhicule, ou à 1 s devant, n'étaient pas encore en place ; objectif : 0). À mesurer sur le téléphone avec le bilan de V-6.
- Tests : 280.

**V-2 (27 octobre 2026) : générateur de carrosserie** (D52)
- Les voitures sont générées d'après leurs mesures (`src/render/car-body.ts`) ; la citadine est refaite avec, aux mêmes dimensions (692 triangles par voiture garée, +9 %). Voitures garées : deux maillages instanciés par modèle présent (un modèle absent ne coûte rien). Gabarit (`size`) dans le catalogue, vérifié contre le modèle et la coque. Galerie `?view=vehicles`.
- Tests : 286.

**V-3 (27 octobre 2026) : huit voitures** (D53)
- Citadine, compacte, berline, break, petit SUV, camionnette, vieille voiture (sans ABS : roues avant bloquées au freinage à fond) et sportive (propulsion, 0 à 100 km/h en 4,9 s, plafonnée à 200 km/h) : fiche physique, carrosserie générée, palette, caméra de poursuite propre à chaque modèle. Essai avec `?ride=sportive` etc. ; elles ne sont pas encore garées dans les rues (V-5).
- Tests : 322 (performances de chaque modèle, freinage, plafond, tenue de route à la vitesse maximale, caméra).

**V-4 (27 octobre 2026) : six deux-roues** (D54)
- Vélo de ville, VTT, trottinette, scooter 125, moto routière, moto sportive (plafonnée à 210 km/h) : fiche, modèle, palette, pose du conducteur (penché sur le réservoir pour la sportive). Vélo et moto paramétrés par style ; scooter 125 nouveau ; `scooter-model.ts` devient `kickscooter-model.ts`. Essai avec `?ride=vtt`, `scooter-125`, `moto-sportive` ; pas encore garés dans les rues (V-5).
- Tests : 337.

**V-5 (27 octobre 2026) : quels véhicules où** (D55)
- Les voitures, motos et vélos garés sont maintenant de tous les modèles du catalogue, selon le quartier : citadines, compactes et scooters en centre-ville ; berlines, breaks et SUV en résidentiel ; camionnettes et VTT en périphérie ; sportives rares (1,5 %). Le bouton affiche le modèle (« Monter 🚗 Berline »). Les sauvegardes restent chargeables (modèle enregistré). Essaie `?ride=` pour un modèle précis.
- Tests : 345.

**V-6 (27 octobre 2026) : bilan** (D56)
- Mesure au banc (nouveau `?bench=1&fleet=1`) : avec les nouveaux modèles garés, l'arrêt sur la place passait de 128 à 438 appels de dessin (deux-roues articulés) ; corrigé : tous les véhicules garés sont des instances, un maillage par modèle présent (157 appels, 1,6 M de triangles, comme avant l'étape V). Portée du klaxon et de la sonnette par famille. **Reste à mesurer sur l'Honor** : `?bench=1&crowd=100&sim=1&fleet=1&fast=200` (protocole en D56).
- Étape V terminée côté code : 14 modèles, générateur de carrosserie, plafond de vitesse, collisions à haute vitesse, placement par quartier, sauvegarde v2. Tests : 365.

**Mesure de l'étape V sur le téléphone (27 octobre 2026)** (D57)
- `?bench=1&crowd=100&sim=1&fleet=1&fast=200` sur l'Honor : 60,1 à 60,3 i/s partout, chargement en retard 0 image à 50, 90 et 200 km/h, 175 à 177 appels de dessin à l'arrêt sur la place (avec 100 passants, pigeons et 126 véhicules garés). L'étape V est validée côté performances ; reste ton avis au volant sur la conduite et l'aspect des 14 modèles.

**J3-0 (27 octobre 2026) : client du graphe routier** (D58, cadrage de J3 validé par l'utilisateur)
- `src/core/road-graph.ts` (`NavGraph.road`) : sens uniques, suites permises à travers les frontières de super-tuile, panneaux d'approche, branches, `nearest`, `pointAt`. Le décodeur de navigation fournit les portails et l'incidence de la couche routière.
- `?nav=all` montre sens uniques (flèches), ronds-points, arêtes interdites, feux, stops, cédez-le-passage et impasses.
- Mesure de `stepVehicle` : 6 à 7 µs par pas avec les vrais bâtiments (PC) : physique complète pour toute la circulation (D58).
- Tests : 373 (8 de plus).

**J3-1 (27 octobre 2026) : un conducteur sur la route** (D59)
- `src/core/driver.ts` : un conducteur simulé qui suit la voie de droite du graphe routier avec les commandes d'un joueur (tracé arrondi aux jonctions, adouci, écarté des obstacles fixes ; vitesse selon la limite, la courbure et la direction ; pas de demi-tour).
- Mesure sur les vraies données : 19,7 km, 26 départs, aucun conducteur perdu hors de la route, 7 trajets sur 26 avec un frôlement (pire 3,1 m/s). `?traffic=N` met N voitures dans le jeu (version provisoire, modèles articulés) : voir D59.
- `RoadGraph.next` ne propose plus le demi-tour sur une arête en boucle. Tests : 379 (6 de plus).

**J3-2a (28 octobre 2026) : plusieurs voitures** (D60)
- `src/core/traffic-sim.ts` : la circulation à plusieurs (suivi à distance de sécurité par IDM, prudence face aux voitures en face, chocs entre voitures et avec le joueur, joueur à pied vu comme obstacle) ; `src/core/vehicle-contact.ts` : chocs à deux corps. `?traffic=N` les utilise.
- 30 voitures dans le centre, 2 minutes : 10 pas avec contact sur 7 200, pire impact 2,6 m/s. Pas encore de règle aux carrefours (J3-2b), de feux (J3-3). Tests : 387.

**J3-2b (28 octobre 2026) : priorités, stops, carrefours** (D61)
- `src/core/junction.ts` : qui cède à qui (rond-point, panneaux, importance de la route, priorité à droite, tourne-à-gauche), conflit de deux trajets par cordes du cercle des branches ; arrêt complet aux stops ; arrêt à la ligne devant un conducteur prioritaire ; interblocage défait par identifiant ; virages interdits quand un mur coupe le coin.
- Mesure : 100 carrefours réels, 96 sur 103 où deux voitures passent, 0 interblocage, 7 impacts > 1,5 m/s (pire 4,7) ; 30 voitures, 2 minutes, 36 pas avec contact. Tests : 394.

**J3-3a (28 octobre 2026) : feux de circulation** (D62)
- `src/core/signals.ts` : phases des 55 feux (carrefours : 72 s en deux groupes ; passages piétons : 30 / 3 / 7 s), horloge de simulation partagée. Les voitures s'arrêtent au rouge et à l'orange, les passants attendent le feu des piétons aux passages à feux.
- Tests : 400 (6 de plus). Reste J3-3b : voitures qui s'arrêtent pour les passants, passants qui voient la circulation.

**J3-3b (28 octobre 2026) : passants et circulation se voient** (D63)
- `Observer.vehicles` : les passants attendent, sautent de côté et peuvent être heurtés par toute la circulation ; les voitures s'arrêtent pour un piéton engagé sur un passage et pour un piéton sur la route. Tests : 403.

**J3-4 (28 octobre 2026) : naissance, disparition, densité** (D64)
- Réglage « Circulation » (Aucune par défaut, Faible 10, Normale 20, Dense 30 ; `?traffic=N`) : les voitures naissent hors de la vue du joueur dans une couronne qui s'éloigne avec sa vitesse, selon l'heure (pointes de 7 h à 9 h et de 17 h à 19 h) et le quartier ; elles disparaissent au loin, perdues ou en surnombre quand il ne les voit pas. Tests : 418.

**J3-5 (28 octobre 2026) : rendu par instances** (D65)
- `src/render/traffic-models.ts` : une caisse instanciée par modèle présent, un maillage de roues pour tous (rotation et braquage), un maillage de feux (allumés la nuit comme les fenêtres). Identique au modèle articulé à 0,1 mm près (test) ; **+12 à +14 appels de dessin pour 20 voitures** (168 → 180), au lieu de 240. Tests : 423.

**J3-6 (28 octobre 2026) : interactions avec le joueur** (D66)
- Les conducteurs freinent pour le joueur (même de face), klaxonnent quand il les bloque ou les heurte (les passants sursautent), se pressent quand il klaxonne derrière eux ; une voiture heurtée par le joueur s'arrête un moment puis repart. `Traffic.extract` prépare le vol de J4. Tests : 429.

**J3-7 (28 octobre 2026) : banc et bilan** (D67)
- `?bench=1&traffic=N` : la circulation du jeu pendant le banc, rapport par phase (voitures, cible, maillages, coût de simulation et de mise à jour). Essai en rendu logiciel : 177 à 178 appels de dessin et 1,78 M de triangles à l'arrêt sur la place avec 100 passants, pigeons, 126 véhicules garés et 20 voitures. Simulation : 0,29 ms par pas pour 20 voitures hors rendu (0,05 ms pour les conducteurs).
- **Étape J3 terminée côté code** (D58 à D67, 429 tests) ; reste à mesurer sur l'Honor (`?bench=1&crowd=100&sim=1&fleet=1&traffic=20`, protocole en D67) puis à décider du défaut du réglage « Circulation » (Aucune pour l'instant).

**Mesure de J3 sur le téléphone (28 octobre 2026)** (D68)
- `?bench=1&crowd=100&sim=1&fleet=1&traffic=20` sur l'Honor : 60,2 à 60,4 i/s partout, chargement en retard nul à 50 et 90 km/h, **187 appels de dessin à l'arrêt sur la place (177 sans circulation)**, 1,79 M de triangles, simulation des voitures 0,95 à 1,04 ms par pas pour 17 voitures, mise à jour 0,15 à 0,20 ms par image, 0 klaxon. **Le réglage « Circulation » vaut Normale (20) par défaut.** Reste : nuit, « Dense », endurance.

**Mesures de nuit, « Dense » et endurance de J3 (28 octobre 2026)** (D69)
- Nuit avec 20 puis 30 voitures et dix minutes d'endurance sur l'Honor : 60,2 à 60,4 i/s partout, pas de fuite de mémoire, mais 195 à 200 appels de dessin en moyenne avec « Dense » la nuit (limite atteinte). Défaut trouvé : des voitures collées l'une à l'autre pendant plus d'une minute (jusqu'à 2 325 pas de contact par minute) : corrigé (D69, tests : 430), à remesurer.

**J4-0 (28 octobre 2026) : cadrage de J4 et niveau de recherche** (D70)
- Cadrage de l'étape J4 : trois étoiles, infractions et témoins, perte de piste, arrestation et reprise au bord est de l'anneau, vol avec conducteur, conducteurs visibles, police de la gendarmerie sans arme à feu, découpage en J4-0 à J4-6.
- `src/core/wanted.ts` : niveau de recherche (infractions vues par la police ou signalées par un passant après 6 s, zone de recherche, une étoile perdue après 15, 25 ou 40 s hors de vue) ; `src/ui/wanted-hud.ts` : étoiles dans `#wanted` (disques et étoiles pleines, clignotement quand la piste est perdue). `?wanted=N` pour essayer. Tests : 441.

**J4-1 (28 octobre 2026) : vol avec conducteur** (D71)
- Bouton « Prendre » à côté d'une voiture de la circulation à moins de 3 m/s : elle devient un véhicule de la flotte (même modèle, même couleur, sauvegardée quand on la quitte) ; son conducteur sort côté gauche, trébuche et s'enfuit en courant (`PedSim.eject`), et la police est prévenue (une étoile au bout de 6 s). Tests : 442.

**J4-2 (28 octobre 2026) : voiture de gendarmerie** (D72)
- Entrée `gendarmerie` du catalogue (caisse de la compacte, bleu nuit, bandes claires, barre de gyrophares, moteur plus fort), gyrophares allumés en un seul maillage pour toutes les voitures de police (+1 appel de dessin, sans ombre), patrouilles dans la circulation ordinaire (une à la fois). Galerie : `?view=vehicles&ids=gendarmerie`.

**J4-3 (28 octobre 2026) : itinéraire et poursuite** (D73)
- `src/core/road-route.ts` (A*, sens uniques ignorés pour la police), `src/core/chase.ts` (route, conduite directe, marche arrière, attente près du joueur arrêté), conducteur en poursuite (axe de la chaussée, plus vite, règles ignorées), civils qui se rangent devant la sirène, `Traffic.pursuers` et `?chase=N`. Essais sur les vraies données : la gendarmerie rattrape un fugitif qui roule comme la circulation et s'arrête à 4 à 8 m de lui quand il s'arrête. Tests : 457.

**J4-4 (28 octobre 2026) : détection et renforts** (D74)
- La police voit (patrouilles devant elles, poursuivants tout autour, murs qui cachent), constate les infractions (vol, passant renversé, voiture de police percutée, excès de vitesse et feu rouge sous ses yeux, refus de s'arrêter), envoie 1, 2 puis 4 voitures, fouille la zone de recherche quand elle a perdu la piste ; police et zone sur la minimap.

**J4-5 (28 octobre 2026) : gendarmes à pied, arrestation, reprise** (D75)
- Les gendarmes descendent d'une voiture arrêtée près du joueur, courent vers lui (4,7 m/s, le joueur court à 5), l'arrêtent au contact (à pied 1,5 s, au volant à l'arrêt 2 s) ; renversés par une voiture, ils tombent et se relèvent (+1 étoile). Dessinés dans la foule des passants (aucun appel de dessin de plus). Arrestation : bandeau « Arrêté », véhicule confisqué, reprise à pied au bord est de l'anneau six heures plus tard. Tests : 471.

**J4-6 (28 octobre 2026) : banc, endurance, bilan de J4** (D76)
- `?bench=1&police=1` : une poursuite à trois étoiles pendant tout le banc (quatre gendarmeries, équipages aux arrêts), rapport « Police » par phase. Rendu logiciel, « Dense » la nuit : appels de dessin identiques à ±2 près avec et sans police. Endurance sans écran d'une poursuite (dix minutes, deux départs) : rien d'aberrant ; elle a trouvé des voitures lointaines qui ne disparaissaient jamais (la vue du joueur n'avait pas de portée) : corrigé.
- **Étape J4 terminée côté code** (D70 à D76, 472 tests) ; reste la mesure sur l'Honor (protocole en D76) et ton avis en jouant ; J4-1b (conducteurs visibles) attend ta décision.

**Remesure de la correction D69 sur le téléphone (28 octobre 2026)** (D77)
- Build `2a1fb50` (avant J4), 22 h, `traffic=30`, `traffic=20`, `traffic=30&soak=10` : 60 i/s partout, dix minutes d'endurance sans image au-dessus de 33 ms, **voitures collées : rafales isolées (183, 412 et 215 pas avec contact en trois minutes sur dix, 0 ailleurs) au lieu de 229 à 2 325 par minute**, pas de fuite de mémoire, « Dense » la nuit toujours à 195-200 appels de dessin en moyenne. La mesure de J4 reste à faire.

**Mesure de J4 sur le téléphone (28 octobre 2026)** (D78)
- Build `42a640b` (J4 fusionné), 22 h, `&police=1`, « Dense » et Normale, dix minutes d'endurance : **60 i/s partout, aucune image au-dessus de 33 ms pendant l'endurance**, coût de la police dans le bruit (0,04 à 0,11 ms par image), pas de fuite de mémoire. Appels de dessin « Dense » : **199 à 204 en moyenne (pic 205)**, +5 à +8 par rapport à sans police dont +2 d'artefact du banc (corrigé). Les poursuivants se touchent et touchent des civils (2 284 pas à 50 km/h) : la marche arrière ne regarde plus derrière (corrigé, à remesurer). Tests : 472.

**Mesure du correctif de D78 sur le téléphone et places des poursuivants (28 octobre 2026)** (D79)
- Build `29be8a5` : la marche arrière n'était pas la cause des contacts (2 775 pas sur 5 800 à 50 km/h). Les poursuivants visaient tous le même point en conduite directe et s'empilaient (le banc vise un point sans corps) : chacun a maintenant sa place autour de la cible. Sans écran, scénario du banc : pas avec contact 65 % → 1,3 %. Appels de dessin à l'arrêt 194 à 195 (artefact du banc parti). Tests : 473. À remesurer sur le téléphone.

**J5-0 (28 octobre 2026) : santé et mort du joueur** (D80)
- Cadrage de J5 (armes, passants blessés et morts, police armée à 4 et 5 étoiles, découpage J5-0 à J5-6) consigné en D80 sur la base des recommandations proposées. `src/core/health.ts` (100 points, régénération jusqu'à 50 seulement après 6 s, mort), jauge dans `#health` (cœur et barre, rouge brique sous 30 %), flash rouge sur les bords à chaque dégât, mort : bandeau sombre, reprise dans la cour de l'hôpital Latouche 3 h plus tard, santé pleine, plus d'étoile. Sauvegarde en version 3 (santé ; versions 1 et 2 migrées). `?hurt=N` pour les essais. **Rien ne blesse encore le joueur** (les armes arrivent en J5-1 et J5-3). 481 tests. Défaut trouvé et corrigé : un pas de temps négatif à la première image déclenchait une arrestation sans gendarme (surtout visible en rendu logiciel). 481 tests.

**J5-1 (28 octobre 2026) : armes, inventaire, corps à corps** (D81)
- `src/core/weapons.ts` (six armes, inventaire : poings toujours là, perdus à la mort ou à l'arrestation), `src/core/melee.ts` (coup avec départ, frappe et retour, visée assistée, série de poings dont le troisième fait tomber, batte qui balaie deux cibles), `src/core/character-attack.ts` (garde, poing, estoc, balayage par-dessus la marche), bouton d'attaque et pastille d'arme (`#attack`, `#weapon`, touche J, X, 1 à 6). Passants avec 100 points de vie, blessés sous 40 (fuite plus longue, vitesse × 0,7), touchés qui fuient loin du coup, assommés à 0 (**la mort vient en J5-2**). Couteau et batte tenus dans la main droite (deux pièces du kit, +116 triangles par personnage proche, aucun appel de dessin de plus). **Pas d'arme trouvable en ville avant J5-3** : `?arms=all` en donne pour les essais. Frapper ne fait pas encore monter les étoiles (J5-4). 501 tests.

**J5-2 (28 octobre 2026) : mort et cadavres des passants** (D82)
- À 0 point de vie un passant meurt et reste à terre ; 8 cadavres au plus (le plus ancien s'enfonce dans le sol), disparition au bout de 60 s hors de vue ou 150 s en vue, ni témoin ni cible, obstacle pour les voitures pendant 20 s. Un véhicule tue au-delà d'environ 50 km/h ((vitesse − 3,5) × 9,6 points de vie). Aucun appel de dessin de plus. Endurance sans écran du combat (2 graines : 8 à 9 morts, plafond tenu, aucun emplacement perdu, plus aucun cadavre 200 s après). Le meurtre ne fait pas encore monter les étoiles (J5-4). 507 tests.

**J5-4 (28 octobre 2026) : réactions et infractions, cinq étoiles** (D83, fait avant J5-3)
- Cinq étoiles : la conduite et les bousculades s'arrêtent à trois, les deux dernières viennent de la violence. Frapper un passant est une agression (une étoile), tuer est un meurtre (deux étoiles puis une de plus à chaque nouveau), y compris en voiture ; un témoin vivant à moins de 25 m téléphone. Poursuivants 5 puis 6 à 4 et 5 étoiles (la police n'a toujours pas d'arme : J5-5). Les passants à moins de 12 m d'un coup (25 m d'un meurtre) s'enfuient loin de la scène. `gunfire` et `kill_cop` sont prêtes pour J5-3 et J5-5. Endurance sans écran de la poursuite à cinq étoiles. 516 tests.

**J5-3 (28 octobre 2026) : armes à feu, caches, effets de tir, sauvegarde** (D84)
- Pistolet, fusil à pompe, fusil d'assaut : tir instantané (un rayon qui s'arrête au premier mur ou à la première personne), visée assistée vers la personne la plus proche du regard (réticule), dispersion, chargeur, rechargement automatique (touche R), huit plombs pour le fusil à pompe. Traits, éclairs et étincelles (crème sur une personne, pas de sang) et armes au sol dans **un seul maillage instancié : +1 appel de dessin quand quelque chose brille, 0 au repos**. 13 caches dans la ville (batte et couteau près du départ, fusil d'assaut à 1 200 m) avec caisse, faisceau, losange sur la minimap, pastille de la plus proche, bouton « Ramasser » ; réapparition après 5 minutes. Un tir est `gunfire` (deux étoiles) et effraie tout dans 40 m. **Sauvegarde en version 4** (armes, balles, arme en main). Endurance sans écran d'un tireur. 533 tests.

**J5-5 (28 octobre 2026) : police armée** (D85)
- À quatre étoiles et plus les gendarmes à pied sont armés : ils s'arrêtent à 10 m, visent, tirent toutes les 1,2 s (précision qui baisse avec la distance et ta vitesse, 12 points de vie par balle, moitié au volant) ; à cinq étoiles les voitures de poursuite tirent aussi par la vitre, et un gendarme tire sur un joueur au volant. On ne se fait plus arrêter à 4 et 5 étoiles : on meurt (reprise à l'hôpital) ou on s'échappe. Les gendarmes ont 100 points de vie, on peut les frapper et leur tirer dessus : ils tombent, restent 40 s, leur pistolet tombe (ramassable) et `kill_cop` fait monter à quatre puis cinq étoiles. Pistolet tenu par la pièce du kit, aucun appel de dessin de plus. Mesuré sans écran : mort en 7 à 15 s sous deux gendarmes, deux fois plus tard en courant. 543 tests.

**J5-6 (28 octobre 2026) : banc, endurance, bilan de J5** (D86)
- `?bench=1&crowd=100&sim=1&combat=1` (avec ou sans `&police=1`, qui passe alors à cinq étoiles armées) : un tireur automatique au fusil d'assaut, passants qui meurent, effets dans le vrai maillage, ligne « Combat » par phase. Essai en rendu logiciel : appels de dessin identiques à ±4 près avec et sans combat, +1 quand des effets existent, 0,05 à 0,17 ms par image. Endurance sans écran de l'ensemble (circulation, foule, police à cinq étoiles, tireur, mort et reprise du joueur, 4 minutes, 2 graines) : rien ne s'accumule. Trouvé par l'endurance : six gendarmes et six voitures armés tuaient en deux secondes : **au plus 3 gendarmes et 2 voitures tirent en même temps**. **Étape J5 terminée côté code** (D80 à D86, 545 tests) ; reste la mesure sur l'Honor (protocole en D86) et ton avis en jouant.

**Mesure de J5 sur le téléphone (28 octobre 2026)** (D87)
- Build `fa120e5`, 22 h, `crowd=100&sim=1&fleet=1&police=1&combat=1`, trois rapports (30 voitures, 20 voitures, 30 voitures avec `soak=10`) : **60 i/s partout, dix minutes d'endurance sans perte** (aucune image de plus de 33 ms en une minute), **199,4 appels de dessin en moyenne pendant l'endurance (pic 204, D78 : 201,6)**, tireur et effets 0,04 à 0,09 ms par image, police armée 0,06 à 0,14 ms, mémoire stable (pas de fuite). Un joueur immobile à cinq étoiles meurt en 4 à 5 s (réglage à juger en jouant). Contacts entre voitures à 50 km/h : 15 à 51 % des pas (D79 visait moins de 10 %), mais cinq étoiles et six poursuivants au lieu de trois : **à remesurer sans `&combat=1`**.

**Remesure des contacts de la police sur le téléphone (28 octobre 2026)** (D88)
- Build `fa120e5`, `traffic=30&police=1` à trois étoiles, sans `&combat=1` : **contacts 9,0 % des pas à 50 km/h, 2,8 % à 90 km/h** (D79 avant correction : 48 % et 4 %) : **l'objectif de D79 est atteint**. Les 15 à 51 % de D87 venaient des cinq étoiles (six poursuivants, gendarmes à pied). Le combat n'ajoute rien de mesurable au dessin (193, 194, 195 appels à l'arrêt avec ou sans). J5 est mesuré et validé.


**J7 (28 octobre 2026) : les sons** (D89)
- Tout est fabriqué par le navigateur, sans fichier. Véhicule conduit : démarreur, moteur avec boîte de vitesses imaginaire (passages de rapport, pétarades des sportives), sifflement de la trottinette, roue libre du vélo, pneus qui roulent et qui crissent, vent, klaxon tenu ou sonnette, portière, chocs. Circulation : moteurs des 4 voitures les plus proches, klaxons, sirène deux-tons des 2 poursuivants les plus proches, avec effet Doppler. Armes, coups, pas, cris des passants, envol des pigeons, **cloches de Saint-Lazare qui sonnent les heures de 7 h à 21 h (volée à midi)**, oiseaux selon l'heure et la saison, chouette la nuit, grillons les nuits d'été, rumeur de la ville, alertes des étoiles. Les sons sont placés (gauche, droite, distance).
- Rien ne joue avant le premier appui (règle des navigateurs), la pause met le son en veille. Réglage « Volume » dans le menu pause ; `?sound=0` coupe tout. **Page d'écoute `?sounds`** pour juger chaque son au téléphone ; `tools/sounds.sh` les rend hors ligne (51 scènes : aucune muette, saturée ni invalide). 566 tests.
- À faire de ton côté : écouter (`?sounds`, puis en jouant), dire ce qui sonne faux ; vérifier avec `?debug` que les images par seconde ne bougent pas avec le son.

**Lot rapide (28 octobre 2026) : phares, vibrations, sensation de vitesse** (D90)
- Ton véhicule allume ses phares et ses feux arrière à la nuit tombée, avec un faisceau peint sur la chaussée devant lui ; feux stop quand tu freines (même de jour), feu de recul. 0 appel de dessin le jour, 3 la nuit.
- Le téléphone vibre aux chocs, aux tirs, aux coups portés et reçus, à la mort et à l'arrestation ; réglage « Vibrations » dans le menu pause.
- Sensation de vitesse : le champ de vision s'ouvre progressivement jusqu'à 200 km/h (avant, il plafonnait dès 36 km/h), la caméra frémit à grande vitesse et se secoue aux chocs, des traits de vitesse apparaissent au-delà de 100 km/h.

### Étape M : une carte qui ressemble à Autun (28 octobre 2026)

Cadrage (D91) après ta balade : bâtiments non reconnaissables, ponts et rivières mal rendus, rues mal proportionnées. Quatre lots : M1 bâtiments typés, M2 ponts, eau et voies ferrées, M3 rues sur le cadastre, M4 repères et monuments (cathédrale, portes romaines).

**M1 (28 octobre 2026) : bâtiments typés** (D92)
- 711 bâtiments reçoivent un type d'après OpenStreetMap et l'IGN (`tools/data/build_kinds.py`, 49 ko, aucune tuile régénérée) : le Leclerc, l'Aldi, la Biocoop, Mr.Bricolage ont un toit plat, une entrée vitrée sous auvent et leur enseigne ; les 123 hangars sont bardés avec des portes sectionnelles ; les gymnases ont leur bande translucide et leur nom ; les 330 annexes une porte de garage ; la mairie porte « HÔTEL DE VILLE » et ses drapeaux, la gare son nom et son horloge, La Poste son panneau jaune, les écoles leur nom et le drapeau ; les églises ont des vitraux, un portail, une rosace et leur clocher mesuré au LiDAR (**la flèche de Saint-Lazare se voit de loin**).
- Devantures : stores rayés, terrasses de café quand le trottoir le permet, croix verte des pharmacies, carotte des tabacs. Stations-service avec auvent, pompes et totem. Terrains de foot verts rayés avec leurs lignes, tennis en terre battue, pistes rouges, tombes dans les cimetières.
- Aucun appel de dessin de plus ; quelques pour cent de triangles (le plus : un cimetière). 584 tests.
- À faire de ton côté : te balader (Leclerc, gare, mairie, stade Saint-Roch, cimetière, rue aux commerces) et dire ce qui sonne faux ; vérifier avec `?debug` que les images par seconde ne bougent pas.

**M2 (28 octobre 2026) : ponts, eau, voies ferrées** (D93)
- Les 28 ponts de l'anneau ont un tablier à leur vraie hauteur, mesurée sur le modèle de surface LiDAR : la route ne plonge plus vers la rivière. Les grands ponts routiers sur l'eau (Saint-Andoche, route de Saulieu, avenue de la République…) sont en pierre, avec voûtes, piles et avant-becs ; les autres ont un tablier droit, les passerelles un garde-corps. Les parapets empêchent de tomber.
- Deux niveaux : sous le pont Saint-Andoche, la route du bas reste en bas, et le joueur, les voitures et les passants qui passent dessous ne sont pas soulevés sur le tablier.
- Toute l'eau (27,8 ha au lieu de 3,9), avec un liseré sur les rives et des rides ; 26 km de ruisseaux ; le seuil de l'Arroux. La ligne de chemin de fer (8,2 km) avec ballast, traverses et rails, le faisceau de la gare, deux quais avec abri, les passages à niveau.
- Aucun appel de dessin de plus ; +10 % de triangles au pire (vue sur le faisceau de la gare). 590 tests.
- À faire de ton côté : passer les ponts à pied, à vélo et en voiture (Saint-Andoche, route de Saulieu, rue de Paris), passer dessous, longer l'Arroux, aller à la gare.

**M3 (28 octobre 2026) : rues sur le cadastre** (D94)
- Les sols des 144 tuiles sont refaits d'après le cadastre : l'espace public est ce qui n'est dans aucune parcelle. Les trottoirs vont jusqu'aux façades (plus de trottoir mangé par les maisons, plus de bande vide dans les avenues), les rues étroites deviennent des rues partagées, la chaussée ne déborde plus sur les parcelles, 47 rues ont leur largeur corrigée d'après l'orthophoto.
- Les cours privées ne sont plus dessinées comme des places publiques (les taches beiges) ; chaque limite de parcelle sur la rue a sa clôture : mur (surtout en vieille ville), grille ou haie, avec des passages aux allées et des portillons (71 km). On voit et on tire par-dessus ; on ne passe pas à travers.
- Accotements enherbés, îlots des ronds-points en pelouse, lignes de rive sur les grandes routes, lignes d'arrêt aux stops. Lampadaires, feux et arbres recalés. Navigation des passants et des voitures reconstruite sur ces sols, carte régénérée.
- Coût : +1 % de triangles, +5 à +8 appels de dessin au centre (à vérifier au banc). 590 tests.
- À faire de ton côté : te balader en vieille ville et dans les faubourgs, rouler dans les rues étroites, regarder la carte ; dire si les clôtures gênent (on peut en réduire la part de murs ou ouvrir plus de passages).

**M4 (28 octobre 2026) : cathédrale, portes romaines, repères lointains** (D95)
- La cathédrale Saint-Lazare a ses volumes mesurés au LiDAR : nef, transept, chœur à abside, tour de croisée et flèche octogonale (≈ 86 m), deux tours de façade, grand portail. Sa flèche se voit de toute la ville, même quand sa tuile n'est pas encore chargée.
- Les portes d'Arroux et Saint-André : deux grandes arches pour les voitures, deux petites pour les piétons, galerie de dix arcades en haut. On passe dessous à pied, à vélo et en voiture ; seules les piles bloquent.
- Aucun appel de dessin de plus ; environ 3 000 triangles pour les deux portes et la cathédrale. 595 tests.
- À faire de ton côté : passer sous les deux portes (en voiture par le milieu), faire le tour de la cathédrale, regarder la flèche depuis le bas de la ville ; dire ce qui sonne faux.

**Retouche des clôtures et des cours d'eau (28 octobre 2026)** (D96)
- Les clôtures ne bordent plus que les rues : 55 km au lieu de 68. Plus de grille à travers les prés ni dans l'enceinte du stade Saint-Roch, ni sur les rives ; des haies face aux champs et aux bois ; des portillons plus fréquents.
- L'Acaron et les autres ruisseaux ont leur lit et leurs berges enherbées : plus de « chemin entre deux grilles ».
- À regarder : le ruban d'eau des ruisseaux, encore tacheté par endroits. 595 tests.

**Conduite des voitures (29 octobre 2026)** (D97)
- On tourne à haute vitesse : environ 0,95 g à 90, 130 et 170 km/h, au lieu de 0,66, 0,43 et 0,30 g pour la citadine. La voiture sous-vire un peu à la limite au lieu de partir de l'arrière.
- Dérapages dosés : frein à main, ou freinage fort en braquant, pour faire partir l'arrière ; on tient la glisse à l'accélérateur et au contre-braquage, avec une aide qui tourne les roues dans la glisse ; une stabilisation empêche le tête-à-queue (sauf frein à main tenu).
- La sportive ne part plus en tête-à-queue (80° avant) : antipatinage en virage ; plein braquage et plein gaz, elle glisse d'environ 23° et se remet droite quand on relâche.
- L'accélérateur monte en 0,35 s au lieu d'un coup. Caractère par voiture : camionnette très stable, vieille voiture sans aucune aide. 603 tests.
- À faire de ton côté : rouler vite sur les grands axes, essayer le frein à main dans un carrefour, la sportive en sortie de virage ; dire si tu veux plus d'arcade (aide au contre-braquage, angle de glisse) ou plus de simulation.

**Conduite des deux-roues (29 octobre 2026)** (D98)
- On tourne en se penchant : la direction fixe l'inclinaison, et c'est elle qui fait le virage. La moto se couche à 40° en une demi-seconde et prend 0,87 g à 85 km/h (0,78 avant) ; la sportive 0,96 g ; le VTT 0,85 g à 20 km/h (0,52 avant). Freiner en virage redresse.
- Roue arrière : joystick tiré vers le bas en accélérant (Maj au clavier). Motos vers 40 à 45°, vélo et VTT vers 18° (coup de rein) ; pas en scooter ni en trottinette. Roue avant : joystick poussé vers le haut en freinant (C), pour tous. Une aide tient l'équilibre, lâcher le joystick repose la roue. Distance et record affichés au-dessus du compteur.
- Chutes : un choc de face au-delà de 12 km/h en trottinette, 15 km/h à vélo, 20 km/h à moto fait tomber ; le deux-roues reste couché, le pilote glisse, reste au sol puis se relève ; blessure selon la vitesse (0,8 point par km/h), jamais mortelle. On ne tombe pas en se penchant. 615 tests.
- À faire de ton côté : la sportive dans les grandes courbes, une roue arrière au doigt (joystick vers le bas), une roue avant à vélo ; dire si la moto se penche trop vite ou trop lentement.

**Personnages plus réalistes, étape 1 : corps et articulations (29 octobre 2026)** (D99)
- Joueur et passants changent ensemble (même fabrique) : ombrage lisse au lieu des facettes, torse avec taille, poitrine et épaules arrondies, bassin et fessiers, cuisses, mollets, biceps et avant-bras galbés, mains avec pouce, vraies chaussures, tête à mâchoire, nez, yeux et sourcils arrondis.
- Coudes, genoux, épaules et hanches plient en souplesse au lieu de deux tubes qui se croisent (visible sur les véhicules et en marchant) ; jupes et manteaux suivent un peu les jambes.
- Épaules des hommes moins larges, jambes moins écartées. Toujours un seul appel de dessin pour toute la foule ; environ 2,5 fois plus de triangles par personnage proche. 616 tests.
- À faire de ton côté : regarder ton personnage (écran Apparence, en marchant, sur un vélo) et les passants de près ; lancer `?bench=1&crowd=100&soak=10` sur le téléphone pour vérifier qu'on tient 60 i/s. Ensuite : étape 2 (démarche), puis étape 3 (vêtements et visage peints).

**Personnages plus réalistes, étape 2 : la démarche (29 octobre 2026)** (D100)
- Poitrine des femmes refaite : modelée dans la surface du torse (plus de « boules » ni d'étagère).
- Marche d'après un vrai cycle de marche : le talon se pose, le genou amortit, le pied se déroule jusqu'à la pointe, la jambe se plie pour passer ; le bassin bascule et se porte sur la jambe d'appui, les épaules tournent à l'inverse, la tête reste stable, les bras balancent avec un léger retard, coude plié.
- Course : genou très replié derrière, buste penché, coudes à angle droit (fini les jambes raides).
- Joueur, passants et gendarmes en profitent ; `?proto=look&walk=1.4&turn=1.5708` montre tout le cycle d'un coup. 616 tests.
- À faire de ton côté : marcher et courir avec ton personnage (de dos, comme en jeu), regarder les passants de profil ; dire si les bras balancent trop ou pas assez, si les hanches roulent trop.

**Personnages plus réalistes, étape 3 : vêtements et visage peints (29 octobre 2026)** (D101)
- Une texture peinte par le jeu lui-même (aucune image téléchargée) habille chaque vêtement : chemise à boutons et poche, veste à fermeture éclair, manteau à double boutonnage et ceinture, sweat à poche kangourou et cordons, pull à côtes, survêtement à bandes ; jean avec piqûres, délavage et poches arrière, pantalon à pli, jogging à bandes, pantalon de travail à poches et genouillères, jupe plissée ; baskets à lacets, chaussures de ville, chaussures montantes à lacets croisés ; cheveux en mèches.
- Visages peints : yeux (blanc, iris, paupière), sourcils, lèvres, ombres ; plus fins et plus colorés chez les femmes, ridés chez les seniors.
- Les couleurs choisies (écran Apparence, passants) ne changent pas : la texture les module. Toujours un seul appel de dessin pour la foule. 620 tests.
- À faire de ton côté : regarder ton personnage dans l'écran Apparence en changeant de haut, de bas et de chaussures ; croiser des passants ; lancer `?bench=1&crowd=100&soak=10` sur le téléphone. Dire si les détails sont trop marqués ou pas assez.

**Interface en jeu, étape 1 : style commun, pause par la minimap (29 octobre 2026)** (D102)
- Plus de bouton pause : toucher la minimap ouvre la carte, qui est l'écran de pause, avec « Reprendre » et « Menu ». Échap ou P marchent toujours.
- Plus de bouton plein écran : le jeu passe en plein écran au premier appui (réglage « Plein écran » dans le menu pour le couper). Les crédits sont dans le menu (« Crédits »), sur la carte et au chargement.
- Un seul style « affiche » : santé, arme et étoiles réunies dans un bandeau à double filet en haut au centre (l'arme est cachée en voiture) ; heure en pastille sous la minimap ; joystick, pédales et bouton d'action en sombre cerclé de crème. 621 tests.
- À faire de ton côté : toucher la minimap en jouant, revenir au jeu par « Reprendre » ; vérifier le plein écran au premier appui ; dire si le bandeau du haut est lisible au soleil. Ensuite : étape 2 (à pied), puis étape 3 (véhicules et compteur près de la minimap).

**Interface en jeu, étape 2 : à pied (29 octobre 2026)** (D103)
- Plus de colonne d'objets proches à droite : la minimap montre véhicules et armes au sol.
- Pouce droit : gros bouton rond pour frapper ou tirer ; à sa gauche, un bouton rond « Monter », « Prendre » ou « Ramasser » avec un pictogramme ; au-dessus, un bouton ↻ pour recharger quand on tient une arme à feu.
- Pictogrammes dessinés au lieu des emoji (armes, véhicules). 621 tests.
- À faire de ton côté : marcher jusqu'à un vélo ou une voiture, ramasser une arme, recharger au bouton ; dire si le bouton d'action tombe bien sous le pouce. Ensuite : étape 3 (véhicules : pédales, « Descendre » en haut à droite, compteur près de la minimap).

**Interface en jeu, étape 3 : en véhicule (29 octobre 2026)** (D104)
- Le compteur est un petit cadran collé à la minimap : il ne cache plus ton véhicule. La distance de roue arrière s'affiche juste en dessous.
- « Descendre » passe en haut à droite, en petit : plus de descente par erreur en accélérant.
- Pédales redessinées : accélérateur haut, frein large rouge, frein à main au-dessus du frein (voiture), klaxon ou sonnette en bouton rond.
- En voiture, le bouton du joystick ne bouge plus qu'à gauche et à droite. 621 tests.
- À faire de ton côté : rouler en voiture et à vélo, dire si le compteur se lit d'un coup d'œil et si la taille des pédales convient.

**La ville entière, entourée par la mer (29 octobre 2026)** (D105)
- La carte suit maintenant toute la ville : Saint-Pantaléon, Saint-Martin, Saint-Symphorien, la rive est du plan d'eau du Vallon (Village du Vallon, Saint-Pierre, la gendarmerie), les Cours et la Cité de l'Orme au nord, Pierrefitte et la Verrerie à l'ouest, Bellevue et les Télots. 18,9 km² jouables (contre 9), 8 166 bâtiments, 60 093 arbres.
- Tout autour, la mer, comme dans un GTA : on avance dans l'eau jusqu'à la taille, une voiture s'arrête à 50 cm d'eau, un deux-roues à 35 cm, sans choc. Plages dans la plaine de l'Arroux (nord, ouest), falaises sur les collines de Montjeu (sud), Bellevue en presqu'île. La minimap et la carte montrent la mer.
- La police sort de la gendarmerie quand tu es à moins de 800 m, et c'est devant elle que tu reprends après une arrestation.
- La mairie annexe de Saint-Pantaléon a son inscription « MAIRIE ANNEXE ».
- 101 Mo de données (47 avant) ; le jeu ne charge toujours que les tuiles autour de toi. 625 tests.
- À faire de ton côté : aller voir la mer (plage à l'ouest de la Verrerie, falaises au sud), entrer dans l'eau à pied et en voiture ; rouler jusqu'aux Télots par la route de Saulieu ; te faire arrêter (reprise devant la gendarmerie) ; lancer `?bench=1` sur le téléphone. Pour fusionner, préfère « Squash and merge » (la branche contient plusieurs fabrications successives des données).

![Plage à l'ouest de la Verrerie](docs/captures/d105-plage.jpg)
![Falaises du sud, vues de la mer](docs/captures/d105-falaises.jpg)
![Carte agrandie : la côte ouest](docs/captures/d105-carte.jpg)
![Route de Saulieu vers les Télots, le long de la mer](docs/captures/d105-route-telots.jpg)
![Bellevue en presqu'île](docs/captures/d105-bellevue.jpg)
![Reprise devant la gendarmerie](docs/captures/d105-gendarmerie.jpg)

**Gravité : sauter, escalader, tomber, décoller (30 octobre 2026)** (D106)
- À pied : bouton rond « Sauter » au-dessus du bouton d'attaque (espace au clavier). On saute par-dessus les murets et haies basses (jusqu'à 1,4 m). Contre une grille, un portail ou un mur un peu plus haut (jusqu'à 2,5 m), un appui sur Sauter fait escalader puis retomber de l'autre côté. Les murs de bâtiments et les remparts restent infranchissables.
- On tombe vraiment du haut d'un mur ou d'une falaise : rien jusqu'à 4 m, blessé au-delà, mort vers 15 m.
- En véhicule (le tien seulement) : une crête prise vite ou le haut d'une montée font décoller, une falaise fait tomber ; en l'air, plus de direction ni de frein ; une réception brutale secoue, et fait tomber d'un deux-roues. La sortie des ponts ne fait pas sauter (les données des ponts ne rejoignent pas toujours la route).
- 635 tests.
- À faire de ton côté : sauter par-dessus une haie, escalader une grille, sauter d'un mur haut ; en voiture, prendre vite le haut d'une rue en pente et rouler vers une falaise au sud ; dire si la hauteur des sauts et la force des réceptions te conviennent.

**Voitures plus belles et reconnaissables, nom du modèle en montant (30 octobre 2026)** (D107)
- Chaque voiture a maintenant sa silhouette et sa « face » : formes arrondies ou anguleuses selon le modèle, passages de roue, vraies vitres avec leurs montants, portières, poignées, rétroviseurs, plaques ; phares ronds, rectangulaires, en amande ou en bandeau, calandres, feux, pare-chocs, jantes et accessoires différents (barres de toit, aileron, toit noir, chromes, ailes de voiture ancienne…).
- Chaque modèle a un nom (marques fictives d'Autun) qui s'affiche quelques secondes en haut à droite quand tu montes dedans : Éduen Moineau (citadine), Éduen Arroux (compacte), Augusta Préfète (berline), Augusta Morvandelle (break), Éduen Morvan (petit SUV), Couhard Mulet (camionnette), Éduen Pétrolette (vieille voiture), Augusta Janus (sportive).
- Une palette de couleurs propre à chaque modèle. Aucun appel de dessin de plus ; environ 1 200 triangles par voiture au lieu de 700. 638 tests.
- À faire de ton côté : regarder la galerie (`?view=vehicles&family=car`, appui pour changer de couleur), monter dans plusieurs voitures, dire si on les reconnaît de loin et si les noms te plaisent ; lancer `?bench=1&fleet=1&traffic=20` sur le téléphone. Ensuite : les deux-roues, puis les modèles uniques et les dégâts.

![Avant](docs/captures/d107-avant.jpg)
![Les neuf voitures, de face](docs/captures/d107-voitures-avant.jpg)
![Les neuf voitures, de l'arrière](docs/captures/d107-voitures-arriere.jpg)
![Le nom du modèle en montant](docs/captures/d107-nom.jpg)

**Deux-roues plus beaux et reconnaissables, et leurs noms (30 octobre 2026)** (D108)
- Vélo de ville (Bibracte Promenade) : cadre ouvert, garde-boue, porte-bagages, panier en osier, guidon relevé, selle à ressorts. VTT (Bibracte Beuvray) : cadre plongeant, fourche suspendue, pneus à crampons, freins à disque, bidon. On ne les confond plus.
- Scooter (Éduen Zéphyr 125) : tablier galbé, coque arrondie, top-case, phare dans le guidon, rétroviseurs ronds. Moto routière (Bibracte Druide) : réservoir en goutte, moteur à ailettes, deux échappements chromés, phare rond, roues à rayons. Moto sportive (Bibracte Celte R) : carénage intégral, double phare, bulle, coque arrière effilée, jantes coulées.
- Trottinette (Trott'Autun Libre-service) : livrée du service de location, phare et écran.
- Le nom s'affiche en montant, comme pour les voitures. Aucun appel de dessin de plus ; les vélos garés coûtent ≈ 500 triangles de plus chacun. 644 tests.
- À faire de ton côté : galerie `?view=vehicles&family=moto` puis `family=bike` (et `&rider=1` pour voir les conducteurs), monter sur chacun ; lancer `?bench=1&fleet=1&traffic=20` sur le téléphone (voitures et deux-roues ensemble). Ensuite : les modèles uniques, puis les dégâts.

![Avant](docs/captures/d108-avant.jpg)
![Vélo de ville, VTT, trottinette](docs/captures/d108-velos.jpg)
![Scooter, routière, sportive](docs/captures/d108-motos.jpg)
![Les mêmes, de l'arrière](docs/captures/d108-motos-arriere.jpg)
![Avec leurs conducteurs](docs/captures/d108-conducteurs.jpg)
![Le nom en montant](docs/captures/d108-nom.jpg)

**Dégâts des véhicules, étape 1 : la logique (30 octobre 2026)** (D109)
- Chaque véhicule a maintenant une santé et quatre zones (avant, arrière, côtés). Les chocs au-delà de 12 km/h l'abîment, à l'endroit touché, selon la solidité du modèle (la gendarmerie et la camionnette encaissent mieux, une moto ou un vélo moins).
- Paliers : fumée blanche sous 60 %, fumée noire sous 30 %, feu sous 10 %, explosion 5 s plus tard. Le moteur faiblit à chaque palier ; la direction et les freins restent intacts. Un vélo ou une trottinette ne brûle pas : il casse. Une épave ne se reprend pas.
- Sous 30 %, le compteur se cercle de rouge et bat lentement (pas de jauge, comme convenu).
- Prévu pour le mode enfant : un seul aiguillage fait finir une voiture en panne plutôt qu'en explosion.
- Pas encore à l'écran : la carrosserie abîmée, la fumée, le feu, l'explosion (étapes 2 et 3) ; pour l'instant l'explosion n'est qu'un grand choc ressenti. 656 tests.
- À faire de ton côté : `?ride=citadine&debug`, foncer dans des murs à différentes vitesses et lire la ligne « dégâts » ; `?ride=citadine&damage=25` pour voir le compteur rouge et sentir le moteur faible. Dis-moi si le barème te paraît trop dur ou trop doux (une voiture qui prend feu à 90 km/h contre un mur).

**Dégâts des véhicules, étape 2 : ce qu'on voit et ce qu'on entend (30 octobre 2026)** (D110)
- Ta voiture se froisse là où elle a pris le choc : l'avant ou l'arrière recule et se plie, le capot se soulève, les flancs s'enfoncent, la peinture se ternit. Les phares et feux du côté touché se cassent et ne s'allument plus la nuit ; les vitres se fêlent.
- Fumée blanche sous 60 %, noire sous 30 %, épaisse en feu ; une voiture abîmée que tu laisses continue de fumer. Étincelles au moment du choc.
- Le moteur a des ratés, et pétarade quand il est très touché.
- Pas encore : flammes et explosion (étape 3) ; une voiture abîmée qu'on gare redevient intacte (étape 4). 662 tests.
- À faire de ton côté : `?ride=citadine&debug` et foncer dans des murs ; ou directement `?ride=berline&damage=45&dent=front,left` (fumée blanche) et `damage=20` (fumée noire). Dis-moi si la déformation est assez visible, et si les ratés du moteur ne sont pas agaçants.

![Avant écrasé](docs/captures/d110-avant-ecrase.jpg)
![Arrière écrasé](docs/captures/d110-arriere-ecrase.jpg)
![Fumée blanche](docs/captures/d110-fumee-blanche.jpg)
![Fumée noire, compteur rouge](docs/captures/d110-fumee-noire.jpg)

**Dégâts des véhicules, étape 3 : feu, explosion, épave (30 octobre 2026)** (D111)
- Une voiture en feu crache des flammes par le capot et crépite ; 5 secondes plus tard, elle explose : boule de feu, nuage de fumée, grondement, secousse.
- Le souffle tue celui qui est resté dedans, blesse ou tue les passants et gendarmes autour (et les projette), te blesse si tu es à quelques mètres, et abîme les voitures voisines : une voiture déjà bien touchée peut exploser à son tour.
- Faire exploser une voiture en public te donne au moins deux étoiles ; les victimes comptent comme des meurtres.
- L'épave est noircie, brûle quelques secondes, fume, puis finit par disparaître quand tu es loin.
- Pas encore : la circulation et la police ne sont pas touchées par les explosions (étape 4). 667 tests.
- À faire de ton côté : `?ride=berline&damage=8` : descends tout de suite et éloigne-toi en courant, puis regarde. Écoute aussi `?sounds` (Explosion, Crépitement). Dis-moi si la boule de feu est assez impressionnante et si la portée du souffle (mort à 2,5 m, blessé jusqu'à 8 m) te va.

![Explosion](docs/captures/d111-explosion.jpg)
![Épave qui brûle](docs/captures/d111-epave-brule.jpg)

**Dégâts des véhicules, étape 4 : police, circulation, voitures garées (30 octobre 2026)** (D112)
- Les voitures de la circulation s'abîment aux chocs (contre toi, entre elles, contre les murs), fument, ralentissent. À la fumée noire, le conducteur s'arrête, descend et s'enfuit : la voiture reste là, abîmée ; elle peut brûler et exploser, ou tu peux la reprendre si elle roule encore.
- Une gendarmerie à la fumée noire est hors d'usage : elle quitte la poursuite (la police envoie des renforts). Elle est 1,4 fois plus solide qu'une voiture ordinaire.
- Les voitures garées que tu percutes s'abîment aussi, et fument si elles sont bien touchées.
- Les voitures cabossées garées ou qui roulent ont une forme abîmée (une par modèle) ; les explosions abîment aussi la circulation.
- 673 tests. Le chargement prend environ 70 ms de plus sur PC (fabrication des formes abîmées).
- À faire de ton côté : percuter des voitures de la circulation et des voitures garées ; se faire poursuivre (`?wanted=2`) et mettre une gendarmerie hors d'usage en la percutant plusieurs fois. Dis-moi si les gendarmeries tombent trop vite ou pas assez.

![Voitures garées cabossées](docs/captures/d112-garees-cabossees.jpg)

**Dégâts des véhicules, étape 5 : balles, garages, sauvegarde (30 octobre 2026)** (D113)
- Les balles abîment les véhicules, garés ou qui roulent, et s'arrêtent sur les carrosseries : tu peux t'abriter derrière une voiture garée, les gendarmes ne tirent plus à travers. Un chargeur de pistolet met une voiture en fumée noire, deux la font brûler. Au volant, les balles des gendarmes abîment aussi ta voiture. Les balles s'arrêtent aussi sur les troncs et les poteaux.
- Garages : les 8 garages automobiles d'Autun (Norauto, Eurorepar, Renault…) sont sur la minimap (pastille bleu-vert avec une clé). Arrête-toi devant, au volant d'un véhicule abîmé : une seconde plus tard, il est réparé et le nom du garage s'affiche. Gratuit pour l'instant, sans effet sur les étoiles.
- Les dégâts de tes véhicules sont enregistrés avec la partie (les anciennes sauvegardes se lisent toujours).
- Chantier des dégâts terminé côté code (D109 à D113). 680 tests.
- À faire de ton côté : tirer sur une voiture garée, t'abriter derrière une voiture pendant une poursuite à quatre étoiles (`?wanted=4&arms=all`), te faire réparer dans un garage. Puis la mesure sur l'Honor (protocole en D113) : `?bench=1&fleet=1&traffic=20`, puis la même avec `&dent=1`, et une explosion en jeu avec `?debug`.

![Réparation au garage](docs/captures/d113-garage.jpg)

**Véhicules uniques, étape 1 : la jeep du Lycée militaire (30 octobre 2026)** (D114)
- Une jeep militaire kaki (Couhard Sentinelle), capote en toile et roue de secours, garée dans l'enceinte du Lycée militaire. Un seul exemplaire : détruite ou abandonnée ailleurs, elle revient à sa place quelques minutes après que tu t'es éloigné. Lourde, lente (130 km/h), robuste.
- La minimap ne montre plus les véhicules garés (seulement la police en poursuite).
- Défaut ancien trouvé dans la circulation (la répartition des modèles par quartier n'était pas respectée) : noté, à corriger dans un chantier de la circulation.
- 689 tests.
- À faire de ton côté : aller au Lycée militaire, prendre la jeep. Ensuite : le camion Pizza du Vallon et la rôtisserie du marché.

![La jeep militaire](docs/captures/d114-jeep.jpg)
![La jeep au Lycée militaire](docs/captures/d114-jeep-lycee.jpg)

**Véhicules uniques, étape 2 : Pizza du Vallon et Rôtisserie du Champ de Mars (30 octobre 2026)** (D115)
- Le camion Pizza du Vallon (vert, « PIZZA » à la verticale, cheminée du four à bois qui fume) est sur le parking du Collège du Vallon de 17 h à 22 h, dos à la route, cabine vers l'ouest, comptoir ouvert sur le parking, avec son pizzaïolo en tablier derrière.
- La Rôtisserie du Champ de Mars (auvent rayé rouge et blanc, poulets à la broche) est sur le petit parking devant la mairie de 7 h à 13 h, comptoir tourné vers les places et la mairie.
- En dehors de leurs heures, ils ne sont pas là. Prendre un camion ouvert, c'est un vol : le vendeur s'enfuit et la police est prévenue. La pizza qui soigne viendra avec l'argent.
- 700 tests.
- À faire de ton côté : aller voir les deux camions à leur heure (`?at=506,1092&yaw=-0.2&h=18` pour la pizza, `?at=37,23&yaw=-0.35&h=9` pour la rôtisserie, ou en jouant), les prendre et les conduire. Ensuite : le petit train touristique.

![Le camion Pizza du Vallon](docs/captures/d115-pizza-du-vallon.jpg)
![Les deux camions de près](docs/captures/d115-camions-de-pres.jpg)
![La rôtisserie devant la mairie](docs/captures/d115-rotisserie.jpg)

**Véhicules uniques, étape 3 : le Grumier du Morvan (30 octobre 2026)** (D116)
- Un grumier rouge, chargé de deux piles de grumes, grue jaune repliée, attend sur le bas-côté de la route de Château-Chinon, à l'entrée de la ville côté Morvan, tourné vers la ville. Il est toujours là.
- C'est un vrai poids lourd à conduire : 16 tonnes, trois essieux, bridé à 90 km/h, lent à démarrer (0 à 80 km/h en une vingtaine de secondes), qui tourne large et pousse les voitures. Très solide (il encaisse plus de deux fois ce que prend une voiture).
- Correction au passage : les voitures garées et la circulation étaient teintes en entier de la couleur de leur carrosserie (jantes, feux, vitres compris), le réglage censé ne teindre que la peinture ne s'appliquait pas. Elles retrouvent leurs jantes grises, leurs feux rouges et orange et leurs vitres sombres.
- 705 tests.
- À faire de ton côté : aller voir le grumier (`?at=-1090,961&yaw=-1.2`, ou en jouant : route de Château-Chinon, après le pont Saint-Andoche), le conduire, et regarder les voitures garées. Ensuite : le circuit du petit train touristique, à valider sur une carte avant de coder.

![Le Grumier du Morvan à l'entrée de la ville](docs/captures/d116-grumier.jpg)
![Son chargement](docs/captures/d116-grumier-chargement.jpg)
![De près](docs/captures/d116-grumier-galerie.jpg)
![Voitures garées : jantes, feux et vitres de leur vraie couleur](docs/captures/d116-voitures-garees.jpg)

**Petit train touristique, étape 1 : le circuit et le train qui tourne (30 octobre 2026)** (D117)
- Un petit train vert et doré (« AUTUN » sur la locomotive, trois wagons à bancs) fait le tour des monuments : cathédrale et musée Rolin, théâtre romain, porte Saint-André, porte d'Arroux, tour de l'Horloge, hôtel de ville. 6,9 km, sans demi-tour, environ 38 minutes par tour.
- Il part de la rue du Général Demetz (côté Champ de Mars), s'y arrête une minute à chaque tour, ralentit devant les monuments, s'arrête aux feux rouges et devant ce qui bloque sa voie. Les voitures et les passants le voient et l'évitent ; on bute dessus.
- Il est là de 11 h à 18 h. Le temps du jeu va trop vite pour qu'il fasse un tour dans ces heures-là : il tourne sans fin et n'apparaît (ou ne disparaît) qu'aux bonnes heures, loin des yeux du joueur.
- 714 tests.
- À faire de ton côté : aller le voir (`?at=57,-40.5&yaw=-2.71&h=12` au départ, ou en jouant vers 11 h au Champ de Mars), le suivre, lui barrer la route. Ensuite : le prendre et le conduire (étape 2).

![Le circuit](docs/captures/d117-circuit.png)
![Au départ](docs/captures/d117-train-depart.jpg)
![Devant le théâtre romain](docs/captures/d117-train-theatre-romain.jpg)
![Vers la cathédrale](docs/captures/d117-train-cathedrale.jpg)

**Petit train touristique, étape 2 : le voler et le conduire (30 octobre 2026)** (D118)
- On peut prendre le petit train comme une voiture : le conducteur saute de la cabine et s'enfuit, c'est un vol avec témoins. On conduit debout dans la cabine, les trois wagons suivent derrière comme des remorques et coupent les virages.
- C'est lent et lourd : 25 km/h au plus, mais il monte jusqu'à la cathédrale.
- Abandonné loin de toi, il revient au départ de son circuit au bout de deux minutes, avec un nouveau conducteur.
- 719 tests.
- À faire de ton côté : le voler au départ (Champ de Mars, entre 11 h et 18 h) ou essayer directement `?ride=petit-train`, prendre des virages serrés, monter vers la cathédrale.

![Le train volé, au départ](docs/captures/d118-train-vole.jpg)
![Aux commandes sur le Champ de Mars](docs/captures/d118-train-conduit.jpg)

**Petit train : des passagers (30 octobre 2026)** (D119)
- Les wagons portent des touristes assis sur les bancs, environ une place sur deux, tous différents.
- Quand on vole le train, ils descendent et quelques-uns s'enfuient en courant. Revenu sur son circuit, le train repart avec ses passagers.
- 720 tests.

![Les passagers](docs/captures/d119-passagers.jpg)
![Le train complet au départ](docs/captures/d119-train-complet.jpg)


**Les vitrines et les enseignes du bon côté (30 octobre 2026)** (D120)
- Avant : une vitrine sans nom sur deux et près d'une enseigne sur quatre étaient sur l'arrière du bâtiment ou sur une autre rue que celle de leur adresse (toute l'avenue Charles-de-Gaulle, entre autres).
- Maintenant, chaque bâtiment commerçant a un mur d'entrée : la porte cartographiée, sinon le mur qui donne sur la rue de l'adresse, sinon (grandes surfaces) celui qui donne sur le parking. Il reste 6 enseignes et 2 vitrines sur une autre rue, toutes sur des bâtiments d'angle.
- Une correction à la main par bâtiment est possible (`fronts` dans `tools/data/manual.json`). Première utilisée : E.Leclerc, dont l'entrée est le bloc avancé de la façade nord d'après ta photo (sas au milieu, vitrines de part et d'autre, enseigne sur le mur blanc juste à droite de l'entrée).
- 721 tests.

![Avant](docs/captures/d120-cic-avant.jpg)
![Après : le CIC côté avenue](docs/captures/d120-cic-apres.jpg)
![E.Leclerc : enseigne sur la façade nord](docs/captures/d120-leclerc-nord.jpg)

**Bâtiments d'après photos, étape 1 : les abris à chariots (30 octobre 2026)** (D121)
- Les six cubes beiges du parking de Leclerc sont devenus des abris ouverts d'après ta photo : cadre anthracite, toit plat, bandeau jaune et noir côté magasin, chariots bleus.
- Suite prévue : l'entrée de Leclerc (sas à pyramide, vitrage, auvent sur poteaux, enseigne basse), puis son volume (toits à deux pentes, bardage vert-gris).
- 721 tests.

![Avant](docs/captures/d121-chariots-avant.jpg)
![Après](docs/captures/d121-chariots-apres.jpg)

**Bâtiments d'après photos, étape 2 : l'entrée d'E.Leclerc (30 octobre 2026)** (D122)
- Le bloc d'entrée suit tes photos : grand vitrage à montants sombres, marquise anthracite continue sur poteaux fins, bandeau sombre au-dessus, potelets inox, pyramide de verre sur le sas.
- Le faux hangar collé au mur nord est devenu la marquise qui prolonge l'entrée ; l'enseigne est basse, en lettres bleues sur panneau blanc.
- Suite prévue : le volume (toits à deux pentes du LiDAR, pignons crème, bardage vert-gris du côté est).
- 721 tests.

![De face](docs/captures/d122-leclerc-face.jpg)
![Depuis l'ouest](docs/captures/d122-leclerc-ouest.jpg)

**Bâtiments d'après photos, étape 3 : l'hôtel de ville, volumes et toits (30 octobre 2026)** (D123)
- La mairie n'est plus une boîte à cinq rangs de petites fenêtres : d'après ta photo et le relevé LiDAR, elle a son corps principal sur le Champ de Mars (corniche à 17 m), ses deux pavillons d'angle et son pavillon central en légère saillie, à toits d'ardoise raides et tronqués (25 m et 28 m), et des ailes plus basses autour d'une cour ouverte.
- Trois niveaux comme sur la photo : soubassement à arcades et étage en pierre blonde, étage noble clair ; 11 travées régulières, portes et baies en plein cintre au centre. Les fenêtres s'allument la nuit.
- L'inscription « HÔTEL DE VILLE » est retirée (et les drapeaux génériques, qui étaient sur le mur nord-est).
- Nouvelle étape de données `tools/data/build_monuments.py` : la lecture de la photo est dans `manual.json`, les hauteurs sont mesurées au LiDAR.
- 722 tests.
- Suite prévue : le détail de la façade (bossages, frontons, chaînes d'angle), puis le portique, le balcon, les drapeaux et le perron, puis les lucarnes et cheminées.

![Avant](docs/captures/d123-mairie-avant.jpg)
![Après](docs/captures/d123-mairie-apres.jpg)
![Après, vue haute](docs/captures/d123-mairie-haut-apres.jpg)
![La cour](docs/captures/d123-mairie-cour.jpg)

**Bâtiments d'après photos, étape 4 : l'hôtel de ville, détail de la façade (30 octobre 2026)** (D124)
- Soubassement à bossages (refends, clés d'arcades, cordon), frontons cintrés et appuis aux fenêtres de l'étage noble, linteaux à l'étage, chaînes d'angle en pierre blonde aux pavillons, corniche moulurée à modillons.
- 722 tests.

![Avant](docs/captures/d124-mairie-detail-avant.jpg)
![Après](docs/captures/d124-mairie-detail-apres.jpg)
![De face](docs/captures/d124-mairie-face.jpg)

**Bâtiments d'après photos, étape 5 : l'hôtel de ville, portique, balcon, drapeaux et perron (30 octobre 2026)** (D125)
- Le talus en marches devant la mairie est devenu un vrai perron (palier et pied mesurés au LiDAR) : marches régulières, murs d'échiffre, deux rampes, lampadaires à deux lanternes allumés la nuit.
- Portique à six colonnes devant les trois portes, balcon à balustrade, drapeaux tricolore et européen aux baies du balcon.
- Le troisième drapeau de ta photo (rouge et bleu) n'est pas dessiné : dis-moi lequel c'est.
- 722 tests.

![Avant](docs/captures/d125-mairie-perron-avant.jpg)
![Après](docs/captures/d125-mairie-perron-apres.jpg)
![De face](docs/captures/d125-mairie-face.jpg)
![La nuit](docs/captures/d125-mairie-nuit.jpg)

**Bâtiments d'après photos, étape 6 : l'hôtel de ville, toits et silhouette lointaine (30 octobre 2026)** (D126)
- Lucarnes rondes entre les pavillons et lucarne-fronton aux armes sur le pavillon central (hauteurs mesurées au LiDAR), œils-de-bœuf sur les pavillons d'angle, crêtes, épis, paratonnerre, cheminée de brique.
- De loin, la mairie n'est plus une boîte : corps principal, trois pavillons plus hauts, ailes plus basses.
- 723 tests.
- La mairie est faite pour la façade sur le Champ de Mars. Pour aller plus loin, il faudrait des photos des autres côtés et de la cour, et savoir quel est le troisième drapeau (rouge et bleu).

![Avant](docs/captures/d126-mairie-toits-avant.jpg)
![Après](docs/captures/d126-mairie-toits-apres.jpg)
![De face](docs/captures/d126-mairie-face.jpg)

**Bâtiments d'après photos, étape 7 : la cathédrale, volumes mesurés (30 octobre 2026)** (D127)
- La cathédrale n'est plus un bâtiment générique avec un clocher : d'après tes photos et le relevé LiDAR, elle a son porche et ses deux tours, sa nef haute (30 m au faîtage) avec ses fenêtres hautes, ses bas-côtés et ses chapelles, son transept plus bas, le bloc carré au bout du bras ouest, sa tour de croisée (40 m) et sa flèche (86 m), son chœur et son abside polygonale.
- Les toits sont en tuiles brun-ocre (gris-vert sur les chapelles) et les flèches en pierre grise, plus en ardoise bleue.
- Les deux tours du porche n'apparaissent pas dans le relevé LiDAR, alors qu'on les voit sur tes photos et sur l'orthophoto : leur hauteur vient des photos (26 m au corps, 36 m à la pointe).
- De loin, on voit la tour de croisée et le vaisseau, plus un mât de 54 m.
- 724 tests.
- Suite : le chevet et ses tuiles vernissées.

![Avant](docs/captures/d127-cathedrale-avant.jpg)
![Après](docs/captures/d127-cathedrale-apres.jpg)
![Le flanc est](docs/captures/d127-cathedrale-flanc-apres.jpg)
![Le chevet](docs/captures/d127-cathedrale-chevet.jpg)
![Le porche et ses tours](docs/captures/d127-cathedrale-nord-ouest.jpg)

**Bâtiments d'après photos, étape 8 : la cathédrale, le chevet (30 octobre 2026)** (D128)
- L'abside, le bloc carré au bout du transept et la petite tourelle (retrouvée dans le relevé LiDAR, pointe à 22 m) ont leurs toits en tuiles vernissées : losanges jaunes, résille verte et brun-noir, losanges rouges, en aplats.
- L'abside a ses contreforts, sa corniche et deux étages de baies en arc brisé ; le bloc a ses grandes baies.
- 724 tests.
- Suite : la tour de croisée et la flèche.

![Avant](docs/captures/d128-chevet-avant.jpg)
![Après](docs/captures/d128-chevet-apres.jpg)
![Depuis le sud-ouest](docs/captures/d128-chevet-ouest-apres.jpg)

**Bâtiments d'après photos, étape 9 : la cathédrale, tour de croisée et flèche (30 octobre 2026)** (D129)
- La tour de croisée a ses contreforts, ses baies jumelles en arc brisé et sa balustrade ajourée ; la flèche a sa vraie largeur au pied (mesurée au LiDAR), ses crochets sur les arêtes, ses gâbles, ses clochetons d'angle et sa croix.
- Les clochetons et les gâbles sont trop fins pour le relevé : leur hauteur vient de ta photo.
- 724 tests.
- Suite : les flancs et le porche.

![Avant](docs/captures/d129-fleche-avant.jpg)
![Après](docs/captures/d129-fleche-apres.jpg)
![Depuis le sud-est](docs/captures/d129-tour-apres.jpg)

**Bâtiments d'après photos, étape 10 : la cathédrale, flancs et porche (30 octobre 2026)** (D130)
- Côté est, les chapelles ont leurs grandes baies en arc brisé à meneau, leurs contreforts surmontés de pinacles et leur balustrade ajourée, comme sur ta photo de nuit ; le bras est du transept a son portail roman à petit pignon.
- Les tours du porche ont deux étages de baies jumelles, leurs contreforts et des clochetons au pied de leur flèche.
- Toute la cathédrale : 4 163 triangles (moins que la mairie).
- 724 tests.
- Il manque, faute de photo : la façade du porche (portail, marches), les chapelles de l'ouest, la fontaine Saint-Lazare. La nuit, la cathédrale n'est pas illuminée comme sur ta photo : à faire si tu veux.

![Le flanc est, avant](docs/captures/d130-flanc-avant.jpg)
![Le flanc est, après](docs/captures/d130-flanc-apres.jpg)
![Le porche et ses tours](docs/captures/d130-porche-apres.jpg)
![Vue de drone depuis le chevet](docs/captures/d130-cathedrale-drone.jpg)

**Bâtiments d'après photos, étape 11 : le portail et la fontaine Saint-Lazare (30 octobre 2026)** (D131)
- Le porche s'ouvre maintenant sur le parvis par un grand arc. On y voit la voûte, l'escalier entre ses grilles et le portail de ta photo : portes de bois, trumeau et statue, colonnes, linteau, tympan du Jugement dernier (Christ en mandorle et figures, en aplats), voussures à médaillons.
- La fontaine Saint-Lazare est à sa vraie place (OpenStreetMap), à sa hauteur mesurée au LiDAR (8,3 m) : bassin à lobes, vasque et jet, édicule à arcs, entablement, vases, lanterne et pélican. On ne la traverse plus, et l'arbre qui poussait au milieu a disparu.
- On ne peut pas encore entrer dans le porche (la collision suit l'emprise du bâtiment).
- 725 tests.

![Le porche, avant](docs/captures/d131-porche-avant.jpg)
![Le porche et le portail](docs/captures/d131-porche-apres.jpg)
![La fontaine, avant](docs/captures/d131-fontaine-avant.jpg)
![La fontaine Saint-Lazare](docs/captures/d131-fontaine-apres.jpg)

**Bâtiments d'après photos, étape 12 : façade et entrée du porche, la cathédrale la nuit (30 octobre 2026)** (D132)
- La façade du porche suit tes deux photos : grand arc à voussure sur colonnes, contreforts, galerie de petites arcades, corniche, arcs plus bas sous les tours avec leurs grilles.
- On entre dans le porche : trois marches depuis le parvis, puis la volée entre les grilles jusqu'aux portes (fermées).
- La nuit, la cathédrale est illuminée, comme sur ta photo : murs et flèches dorés, plus clairs en bas, toits sombres, baies sombres.
- Les passants contournaient déjà la fontaine ; la génération de la navigation prend désormais son bassin en compte.
- 728 tests.
- À essayer de ton côté : `?at=13.4,-531` (sur le parvis), monter jusqu'aux portes ; `?h=23` pour la nuit.

![Façade, avant](docs/captures/d132-facade-avant.jpg)
![Façade, après](docs/captures/d132-facade-apres.jpg)
![L'entrée](docs/captures/d132-entree-apres.jpg)
![La nuit, avant](docs/captures/d132-nuit-avant.jpg)
![La nuit, après](docs/captures/d132-nuit-apres.jpg)

**Bâtiments d'après photos, étape 13 : le théâtre romain, volumes mesurés (31 octobre 2026)** (D133)
- Le théâtre n'est plus un immeuble de six étages en fer à cheval : d'après tes photos et le relevé LiDAR, la cavea s'ouvre vers l'est-nord-est (orchestre de 26,5 m de rayon, 148 m de diamètre au haut de la pente, 17 m de dénivelé).
- Orchestre en terre battue, podium, 15 rangs de gradins restaurés en pierre grise (de −58° à +61° autour de l'axe, mesurés sur l'orthophoto), allée herbue, sept coins herbus séparés par six escaliers, massifs ruinés aux extrémités, scène moderne avec ses marches.
- On y marche déjà : gradins, allée, coins et escaliers sont praticables (tabliers invisibles alignés sur les marches) ; le podium et les hauts massifs sont des obstacles qu'on escalade.
- La piste du stade du Théâtre romain est en terre rouge-brun, plus en rouge synthétique.
- Pas d'éclairage la nuit, comme demandé.
- 6 966 triangles. 732 tests.
- Suite : le détail des ruines (moellons, coins du haut à gradins restaurés, marches de bois), puis les passants, puis les barrières de la scène, le poteau d'éclairage et les bancs.
- À essayer : `?at=845,290&h=14` (dans l'orchestre), monter par l'escalier central ; `?at=765.3,298&yaw=2.14&h=14&train=3170` (le petit train).

![Avant](docs/captures/d133-theatre-avant.jpg)
![Après](docs/captures/d133-theatre-apres.jpg)
![Du haut de l'extrémité nord](docs/captures/d133-theatre-nord.jpg)
![Depuis l'aile sud](docs/captures/d133-theatre-sud.jpg)

**Bâtiments d'après photos, étape 14 : le théâtre romain, ruines et détails (31 octobre 2026)** (D134)
- Les massifs des extrémités ne sont plus de grandes marches : blocs de maçonnerie cassés, de hauteurs inégales, en dents de scie au bout de la cavea.
- Deux coins de la partie haute ont leurs gradins restaurés (20 et 19 rangs), comme sur tes photos : le relevé ne les distingue que pour l'un des deux, l'autre vient de ta photo de drone.
- Maçonnerie en moellons nuancés à assises sombres, murs des voûtes qui affleurent dans l'herbe, escaliers du haut à traverses de bois.
- Tout reste praticable, à la hauteur dessinée.
- 9 518 triangles. 733 tests.
- Suite : les passants, puis les barrières de la scène, le poteau d'éclairage et les bancs.

![Du haut de l'extrémité nord](docs/captures/d134-theatre-nord-apres.jpg)
![L'extrémité nord](docs/captures/d134-theatre-extremite-nord.jpg)
![Dans un coin restauré](docs/captures/d134-theatre-coin-restaure.jpg)

**Bâtiments d'après photos, étape 15 : le théâtre romain, les passants (31 octobre 2026)** (D135)
- Les passants entrent dans le théâtre : allée de la précinction, escalier central jusqu'à l'orchestre, six escaliers jusqu'au chemin du sommet, scène, sortie au nord vers la maison du gardien.
- Ils montent sur les gradins et la scène à leur vraie hauteur.
- Nouvelle étape `tools/data/build_theatre_nav.py` : elle ne touche que la navigation autour du théâtre, sans régénérer la ville (à relancer après `build_nav.py`).
- 734 tests.
- Suite : les barrières de la scène, le poteau d'éclairage et les bancs.

![La navigation, avant et après](docs/captures/d135-theatre-navigation.jpg)
![Des passants dans l'orchestre et sur la scène](docs/captures/d135-theatre-passants.jpg)

**Bâtiments d'après photos, étape 16 : le théâtre romain, barrières, poteaux et arbustes (31 octobre 2026)** (D136)
- La scène a ses barrières galvanisées sur ses deux côtés.
- Deux poteaux d'éclairage (9,2 m), retrouvés par leur ombre sur l'orthophoto ; l'un était dans la carte comme un arbre. Ils ne s'allument pas la nuit.
- Correction : ce que j'avais pris pour des bancs sur ta photo de drone sont quatre arbustes taillés (orthophoto) ; ils sont dessinés comme tels.
- 10 930 triangles pour tout le théâtre. 735 tests.
- Le plan du théâtre est terminé (D133 à D136).

![La scène et ses barrières](docs/captures/d136-theatre-scene.jpg)
![Les arbustes et le second poteau](docs/captures/d136-theatre-arbustes.jpg)
![Vue de drone](docs/captures/d136-theatre-drone.jpg)

**Bâtiments d'après photos, étape 17 : la porte d'Arroux (31 octobre 2026)** (D137)
- La porte d'Arroux suit ta photo :
  - deux grandes arches à archivoltes moulurées et deux petites à demi enterrées ;
  - le blocage de moellons apparent là où le parement est tombé ;
  - la corniche et l'attique ;
  - la galerie conservée seulement sur la partie gauche (7 arcades sur pilastres à chapiteaux, entablement, bloc au sommet) et le bout gauche en gradins.
- Le relevé LiDAR n'a qu'une partie de la porte (pas la galerie). Il donne l'épaisseur (4,25 m), le recalage (1,5 m) et la rue. Les hauteurs viennent de ta photo, à l'échelle de la longueur de la porte. Le haut du blocage mesuré concorde à moins d'1 m.
- La nuit, la porte est éclairée par en dessous, comme sur ta photo 4.
- Elle a une silhouette lointaine (elle disparaissait de loin).
- Voitures sous les grandes arches et piétons sous les petites, comme avant.
- 2 372 triangles. 736 tests.
- Suite : la porte Saint-André avec l'église et sa tour ronde, puis le temple de Janus (à (−795 ; 1211), tuile 22_40).
- À essayer : `?at=-262,1060&h=14`, puis `?h=23` pour la nuit.

![Avant](docs/captures/d137-arroux-avant.jpg)
![Après](docs/captures/d137-arroux-apres.jpg)
![La nuit](docs/captures/d137-arroux-nuit.jpg)
![Côté faubourg](docs/captures/d137-arroux-exterieur.jpg)

**Bâtiments d'après photos, étape 18 : la porte Saint-André et l'église Saint-André (31 octobre 2026)** (D138)
- La porte Saint-André suit tes deux photos :
  - galerie complète de 10 arcades sur les deux faces, sous un toit de tuiles ;
  - deux grandes arches, deux petites, archivoltes ;
  - la tour de moellons au bout sud-sud-est.
- Ses bouts sont mesurés au LiDAR : le contour OpenStreetMap était décalé de 2 m. Elle fait 20,8 m de la tour à l'église.
- L'église Saint-André a son modèle : nef à pignons, tour ronde à toit conique plus basse que la nef, porte claire, baies en plein cintre. Elle remplace l'église générique.
- Tout est éclairé la nuit par en dessous, comme Arroux.
- Les passants passent par les arches (nouvelle étape `build_monuments_nav.py`). La cache d'arme de la porte n'est plus dans une pile.
- 2 850 triangles pour la porte, 202 pour l'église. 739 tests.
- Suite : le temple de Janus.
- À essayer : `?at=536,830&h=14`, puis `?h=23` pour la nuit.

![Avant](docs/captures/d138-andre-avant.jpg)
![Après](docs/captures/d138-andre-apres.jpg)
![Vue de drone](docs/captures/d138-andre-drone.jpg)
![La nuit](docs/captures/d138-andre-nuit.jpg)

**Bâtiments d'après photos, étape 19 : le temple de Janus (31 octobre 2026)** (D139)
- Le temple est à (−795 ; 1211), tuile 22_40, et non à la position de la demande.
- Avant, c'était un mur fermé de 4 côtés, avec trois « arbres » de 20 m qui étaient en fait ses murs vus par le LiDAR. Mur et faux arbres ont disparu.
- Les deux murs debout suivent tes photos :
  - cella de 16,6 m mesurée, murs de 2,3 à 2,5 m, jusqu'à 21,7 m de haut ;
  - dessus cassé en paliers et herbu ;
  - en bas, trois arches traversantes et des niches ;
  - à l'étage, trois baies par mur sous des arcs de brique ;
  - trous de boulin et lichen orange ;
  - souches des murs nord et est au ras du terre-plein.
- On passe par les arches ; les passants font une boucle par le temple.
- Éclairé la nuit par en dessous, comme les portes.
- Les captures ne photographient plus une ancienne construction (un serveur restait ouvert, corrigé).
- 2 302 triangles. 741 tests.
- Le plan des portes et du temple est terminé (D137 à D139).
- À essayer : `?at=-806,1196&h=14`, puis `?h=23` pour la nuit.

![Avant](docs/captures/d139-janus-avant.jpg)
![Après](docs/captures/d139-janus-apres.jpg)
![Depuis l'intérieur](docs/captures/d139-janus-interieur.jpg)
![La nuit](docs/captures/d139-janus-nuit.jpg)

**Petits éléments d'après photos, étape 1 : la maison du 7 allée de l'Acaron (31 octobre 2026)** (D140)
- La maison suit tes photos de drone :
  - plain-pied avec combles, enduit crème ;
  - grand toit raide de tuiles plates brunes tachées de lichen, en L, à croupes ;
  - deux lucarnes, la cheminée et sa parabole ;
  - l'entrée couverte dans l'angle, avec son poteau de bois ;
  - les portes-fenêtres cintrées à volets persiennés bruns ;
  - la terrasse et l'allée claire.
- Mesures au LiDAR : corps de 13,3 × 7,7 m, aile de 7,8 m qui avance de 3,15 m, égout à 3 m, pente de 44°, faîtage à 6,6 m. Le contour cadastral était plus petit et décalé : la maison et son obstacle suivent maintenant le relevé.
- On entre sous l'auvent jusqu'à la porte. La nuit, quelques fenêtres et les appliques s'allument.
- 1 154 triangles. 742 tests.
- Suite : la boutique du 21 rue Guérin.
- À essayer : `?at=709,900&h=14`, puis `?h=23` pour la nuit.

![Comme ta photo de drone, avant](docs/captures/d140-maison-drone-avant.jpg)
![Après](docs/captures/d140-maison-drone-apres.jpg)
![Depuis l'est-sud-est](docs/captures/d140-maison-apres.jpg)
![La nuit](docs/captures/d140-maison-nuit-apres.jpg)

**Petits éléments d'après photos, étape 2 : la boutique du 21 rue Guérin (31 octobre 2026)** (D141)
- L'Armoire de Julie suit ta photo :
  - devanture en bois bleu lavande avec ses pilastres, sa frise et sa corniche ;
  - la porte d'immeuble du 21, la vitrine « DEPOT VENTE » et la porte du magasin ;
  - la seconde vitrine à mannequins ;
  - les soubassements de pierre à grecque et l'enseigne rouge en italique ;
  - l'étage en enduit blanc.
- Le bâtiment était une maison sans commerce (la boutique n'est pas dans OpenStreetMap) ; il devient un commerce, et les passants y ont leur point « commerce ».
- La nuit, les vitrines s'allument, et les vêtements restent visibles derrière.
- 398 triangles. 746 tests.
- Suite : le rond-point de la Croix Verte.
- À essayer : `?at=133,266&h=10` (en face de la boutique), puis `?h=23`.

![De face, avant](docs/captures/d141-boutique-avant.jpg)
![Après](docs/captures/d141-boutique-apres.jpg)
![La nuit](docs/captures/d141-boutique-nuit-apres.jpg)
![Depuis le sud de la rue](docs/captures/d141-boutique-rue-apres.jpg)

**Petits éléments d'après photos, étape 3 : le rond-point de la Croix Verte (31 octobre 2026)** (D142)
- Le rond-point a son îlot : pelouse bordée d'une bordure claire, massif de fleurs au pied et, au centre, un grand cèdre à plateaux étagés bleu-vert, comme sur ta photo.
- Mesuré à l'orthophoto et au LiDAR : îlot de 13,7 m de rayon, bombé de 41 cm, cèdre de 13,7 m, couronne de 10,4 m de rayon.
- Avant, le cèdre était trois arbres génériques ; ils disparaissent, avec un lampadaire posé au bord de l'îlot.
- La circulation ne change pas (ses files restent à 3 m de la bordure), les passants non plus.
- Nouvelle étape `tools/data/build_roundabouts.py` : elle n'écrit que le site de l'îlot, sans régénérer les sols de toute la ville.
- 1 956 triangles pour l'îlot, 252 pour les sols. 747 tests.
- Le plan des trois petits éléments est terminé (D140 à D142).
- À essayer : `?at=600,632&h=14`, puis `?h=23` pour la nuit.

![Depuis le boulevard Mazagran, avant](docs/captures/d142-rondpoint-avant.jpg)
![Après](docs/captures/d142-rondpoint-apres.jpg)
![Vue du dessus](docs/captures/d142-rondpoint-haut-apres.jpg)
![La nuit](docs/captures/d142-rondpoint-nuit-apres.jpg)

**Le Lidl de Saint-Pantaléon, sa pharmacie et son abri à chariots d'après photos (31 octobre 2026)** (D143)
- Le Lidl suit tes photos :
  - mur vitré sur toute la longueur du **mur ouest** (côté parking), bande de bardage gris au-dessus, sas d'entrée en saillie près du coin sud ;
  - deux panneaux « LIDL » (carré bleu, disque jaune) perpendiculaires au mur de part et d'autre du sas ;
  - toit plat à garde-corps ;
  - long mur sud-est blanc et gris avec ses grilles, le casier rose et la zone jaune et noire hachurée au sol.
- L'entrée n'était pas au bon endroit : elle était au milieu du long mur sud-est ; elle passe sur le mur ouest.
- Mesures au LiDAR : le toit du Lidl n'est pas plat, il penche de 6,9 % vers le nord-ouest (5,3 m à 7,5 m au-dessus du sol, écart de 3 cm) ; avant, il était à plat à 8,6 m.
- La pharmacie (« Pharmacie de Saint-Pan ») : galerie à poteaux gris-bleu et potelets inox, vitrage en retrait, bandeau gris à croix vertes, grande croix verte sur le toit ; toit plat mesuré à 3,3 m.
- L'abri à chariots du Lidl : toit sombre, côtés vitrés, panneau Lidl au fond, chariots gris. Le LiDAR ne le voit pas : sa hauteur vient de la photo.
- Le sas et le casier bloquent les passants ; le point « commerce » du Lidl et celui de la pharmacie passent devant leur entrée. Aucune cache d'arme n'est touchée.
- Environ 1 990 triangles pour les trois, dans les maillages de la tuile. 757 tests.
- Nouvelle étape `tools/data/build_stores.py` (après `build_carts.py`) ; `build_carts.py` ne supprime plus les abris imposés à la main.
- Limites : positions le long des murs lues sur des photos en perspective (à un mètre près) ; potelets sans obstacle ; silhouettes lointaines inchangées.
- À essayer : `?at=962,1338&h=14` (devant le Lidl), `?at=1014,1374&h=14` (devant la pharmacie), puis `?h=23` pour la nuit.

![Du parking, comme ta photo 3, avant](docs/captures/d143-lidl-photo3-avant.jpg)
![Après](docs/captures/d143-lidl-photo3-apres.jpg)
![De près, avant](docs/captures/d143-lidl-entree-avant.jpg)
![Après](docs/captures/d143-lidl-entree-apres.jpg)
![La pharmacie, avant](docs/captures/d143-pharmacie-avant.jpg)
![Après](docs/captures/d143-pharmacie-apres.jpg)
![Pharmacie et abri à chariots, après](docs/captures/d143-abri-apres.jpg)
![La nuit](docs/captures/d143-lidl-nuit-apres.jpg)

**La zone commerciale de Bellevue d'après photos : But, Bricomarché, Intermarché et Jardinerie d'Autun (31 octobre 2026)** (D144)
- Quatre magasins suivent tes photos, dans une seule décision :
  - **Bricomarché** : bardage anthracite, auvent orange continu sur poteaux fins, portique orange devant les portes centrées sur le mur sud-ouest, enseigne « BRICO MARCHÉ », tondeuses alignées devant, chariots jaunes à droite ;
  - **Intermarché** : bloc de lames rouges, vitrage à meneaux blancs, enseigne « Intermarché SUPER » allumée la nuit, store rouge du Drive au coin ouest ;
  - **But** : magasin ouvert, bloc central anthracite plus haut que les ailes blanches, auvent sombre, enseigne carrée rouge « BUT » et « Cosy », sans volets ni pylône ;
  - **Jardinerie d'Autun** : elle remplace « Agri Sud Est » (nom d'OpenStreetMap du même bâtiment) ; deux pavillons vitrés à pignon de bois au nord-ouest, bannière blanche à feuille verte sur le mur crème.
- Six abris de parking solaires devant l'Intermarché, mesurés au LiDAR (plans inclinés de 11 à 15 %).
- L'entrée du But n'était pas au bon endroit (face sud-ouest) : elle passe sur la face sud-est. Le petit bâtiment collé au Bricomarché n'est plus un second magasin mais un abri ouvert.
- Mesures au LiDAR : les toits du Bricomarché, de l'Intermarché et du But sont plats (le Bricomarché n'a pas le toit « à croupes » de BD TOPO) ; la Jardinerie a trois niveaux (la halle seule est mesurée).
- Les passants ont un point « commerce » devant chaque entrée, les anciens points mal placés sont retirés. Les poteaux (portique, auvents, abris solaires, pavillons) bloquent ; tondeuses et store du Drive se traversent. Aucune cache d'arme dans le secteur.
- Environ 1 400 triangles pour toute la zone ; aucun appel de dessin de plus. 766 tests.
- `build_stores.py` mesure aussi les toits à plusieurs niveaux (`fit`) et les abris solaires (`carports`).
- Limites : positions sur les murs à un mètre près ; pavillons vitrés d'après la photo (le LiDAR ne voit pas le verre) ; toit de la Jardinerie à un seul plan (partie nord-ouest 1 m trop haute) ; sept petites boîtes de parking (abris à chariots probables) non traitées.
- À essayer : `?at=-1851,2016&h=14` (devant le Bricomarché), `?at=-1792,1937&h=14` (devant l'Intermarché), `?at=-1858,2140&h=14` (devant le But), `?at=-1757,1897&h=14` (devant la Jardinerie), puis `?h=23` pour la nuit.

![Le But, avant](docs/captures/d144-but-avant.jpg)
![Après](docs/captures/d144-but-apres.jpg)
![Le Bricomarché, avant](docs/captures/d144-brico-avant.jpg)
![Après](docs/captures/d144-brico-apres.jpg)
![L'Intermarché, avant](docs/captures/d144-inter-avant.jpg)
![Après](docs/captures/d144-inter-apres.jpg)
![Le parking vu d'en haut, avant](docs/captures/d144-inter-abris-avant.jpg)
![Après : les abris solaires](docs/captures/d144-inter-abris-apres.jpg)
![La Jardinerie, avant](docs/captures/d144-jard-avant.jpg)
![Après](docs/captures/d144-jard-apres.jpg)
![Le Bricomarché la nuit](docs/captures/d144-brico-nuit-apres.jpg)
![Le But la nuit](docs/captures/d144-but-nuit-apres.jpg)
![L'Intermarché la nuit](docs/captures/d144-inter-nuit-apres.jpg)
![La Jardinerie la nuit](docs/captures/d144-jard-nuit-apres.jpg)

**La zone commerciale nord-ouest de Bellevue d'après photos : deux galeries marchandes, GiFi et Action (31 octobre 2026)** (D145)
- Les enseignes de tes photos ne sont pas où on les cherchait : deux galeries marchandes de part et d'autre d'un grand parking (x −2340 à −2160, y 2310 à 2545), GiFi et Action au sud-est.
- **Une aile entière manquait** : la galerie nord-est a, au nord-ouest, une aile de 50 × 34 m (Centrakor) que ni BD TOPO ni OpenStreetMap ne connaissent ; le LiDAR la voit, elle est ajoutée (nouvelle étape `build_extras.py`).
- Deux galeries : bardage bois miel entre des piles anthracite, une unité par enseigne (Intersport, Gémo, Schmidt, Optical Center, Générale d'Optique, Comme j'aime, Maxi Zoo, Stokomani, Maison de la Literie, Centrakor…) avec vitrine, porte et bandeau coloré allumé la nuit, **auvent vitré continu** sur poteaux fins verts (mesuré au LiDAR : dessus à 8,3 – 8,6 m ; la bande « industrielle » de 10 m qui le figurait en mur plein est retirée), deux aires de jeux (toboggan, trampoline, banc).
- GiFi : bardage gris, tour d'entrée orange à enseigne ; Action : bandeau bleu, entrée, vitrines dont une condamnée par une planche (état de 2023).
- Mesures au LiDAR : tous les toits sont plats (les « croupes » de BD TOPO sont fausses) à 5,6 – 6,7 m ; le mur d'entrée de la galerie sud-ouest passe du mur de bout à ses deux longs murs.
- Les poteaux des auvents, les tours de jeux et les poteaux d'entrée du GiFi bloquent (68 obstacles) ; un point « commerce » par entrée pour les passants (18) ; aucune cache d'arme dans le secteur.
- Environ 2 500 triangles pour toute la zone, aucun appel de dessin de plus. 776 tests. `build_monuments_nav.py` sait poser plusieurs points par bâtiment (`pois`).
- Limites : largeur et position des unités à ± 5 m (photos d'ensemble) ; Basic-Fit, Chaussea, Centrakor et deux unités sont des hypothèses ; poteaux sans jambes de force ; murs arrière en bardage miel ; Aubade et Norauto à suivre (D146).
- À essayer : `?at=-2213,2360&h=14` (devant la galerie sud-ouest), `?at=-2199,2455&h=14` (devant la galerie nord-est), `?at=-2114,2292&h=14` (devant GiFi), `?at=-2082,2309&h=14` (devant Action), puis `?h=23` pour la nuit.

![La galerie sud-ouest, comme ta photo 3, avant](captures/d145-galerie-so-photo3-avant.jpg)
![Après](captures/d145-galerie-so-photo3-apres.jpg)
![Vers le bout sud-est, comme ta photo 1, avant](captures/d145-galerie-so-photo1-avant.jpg)
![Après](captures/d145-galerie-so-photo1-apres.jpg)
![La galerie nord-est, comme ta photo 2, avant](captures/d145-galerie-ne-photo2-avant.jpg)
![Après](captures/d145-galerie-ne-photo2-apres.jpg)
![L'aire de jeux, comme ta photo 4, avant](captures/d145-jeux-photo4-avant.jpg)
![Après](captures/d145-jeux-photo4-apres.jpg)
![L'aile nord-ouest (Centrakor), absente avant, avant](captures/d145-aile-avant.jpg)
![Après](captures/d145-aile-apres.jpg)
![GiFi, comme ta photo 5, avant](captures/d145-gifi-avant.jpg)
![Après](captures/d145-gifi-apres.jpg)
![Action, comme ta photo 6, avant](captures/d145-action-avant.jpg)
![Après](captures/d145-action-apres.jpg)
![La galerie sud-ouest la nuit, avant](captures/d145-galerie-so-nuit-avant.jpg)
![Après](captures/d145-galerie-so-nuit-apres.jpg)
![La galerie nord-est la nuit, avant](captures/d145-galerie-ne-nuit-avant.jpg)
![Après](captures/d145-galerie-ne-nuit-apres.jpg)
![Vue du dessus, avant](captures/d145-haut-avant.jpg)
![Après](captures/d145-haut-apres.jpg)
![Vue d'ensemble, avant](captures/d145-zone-avant.jpg)
![Après](captures/d145-zone-apres.jpg)

**Espace Aubade, Comptoir des Fers, rotonde d'entrée et Norauto d'après photos (31 octobre 2026)** (D146)
- Espace Aubade n'était pas un seul toit : le LiDAR y mesure un hangar et un Comptoir des Fers à 6,8 m, une partie centrale à 5,5 m et une salle arrondie à 4,2 m (BD TOPO : un seul toit de 8,4 m). Le bâtiment est redécoupé en quatre volumes de même emprise, chacun à son niveau de toit.
- Hangar anthracite, mur clair « COMPTOIR DES FERS » (nord-est et côté route), rotonde d'entrée à poteaux bleus et bandeau blanc « ENTRÉE », mur blanc « Aubade », six baies vitrées sur l'arc de la salle arrondie.
- Norauto : toit penché de 3,2 % vers le nord-est (mesuré, écart de 3 cm), quatre portes d'atelier sous des bandeaux bleus (« Atelier » sur la deuxième), bloc d'entrée bleu en saillie et plus haut, enseigne « Norauto » allumée la nuit, panneau bleu, bande sombre au bord du toit.
- Un point « commerce » devant la rotonde et un devant l'entrée de Norauto ; les anciens points sont retirés ; aucun obstacle de plus, aucune cache d'arme dans le secteur.
- Environ 410 triangles de détails ; aucun appel de dessin de plus. 782 tests.
- Limites : limites entre les quatre volumes à 2 m près ; ni logo, ni flèches, ni rayonnages, ni enseigne verticale d'Aubade ; quatrième porte de Norauto lue sur la photo de l'enseigne ; LOD inchangé.
- À essayer : `?at=-1966,2172&h=14` (devant la rotonde), `?at=-1846,1971&h=14` (devant Norauto), puis `?h=23` pour la nuit.

![Aubade et Comptoir des Fers, depuis le parking (ta photo 1), avant](captures/d146-aubade-photo1-avant.jpg)
![Après](captures/d146-aubade-photo1-apres.jpg)
![Depuis la route (ta photo 2), avant](captures/d146-aubade-photo2-avant.jpg)
![Après](captures/d146-aubade-photo2-apres.jpg)
![La rotonde d'entrée, avant](captures/d146-rotonde-avant.jpg)
![Après](captures/d146-rotonde-apres.jpg)
![Norauto, comme ta photo 3, avant](captures/d146-norauto-photo3-avant.jpg)
![Après](captures/d146-norauto-photo3-apres.jpg)
![Norauto, de biais, avant](captures/d146-norauto-angle-avant.jpg)
![Après](captures/d146-norauto-angle-apres.jpg)
![La rotonde la nuit, avant](captures/d146-rotonde-nuit-avant.jpg)
![Après](captures/d146-rotonde-nuit-apres.jpg)
![Norauto la nuit, avant](captures/d146-norauto-nuit-avant.jpg)
![Après](captures/d146-norauto-nuit-apres.jpg)
![Vue du dessus, avant](captures/d146-aubade-haut-avant.jpg)
![Après](captures/d146-aubade-haut-apres.jpg)
![Vue d'ensemble, avant](captures/d146-aubade-ensemble-avant.jpg)
![Après](captures/d146-aubade-ensemble-apres.jpg)

**Bellevue : jambes de force des auvents et silhouettes lointaines (31 octobre 2026)** (D147)
- Les auvents vitrés des deux galeries ont leurs jambes de force (poteau vers le mur), comme sur tes photos aériennes.
- De loin, l'aile Centrakor apparaît et l'ancien gros volume d'Aubade est remplacé par ses quatre volumes.
- Environ 250 triangles de plus ; aucun obstacle de plus. 783 tests.
- Reste, faute de photos : unités des galeries à ± 5 m, murs de bout, détails d'Aubade, navigation des passants (`build_nav.py` complet non relancé).

![Les jambes de force](docs/captures/d147-jambes-photo3-apres.jpg)

**Le lycée Bonaparte, étape 1 : volumes et toits mesurés (31 octobre 2026)** (D148)
- Le lycée n'était qu'un seul toit à 21,3 m sur 36 sommets : le LiDAR y lit six ailes, quatre à 21 m et deux plus basses (18 m) ; le sol va de −3 à +1,7 m d'une cour à l'autre.
- Nouveau modèle `college` (murs sur le contour, fenêtres à leur niveau, un toit à deux pans par aile) pour l'ensemble et l'aile de la rue aux Raz, plans de toit mesurés pour trois annexes, silhouette lointaine par aile.
- 2 536 triangles ; la vue d'ensemble en perd 8 000. Aucun obstacle ni passant de plus ; aucune cache d'arme dans l'enceinte. 789 tests.
- Le bâtiment du 2c rue Saint-Saulge perd l'enseigne « LYCÉE BONAPARTE » (non confirmé). `?view=bonaparte` (l'ancien `?view=lycee` regardait ailleurs).
- Limites : fenêtres génériques, ni lucarnes, ni cheminées, ni inscription ; église, grille et cour d'honneur encore génériques (D149, D150) ; façades d'après photo : D151.
- À essayer : `?view=bonaparte&h=14`, `?cam=-62,-96,2,-105,-121,7&h=14` (devant la grille), puis `&h=23`.

![Comme ta photo 1, avant](docs/captures/d148-photo1-avant.jpg)
![Après](docs/captures/d148-photo1-apres.jpg)
![Vue du dessus, après](docs/captures/d148-haut-apres.jpg)

**Le lycée Bonaparte, étape 2 : la grille d'honneur (31 octobre 2026)** (D149)
- La grille de la place du Champ de Mars n'est plus un mur de pierre (qu'on pouvait escalader) : soubassement bas, barreaux de fer noir à fers de lance dorés, bandeau à rosaces, six piles, portail fermé à deux vantaux sous des volutes et un écusson doré bleu, blanc, rouge, urnes dorées.
- Derrière, sept arbres taillés en rideau (tronc nu, couronne cubique) remplacent les arbres génériques ; leurs troncs restent des obstacles.
- La grille est fermée et non escaladable (on voit et on tire à travers) ; un point « école » est posé pour les passants à 3 m devant le portail.
- 1 830 triangles ; 794 tests ; aucune cache d'arme à moins de 3 m.
- Limites : piles intermédiaires, volutes et largeur du portail lues sur une seule photo ; écusson en aplat ; pas de drapeaux ni de bassin (le LiDAR ne le voit pas) ; façades et église dans les lots suivants.
- À essayer : `?cam=-62,-100,1.7,-80,-104,3.2&h=14` (devant le portail), `?cam=-100,-110,1.7,-79,-104,3&h=14` (depuis la cour), puis `&h=23`.

![Comme ta photo 2, avant](docs/captures/d149-photo2-avant.jpg)
![Après](docs/captures/d149-photo2-apres.jpg)

**Le lycée Bonaparte, étape 3 : l'église Notre-Dame (31 octobre 2026)** (D150)
- L'église n'est plus le gabarit d'église (oculi violets, toit unique) : nef et transept de même faîtage (25,5 m, mesuré) en croix, bas-côtés en appentis côté façade, clocheton à dôme sur le faîtage (34 m au LiDAR).
- Façade d'après ta photo 1 : quatre pilastres, trois portes en plein cintre, étage de la nef à fronton, cadran, croix ; flancs à hautes baies en plein cintre.
- Son chevet (autre bâtiment BD TOPO, typé « école » à tort) est dessiné avec elle. Le point « lieu de culte » des passants passe du milieu de la nef à 3 m devant la porte.
- 932 triangles ; 798 tests ; aucun obstacle de plus, aucune cache d'arme à moins de 3 m.
- Limites : façade lue sur une photo de biais (volutes en simples rampes), flancs et chevet sans photo, clocheton simplifié ; pas d'enseigne.
- À essayer : `?cam=-52,-112,1.8,-66,-127,9&h=14` (devant la façade), `?view=bonaparte&h=14`, puis `&h=23`.

![Comme ta photo 1, avant](docs/captures/d150-photo1-avant.jpg)
![Après](docs/captures/d150-photo1-apres.jpg)
![La façade](docs/captures/d150-facade-apres.jpg)

**Le lycée Bonaparte, étape 4 : façades, lucarnes et avant-corps « LYCÉE » (31 octobre 2026)** (D151)
- Les murs ont leur soubassement et leur bandeau ; des lucarnes à fronton triangulaire (côté cours d'honneur et sud, côté place) et des chiens-assis (côté cour nord) tous les 3,2 m, lues au LiDAR et à l'orthophotographie.
- Au milieu de la face est de l'aile centrale : avant-corps à porte et baies en plein cintre, inscription « LYCÉE », fronton cintré à œil-de-bœuf, drapeaux tricolore et européen, dans l'axe de la grille.
- Les largeurs des ailes sont recalées sur les murs du contour (l'axe du faîtage n'est pas au milieu : jusqu'à 0,9 m d'écart) ; un pavillon d'angle à 21 m est ajouté à l'angle nord-est.
- 5 124 triangles pour tout le lycée (grille comprise) ; 802 tests ; aucun obstacle ni passant de plus.
- Limites : pas de cheminées (le LiDAR ne les distingue pas des bosses du toit) ; fenêtres toutes pareilles ; façades des rues Bulliot et aux Raz sans photo.
- À essayer : `?cam=-104.6,-114.4,2,-112.6,-118.6,7&h=14` (devant l'avant-corps), `?cam=-112,-52,38,-112,-95,12&h=14` (vue du nord), puis `&h=23`.

![L'avant-corps](docs/captures/d151-pavillon-apres.jpg)
![Du nord](docs/captures/d151-nord-apres.jpg)

**Le lycée Bonaparte, étape 5 : sols des cours, zinc des annexes (31 octobre 2026)** (D152)
- Les cours ont leur sol : gravier beige dans la cour d'honneur et la cour sud, enrobé sombre dans la cour nord (lus à l'orthophotographie) ; nouvelle étape `build_courts.py`.
- Les annexes `…490`, `…491` et `…507` ont un toit de zinc gris ; la nuit, toutes les baies de l'avant-corps « LYCÉE » sont allumées.
- 805 tests ; aucun obstacle ni passant de plus ; la vue d'ensemble perd 1 700 triangles.
- Limites : sols en aplat (ni marquages, ni bandes pavées, ni pelouses) ; le bassin de la cour d'honneur n'est pas dessiné (invisible au LiDAR, aucune photo) ; pas de lampadaires ni de lanterne ; façades des rues Bulliot et aux Raz sans photo.
- À essayer : `?cam=-125,-175,22,-140,-135,3&h=14` (cour sud et annexes), `?cam=-115,-125,150,-115,-124,0&h=14` (de dessus).

![Les cours vues du dessus](docs/captures/d152-haut-apres.jpg)
![La cour sud](docs/captures/d152-sud-apres.jpg)

**Centre-ville, lot 1 : la chaussée de la place du Champ de Mars (31 octobre 2026)** (D153)
- La route de la place du Champ de Mars (quatre tronçons, 5,5 m) n'avait pas de chaussée : D94 la prenait pour une allée de parking, d'où une nappe grise parsemée de traits de places. Elle a maintenant sa chaussée, son axe discontinu et ses passages piétons ; 34 traits de stationnement parasites sont retirés. Étape `build_streetscape.py` (nouvelle) ; une seule tuile change (26_35).
- `build_nav.py --only s6_8` existe (une seule super-tuile, graphe routier gardé, 0 portail sans jumeau) mais son résultat n'est **pas** gardé : avec l'OpenStreetMap d'aujourd'hui, il fait dépasser leurs seuils à deux tests de poursuite (`police-soak`), même sans mes sols ; la navigation reste celle de `main` (les passants peuvent encore flâner sur la route de la place).
- +1 524 triangles, aucun appel de dessin de plus ; 6 tests de plus ; aucune file de voiture ne bouge ; 811 tests. L'avenue Charles-de-Gaulle mesure 7,2 m entre caniveaux (6,5 m dans le jeu) : inchangée.
- Limites : la route est plus large sur l'orthophotographie (≈ 10 – 12 m dans la courbe) ; ni zébras, ni plateau clair, ni bordures ; épis de la place est, rue du Champ de Mars et trottoirs en enrobé de l'avenue reportés (D154) ; largeur de l'avenue dans la navigation non décidée.
- À essayer : `?cam=-9,7,1.7,30,-35,1.5&h=14` (comme ta photo 1), `?cam=63,-53,1.7,10,40,6&h=14` (photo 2), `?cam=25,-15,95,25,-14,0&h=14` (de dessus).

![Comme ta photo 1, avant](docs/captures/d153-photo1-avant.jpg)
![Après](docs/captures/d153-photo1-apres.jpg)
![De dessus, avant](docs/captures/d153-place-haut-avant.jpg)
![Après](docs/captures/d153-place-haut-apres.jpg)

**Centre-ville, lot 2 : les rangées du grand parking du Champ de Mars (31 octobre 2026)** (D154)
- Le grand parking a ses vraies rangées : cinq rangées lues à l'orthophotographie redressée (O1, O2, O3 à l'ouest de l'allée piétonne, E1, E2 à l'est ; 94 places tracées, pas de 2,5 m ajusté sur les pics de lignes blanches), l'allée piétonne centrale en dallage clair, et les anciens traits (et les carrés blancs de « passages piétons » tombés sur les allées) retirés. Les voitures garées se posent sur ces places sans changer `vehicles.ts`.
- L'asphalte des places ne recouvre plus le dallage ni les trottoirs (taches beiges qui changeaient avec la triangulation).
- Navigation de `main` gardée comme demandé (aucun `build_nav.py`). 815 tests (4 de plus).
- Limites : pas fait : parking est (épis dont les lignes sont cachées par les voitures), parkings devant la mairie, massifs, zébras, flèches, colonne de places de la bordure ouest, rangée sud ; pas de bordure ; 83 places retrouvées sur 94 (la limite des tuiles coupe des traits).
- À essayer : `?cam=-55,-55,115,-55,-54,0&h=14` (de dessus), `?cam=-92,-72,1.7,-45,-45,1.5&h=14` (depuis l'angle ouest), `?cam=-75,-62,2.4,-35,-40,1&h=14`.

![Le parking de dessus, avant](docs/captures/d154-parking-haut-avant.jpg)
![Après](docs/captures/d154-parking-haut-apres.jpg)
![De biais, avant](docs/captures/d154-parking-biais-avant.jpg)
![Après](docs/captures/d154-parking-biais-apres.jpg)

**Centre-ville, lot 3 : les tilleuls en rideau et le kiosque à musique (1er novembre 2026)** (D155)
- Les six blocs de tilleuls taillés de la promenade (rue Demetz) sont dessinés en rideaux : couronne à dessus chanfreiné de 6,5 à 6,8 m (LiDAR) sur deux files de troncs nus, à la place des 29 arbres ronds génériques ; leurs troncs (une soixantaine) restent des obstacles.
- Le kiosque à musique n'est plus une maison de trois niveaux : octogone de fonte sur socle de pierre à marches, huit colonnes, garde-corps, lambrequins, toit à huit pans et épi, d'après la photo 8 ; maison masquée, silhouette lointaine octogonale.
- Nouvelle étape `build_square.py` (rien d'autre que `kinds` et `lod` ne change) ; +984 triangles, aucun appel de dessin de plus ; 7 tests de plus ; navigation de `main` gardée (aucune file de passants à moins de 55 cm d'un tronc).
- Limites : monument aux morts non refait (pas de photo de près ; fait en D227) ; rideau de la rue de Lattre non traité ; hauteur des troncs (3 m), pas (4 m) et détail du kiosque lus sur photo à un mètre près ; on ne monte pas sur le kiosque.
- À essayer : `?cam=-6,-88,1.7,-19,-72,4&h=14` (comme ta photo 8), `?cam=-36,-62,2.5,-19,-72,4&h=14`, `?cam=-10,-50,95,-10,-70,0&h=14` (de dessus), puis `&h=23`.

![Comme ta photo 8, avant](docs/captures/d155-kiosque-photo8-avant.jpg)
![Après](docs/captures/d155-kiosque-photo8-apres.jpg)
![Les rideaux de dessus, avant](docs/captures/d155-tilleuls-haut-avant.jpg)
![Après](docs/captures/d155-tilleuls-haut-apres.jpg)

**Centre-ville, lots 4 à 6 : rues piétonnes, cafés, boutiques (1er novembre 2026)** (D156, D157, D158)
- Les rues piétonnes ont leur sol d'une façade à l'autre, dans leur matière : pavés de granit gris clair (rue aux Cordiers, avec son caniveau central), pavés de béton gris (rue Saint-Saulge), béton clair (rues Demetz, de Lattre). Plus aucune clôture de parcelle à moins de 300 m de la mairie (304 tronçons, 2 427 m retirés, dont les 177 m de la rue aux Cordiers ; la grille du lycée est gardée). Potelets marron à tête blanche.
- L'Augusto, Havas Voyages et Le Central ont leur vitrine sur la place, avec leur terrasse (estrade et tonneaux plantés, panneaux gris) ; Le Commerce reçoit ses stores et ses parasols.
- Trois boutiques de la rue aux Cordiers d'après tes photos : Carrefour City (pierre claire, cadres noirs, lettres vertes), La Promesse de l'Aube (devanture rouge), Territoire d'Homme (cadre blanc) ; nouvelles options du gabarit de devanture (cadres, vitres claires, vitrines vides, lettres sans panneau).
- Triangles : D156 en retire 1 600 à 3 500 (les clôtures), D157 et D158 ensemble en ajoutent 1 820 ; aucun appel de dessin de plus ; 12 tests de plus ; navigation de `main` gardée (les points « commerce » ne sont pas déplacés).
- Limites : seuils de maisons, totems et bornes, Optic 2000 et les autres devantures, terrasse d'angle du Commerce non faits ; sol des parties nord supposé.
- À essayer : `?cam=-6,-207,1.7,25,-158,3&h=14` (comme ta photo 6), `?cam=50,-100,1.7,60,-108,2.5&h=14` (Carrefour City), `?cam=-62,-33,1.7,-100,-62,3&h=14` (Le Central), `?cam=-44,-26,1.7,-48,-8,3&h=14` (L'Augusto), puis `&h=23`.

![Rue aux Cordiers, avant](docs/captures/d156-cordiers-photo6-avant.jpg)
![Après](docs/captures/d156-cordiers-photo6-apres.jpg)
![Carrefour City, avant](docs/captures/d158-boutiques-carrefour-avant.jpg)
![Après](docs/captures/d158-boutiques-carrefour-apres.jpg)
![Le Central, avant](docs/captures/d157-cafes-photo14-avant.jpg)
![Après](docs/captures/d157-cafes-photo14-apres.jpg)

**Les croix de pharmacie, le ramassage automatique et la façade de Bonaparte (1er novembre 2026)** (D159)
- Devant chacune des cinq pharmacies d'Autun (Bonaparte, l'Arbalète, la Gare, la Croix Blanche, Saint-Pan, ajoutée à la carte), une croix verte tourne et brille : **la ramasser remet la santé à 100 %**. Elle revient après 2 minutes ; à santé pleine, elle reste là. La minimap les montre en croix verte.
- **Tous les objets au sol (armes, balles, croix) se ramassent en marchant dessus** : plus de bouton « Ramasser ».
- Les croix de pharmacie des façades sont des drapeaux perpendiculaires au mur, à la taille de la photo (0,85 m), en vert sombre et vif comme l'enseigne à diodes.
- La façade de la Grande Pharmacie Bonaparte est refaite d'après tes deux photos : enduit ocre, La Poste à gauche, baies d'aluminium aux bandeaux « MATÉRIEL MÉDICAL » et « ORTHOPÉDIE », lettres blanches dont PHARMACIE en vert, projecteurs, croix en drapeau, étage crème à balcons ; allumée la nuit.
- Limites : les croix de Gare, Arbalète et Croix Blanche ne s'allument pas la nuit ; la moitié gauche de la façade est lue sur une photo de biais.
- À essayer : `?hurt=40&at=54,-32.7&yaw=1.5708&h=14` (devant Bonaparte, blessé : avance sur la croix), `?cam=44,-31,1.6,65,-32.7,2.4&h=14` (la façade de face), puis `&h=22` ; `?hurt=40&at=91.8,-62` (l'Arbalète).

![La façade, avant](docs/captures/d159-bonaparte-facade-avant.jpg)
![Après](docs/captures/d159-bonaparte-facade-apres.jpg)
![La croix à ramasser](docs/captures/d159-croix-ramassable.jpg)

**Mobilier cassable, voitures plus solides, saut hors d'une voiture en marche (1er novembre 2026)** (D160)
- **Lampadaires, feux, poubelles, boîtes aux lettres, potelets et bornes à eau s'arrachent** : la voiture (ou tout véhicule de plus de 500 kg) que tu conduis, si elle les heurte assez vite, les casse au lieu de s'arrêter net. À 50 km/h contre un lampadaire : elle garde environ 84 % de sa vitesse et prend moitié moins de dégâts qu'un mur. Le poteau bascule, reste couché 20 s, puis disparaît ; il revient quand la zone est rechargée. Vélos, trottinettes et motos butent toujours dessus ; bancs, fontaines et arbres restent solides.
- **Les voitures tiennent mieux** : dégâts réduits de 15 % et un choc coûte au plus 75 points : une voiture neuve ne prend plus jamais feu d'un seul choc (au pire fumée noire). Mur de face : 50 km/h → 29 points, 70 km/h → 55, 90 km/h et plus → 75 (fumée noire).
- **On peut quitter une voiture en marche** : jusqu'à 8 km/h, descente normale tout de suite ; au-delà, on saute par la portière, on tombe et on perd de la santé (17 points à 50 km/h, 33 à 90, jamais mortel). La voiture finit sa course toute seule.
- Les feux tricolores n'étaient pas des obstacles : ils le deviennent **pour les voitures que tu conduis seulement** (la circulation et les passants les traversent, sinon elle se bloquait).
- Seul ton véhicule arrache : la circulation et la police les trouvent solides comme avant. Jusqu'à 2 appels de dessin de plus par tuile qui a du mobilier cassable ; 861 tests (18 de plus).
- Limites : chute du poteau et saut hors de la voiture non vérifiés à l'image ; un feu arraché reste obéi par la circulation ; pas de son propre au poteau arraché.
- À essayer : `?ride=citadine` puis foncer dans un lampadaire (≥ 25 km/h) ; foncer dans un mur à 90 km/h (fumée noire, pas de feu) ; appuyer sur E (Descendre) à 40 km/h.

**L'Hexagone, lot 0 : relevés (1er novembre 2026)** (D164)
- Rien ne change dans le jeu : mesures sur le LiDAR et l'orthophotographie, notées dans `docs/plans/hexagone.md` §8.
- Le toit de l'Hexagone est une **pyramide à 12 pans, pente 0,205**, 12,8 m de haut ; le jeu la dessine avec une pente de 0,70 et 3,6 m trop bas (d'où l'amas bleu nuit hérissé).
- La façade principale (portes vitrées, bandeaux) est à l'**ouest**, normale 275°, à 30 m du sommet ; la face nord-est a un étage en bardage sombre, 1,1 m plus haut que le reste.
- Le parking : sept blocs de places, traits à 143°, pas 2,5 m. Prochain lot : le volume et le toit (lot 1).

**L'Hexagone, lot 1 : volumes et toit (1er novembre 2026)** (D165)
- Le bâtiment a sa vraie forme : pyramide à 12 pans de 12,8 m (au lieu d'un amas hérissé de 9 m), tambour, six terrasses étagées autour, annexe sombre à l'est. Le contour est celui du bâtiment d'origine (collisions et navigation inchangées).
- Les murs sont encore unis : la façade (bandeaux, portes vitrées, enseigne) vient au lot 2.
- 880 tests (9 de plus). À regarder : une vue du parvis (`?view=custom&cam=335,176,8,385,186,5`) et une vue aérienne (`cam=380,110,60,385,186,0`).

**L'Hexagone, lot 2 : façades (1er novembre 2026)** (D166)
- La façade ouest a ses portes vitrées, ses bandeaux, son auvent d'entrée et l'enseigne « HEXAGONE » ; la face nord-est a son étage en bardage sombre sur poteaux (d'après tes photos).
- Les autres côtés restent des murs unis. On s'arrête encore 1 à 3 m avant les vitres (collisions inchangées).
- 885 tests (5 de plus). À regarder : `?view=custom&cam=322,172,2.5,355,186,-0.5` (façade) et `cam=398,225,2.5,384,208,0` (nord-est).

**L'Hexagone, lot 3 : le parvis (1er novembre 2026)** (D167)
- Le parvis a son dallage : un grand octogone de brique rose, des hexagones et bandes gris ardoise, un fond clair. Les murets de 2 m qui barraient la place sont partis (c'étaient des clôtures de parcelle générées).
- Pas encore : la sphère, les bacs et topiaires, les drapeaux, la colonne Morris, le lampadaire (lot 4), ni la moitié ouest du parvis (dallage clair à zigzags).
- 890 tests (5 de plus). À regarder : `?view=custom&cam=322,172,2.5,355,186,-0.5` et `cam=345,200,14,335,170,-2`.

**L'Hexagone, lot 4 : le mobilier du parvis (1er novembre 2026)** (D168)
- Le parvis a sa sphère rayée, sa colonne Morris, ses trois mâts à drapeaux (France, Europe, un autre), son lampadaire à tête triangulaire, deux bacs de topiaires en spirale et trois arceaux à vélos ; on ne traverse ni la sphère, ni la colonne, ni les bacs.
- Positions de la sphère et du lampadaire lues sur l'orthophotographie ; le reste estimé (± 3 m). Pas encore cassable, ni corbeille, ni bancs.
- 894 tests (4 de plus). À regarder : `?view=custom&cam=334,166,3.2,345,182,1.5` et `cam=330,185,6,342,176,1`.

**L'Hexagone, lot 5 : le parking (1er novembre 2026)** (D169)
- Le parking a ses vraies rangées : six rangées lues à l'orthophotographie redressée, 110 places en traits propres au pas de 2,5 m ; les 236 anciens traits au hasard sont partis. Les voitures garées se posent sur ces places.
- Pas fait : les hachures aux bouts de rangées, les flèches et le passage piétons ; places cachées par les voitures ou l'ombre extrapolées.
- 898 tests (4 de plus). À regarder : `?view=custom&cam=340,230,45,335,245,0`.

**L'Hexagone, lot 6 : deux barres à toit-terrasse (1er novembre 2026)** (D170)
- Les deux grandes barres voisines (au nord-ouest et à l'est du parking) n'ont plus de toit à croupes : toits plats mesurés au LiDAR avec leurs édicules ; celle de l'est a deux niveaux (redan de 1,15 m).
- Trois petits bâtiments du voisinage ont encore un toit trop haut (hauteur BD TOPO prise pour l'égout) : à traiter pour toute la ville, pas ici.
- 903 tests (5 de plus). À regarder : `?view=custom&cam=392,270,38,408,270,6` et `cam=345,215,35,365,250,9`.

**Collège du Vallon, lot 0 : relevés (1er novembre 2026)** (D171)
- Rien n'a changé dans le jeu : relevés LiDAR et orthophotographie du collège (`tools/data/survey_college.py`), résultats au §9 de `docs/plans/college-vallon.md`.
- Le bâtiment principal est fait d'une barre de 4 niveaux (13,6 m), de blocs à 2 niveaux (7,7 m) et d'un préau (3,8 m) ; le gymnase a un toit presque plat (faîtage 5,3 m, le jeu le fait à 9 m) ; le parking compte à peu près 42 places ; les plateaux sont en enrobé gris, sans grillage.
- À confirmer de ta part : le cap de la photo de la cour (je lis ouest-sud-ouest, pas est-sud-est) et ce que « grille fermée » veut dire (fermée en dehors des heures de classe, par défaut).
- Réponses du 1er novembre : la photo de la cour est vise bien l'ouest-sud-ouest ; la grille sera fermée en dehors des heures de classe.

**Collège du Vallon, lot 1 : volumes et toits (1er novembre 2026)** (D172)
- Le bâtiment principal n'est plus une boîte : six ailes à toit plat (barre de quatre niveaux, blocs de deux niveaux), le préau a ses quatre voûtes, le gymnase son toit à deux pentes (plus bas de 3,7 m qu'avant). Murs encore unis : les façades sont le lot 2.
- Le petit bâtiment gris au nord-est (photo de l'avenue) est ramené à 4,3 m. 917 tests (14 de plus).
- À regarder : `?view=custom&cam=640,1160,25,625,1100,0` et `cam=598,1108,3,630,1108,5` (cour ouest).

**Collège du Vallon, lot 2 : façades (1er novembre 2026)** (D173)
- Le collège a ses façades : mur-rideau à panneaux bleu-vert et double porte à l'entrée (côté ouest), barre de quatre étages à bandes de fenêtres avec sa bande orangée, bardage bleu-gris du noyau, escalier extérieur en béton, préau ouvert sur poteaux bleu-vert.
- Pas encore : marches, bacs, rochers et sol de la cour (lot 4), grille (lot 3). On ne peut pas encore marcher sous le préau. 926 tests (9 de plus).
- À regarder : `?view=custom&cam=596,1112,3.5,630,1106,5` (entrée) et `cam=668,1122,4,646,1114,4` (cour est).

**Collège du Vallon, lot 3 : l'entrée (1er novembre 2026)** (D174)
- Le collège a une vraie entrée : le mur qui barrait le bout du pont est coupé, il y a une grille à barreaux noirs, un portillon, un pilier à interphone, le panneau « Collège le Vallon » et deux lampadaires à tête en disque. Le pont est plus large (6 m).
- La grille est ouverte de 7 h 30 à 18 h et fermée le reste du temps : fermée, elle arrête le joueur. L'enceinte est ramenée à 1,8 m.
- Pas encore : le panneau « P » et le marquage de la chaussée (lot 6), les marches, bacs et rochers de la cour (lot 4). 938 tests (12 de plus).
- À regarder : `?at=538,1080&yaw=1.152&h=22` (fermée) et `h=12` (ouverte).

**Collège du Vallon, lot 4 : la cour et les abords (1er novembre 2026)** (D175)
- Les cours du collège ont leur enrobé gris (elles étaient couleur de sable) et l'entrée de la façade ouest ses abords : marches de gravier, trois bacs roses, rochers, haie taillée et bouleau pleureur, comme sur la photo de la cour.
- La clôture noire de l'avenue reste (rien ne prouve qu'elle n'existe pas). 947 tests (9 de plus).
- À regarder : `?view=custom&cam=596,1112,3.5,630,1106,5`.

**Collège du Vallon, lot 5 : les terrains de sport (1er novembre 2026)** (D176)
- Les trois plateaux sont en enrobé gris sombre (ils étaient rouge et bleu) et ont leurs cinq paniers de basket (panneau blanc, anneau orange), sans grillage comme sur l'orthophotographie.
- 952 tests (5 de plus). À regarder : `?view=custom&cam=600,1047,6,625,1015,3`.

**Collège du Vallon, lot 6 : le parking et le camion pizza (1er novembre 2026)** (D177)
- Le parking a ses vraies rangées de places (33 places en quatre blocs), ses flèches de sens, trois lampadaires et son panneau « P ». Le camion pizza est maintenant garé sur une vraie place de la rangée nord, au repère que tu avais donné, le dos à l'avenue ; la place voisine à sa gauche reste libre.
- Pas encore : le texte « Rue de l'Acaron » peint sur la chaussée. 960 tests (8 de plus).
- À regarder : `?at=504,1094&yaw=5.76&h=18` (le camion à 18 h).

**Boutiques d'après photos : rue Mazagran et alentours (1er novembre 2026)** (D178)
- Cinq boutiques refaites d'après tes huit captures : Maison Benzaabar (terrasse sur estrade de bois, barrière verte, parasols blancs), Guinness Irish Pub (store noir à fanions, bacs plantés devant), restaurant Les Remparts (store gris foncé lettré, terrasse), Point Plus « Le Marigny » (bandeau noir, losange « PRESSE ») et Festival des Pains (devanture rouge sombre, ouverte comme avant).
- Le pub est retiré du bâtiment voisin où OpenStreetMap le liait à tort, et deux murs qui cachaient sa façade disparaissent.
- Pas encore : perron et panneau « À VENDRE » de Festival, affiches de la vitrine de Point Plus, boutique grise vide à gauche du pub ; volets de l'étage de couleur de palette (pas ceux des photos). 966 tests (6 de plus).
- À regarder : `?view=custom&cam=218.7,408.1,2,225.7,424.3,2&h=14` (rue Mazagran), `cam=189.6,381.7,2,183.6,388.4,2.2&h=22` (le pub la nuit), `cam=258.5,432.8,2.2,253.5,441.5,2` (Point Plus), `cam=562.1,852.4,2.4,568.7,860,2.2` (Festival).

**Boutiques d'angle (1er novembre 2026)** (D179)
- Une boutique peut maintenant avoir sa devanture sur les deux murs du coin. Les Remparts a sa fenêtre à petits carreaux et son bac fleuri sur le boulevard Laureau ; Point Plus est corrigé : sa façade principale est sur le boulevard Laureau (porte et losange « PRESSE » au coin), avec un retour sur le boulevard Mazagran.
- 23 commerces sur 240 sont près d'un coin ; les 21 autres n'ont toujours qu'une devanture générique d'un seul côté (à décider).
- Pas encore : colombage de l'étage des Remparts. 967 tests (1 de plus).
- À regarder : `?view=custom&cam=248.5,425.5,2.3,237.5,433.5,2&h=14` (le coin des Remparts) et `cam=237,437.2,2.2,244.6,441.1,2` (Point Plus).

**Boutiques d'angle : les autres commerces, et Le Commerce (1er novembre 2026)** (D180)
- Onze commerces d'angle ont maintenant leur vitrine (nom, enseigne, store) aussi sur le mur voisin : Pulsat, Le Pacha, Dupallut, Merinis, La Trattoria, Bouygues Telecom, Passionail's, Flammenkeuche, l'Ibis, Le Fairway. Les autres cas (murs de cour, murs trop courts, vitrines trop proches) restent d'un seul côté.
- La brasserie Le Commerce a sa façade sur la place d'après ta photo : store bordeaux « BRASSERIE LE COMMERCE BAR », deux baies sur panneaux bruns, porte vitrée.
- Pas encore : véranda et terrasse de la place, balcon de l'étage qui n'existe pas sur la photo. 971 tests (4 de plus).
- À regarder : `?view=custom&cam=-15.7,2.2,2.2,-21.5,8.4,2&h=14` (Le Commerce), `cam=-8,6,2.4,-21,12,2.4`.

**Sept boutiques d'après photos : rue Guérin, rue de Lattre de Tassigny, Optic 2000 (1er novembre 2026)** (D181, D182)
- Refaits d'après tes photos : Restaurant Saigon (12 rue Guérin), le tabac cadeaux (1 rue Guérin), Les Gourmandises d'Aurélien (15 rue Guérin, grand store rouge), le Crédit Agricole (8 rue de Lattre), la Cordonnerie Multiservices (11) et Le Faro (18, avec sa terrasse sur la place pavée).
- Optic 2000 a sa façade courbe : une devanture par petit mur du coin arrondi, avec un bandeau noir continu.
- Pas encore : arcs du Crédit Agricole, perron de la cordonnerie, vitrines vides (pas de mannequins ni de lunettes) ; couleurs des volets de la palette. 976 tests (5 de plus).
- À regarder : `?view=custom&cam=70,-54,2.4,55,-63,2&h=14` (Optic 2000), `cam=59.1,7.3,2.2,68.6,6.3,2` (Le Faro), `cam=122.8,240.5,2.2,118.9,250,2` (la pâtisserie).

**Huit boutiques d'après photos : rue Jeannin, avenue de Gaulle, rue Guérin (1er novembre 2026)** (D183)
- Refaits d'après tes six captures : Le Châteaubriant (store vert, terrasse sur gazon) et la boulangerie Maison Benzaabar de la rue Jeannin (bandeau mauve, grand store blanc, terrasse à barrière verte) ; Le Cyrano (store bordeaux) et l'agence Premier Immobilier ; Surplus Eduen (porte cochère, banderoles) et la façade de BNP Paribas ; Jardin d'Intérieur et « Aux trésors des dines » sur la rue Guérin.
- Les doublons d'OpenStreetMap (Cyrano au 13, Jardin d'Intérieur au 1 rue Jeannin) sont retirés ; la porte cochère grise est au restaurant, comme tu l'as choisi.
- Pas encore : arcs du restaurant et du Surplus, portail blanc voisin du restaurant, mannequins des vitrines ; BNP dessinée sur ses 7 premiers mètres seulement (18 m en tout) ; volets de la palette. 985 tests (9 de plus).
- À regarder : `?view=custom&cam=-30,93,2.2,-38,100,2.4&h=14` (restaurant et boulangerie), `cam=-41,59.5,2.2,-50.5,59.3,2.4` (Cyrano), `cam=-25.5,36.4,2.2,-33,33.5,2.8` (Surplus et BNP), `cam=91.2,177,2.2,86,185,2.4` (rue Guérin).

**Sept boutiques d'après photos : avenue de Gaulle, hôtel du Commerce, rues des Ormes et de l'Arquebuse (1er novembre 2026)** (D184)
- Refaits d'après tes neuf captures : Kebab Autun (17b av. de Gaulle, bandeau bleu et lettres dorées), Au Royaume des Fleurs (boutique d'angle : nom et porte sur l'avenue, grande vitrine à store sur le carrefour), Emmaüs en ville, le Tabac Presse de la Gare (à droite de City Kebab, qui est gardé), l'hôtel du Commerce avec son restaurant Le Côté à Côté (façade, terrasse, auvent, et retour orange rue de la Grille), la boucherie & épicerie HN (rue des Ormes) et Morvan Pêche (rue de l'Arquebuse).
- Doublons d'OpenStreetMap retirés (tabac sur le 22 av. de la République) ; La Poste gardée dans la bande de la rue des Ormes. Le restaurant de l'hôtel est bien au 20 avenue de la République, pas rue de la Grille.
- Pas encore : les étages d'Emmaüs et de Morvan Pêche (la hauteur de BD TOPO, 7,7 m, est plus basse que la photo : mur plein au-dessus de la devanture), l'hôtel avec deux rangées de fenêtres sur trois, les arcs, l'auvent courbe, l'onglerie et l'auto-école voisines du Kebab. 993 tests (17 de plus que D182).
- À regarder : `?view=custom&cam=-124,176,2.2,-136.5,185,2.4&h=14` (Fleurs), `cam=-432,466,2.2,-420,458.5,2.6` (l'hôtel), `cam=-366.5,476.8,2.2,-367.9,468.9,2.4` (le tabac), `cam=1102.5,1399.6,2.2,1096.6,1410,2.2` (la boucherie), `cam=205.5,-26,2.2,200.7,-18.4,2.4` (Morvan Pêche).

**Hôtel Saint-Louis, La Trattoria, Le Lutrin, Chez Daddy et la fresque (1er novembre 2026)** (D185)
- Refaits d'après tes sept captures : la façade de l'hôtel Saint-Louis et de la Poste (rue de l'Arbalète, sans commerce, lettres dorées, porte à lanternes), La Trattoria (4 rue des Bancs, devanture verte, canisses, balcon), Le Lutrin (rez-de-chaussée de pierre sur l'angle de la place du Terreau, étages crème), Chez Daddy (entrée de l'immeuble, café sous son store jaune) et le mur est à la fresque d'Autun (vitrines peintes, porte verte, balcon, texte).
- Doublon d'OpenStreetMap retiré (Trattoria au 2 rue des Bancs, qui perd aussi sa vitrine générique). Nouveaux outils du script : `noShop` (façade sans commerce) et `dwelling`.
- Pas encore : colombages et encorbellement du Lutrin, personnages et fausses fenêtres de la fresque (les fenêtres de la fiche en tiennent lieu), colombages peints de l'hôtel, citrons de la Trattoria. 999 tests (6 de plus que D184).
- À regarder : `?view=custom&cam=117.1,-63.8,2.8,112.5,-77,5.5&h=14` (l'hôtel), `cam=34.2,-461.9,2.2,27.8,-464.6,2.2` (Trattoria), `cam=52,-538,3,64,-546,3` (Lutrin), `cam=156.8,-60.6,4.5,150.9,-50.2,2.8` (Chez Daddy), `cam=168.6,-36.3,4,153.7,-42.2,8` (la fresque).

**Images collées sur les murs : la vraie fresque, le Lutrin à colombages, l'hôtel (2 novembre 2026)** (D186)
- Nouvelle fonction : une image peut être collée sur un mur (avec une silhouette transparente), et le mur perd alors les fenêtres de la fiche. La fresque d'Autun est maintenant ta photo recadrée, du sol au faîte du mur est de Chez Daddy.
- Le Lutrin a deux façades à colombages sur toute sa hauteur (quatre niveaux) : poutres rouges, croix de Saint-André, fenêtres à petit bois, le long pan sur la place et le pignon sur la rue.
- Les lettres de l'hôtel Saint-Louis font 0,85 m, brun foncé sur un bandeau crème.
- Pas encore : l'encorbellement et le toit à pans du Lutrin, le relief de la fresque, l'éclairage de nuit des images. 1003 tests (4 de plus).
- À regarder : `?view=custom&cam=168.6,-36.3,4,153.7,-42.2,8&h=14` (la fresque), `cam=52,-538,3,64,-546,3` (le Lutrin), `cam=117.1,-63.8,2.8,112.5,-77,5.5` (l'hôtel).

**Passage Balthus, lot 1 : le couloir s'ouvre (2 novembre 2026)** (D187, plan `docs/plans/passage-balthus.md`)
- Le passage couvert entre la rue Demetz et la rue aux Cordiers se traverse à pied d'un bout à l'autre : les quatre immeubles qui le bouchaient sont découpés d'une bande de 5 m, le sol est plat (3,98 m), on monte une volée de 15 marches vers la rue aux Cordiers (+2,44 m), et le bâtiment passe au-dessus de chaque entrée (pavillon rue Demetz, porche rue aux Cordiers).
- Corrigé au passage : les toits du 12 et du 12 bis, 2,5 m trop hauts sur l'axe d'après BD TOPO, sont aplatis au niveau mesuré au LiDAR ; le relief interpolé sous les bâtiments, qui bombait le sol, est aplani.
- Pas encore : le décor (consoles bleu et or, vitrines, verrière, frise, statue du chien), les arcs et la façade à fronton des deux entrées, les passants. Aujourd'hui : un couloir nu, ouvert au ciel, des linteaux unis. 1009 tests (6 de plus).
- À regarder : `?view=custom&cam=-22,-122,9.5,6,-164,4&h=13` (la galerie), `cam=-30.3,-108.2,5.2,-22.5,-119.9,5.2` (entrée de la rue Demetz), `cam=14.7,-175.5,9.2,5.3,-161.4,9.6` (rue aux Cordiers) ; ou `?at=-25.3,-115.7` (départ à l'entrée de la rue Demetz) et marcher vers le sud-est.

**Passage Balthus, lot 2 : le décor de la galerie (2 novembre 2026)** (D188)
- La galerie a ses 13 travées de chaque côté : vitrines à cadres blancs, pilastres à consoles bleu et or, globes (allumés la nuit), frise blanche, colonnes à chapiteaux dorés, corniche dorée, sol à carreaux, et la charpente de la verrière dans le ciel (les fermes, sans le verre).
- Pas encore : le verre (sans ombre, à décider), la façade et l'arc des deux entrées, la statue du chien, les passants. 1012 tests (3 de plus).
- À regarder : `?view=custom&cam=-22,-122,7.2,6,-164,6&h=13` (de jour), même caméra avec `&style=nuit` (de nuit).

**Passage Balthus, lot 3 : les entrées et le chien (2 novembre 2026)** (D189)
- Les deux bouts du passage ont leur arc en pierre ; rue aux Cordiers, plaque bleue « PASSAGE BALTHUS » entre deux devantures rouges de La Promesse de l'Aube (l'extension remplace l'ancien magasin de chaussures et La Manufacture) ; le chien de bronze trône dans la galerie, sur son socle à plaque.
- Pas encore : les grilles ouvertes de 7 h à 20 h, les passants dans le passage (lot 4), le verre, le fronton de la rue Demetz. 1014 tests (2 de plus).
- À regarder : `?view=custom&cam=18.6,-178.2,2.6,3,-160,5.2&h=13` (rue aux Cordiers), `cam=-31,-108,2.4,-22,-120,4.5&h=13` (rue Demetz).

**Passage Balthus, lot 4 : les grilles et les passants (2 novembre 2026)** (D190)
- Les grilles du passage sont ouvertes de 7 h à 20 h, fermées la nuit (barreaux de fer à pointes aux deux entrées, on ne peut plus passer) ; elles attendent que tu sois sorti du couloir pour se fermer.
- Les passants traversent le passage (galerie, escalier, porte cochère), de la rue Demetz à la rue aux Cordiers.
- Le plan du passage Balthus est complet. Pas encore : le verre de la verrière, les passants qui entrent dans les boutiques, la grille et l'imposte dessinées plus finement, le fronton de la rue Demetz.
- Trois essais d'endurance (circulation, combat, poursuite) ont dû être ajustés : le graphe piéton a changé et ils sont chaotiques ; voir D190. 1019 tests (5 de plus).
- À regarder : `?at=-30.5,-108&yaw=2.55&h=23` (la grille la nuit), `&h=12` (de jour, avec les passants).

**Passage Balthus : le verre de la verrière (2 novembre 2026)** (D191)
- La verrière a son verre : translucide, sans ombre, on voit les fermes à travers depuis la galerie et le toit vitré entre les immeubles depuis le dessus.
- Pas encore : l'imposte en éventail et le fronton de la rue Demetz, les passants qui entrent dans les boutiques. 1020 tests (1 de plus).

**Passage Balthus : l'imposte et le fronton (2 novembre 2026)** (D192)
- L'arc de la rue Demetz porte un fronton triangulaire (corniche, tympan, œil-de-bœuf) ; chaque grille a son imposte en éventail.
- Pas encore : les balcons et lucarnes de la façade de la rue Demetz, les passants dans les boutiques. 1020 tests.

**Passage Balthus : la façade de la rue Demetz (2 novembre 2026)** (D193)
- La façade a sa pierre blonde, ses balcons, une boutique de chaque côté de l'arc (Tabac Presse à droite), son toit en pente avec deux lucarnes et son fronton, qui n'est plus arasé comme avant.
- Pas encore : les marches devant l'arc, le dessin exact des balcons, un nom pour la boutique de gauche. 1020 tests.
- À regarder : `?view=custom&cam=-36,-100,3,-25.3,-115.7,9&h=13`.

**Ville vivante, lot 1-1 : le calendrier (2 novembre 2026)** (D194, plan `docs/plans/ville-vivante.md`)
- Le jeu a son calendrier : une saison dure une semaine de jeu (7 jours, ou 14 dans les réglages), l'année 28 jours. La date s'affiche sous l'horloge (« Lun. · Été, 1er jour ») ; le soleil suit la saison (jours courts l'hiver).
- Nouveaux réglages « Durée d'une saison » et « Saison » (« Qui passe » ou une saison figée). Une nouvelle partie commence le lundi du 1er jour de l'été ; une ancienne sauvegarde est reprise au lundi de sa saison (sauvegarde version 5).
- Pas encore : la météo, les arbres et les tenues selon la saison, la semaine (marché, écoles, dimanche), les fêtes (le calendrier les connaît déjà). 1033 tests (13 de plus).
- À regarder : `?season=hiver&h=17` (la nuit tombe plus tôt), `?date=9` (mercredi).

**Ville vivante, lot 1-2 : la météo, partie logique (2 novembre 2026)** (D195)
- Le jeu tire sa météo selon la saison (plutôt beau, averses au printemps, orages d'été le soir, brume d'automne le matin, neige et givre l'hiver), par épisodes de 2 à 4 heures, toujours la même pour une date donnée.
- Elle agit déjà sur le jeu : moins de passants sous la pluie (et ils pressent le pas), un peu moins de voitures et des conducteurs plus prudents, des pneus qui accrochent moins sur sol mouillé ou enneigé.
- Pas encore : le ciel gris, la pluie, les flaques, la neige à l'écran (lot 1-3). `?debug` affiche la météo ; `?weather=pluie` (ou beau, nuageux, orage, brume, neige) l'impose. 1047 tests (14 de plus).

**Ville vivante, lot 1-3 : la météo à l'écran (2 novembre 2026)** (D196)
- On voit le temps qu'il fait : ciel gris et soleil voilé par temps couvert, pluie qui tombe autour de toi, sol mouillé et flaques, brume du matin, neige qui tombe et qui blanchit les toits, les rues et les arbres, orage avec éclairs et tonnerre.
- Sons : pluie, tonnerre, vent plus fort par temps couvert, essuie-glaces en voiture. Les phares s'allument aussi de jour dans la brume, sous la pluie forte et la neige.
- À mesurer sur ton téléphone : `?bench=1`, puis `?bench=1&weather=pluie` et `?bench=1&weather=neige` (ici, en rendu logiciel, seuls les appels de dessin se mesurent : +1 sous la pluie ou la neige).
- Pas encore : pluie arrêtée par les abris, éclaboussures, neige sur les voitures et les passants. 1056 tests (9 de plus).
- À regarder : `?weather=pluie`, `?weather=neige`, `?weather=brume&h=8`, `?weather=orage&h=22`.

**Ville vivante, lot 1-4 : les saisons à l'écran (2 novembre 2026)** (D197)
- Les arbres suivent les saisons : vert tendre au printemps, vert franc l'été, jaune, orangé ou rouge à l'automne (chacun à son rythme), puis nus et bruns (un sur huit reste vert) ; leur ombre suit. Les tilleuls taillés de la place aussi.
- L'herbe jaunit à la fin de l'été et se ternit l'hiver ; des feuilles mortes jonchent le sol en automne.
- Les passants s'habillent selon la saison (manteaux et bonnets l'hiver, t-shirts l'été) et ouvrent des parapluies sous la pluie.
- Changement : les arbres orangés de la palette sont maintenant verts au printemps et l'été (l'orangé est réservé à l'automne) ; dis-moi si tu en veux quelques-uns orangés l'été.
- À mesurer sur ton téléphone : `?bench=1&season=hiver&h=12` contre `?bench=1&h=12` (coût de l'ajourage des arbres nus). 1065 tests (9 de plus).
- À regarder : `?season=automne&weekday=4`, `?season=hiver`, `?view=characters&weather=pluie`.

**Ville vivante, lot 1-5 : des passants qui font quelque chose (2 novembre 2026)** (D198, D199)
- Les passants s'assoient sur les bancs et aux terrasses des cafés (attablés face à la table), puis repartent ; personne en terrasse sous la pluie. Au chargement, une partie des terrasses et des bancs sont déjà occupés.
- Certains marchent à deux ou trois et s'arrêtent pour discuter (gestes des mains), d'autres regardent leur téléphone ; des joggeurs courent le matin et le soir, surtout dans les parcs et au bord de l'eau.
- Au klaxon, de loin, on se retourne au lieu de sursauter ; on regarde parfois une fontaine ou un monument en passant.
- 5 % des passants promènent un chien en laisse : il trotte derrière, s'arrête renifler, s'assoit aux pieds de son maître assis, fuit avec lui.
- À regarder : la terrasse de L'Augusto à midi (`?at=-43,-21&yaw=-0.55&h=12.5`), la galerie `?view=characters&dogs=1` et `&pose=sit|phone|talk`. 1077 tests (12 de plus que D197).

**Ville vivante, lot 1-6 : les lumières de la ville (2 novembre 2026)** (D200)
- Le soir, les fenêtres s'allument une à une jusqu'à 21 h, s'éteignent peu à peu jusqu'à 1 h ; quelques-unes restent allumées, d'autres se rallument au réveil. Les lampadaires s'allument chacun à son tour.
- Les commerces ont leurs heures d'ouverture (par type : boulangerie, café, bar, restaurant, boutique, pharmacie, tabac…) : vitrines éclairées le soir si c'est ouvert, rideaux de fer baissés quand c'est fermé (le dimanche, presque tout).
- Corrigé : les nuages du ciel, clairs ou bruns la nuit, sont maintenant à peine plus clairs que le ciel. 1087 tests (10 de plus).
- À regarder : `?h=23`, `?weekday=7&h=15` (dimanche), `?season=hiver&weekday=3&h=18` (vitrines ouvertes la nuit tombée).
- **Le lot 1 du plan « ville vivante » est terminé.**

**Ville vivante, lot 2-1 : le rythme de la semaine, sans les élèves (2 novembre 2026)** (D201)
- Marché le mercredi et le vendredi matin sur la place du Champ de Mars : étals à bâches rayées, marchands, foule, brouhaha ; les voitures garées là laissent la place et reviennent après.
- La grille du collège suit les jours de classe ; le dimanche, les cloches sonnent la messe à 10 h 15, le parvis s'anime à la sortie, les parcs se remplissent l'après-midi, il y a moins de voitures.
- Pas encore : les élèves (proportions à décider avec toi), les livraisons (lot 2-4). À regarder : `?weekday=3&h=10` (mercredi), `?weekday=7&h=11.7&at=36,-590` (sortie de la messe).

**Ville vivante, lot 2-2 : les fêtes (2 novembre 2026)** (D202)
- Illuminations de Noël (guirlandes entre les lampadaires du centre, sapin sur la place), marché de Noël en chalets, fête de la musique (quatre groupes qui jouent sur les places), feu d'artifice du 14 juillet au-dessus du plan d'eau du Vallon, avec son reflet et ses détonations.
- À regarder : `?date=9&h=23.3&at=960,430&yaw=1.4` (feu d'artifice, lever la caméra), `?date=7&h=20.5` (fête de la musique), `?date=20&h=19` (illuminations), `?date=21&h=17` (marché de Noël).

**Ville vivante, lot 2-3 : les animaux (2 novembre 2026)** (D203)
- Chiens seuls dans les quartiers d'habitation (ils aboient quand tu passes près d'eux), chats la nuit (ils détalent), canards en petits groupes sur l'eau, hérons au bord de l'eau (ils s'envolent), martinets l'été au-dessus de la cathédrale, chauves-souris au crépuscule. `?animals=0` les coupe ; `?view=characters&animals=1` les montre de près.

**Ville vivante, lot 2-4 : les véhicules de service (2 novembre 2026)** (D204)
- Bus urbain (du lundi au samedi, il s'arrête aux arrêts de bus qu'il croise), camion poubelle le mardi et le vendredi tôt (il s'arrête tous les 30 m), camionnettes de livraison le matin en centre-ville (arrêtées sur la chaussée).
- Pas encore : boucle du bus et passagers, scooters et cyclistes dans la circulation, tracteur, TER (voir D204).
- **Lot 2 terminé** (sans les élèves : proportions des enfants à décider).

**Tir, lot T1 : le mode visée (2 novembre 2026)** (D205)
- Bouton **Viser** (à gauche du bouton de tir, ou V, ou clic droit) avec une arme à feu en main : caméra à l'épaule, viseur au centre de l'écran (rouge sur une personne), on marche de côté et à reculons au joystick en gardant la cible en face. Glisser le doigt posé sur le bouton de tir ajuste la visée sans le lever. Réglage « Sensibilité en visée » dans le menu.
- Les balles ont une hauteur : elles passent au-dessus d'une tête ou d'une voiture, s'arrêtent dans une pente ; **une balle dans la tête fait trois fois plus mal**. Le tir à la hanche (bouton de tir seul) reste assisté comme avant.
- À juger en jouant : sensibilité, distance de la caméra, s'il faut une aide à la visée (lot T2). Ensuite : T2 aide à la visée, T3 fusil de précision et lunette.

**Tir, lot T2 : l'aide à la visée (2 novembre 2026)** (D206)
- En mode visée, le viseur **colle** un peu aux passants (le doigt tourne moins vite dessus) et les **suit** quand tu tournes ou marches. Il ne vise jamais tout seul, ni la tête. Réglage « Aide à la visée » : Aucune, Légère (par défaut), Forte.
- Le tir à la hanche est plus étroit (±20° au lieu de ±40°) et moins précis : viser vaut maintenant le coup.
- Ensuite : T3 fusil de précision et lunette.

**Tir, lot T3 : le fusil de précision (2 novembre 2026)** (D207)
- **Fusil de précision** au pied de la Pierre de Couhard (à 10 m du fusil d'assaut, la même pyramide), touche 7 : un tir tue, portée 150 m, 5 balles, lent à réarmer, très imprécis à la hanche.
- **Lunette** : le bouton Viser l'ouvre (vue à l'œil, ×5, cache noir et réticule). Le souffle fait bouger le réticule (plus fort juste après un tir), le tir fait monter le regard. On ne marche pas : le joystick gauche balaie lentement la lunette. Pas d'aide à la visée dedans.
- Pas encore (T4) : témoins autour de la victime d'un tir lointain, pas de côté animés, indicateur de la direction d'un tir.

**Tir, lot T4 : témoins, pas de côté, tirs reçus (2 novembre 2026)** (D208)
- Une victime touchée à plus de 25 m a ses propres témoins : les passants autour d'elle s'enfuient et appellent ; la police fouille **autour de la victime**, pas du tireur.
- En visée (ou en tirant), le personnage marche de côté (bassin tourné vers la marche, buste face au viseur) et à reculons (pas à l'envers) au lieu de glisser.
- Quand un gendarme te tire dessus, un arc rouge au bord de l'écran montre d'où vient le tir (vif s'il t'a touché), puis s'efface.
- **Chantier Tir terminé** (T1 à T4).


**Chutes et bousculades, lot 1 : fondus et corps au sol (3 novembre 2026)** (D209)
- Plus de saut de pose au moment du choc ni au retour à la marche : la chute part de la marche (ou du deux-roues pour le joueur) et finit debout immobile, le passant repart doucement.
- Au sol, le corps repose vraiment à plat (il flottait à 20 cm, planche inclinée) ; six poses différentes sur le dos et six à plat ventre, tirées à chaque chute : les passants à terre et les morts ne sont plus des clones.
- Pas encore : chute en plusieurs temps et vrai relevé (lot 2), direction et violence du choc (lot 3), trébuchement avec de vrais pas (lot 4).

**Chutes et bousculades, lot 2 : chute en plusieurs temps et vrai relevé (3 novembre 2026)** (D210)
- Une chute se déroule maintenant en plusieurs temps : le choc, les genoux qui lâchent, les mains qui partent se rattraper, l'impact, un petit rebond, puis le corps se pose ; la tête suit avec retard, les bras aussi.
- On se relève vraiment : du dos, assis sur les mains, accroupi, debout ; du ventre, pompe, quatre pattes, un genou à terre, debout. Au sol, on respire.
- Les mains se posent au sol au lieu de s'y enfoncer ou de soulever le corps.
- Pas encore : direction et violence du choc (lot 3), trébuchement avec de vrais pas (lot 4).

**Chutes et bousculades : trébuchement réaliste (3 novembre 2026)** (D211)
- Un passant (ou un gendarme) bousculé ou frappé sans tomber se rattrape vraiment : il fait un ou deux pas dans le sens de la poussée (de côté et à reculons compris), le buste penche puis revient en dépassant un peu, la tête suit avec retard, les bras partent en balancier. Plus le coup est fort, plus c'est marqué.
- Pas encore : chute dont la forme dépend de la violence du choc (lot 3).

**Chutes et bousculades, lot 3 : intensité et direction du choc (3 novembre 2026)** (D212)
- La chute dépend de la violence du choc : légère (assis ou à genoux, vite relevé), forte, ou violente (fauché par une voiture rapide : vol plané, rebond, il tourne sur lui-même en glissant, reste plus longtemps à terre). Le joueur aussi, selon sa vitesse en tombant de moto ou en sautant d'une voiture.
- Poussé de côté, il pivote vers la poussée avant de tomber.
- Les pieds ne glissent plus pendant la bascule : le corps tombe en s'éloignant d'eux, et se relève là où il était couché.
- **Chantier chutes et bousculades terminé** (D209 à D212). Reste possible : inclinaison du corps sur une pente.

**Relevé sans saut (3 novembre 2026)** (D213)
- Après une chute ou une bousculade, un passant ne saute plus (jusqu'à 3 m d'un coup) en se relevant : il repart d'où il est tombé et rejoint son trottoir en marchant, en biais ; il se tourne vers son chemin au lieu de pivoter d'un coup ; il accélère au lieu de passer de l'arrêt à la marche rapide. Les gendarmes se tournent aussi sans à-coup.

**Toits praticables, lot 1 : le socle (3 novembre 2026)** (D214, plan `docs/plans/toits.md`)
- Rien ne change encore en jeu : les toits existent maintenant comme surfaces (les pans que l'on voit), et les murs des bâtiments ont leur vraie hauteur. Cheminées et édicules sont des obstacles sur les toits.
- Les monuments (cathédrale, mairie, églises, maison d'après photo…) gardent des murs infranchissables.
- Suivant : lot 2, la voiture survole les maisons et se pose sur les toits.

**Toits praticables, lot 2 : la voiture sur les toits (3 novembre 2026)** (D215)
- Après un tremplin, la voiture passe au-dessus des maisons moins hautes que son vol, ou se pose sur leur toit, au lieu de s'arrêter en plein ciel. Elle roule sur les toits, tombe de leur bord, et glisse sur les pans de plus de 30°.
- En sortant de la voiture sur un toit, on reste sur le toit : on y marche, on passe sur le toit voisin de même hauteur, on tombe du bord (avec les dégâts de chute). À pied, on tient debout même sur les pans raides.
- La caméra suit correctement sur un toit. Une partie enregistrée sur un toit reprend sur le toit.
- Pas encore : escalade des bâtiments bas et saut long (lot 3), tirs depuis les toits (lot 4), gendarmes qui attendent en bas (lot 5).

**Toits praticables, lot 4 : vue et tirs en 3D (3 novembre 2026)** (D216)
- Sur un toit, on n'est plus invisible : un gendarme dans la rue te voit (et te tire dessus) si tu es près du bord ou s'il est assez loin pour voir le toit ; au milieu d'un toit plat, ou derrière le faîtage d'un toit en pente, tu es caché.
- Tu peux tirer depuis un toit sur la rue ; une cible collée au pied du bâtiment reste cachée par le bord du toit.
- Pas encore : les gendarmes à pied s'arrêtent contre le mur au lieu de t'attendre autour du bâtiment (lot 5).

**Toits praticables, lot 5 : la police attend en bas (3 novembre 2026)** (D217)
- Quand tu es sur un toit, les gendarmes à pied ne foncent plus dans le mur : ils se répartissent dans la rue autour du bâtiment, reculent s'il le faut pour te voir, et te regardent. Armés, ils tirent dès qu'ils te voient ; au milieu d'un grand toit, ils attendent.
- Ils ne peuvent plus t'arrêter à travers le toit, et tu ne peux plus frapper quelqu'un en bas depuis un toit.
- Reste du chantier : l'escalade des bâtiments bas et le saut long (lot 3).

**Toits praticables, lot 3 : escalade et saut long (3 novembre 2026)** (D218)
- On escalade les bâtiments bas (garages, annexes : mur de 2,5 m au plus), et d'un toit, le toit voisin s'il n'est pas plus haut de 2,5 m.
- En pleine course, le saut porte à environ 4,7 m au lieu de 3,2 : on passe une ruelle de toit en toit. Il ne monte pas plus haut (les clôtures restent des obstacles). Portée à régler en jouant.
- Les petites fentes entre deux toits mitoyens ne font plus tomber.
- **Chantier « toits praticables » terminé** (lots 1 à 5).

**Dessous des ponts (3 novembre 2026)** (D219)
- Sous les ponts, la route ne remonte plus en rampe ou en mur jusqu'au tablier : rue du Faubourg Saint-Andoche et boulevard Pauchard sous la voie ferrée, voie ferrée sous la rue de Paris, boulevard Pauchard sous le pont Saint-Andoche (sa dernière arche est maintenant ouverte), pont du carrefour de la Légion, et les bords des ponts sur l'Arroux.
- Sous le pont-rail du boulevard Pauchard, la bosse de 4 m du relief (on montait dessus en marchant) est aplanie.
- Au-dessus d'une autre voie, le pont porte lui-même sa chaussée et ses trottoirs ; la pile qui tombait dans la route du bas est déplacée.
- Les piles des ponts sont maintenant des obstacles quand on passe dessous (à pied ou en véhicule), pas quand on est sur le pont (D220).
- Le pont-rail du boulevard Pauchard, trop court dans les données (6 m), est prolongé à 13 m : la route passe à travers le remblai (D220).

**Limite d'images par seconde (4 novembre 2026)** (D221)
- Nouveau réglage « Images par seconde » dans le menu pause : 30, 60 (par défaut) ou sans limite. Jusqu'ici le jeu suivait l'écran : 120 images par seconde sur un téléphone à 120 Hz, deux fois plus de travail pour la puce, d'où la chauffe en partie.
- `?fps=0` lève la limite, `?fps=30` l'impose (comparaisons).

**La Pierre de Couhard (4 novembre 2026)** (D222)
- La pyramide gallo-romaine existe enfin : à la place du cône d'herbe, un cône de moellons mesuré sur le LiDAR (23 m), avec son talus, son ressaut à mi-hauteur, sa pointe en cheminée et le trou de fouille au sud-sud-est.
- Au pied : piquets en bois, panneaux « Interdit de pénétrer — Chute de pierres », panneau d'information. On ne l'escalade pas ; les fusils cachés à côté sont toujours là.
- Éclairée la nuit comme le temple de Janus (l'éclairage des monuments sera revu) ; visible de loin depuis la ville.

**Le théâtre municipal, étape 1 : volumes, toits et travées (4 novembre 2026)** (D223)
- Le théâtre n'est plus un immeuble de cinq étages : d'après tes photos et le relevé LiDAR, un corps avant en pierre claire (façade de 23,7 m, attique à 17,6 m) sous un toit d'ardoise brisé à croupes, et derrière, la cage de scène plus haute (27,4 m au faîtage), enduite de gris, à deux pans et pignons relevés.
- Façade : trois portes rouges en plein cintre, fenêtres jumelées à l'entresol, trois grandes baies cintrées, pavillons d'une travée ; côtés à quatre rangs de baies avec arcades au rez-de-chaussée ; inscription « THEATRE » dorée sur l'attique ; un perron de six marches.
- Les murs mesurés servent d'obstacle (l'emprise des données était décalée d'un mètre et comptait le perron dans le bâtiment).
- Prochaines étapes : détail de la façade, balcon, perron et lanternes, ornements du toit.

![Avant](docs/captures/d223-theatre-avant.jpg)
![Après](docs/captures/d223-theatre-apres.jpg)
![La cage de scène depuis la rue Jondeau](docs/captures/d223-theatre-arriere.jpg)

**Le théâtre municipal, étape 2 : détail de la façade (4 novembre 2026)** (D224)
- Pilastres à chapiteaux, clés d'arc, guirlandes au-dessus des grandes baies, fenêtres des pavillons à fronton cintré et mascaron, corniche à modillons.
- Attique à dés et panneaux sculptés ; au milieu, le fronton cintré (hauteur mesurée au LiDAR) avec son cartouche, ses volutes et l'inscription « THEATRE ».
- Chaînes d'angle en pierre aux coins de la cage de scène.
- Prochaines étapes : balcon, perron à rampes et lanternes, puis ornements du toit.

![Au pied de la façade](docs/captures/d224-theatre-detail.jpg)

**Le théâtre municipal, étape 3 : balcon, perron et lanternes (4 novembre 2026)** (D225)
- Le grand balcon de l'avant-corps sur ses quatre consoles à volute, avec sa balustrade ; de petits balcons sous les fenêtres hautes des pavillons.
- Deux lanternes suspendues entre les portes, allumées la nuit.
- Le perron, mesuré sur le relief : six marches plus larges vers le bas, deux rampes en fer ; on marche dessus sans s'enfoncer.
- Dernière étape : les ornements du toit.

![Le balcon et les lanternes](docs/captures/d225-theatre-balcon.jpg)
![La nuit](docs/captures/d225-theatre-nuit.jpg)

**Le théâtre municipal, étape 4 : ornements du toit (4 novembre 2026)** (D226)
- Lucarnes à oculus au-dessus des pavillons, pots-à-feu aux coins de l'attique et sur les piles de la cage de scène, épis, paratonnerre.
- À la pointe du pignon arrière, une lyre rayonnante en métal sombre (forme approchée : pas de photo rapprochée de l'ornement).
- L'escalier de secours en fer sur le pignon arrière, comme sur la photo de la rue Jondeau.
- **Le théâtre municipal est terminé** (étapes 1 à 4).

![De face](docs/captures/d226-theatre-face.jpg)
![L'arrière](docs/captures/d226-theatre-arriere.jpg)

**Le monument aux morts (4 novembre 2026)** (D227)
- Le monument de la place du Champ de Mars d'après tes cinq photos : esplanade à deux degrés, grand socle couvert de plaques de noms, bandeau « AUTUN À SES ENFANTS MORTS POUR LA PATRIE 1914-1918 », guirlande, fût à quatre niches (femme et enfant devant et derrière, femme voilée sur les côtés), génie ailé portant un homme.
- Mesuré au LiDAR : 8,6 m au-dessus de l'esplanade. Face avant au nord-est, dans l'axe de l'allée entre les tilleuls (là où ta photo de dos est prise).
- La bosse du relief sous le monument est aplanie ; l'« arbre » que le relevé y voyait (la statue) a disparu.
- On ne monte pas sur l'esplanade (obstacle, comme le kiosque). La batte du monument est maintenant devant les marches, et les passants s'arrêtent devant.

![De face](docs/captures/d227-monument-face.jpg)
![De dos](docs/captures/d227-monument-dos.jpg)

**La gare, étape 1 : le bâtiment (4 novembre 2026)** (D228)
- La gare d'après tes photos : pavillon central à deux niveaux et cinq travées, fronton à horloge sur le parvis et à œil-de-bœuf côté voies, cinq arcades vitrées, inscription « GARE D'AUTUN » sur le bandeau, fenêtres à balconnets, chaînes d'angle, toit de tuiles à croupes avec épis et cheminées.
- Les ailes basses à croupes, enduites de crème, avec leurs baies cintrées entre pilastres plats (cinq par aile sur le parvis), le retour vers le parking à l'est, le cartouche « AUTUN » des pignons.
- Mesurée au LiDAR : 57,7 m le long des voies, pavillon de 15,4 m ; ailes à 5,1 m à l'égout, pavillon à 9 m à la corniche, 11,9 m au faîtage. L'ancienne emprise était décalée de 1,2 m vers les voies : les murs (et l'obstacle) sont à leur vraie place.
- `?view=gare` : de face depuis le parvis.
- Prochaines étapes : les quais (marquise, abri parapluie du quai central, traversée), puis le parvis et le parking (marquage, gare routière, abri en bois).

![Avant](docs/captures/d228-gare-avant.jpg)
![Après](docs/captures/d228-gare-apres.jpg)
![Vue haute](docs/captures/d228-gare-haut-apres.jpg)

**La gare, étape 2 : les quais (4 novembre 2026)** (D229)
- La marquise du quai 1 sur toute la longueur de la gare : consoles et fermes de fonte, tôle claire, lambrequin à festons, chéneau ; deux panneaux « AUTUN » suspendus.
- Sur le quai central, l'abri parapluie (17,5 × 9,2 m, mesuré au LiDAR) sur ses colonnes de fonte rouillée, à la place du hangar à portes qui barrait une voie ; son panneau « AUTUN ».
- La traversée à niveau (dalles grises, bandes jaunes et noires au bord des quais) et le petit abri vitré au bout du quai central.
- Les quais au bon niveau (celui du parvis, plus de marche de 55 cm) et le quai 1 jusqu'au mur ; plus d'abri générique.
- Prochaine étape : le parvis et le parking (marquage, gare routière, abri en bois).

![Le quai 1](docs/captures/d229-gare-quai1-apres.jpg)
![Le quai central](docs/captures/d229-gare-quai-central-apres.jpg)

**La gare, étape 3 : le parvis et le parking (4 novembre 2026)** (D230)
- Fini les traits de stationnement en tous sens : 24 places là où se garent les voitures (deux rangées dos à dos et une le long de l'avenue à l'est, six sous l'abri en bois), et les voitures du jeu s'y garent.
- L'allée de brique à panneaux clairs de la porte à l'avenue, ses deux vasques fleuries, le banc rouillé, les lampadaires doubles.
- La gare routière : quai de bus, zigzag jaune, abri de bus à cadre brun ; le mur blanc le long du quai.
- L'abri de parking en bois mesuré au LiDAR (16 × 7,6 m, toit en pente couvert de panneaux solaires) à la place de la boîte à porte ; le gravier le long du retour.
- **La gare est terminée** (étapes 1 à 3).

![Vue haute](docs/captures/d230-parvis-haut-apres.jpg)
![L'abri de parking](docs/captures/d230-parvis-abri-parking-apres.jpg)

**L'Eduen, étape 1 : les volumes (4 novembre 2026)** (D231)
- Le parc des expositions d'après tes photos et le LiDAR : la grande salle au bardage rouge-orange (55,8 × 39,4 m, 10,8 m de haut), son soubassement gris clair, sa couvertine blanche, son toit plat gris et ses 13 lanterneaux.
- Les blocs bas en béton le long des deux grands côtés (3 à 4,5 m), les édicules techniques sur leurs toits, l'auvent bas de l'entrée côté parking (on passe dessous).
- Le hall en quart de cercle : mur de béton, bandeau vitré continu, toit-auvent courbe qui déborde de 3 m (arc de 54 m de rayon mesuré au LiDAR), et l'annexe plus basse au nord.
- Fini le bâtiment d'habitation à trois étages et la couronne beige à petites fenêtres : les cinq bâtiments BD TOPO sont remplacés par un seul modèle, aux vrais murs (l'ancienne emprise était décalée d'environ 1 m).
- Prochaine étape : les façades (logo « l'éduen », portes, entrée, brise-soleil de l'auvent, panneaux d'affichage, mâts et drapeaux).

![Depuis le parking](docs/captures/d231-eduen-parking-apres.jpg)
![Vue haute](docs/captures/d231-eduen-haut-apres.jpg)
![Le hall](docs/captures/d231-eduen-hall-apres.jpg)

**L'Eduen, étape 2 : les façades (4 novembre 2026)** (D232)
- Le logo « parc des expos de l'Autunois – l'éduen » d'après ta photo, sur le grand côté de la route de Chalon, près du coin sud (3,6 m de côté). Il n'est plus sur le pignon de l'avenue dans ta vue de 2026 : je ne l'y ai pas mis.
- Côté route : les trois panneaux d'affichage devant les blocs (affiches simplifiées).
- Côté parking : les deux grandes portes grises entre les blocs, les portes de service, l'entrée vitrée sous l'auvent « ENTRÉE », les projecteurs en haut du mur.
- Le hall : brise-soleil à lames blanches tout autour de l'auvent, entrée en mur-rideau toute hauteur avec ses portes (éclairée la nuit), grilles de ventilation basses.
- Le bardage blanc à bande violine entre la salle et l'annexe, la porte et la bouche ronde de l'annexe, les trois mâts avec les drapeaux du parc, de la France et de l'Europe.
- Prochaine étape : le parking et les abords (marquage, places PMR, piste en lacets, talus, clôture, barrière, mât d'éclairage).

![Route de Chalon](docs/captures/d232-eduen-route.jpg)
![Le hall](docs/captures/d232-eduen-hall.jpg)
![L'entrée](docs/captures/d232-eduen-entree.jpg)

**L'Eduen, étape 3 : le parking et les abords (4 novembre 2026)** (D233)
- Le parking redessiné d'après l'orthophotographie : 148 places en rangées régulières (pas de 2,5 m), dont 11 places PMR plus larges ; les voitures du jeu se garent sur les 133 autres. Fini les 658 traits en tous sens.
- La piste en lacets au nord avec ses trois bandes engazonnées.
- Les trois mâts à drapeaux remis à leur vraie place (sur la bande verte, retrouvés par leurs ombres), le mât d'éclairage de 15 m à quatre projecteurs, la haie de l'îlot, la barrière de l'allée de service.
- La clôture verte en panneaux soudés le long de la route de Chalon et de l'avenue André Frenaud (tracé approché : elle se voit mal sur l'orthophotographie).
- **L'Eduen est terminé** (étapes 1 à 3).

![Le parking](docs/captures/d233-eduen-parking.jpg)
![Mâts, haie et barrière](docs/captures/d233-eduen-mats.jpg)
![Le hall et la clôture](docs/captures/d233-eduen-hall.jpg)

**Le McDonald's et le bowling de la route de Chalon, étape 1 : les volumes (4 novembre 2026)** (D234)
- Le McDonald's mesuré au LiDAR : corps de 17 × 27 m au bardage brun-orangé, mansarde brune (de 2,7 à 5,5 m) autour d'un toit plat avec ses édicules, véranda vitrée en L à toit de zinc à croupes côté route et côté ouest, pan coupé vers le drive.
- Le bowling Strike Bowl : halle à deux pans de tôle rouge (faîtage à 7,6 m), pignons rouges sur la route et sur le parking, celui de la route en auvent sur deux poteaux devant un mur vitré ; aile ouest en L et aile est basses à acrotère, bande basse le long du mur est, pergola blanche au sud-est.
- Fini les deux boîtes BD TOPO et la petite maison à toit rouge collée au bowling : les murs suivent le relevé, la véranda et les ailes arrêtent les déplacements.
- Prochaine étape : les façades (mansarde à bandes blanches et M jaunes, inscriptions, drive, enseignes « STRIKE BOWL » et « BOWLING · BAR · CAVE À BIÈRE »).

![Le McDonald's côté parking](docs/captures/d234-mcdo-parking-apres.jpg)
![Le bowling depuis la route](docs/captures/d234-bowling-route-apres.jpg)
![Vue haute](docs/captures/d234-haut-apres.jpg)

**Le McDonald's et le bowling de la route de Chalon, étape 2 : les façades (4 novembre 2026)** (D235)
- McDonald's : sur le long côté du parking, les bandes blanches de la mansarde, les deux M jaunes et les persiennes entre eux ; l'entrée vitrée et les fenêtres, les deux guichets du drive, « McDonald's » en blanc sur le zinc de la véranda.
- Le totem M de 8 m près de l'entrée, le portique de 2,75 m et les panneaux du menu sur la voie du drive.
- Bowling : le logo rond « STRIKE BOWL » sur le panneau noir du pignon ouest et dans le pignon rouge de la route, la peinture « CAVE À BIÈRE », le bandeau « BOWLING · BAR · CAVE À BIÈRE », le store de la terrasse, les portes « bowling » et « bar restaurant » côté parking.
- Prochaine étape : les parkings et les abords (marquages, places PMR, voie du drive, terrasse et parasols, panneaux au bord de la route, haie de la D680).

![McDonald's côté parking](docs/captures/d235-mcdo-parking.jpg)
![Le drive et le totem](docs/captures/d235-mcdo-drive.jpg)
![Bowling depuis la route](docs/captures/d235-bowling-route.jpg)

**Le McDonald's et le bowling de la route de Chalon, étape 3 : les parkings et les abords (4 novembre 2026)** (D236)
- Parking du McDonald's lu sur l'orthophotographie : la rangée nord (cinq places, retrouvées par les voitures du jeu), deux places PMR peintes en bleu devant le long côté (nouvelle couche de marquage bleu, utilisable partout), la rangée le long de la haie au sud-ouest, deux flèches sur la voie du drive.
- La terrasse du McDonald's : quatre parasols vert sombre, garde-corps, lanternes ; le gros pot rouge et le panneau « DRIVE → » à l'entrée.
- Le bowling : la dalle de béton du parking nord, sans les traits inventés ; la haie le long de la D680 ; la terrasse au gazon synthétique avec garde-corps, jardinières, tables et chaises ; le panneau « BOWLING ← CAVE À BIÈRE ».
- **Le McDonald's et le bowling sont terminés** (étapes 1 à 3).

![Vue haute](docs/captures/d236-haut.jpg)
![La terrasse du McDonald's](docs/captures/d236-mcdo-terrasse.jpg)
![La terrasse du bowling](docs/captures/d236-bowling-terrasse.jpg)

**Le McDonald's : « McDRIVE » et « PARKING » au sol (4 novembre 2026)** (D237)
- À l'entrée depuis la D680, « PARKING » sur la voie de gauche et « McDRIVE » sur celle de droite, en lettres étirées dans le sens de la marche, entre les flèches lues sur l'orthophotographie (deux par voie, deux vers le parking devant la terrasse).
- Les vieux traits qui traînaient en éventail dans l'entrée sont retirés.

![Depuis l'entrée](docs/captures/d237-mcdo-entree.jpg)

**La gendarmerie de l'avenue André Frenaud (5 novembre 2026)** (D238)
- Le bâtiment principal mesuré au LiDAR : l'accueil et l'aile est à un niveau, le corps à deux niveaux, toits plats ; enduit beige et bandeaux brique (le Street View de juillet 2026, retenu par l'utilisateur), hublot, « GENDARMERIE NATIONALE » sur l'acrotère du long côté sud, porte « ACCUEIL » sur la cour, garde-corps sur les toits bas.
- L'annexe basse au nord de la cour (portes de garage), le collectif de logements au sud (hublots, toit-terrasse), les maisons du lotissement en enduit beige à menuiseries blanches.
- La cour en enrobé : rangée de places lue sur l'orthophotographie, rangée le long du bâtiment, deux places PMR ; clôture verte sur le tracé des clôtures de parcelle, portail coulissant fermé et borne d'appel sur l'avenue, mât au drapeau, pylône d'antennes (position approchée).
- Après une arrestation, on reprend sur le trottoir devant le portail, tourné vers l'avenue ; les renforts partent du milieu de la cour.

![Le portail depuis l'avenue](docs/captures/d238-portail.jpg)
![Vue haute](docs/captures/d238-haut.jpg)
![La cour](docs/captures/d238-cour.jpg)

**L'eau de la ville, lot 0 : relevés (5 novembre 2026)** (D239)
- Rien n'a changé dans le jeu : plan `docs/plans/eau.md` (fond, niveau, nage, véhicules qui coulent) et relevés de tous les plans d'eau (`tools/data/survey_water.py`).
- Le plan d'eau du Vallon (20,85 ha), l'Arroux, le Ternin, un étang en amont du Vallon et 31 petits plans d'eau ; seule une bande de 40 m près de la côte reste à la mer.
- Trouvé en route : la carte et la minimap ne peignent pas l'eau de la ville, et l'eau lointaine n'est pas dessinée. Ce sera corrigé au lot 1.

![Debout sur le lac, avant](docs/captures/eau-avant-vallon-surface.jpg)

**L'eau de la ville, lot 1 : le fond et le niveau (5 novembre 2026)** (D240)
- On ne marche plus sur l'eau : le fond est creusé sous le plan d'eau du Vallon (3 m au milieu, marais peu profond au sud), l'Arroux (1,6 m), le Ternin et 49 étangs. On y entre jusqu'à la taille, puis on longe la berge ; une voiture est freinée et s'arrête roues dans l'eau.
- Sur un pont, rien ne change : on passe au-dessus de l'eau.
- L'eau lointaine est dessinée (on ne voit plus le pré au milieu du lac) ; la carte et la minimap montrent le lac, l'Arroux et les étangs.
- Canards à la surface, reflet du feu d'artifice au niveau du lac.
- Prochaine étape : la nage.

![De l'eau à la taille](docs/captures/d240-a-pied.jpg)
![Le Vallon vu de haut](docs/captures/d240-vallon-haut.jpg)

**L'eau de la ville, lot 2 : la nage (5 novembre 2026)** (D241)
- On nage dans le lac du Vallon, l'Arroux, le Ternin et les étangs : brasse, crawl avec le bouton de course, surplace à l'arrêt. En mer, on reste limité comme avant.
- On sort par une berge en pente, ou en se hissant sur un bord bas (quai, passerelle au ras de l'eau) ; trois rampes taillées dans les hauts bords de l'Arroux. On peut plonger d'un pont sans se blesser.
- À la nage, l'arme est rangée et on ne monte dans aucun véhicule. Les gendarmes attendent au bord, sans tirer.
- Sons : plouf et brasse. Pas encore de rides visibles.
- Prochaine étape : les voitures qui coulent.

![Surplace](docs/captures/d241-surplace.jpg)

**L'eau de la ville, lot 3 : les véhicules qui coulent (5 novembre 2026)** (D242)
- En voiture, un gué peu profond se passe ; plus loin, le moteur se noie et la voiture coule : elle flotte un instant, le nez plonge, puis elle s'enfonce ; on en sort à la nage. Elle est en panne pour de bon.
- En deux-roues, on tombe à l'eau dès qu'elle monte un peu.
- L'épave reste au fond, signalée par une tache sombre à la surface, et disparaît quand on s'éloigne.
- **L'eau de la ville est terminée.** Suite : le décor du plan d'eau du Vallon.

![La voiture coule](docs/captures/d242-voiture-coule.jpg)


**Le plan d'eau du Vallon, lot 0 : relevés (5 novembre 2026)** (D243)
- Rien n'a changé dans le jeu : plan `docs/plans/vallon-lac.md` (chemin du tour, base nautique, pontons et cale, équipements, vie du lac) et relevés (`tools/data/survey_vallon.py`).
- Le tour du lac fait 1,9 km : 3,2 m de large en général, 2 m sur la digue du nord, en stabilisé clair ; OpenStreetMap le place à 30 cm près. Le jeu n'en dessine rien aujourd'hui.
- Cinq pontons dans OpenStreetMap et un sixième vu d'en haut ; la base nautique a un petit port fermé par un quai, avec ses dériveurs.
- Prochaine étape : le chemin.

![Rive est, avant](docs/captures/vallon-avant-rive-est.jpg)

**Le plan d'eau du Vallon, lot 1 : le chemin du tour du lac (5 novembre 2026)** (D244)
- On fait le tour du lac sur un vrai chemin en stabilisé clair : 1,9 km, 3,2 m de large, 2 m sur la digue du nord, plus les deux allées du sud.
- Roseaux et herbes hautes au bord de l'eau, par plages, sauf aux pontons, à la cale, à la base et sur les pelouses des pêcheurs.
- Rive est : grillage vert le long du chemin (au lieu des barreaux noirs) et lampadaires allumés la nuit.
- Le chemin est sur la carte et la minimap ; la navigation des piétons prend sa vraie largeur.
- Prochaine étape : la base nautique.

![La rive est](docs/captures/d244-rive-est.jpg)
![La digue](docs/captures/d244-digue.jpg)

**Le plan d'eau du Vallon, lot 2 : la base nautique (5 novembre 2026)** (D245)
- La base nautique a ses vrais volumes, mesurés au LiDAR : un hangar à quatre pans au sud, un corps central à toits plats, un volume à deux pans et un bloc à un pan au nord-est, tous en enduit beige et bac acier gris.
- Côté darse : baies ouvertes avec les kayaks rangés, banderole « Commune sportive Bourgogne-Franche-Comté » ; portes de hangar sur le lac.
- Devant : bloc de toilettes, mât au drapeau tricolore, barrière levante, potelets en bois, rochers, panneau d'information.
- Vues : `?view=nautique`, `nautique-darse`, `nautique-lac`, `nautique-haut`.
- Prochaine étape : les pontons et la cale.

![Depuis la route de Chalon](docs/captures/d245-route.jpg)
![Côté darse](docs/captures/d245-darse.jpg)

**Le plan d'eau du Vallon, lot 3 : les pontons et la cale (5 novembre 2026)** (D246)
- Six pontons en planches grises, sans garde-corps : celui de la base, le ponton de pêche en T sur pieux (comme sur ta photo), le L du sud-ouest, celui de l'île (court, sous les arbres), et le sixième avec son abri sur poteaux. On y marche, et on y monte depuis l'eau.
- La cale en béton descend dans la darse : on en sort à pied, une voiture qui la descend coule.
- 27 dériveurs et kayaks rangés sur le quai, désormais en enrobé ; un dériveur et une barque amarrés au ponton de la base.
- Corrigé au passage : une partie du sud du lac (3,5 ha) apparaissait en herbe ; elle est maintenant en eau.
- Vues : `?view=pontons-peche`, `pontons-base`, `cale`, `pontons-abri`, `pontons-sud-ouest`, `pontons-ile`, `pontons-haut`.
- Prochaine étape : les équipements (aire de jeux, skatepark, pump track, agrès, gué).

![Le ponton de pêche](docs/captures/d246-peche.jpg)
![La darse](docs/captures/d246-darse.jpg)

**Le plan d'eau du Vallon, lot 4 : les équipements (6 novembre 2026)** (D247)
- Le skatepark a ses modules en béton clair, à la place et à la hauteur mesurées au LiDAR, sur une dalle plane, avec son grillage et la ganivelle le long du parking : on les monte à pied ou à vélo.
- Le pump track suit ses vraies bosses (trois boucles d'enrobé).
- L'aire de jeux : deux structures à toboggans, deux jeux à ressort, un banc, une table, sur gravillons.
- Trois agrès, trois panneaux, deux tables au sud, et le gué du Brisecou en pierres plates.
- Vues : `?view=skatepark`, `skatepark-haut`, `pump-track`, `aire-de-jeux`, `agres`, `gue`.
- Prochaine étape : la vie du lac (pêcheurs, promeneurs, voiliers l'été).

![Le skatepark](docs/captures/d247-skatepark.jpg)
![L'aire de jeux](docs/captures/d247-aire-de-jeux.jpg)

**Le plan d'eau du Vallon, lot 4 bis : l'aire de glisse rénovée (6 novembre 2026)** (D248)
- L'aire de glisse est celle de tes photos : piste d'éducation routière peinte (îlots verts, rond-point, passages piétons, places, tracés orange), bande de skate avec quarter, funbox, ledge et barre, et un bowl creusé de 1,8 m où l'on descend à pied ou à vélo.
- Positions lues sur les photos : approchées à 1 ou 2 m près.
- Prochaine étape : la vie du lac.

![L'aire de glisse rénovée](docs/captures/d248-haut.jpg)

**Le plan d'eau du Vallon, lot 5 : la vie du lac (6 novembre 2026)** (D249)
- Les pêcheurs à la carpe sont toujours là, comme sur ta photo : trois biwys kaki au sud-ouest, un sur la rive sud, et un pêcheur assis sur le ponton de pêche, cannes tendues vers l'eau.
- Des voiliers sur le lac : l'été en journée (trois en semaine, cinq le week-end), deux le week-end au printemps et en automne.
- Plus de promeneurs et de joggeurs sur le tour, surtout le week-end et les soirs d'été.
- Herbes plus hautes au sud, entre l'eau et le chemin, sans jamais gêner le passage.
- Vues : `?view=pecheurs`, `pecheur-ponton`, `voiliers` (avec `&season=ete&weekday=6&h=14`).
- **Le plan d'eau du Vallon est terminé.**

![Les pêcheurs](docs/captures/d249-pecheurs.jpg)
![Des voiliers l'été](docs/captures/d249-voiliers.jpg)

**Les remparts, lot 1 : le tracé et la forme (6 novembre 2026)** (D250)
- Les remparts ont leur vraie forme, mesurée au LiDAR : là où la ville est au niveau du haut (les deux tiers de l'enceinte), le mur n'est plus qu'un parapet côté ville et descend de 5 à 10 m côté extérieur ; le talus d'herbe qui le remplaçait a disparu.
- La pointe sud, absente des cartes, part maintenant de la tour des Ursulines ; le mur du boulevard Laureau a la hauteur de tes photos (restauré après le relevé).
- La face du mur est posée là où le LiDAR voit la marche ; elle ne déborde plus sur les chaussées.
- Pas encore : l'aspect (lot 2), les tours (lot 3), la promenade (lot 4).
- À regarder : `?view=custom&cam=713,-104.5,1.7,690.7,-92.8,5&h=14` (R11), `cam=333.3,-524.4,1.7,354,-490,3` (rue du Vieux Colombier), `cam=-154.3,-405.8,1.7,-167.8,-368.1,3` (boulevard des Résistants Fusillés).
- Le test de poursuite qui échouait passe de nouveau : le fugitif simulé recule quand il est coincé, comme tu le ferais (D251).

![R11 avant](docs/captures/d250-r11-avant.jpg)
![R11 après](docs/captures/d250-r11.jpg)

**Remparts : le mur de la rue de la Maladière (6 novembre 2026)** (D252)
- Le mur de ta photo 7 est ajouté : 41 m au-dessus de la rue de la Maladière, au bord du plateau du lycée militaire, entre deux morceaux déjà connus (il manquait aux cartes).
- À regarder : `?view=custom&cam=960,195,1.7,920,150,3&h=14`.

![Rue de la Maladière](docs/captures/d252-maladiere.jpg)

**Les remparts, lot 2 : l'aspect (6 novembre 2026)** (D253)
- Les remparts ont l'aspect de tes photos : moellons gris-brun avec du lierre boulevard des Résistants Fusillés, petit appareil beige rue de la Maladière, mur neuf très clair boulevard Laureau, schiste sombre rue du Vieux Colombier, muret sous une haie rue Gaston Joliet.
- Là où il n'y a pas de photo (boulevard Mac Mahon, rue de Breuil, rue Blanche, le long du cimetière), l'aspect est déduit du tronçon voisin.
- Pas encore : les tours (lot 3), la promenade et les détails (lot 4).

![Boulevard des Résistants Fusillés](docs/captures/d253-resistants.jpg)
![Rue du Vieux Colombier](docs/captures/d253-vieux-colombier.jpg)

**Les remparts, lot 3 : les tours (6 novembre 2026)** (D254)
- La tour des Ursulines est là, d'après tes photos et le LiDAR : octogonale, près de 30 m côté boulevard Mac Mahon, fenêtres romanes, angles en pierre claire, balustrade, toit de zinc et la Vierge blanche au sommet (avant : une maison de 13 m).
- Douze tours rondes : cinq boulevard Mac Mahon, cinq boulevard des Résistants Fusillés, deux boulevard Laureau, avec leur socle, leur moulure et leurs petits trous.
- À regarder : `?view=custom&cam=45,-990,1.7,9,-951,22&h=14` (la tour des Ursulines), `cam=-221.2,-266.6,1.7,-200,-300,2` (boulevard des Résistants Fusillés).

![La tour des Ursulines](docs/captures/d254-ursulines.jpg)
![Une tour du boulevard des Résistants Fusillés](docs/captures/d254-resistants.jpg)

**Les remparts, lot 4 : les détails (6 novembre 2026)** (D255)
- Le grillage vert du terrain de sport se dresse au-dessus du mur du boulevard des Résistants Fusillés, comme sur tes photos.
- Petits trous d'écoulement au pied des grands murs.
- Les plaques qui sortaient du pied du mur rue de la Maladière ont disparu (c'était le trottoir de la rue d'en haut qui débordait).
- Pas de promenade sur les remparts.

![Le grillage du terrain de sport](docs/captures/d255-grillage.jpg)

**La tour des Ursulines éclairée la nuit (6 novembre 2026)** (D256)
- La nuit, la tour des Ursulines s'illumine d'une lumière chaude, du pied vers le haut, la Vierge blanche au sommet ; les autres tours et les murs restent dans l'ombre.
- À regarder : `?view=custom&cam=45,-990,1.7,9,-951,22&h=22`.

![La tour des Ursulines la nuit](docs/captures/d256-ursulines-nuit.jpg)

**Rue du Vieux Colombier : le mur et l'escalier (6 novembre 2026)** (D257)
- Le grand mur de schiste qui borde la rue du Vieux Colombier (absent des cartes, 4 m de haut) est en place, avec l'escalier de pierre de ta photo, sa rampe en fer et la petite construction à porte au sommet.
- À regarder : `?view=custom&cam=240,-705,1.7,233,-722,3&h=14`.

![L'escalier de la rue du Vieux Colombier](docs/captures/d257-escalier.jpg)

**Lycée militaire : l'enquête (6 novembre 2026)** (lot 0, rien de changé dans le jeu)
- Plan et relevés dans `docs/plans/lycee-militaire.md` : le bâtiment du jeu est 7 m trop bas (faîtage réel à 20 m, pavillons à 22 m), la cour d'honneur est fermée, le grand portail est un mur plein, l'entrée rue Gaston Joliet est barrée, la place d'armes et le bassin sont en pelouse.
- Ta photo 1 est la façade nord-ouest, sur l'axe du grand portail ; le site monte de 10 m du portail à la façade.
- Sept questions t'attendent à la fin du plan (§7).

![Le lycée militaire aujourd'hui dans le jeu](docs/captures/militaire-avant-aerien.jpg)

**Lycée militaire, lot 1 : volumes et toits (6 novembre 2026)** (D258)
- Le lycée a sa vraie forme et sa vraie hauteur, mesurées au LiDAR : trois grandes ailes de 20 m autour de la cour d'honneur, deux pavillons en pyramide au nord-ouest, la galerie basse à terrasse entre eux, le cloître le long de la cour, l'annexe autour de la petite cour sud-ouest.
- Les toits ont leurs tuiles vernissées : losanges jaunes, verts et rouges sur fond brun.
- La cour d'honneur a ses façades ; on n'y entre pas encore (le passage voûté viendra au lot 6).
- À regarder : `?view=militaire&h=14` (comme ta photo 1).

![Le lycée militaire depuis les pelouses](docs/captures/d258-facade-nw.jpg)

**Lycée militaire, lot 2 : façades (7 novembre 2026)** (D259)
- La façade d'entrée ressemble à ta photo : baies cintrées et passage voûté sur la galerie basse, balustrade à pots-à-feu sur la terrasse, pavillons à chaînes d'angle, hautes fenêtres à petits carreaux.
- Les toits ont leurs lucarnes et leurs cheminées, aux places mesurées au LiDAR.
- L'horloge : le LiDAR la montre au milieu du toit de l'aile du fond, côté cour, exactement dans l'axe du portail (c'est bien celle qu'on voit au-dessus de la balustrade sur ta photo). Cadran blanc, éclairé la nuit, drapeau au-dessus.
- La cour d'honneur a ses arcades de cloître.
- À regarder : `?view=militaire&h=14`, et la nuit `?view=militaire&h=22`.

![La façade d'entrée du lycée militaire](docs/captures/d259-facade-nw.jpg)

**Lycée militaire, lot 3 : les entrées (7 novembre 2026)** (D260)
- Avenue du 2e Dragons : le mur beige plein est remplacé par la grille sur muret ; le grand portail a ses piles à pots-à-feu et son arc en fer forgé « LYCÉE MILITAIRE ». Il est fermé : on ne passe pas, on ne l'escalade pas, mais on voit à travers.
- Rue Gaston Joliet : l'entrée est ouverte (vantaux rabattus, barrière levée, panneau « danger ») ; on entre à pied ou en voiture.
- Le bâtiment blanc de l'entrée est blanc et n'a plus de vitrine ; l'annexe a ses encadrements de fenêtres rouges.
- À regarder : `?view=custom&cam=497,114,1.7,507,104,5&h=14` (le grand portail) et `?view=custom&cam=530,-48,1.7,550,-22,3&h=14` (l'entrée).

![Le grand portail](docs/captures/d260-grand-portail.jpg)

**Lycée militaire, lot 4 : jardins, place d'armes, bassin (7 novembre 2026)** (D261)
- La place d'armes est en stabilisé clair (elle était en pelouse) ; l'allée de gravier monte du grand portail au passage voûté.
- Les parterres à la française sont devant la façade nord-est : quatre compartiments de gazon, ovales de gravier bordés de buis, ifs taillés aux coins, et le mât avec son drapeau.
- Le bassin rond est en eau, dans sa margelle de pierre ; on ne peut pas y entrer.
- Deux grands ifs en dôme encadrent le passage voûté, comme sur ta photo ; deux cônes derrière le grand portail.
- À regarder : `?view=custom&cam=690,70,1.7,640,40,6&h=14` (les parterres et le mât).

![Les parterres et le mât](docs/captures/d261-parterres-mat.jpg)

**Lycée militaire, lot 5 : les bâtiments modernes (7 novembre 2026)** (D262)
- Les bâtiments modernes de l'enceinte ont leurs vrais toits, mesurés au LiDAR : toits plats blancs pour les bâtiments d'enseignement (ils avaient de hautes croupes, 3 à 6 m trop hautes), toits végétalisés pour les deux bâtiments à patios, toit à deux pans bas pour le gymnase.
- Plus de vitrines de magasin sur les bâtiments du lycée.
- À regarder : `?view=custom&cam=560,240,45,630,150,10&h=14`.

![Les bâtiments modernes et le gymnase](docs/captures/d262-batiments-nord.jpg)

**Lycée militaire, lot 6 : le passage voûté (7 novembre 2026)** (D263)
- On entre maintenant dans la cour d'honneur à pied, par le passage voûté de la galerie d'entrée : un vrai tunnel en berceau, ouvert des deux côtés.
- L'enceinte est fermée partout sauf à l'entrée de la rue Gaston Joliet : deux trous de 3 m (au bout de la clôture de la rue Gaston Joliet, au portillon de la place Anatole de Charmasse) sont bouchés.
- Le lycée militaire est terminé (lots 0 à 6) : `?view=militaire&h=14`.

![Le passage voûté](docs/captures/d263-passage-dehors.jpg)

**Lycée militaire, finitions (7 novembre 2026)** (D264)
- Les angles des toits des pavillons ne débordent plus : la face nord-est du bâtiment était 2 à 3 m trop en retrait dans les données de l'IGN ; elle est recalée sur le toit mesuré au LiDAR.
- Devant la grille de l'avenue : massifs fleuris, ifs taillés, six drapeaux, talus de lierre derrière la grille.
- Sur les pelouses du glacis, les arbres des quatre alignements sont taillés en rideau.
- À l'entrée de la rue Gaston Joliet : deux barrières en X rouge et blanc (les voitures passent toujours).

![Les pavillons](docs/captures/d264-pavillons.jpg)

**Terrils des Télots (7 novembre 2026)** (D269)
- Les deux terrils de l'ancienne mine ont leur peau : grande face nue de schiste rose saumon sur le terril est, semée de petits arbres, plaques roses sur le terril ouest, schiste noir au pied.
- Un sentier en lacets monte au sommet de chacun (806 m et 719 m, 12 à 13 % de pente en moyenne, virages élargis et presque plats) : on y monte à vélo, en VTT, à pied, à moto et en voiture.
- Au sommet, la vue s'ouvre sur la ville (panorama comme à la Croix).
- À faire de ton côté : monter à vélo au sommet du terril est (`?at=201,3633&ride=velo`, le pied du sentier), regarder la vue vers la ville, et dire si la couleur rose te paraît juste.
- À regarder : `?view=telots`, `?view=telots-haut`, `?view=telots-lacets`.

![Des champs du sud](docs/captures/telots-apres-sud.jpg)
![Les lacets](docs/captures/telots-apres-lacets.jpg)

**Passants sur les terrils, et la carte retrouve ses couleurs (7 novembre 2026)** (D270)
- Des passants montent et descendent les deux sentiers en lacets ; au sommet, ils s'arrêtent pour regarder la ville. Les sentiers sont reliés au chemin qui monte par la face nord-est, à la piste de la rue des Télots, et entre eux par le pied sud.
- La carte et la minimap montrent les terrils : schiste rose, schiste noir, sentiers.
- Correction au passage : la carte n'avait plus que 5 couleurs (bâtiments vert pâle, rues bleues) depuis l'arrivée de la mer ; elle a retrouvé les siennes (bâtiments orangés, monuments rouges, chaussées grises, terrains).
- À faire de ton côté : ouvrir la carte et la minimap ; monter au sommet du terril est à pied et voir si des passants y sont.

![La carte](docs/captures/d270-carte.jpg)

**Une supercar unique au parking de la croix (8 novembre 2026)** (D276)
- Une supercar verte (Augusta Bibracte), seule de son espèce, garée sur le parking de la Croix de la Libération, face à la ville. Très vive (0 à 100 km/h en 3,2 s) mais plafonnée à 200 km/h comme les autres voitures.
- Au passage, les voitures refaites d'après photos : citadine, compacte, berline, break, petit SUV (D271 à D275).
- À faire de ton côté : monter à la croix, prendre la supercar et descendre en ville ; dire si elle se tient bien au doigt.

![La supercar](docs/captures/d276-supercar.jpg)

**Sportive à 240 km/h, supercar à 300 (8 novembre 2026)** (D283)
- Le plafond des voitures passe de 200 à 300 km/h : la sportive (Augusta Janus) atteint ≈ 240 km/h, la supercar (Augusta Bibracte) ≈ 300.
- La sportive a été réglée pour atteindre vraiment ses 240 km/h (sans cela, elle restait à 231) ; la supercar, plus stable à très haute vitesse (pneus arrière plus rigides).
- Les gendarmes restent bridés à 200 km/h en poursuite ; la moto sportive reste à 210.
- Les traits de vitesse sont pleins à 300 km/h au lieu de 200.
- Mesuré sur le téléphone : les tuiles arrivent à temps même à 300 km/h (0 image en retard), mais la conduite saccade (environ une image lente par seconde à 300 km/h, déjà sensible à 50 et 90 km/h depuis que le monde a grossi) : piste à traiter à part.
- À faire de ton côté : essayer la supercar sur la grande ligne droite au nord de la ville.

**Fluidité, lot 1 (8 novembre 2026)** (D284)
- La tuile la plus lourde à construire (au sud-ouest de la gare, sous le pont du chemin de fer) ne bloque plus l'image : son pire bloc passe de 56 ms à 2 ms sur PC, et son sol se construit presque deux fois plus vite. Le sol dessiné est identique.
- Le banc de test dit maintenant, pour chaque image lente, quelle partie du jeu a pris le temps (tuiles, passants, rendu…) et ce que Chrome a vu tourner.
- À faire de ton côté : après fusion, relancer `?bench=1&crowd=100&sim=1&fleet=1&fast=300` sur le téléphone et m'envoyer le JSON.

**Fluidité, lot 2 (8 novembre 2026)** (D285)
- Mesuré sur le téléphone après le lot 1 : à 300 km/h, 16 images lentes au lieu de 28, et la tuile 23_36 ne bloque plus (7 à 12 ms au lieu de 52 à 93).
- Le nouveau rapport a désigné le coupable suivant : le relief, qui reconstruisait d'un bloc les morceaux de terrain proches en roulant. Il se construit maintenant par tranches de 3 ms ; sur PC, son pire bloc passe de 50 à 13 ms à 90 km/h, et de 39 à 15 ms à 300 km/h.
- À faire de ton côté : après fusion, relancer `?bench=1&crowd=100&sim=1&fleet=1&fast=300` sur le téléphone et m'envoyer le JSON.

**La route de Chalon ne plonge plus dans la mer (8 novembre 2026)** (D286)
- La carte est agrandie de cinq carrés à l'est : l'anse qui coupait la route de Chalon 400 m avant le chemin des Ragots est comblée (la route montait, redescendait de 40 m jusqu'à la plage, puis remontait) ; le carrefour avec le chemin des Ragots est maintenant à 244 m de la mer au lieu de 129 m.
- Tout le golf d'Autun est à terre (26 ha). Il est encore dessiné comme une pelouse : ce sera l'étape suivante.
- Le reste de la ville n'a pas bougé : six carrés voisins (dont la gendarmerie) gardent exactement leurs données.
- Reste pour l'étape des impasses : après le chemin des Ragots, la route de Chalon continue 320 m puis finit au bord de la nouvelle falaise. Le plan et les questions sont dans `docs/plans/routes-impasses.md`.
- À faire de ton côté : rouler sur la route de Chalon depuis le rond-point de l'Eduen jusqu'au chemin des Ragots (`?at=1790,427&ride=voiture`), et ouvrir la carte autour du golf.

![Au volant dans l'anse, avant](docs/captures/d286-route-avant.jpg)
![Au volant dans l'anse, après](docs/captures/d286-route-apres.jpg)
![Vue haute, après](docs/captures/d286-haut-apres.jpg)

**Les routes qui finissaient à la mer sont fermées (8 novembre 2026)** (D287)
- 33 bouts de route coupés par la côte sont traités : chacun est raccourci 25 m après la dernière maison, le dernier parking ou le dernier chemin qu'il dessert, puis fermé par une barrière rouge et blanche, avec une aire de retournement quand la route est assez large. Un panneau bleu « voie sans issue » est posé au carrefour.
- Cinq bouts qui ne desservaient rien ont disparu (chemin du Vieux Moulin, chemin de la Maison Forestière Feuillée, trois petits tronçons) ; au-delà des coupes, l'herbe a remplacé l'enrobé, et la carte suit.
- L'avenue du Commandant de Neuchèze est gardée telle quelle : elle descend doucement jusqu'à la plage.
- Plus aucune route ne mène au bord d'une falaise sans barrière : un test le vérifie sur toute la carte.
- Exception : quatre routes proches du centre (Corps Franc Pommiès, Broye, Pierrefitte, Bois de Sapin) gardent leur longueur, parce que les essais des poursuites de police en dépendent ; elles s'arrêtent quand même à une barrière, avant la falaise.
- À faire de ton côté : aller au bout de la route de Chalon après le chemin des Ragots, et de la route de Beaune vers la mer (`?at=2206,1394&ride=voiture`).

![Route de Chalon, après](docs/captures/d287-chalon-apres.jpg)
![Route de Beaune, après](docs/captures/d287-beaune-apres.jpg)
![Panneau « voie sans issue »](docs/captures/d287-panneau.jpg)

**Le golf, lot 1 : le parcours (8 novembre 2026)** (D288)
- Le golf a son parcours : 14 greens avec leur drapeau jaune, 22 bunkers de sable, 10 départs, et des fairways tondus en bandes claires et foncées dans l'axe de chaque trou ; le rough reste en bordure et sous les arbres.
- Tout est relevé sur la photo aérienne de l'IGN ; tes photos ont servi à choisir les couleurs et l'allure (drapeaux, tonte).
- Prochain lot : le club-house, sa terrasse et l'entrée.
- À faire de ton côté : se promener sur le parcours (`?at=2143,140`).

![Vue haute](docs/captures/d288-golf-haut.jpg)
![Un fairway](docs/captures/d288-golf-fairway.jpg)

**Le golf, lot 2 : le club-house et l'entrée (8 novembre 2026)** (D289)
- Le club-house a ses toits de tuiles brunes, sa tente blanche et sa terrasse pavée face au green, avec huit tables, des chaises, quatre parasols et une haie fleurie.
- À l'entrée, sur le chemin des Ragots : le muret avec le panneau vert « Bienvenue – Golf municipal », et deux mâts à drapeaux devant le petit bâtiment d'accueil.
- À faire de ton côté : boire un verre en terrasse (`?at=2090,-70`) et passer devant l'entrée.

![Le club-house](docs/captures/d289-club-apres.jpg)
![La terrasse](docs/captures/d289-terrasse.jpg)

**Le golf, lot 3 : le practice (8 novembre 2026)** (D290)
- Le practice a sa rangée de 22 tapis verts sur dalles, son abri en bois, son allée de gravier, ses filets verts et trois cibles dans le terrain.
- À faire de ton côté : passer sous l'abri du practice (`?at=2105,-28`).

![Le practice](docs/captures/d290-practice.jpg)

**Le golf, lot 4 : les golfeurs (8 novembre 2026)** (D291)
- Quatre groupes de deux à quatre golfeurs font le tour des 14 trous, en poussant leur chariot ; ils s'arrêtent à chaque coup et se retrouvent autour du drapeau sur les greens. Trois joueurs s'entraînent au practice.
- Ils jouent de 8 h à 20 h, et pas sous la pluie.
- Limites : ils ne font pas de swing (ils restent debout aux coups) et ne réagissent pas au joueur.
- À faire de ton côté : aller voir un groupe vers 11 h (`?at=2036,-80&h=11`).

![Un groupe au drapeau](docs/captures/d291-golfeurs-green.jpg)
![Avec son chariot](docs/captures/d291-golfeurs-chariot.jpg)


**Une supercar des années 80 au golf (8 novembre 2026)** (D292)
- L'Augusta Sacrovir, rouge et seule de son espèce, garée devant le bâtiment d'accueil du golf. Poupe en persiennes, grand aileron, quatre feux ronds. 0 à 100 km/h en 4,1 s, 300 km/h, plus joueuse de l'arrière que la Bibracte.
- Le golf n'a pas encore de parking dessiné : elle est sur le gravier, à côté des mâts.
- À faire de ton côté : la prendre au golf (`?at=2110,-62`) et dire si l'arrière décroche trop ou pas assez.

![La Sacrovir](docs/captures/d292-sacrovir.jpg)

**L'hôtel de ville, suite : côtés, arrière, drapeaux et inscriptions (9 novembre 2026)** (D293)
- Les côtés et l'arrière suivent tes photos Street View : baies cintrées au rez, fenêtres sur consoles au premier étage, petits garde-corps en fer au second, corniche à modillons, chaînes d'angle, descentes d'eau, œils-de-bœuf sur les toits des ailes et lucarne de pierre au milieu de l'arrière. Les flancs du corps principal ont leurs trois travées, avec petites fenêtres d'entresol côté place et cartouches côté rue de l'Hôtel de ville.
- Rue Jeannin, 2 m plus bas que la place : le haut soubassement, les deux portes grises de service et l'entrée du milieu, avec son palier et ses deux volées le long du mur.
- Trois drapeaux comme sur ta photo : européen à gauche, tricolore au milieu sur un mât droit, Bourgogne à droite (c'était le drapeau rouge et bleu).
- « LIBERTE », « EGALITE », « FRATERNITE » dans les lunettes des baies du balcon ; « ASCENSEUR » et « HALLES » entre les arcades à gauche du perron.
- La cour, sans photo, reprend les travées des ailes.
- À faire de ton côté : faire le tour du bâtiment (`?at=66,102` côté place, `?at=21,131` rue Jeannin).

![Le côté est](docs/captures/d293-mairie-est.jpg)
![L'arrière, rue Jeannin](docs/captures/d293-mairie-arriere.jpg)
![Le côté ouest](docs/captures/d293-mairie-ouest.jpg)
![Drapeaux et devise](docs/captures/d293-mairie-drapeaux.jpg)

**L'hôtel de ville, suite : le perron (9 novembre 2026)** (D294)
- Le perron suit tes deux photos : les cinq marches du bas s'élargissent et contournent deux gros piédestaux, coins arrondis ; sur les piédestaux, des candélabres vert sombre à cinq globes, allumés la nuit ; rampes en fer forgé terminées en crosse ; jardinières fleuries.
- On marche enfin sur les marches (et non plus sur la pente cachée dessous) ; les murs d'échiffre et les piédestaux arrêtent le joueur.
- Les fleurs restent toute l'année.
- À faire de ton côté : monter le perron (`?at=35,61`) et regarder les candélabres la nuit (`?at=35,61&h=22`).

![Le perron de face](docs/captures/d294-perron.jpg)
![De biais](docs/captures/d294-perron-biais.jpg)
![La nuit](docs/captures/d294-perron-nuit.jpg)

**Panneaux de signalisation (9 novembre 2026)** (D295)
- 412 panneaux tirés du graphe routier : stops et cédez-le-passage aux carrefours, sens interdits au bout des rues à sens unique, limitations de vitesse (30, 50, 70, 80) là où la vitesse change, d'après OpenStreetMap.
- Sur le trottoir, à droite du conducteur, tournés vers lui ; jamais sur la chaussée ni dans un bâtiment.
- Une voiture les arrache comme les lampadaires et les feux ; à pied, on passe à côté.
- Pas encore : panneaux de zone 30, d'entrée de ville, de sens unique, panonceaux.
- À faire de ton côté : rouler en ville et dire s'il y en a trop, pas assez, ou mal placés (`?at=169,-187` : un stop et un sens interdit).

![Un stop et un sens interdit](docs/captures/d295-stop.jpg)
![Une limitation à 30](docs/captures/d295-30.jpg)

**Éclairage des monuments, lot 1 : les projecteurs, porte d'Arroux (9 novembre 2026)** (D297)
- Les monuments ne s'allument plus d'un bloc : de vrais projecteurs au sol, au pied de chaque pile, éclairent vers le haut. Le bas est vif, le haut s'assombrit, les flancs des piles et les coins que les faisceaux n'atteignent pas restent dans la nuit ; le dessous des arches prend la lumière.
- Les projecteurs se voient : petits boîtiers au ras du sol, lentille allumée, tache de lumière autour.
- Une seule teinte pour toute la ville (blanc chaud), allumé toute la nuit.
- La porte Saint-André suit (même modèle) ; son église, la cathédrale, Janus, Couhard, la Croix, les Ursulines, l'hôtel de ville et le théâtre municipal viendront après ta validation.
- À faire de ton côté : regarder la porte d'Arroux la nuit (`?at=-262,1060&h=22`) et dire si le contraste te va (plus fort au pied, plus sombre en haut, plus ou moins de couverture).

![Avant](docs/captures/d297-arroux-avant.jpg)
![Après](docs/captures/d297-arroux-apres.jpg)
![De près](docs/captures/d297-arroux-pres-apres.jpg)
![Porte Saint-André](docs/captures/d297-andre-apres.jpg)

**Éclairage des monuments, lot 2 : tous les monuments aux projecteurs (9 novembre 2026)** (D298)
- L'église Saint-André, la cathédrale, le temple de Janus, la Pierre de Couhard, la Croix de la Libération et la tour des Ursulines sont éclairés comme la porte d'Arroux : lumière qui part du pied, haut plus sombre, faces et coins hors des faisceaux dans la nuit, toits sombres.
- La cathédrale a ses projecteurs posés tout seuls le long des murs (un tous les 10 m environ) ; la flèche reste dans la pénombre, comme sur ta photo.
- Janus comme sur ta photo : deux faces éclairées de devant, l'arête du milieu plus sombre.
- La porte Saint-André est plus claire qu'au lot 1 (ta photo 2) ; son église a deux projecteurs au pied de la tour ronde (photo 3).
- La Croix n'est éclairée que par ses deux mâts, côté ville : vue du parking, sa face reste sombre. Dis-moi si tu veux un projecteur côté parking.
- À faire de ton côté : faire le tour la nuit (`?view=cathedrale-loin&h=22`, `janus`, `couhard`, `ursulines`, `croix-nord`, `andre`, avec `&h=22`).

![Cathédrale](docs/captures/d298-cathedrale-apres.jpg)
![Janus](docs/captures/d298-janus-apres.jpg)
![Saint-André](docs/captures/d298-andre-apres.jpg)
![Couhard](docs/captures/d298-couhard-apres.jpg)
![Ursulines](docs/captures/d298-ursulines-apres.jpg)

**Éclairage des monuments, lot 3 : hôtel de ville et théâtre municipal (9 novembre 2026)** (D299)
- Comme sur ta photo de la place : les façades de l'hôtel de ville et du théâtre municipal sont éclairées par en dessous, en lumière chaude ; les fenêtres allumées, les lanternes et les candélabres restent par-dessus ; toits noirs.
- Seules les façades sur la place (pas de photo de nuit des côtés).
- À faire de ton côté : regarder la place la nuit (`?view=municipal&h=22`, `?view=mairie&h=22`) et mesurer sur le téléphone (environ 11 000 triangles de plus dans la tuile de la place, la nuit).

![L'hôtel de ville](docs/captures/d299-mairie-apres.jpg)
![Le théâtre municipal](docs/captures/d299-municipal-apres.jpg)

**La Croix de la Libération éclairée côté parking (9 novembre 2026)** (D300)
- Un projecteur au sol entre le talus et les rochers éclaire la face tournée vers le parking ; les deux mâts côté ville restent.
- À faire de ton côté : arriver au parking la nuit (`?view=croix&h=22`).

![Avant](docs/captures/d300-croix-avant.jpg)
![Après](docs/captures/d300-croix-apres.jpg)

**Véhicules laissés : ils s'effacent quand on a quitté le quartier (9 novembre 2026)** (D301)
- Un véhicule laissé hors de sa place est oublié quand tu es resté à plus de 200 m pendant 45 s : une voiture, une moto ou un vélo d'une place y revient intact, une voiture volée ou abandonnée disparaît. On ne le voit jamais disparaître (200 m dépasse la distance d'affichage).
- Le dernier véhicule utilisé est toujours gardé, même après une sauvegarde et un chargement ; il redevient oubliable quand tu en prends un autre.
- Les épaves, les véhicules uniques et le petit train gardent leurs règles.
- À faire de ton côté : jouer et dire si 200 m et 45 s conviennent.

**Bâtiments spéciaux et monuments : plus de mur invisible au-dessus (9 novembre 2026)** (D302)
- Cathédrale, églises, mairie, théâtre, gare, lycées, Hexagone, Eduen, gendarmerie, base nautique, McDo, bowling, portes romaines, Janus, Couhard, croix, kiosque, monument aux morts… : leurs murs ont maintenant la hauteur de ce qui est dessiné, relevée case par case (flèche de la cathédrale comprise). En vol, on passe au-dessus ; on se pose sur leurs toits, on y roule, on glisse sur les pentes raides.
- Dans la rue, rien ne change : les murs arrêtent comme avant, et on n'escalade toujours pas le kiosque ni le monument aux morts.
- Pour un nouveau bâtiment spécial : `npm run hulls` refait le relevé (un test le réclame sinon).
- Reste : les lampadaires, arbres et voitures garées n'ont pas de hauteur ; une voiture qui vole au-dessus les heurte encore.
- À faire de ton côté : survoler et te poser sur quelques monuments, et mesurer sur le téléphone (`?bench=1`).

**Lampadaires, arbres, voitures garées : on les survole (9 novembre 2026)** (D303)
- Le mobilier, les arbres, les poteaux des monuments et les voitures garées ont maintenant une hauteur : une voiture qui vole au-dessus passe, au lieu de buter en plein ciel.
- Dans la rue, rien ne change pour les passants et la circulation. À pied, on peut sauter par-dessus un banc, une poubelle ou un potelet ; pas par-dessus une voiture.
- À faire de ton côté : sauter en voiture au-dessus de voitures garées et de lampadaires.

**Murets, haies et grilles : seulement ceux qui existent (9 novembre 2026)** (D304)
- Les clôtures de parcelle que le programme posait sur chaque limite de terrain, avec un matériau tiré au hasard, sont confrontées au relevé laser de l'IGN : on ne garde que celles où quelque chose dépasse vraiment du sol. 98 km → 31 km.
- Plus de murets au bord des chaussées ni de grilles en travers des rues ; dans les lotissements, les vraies haies et les vrais murs restent.
- Le matériau vient de la photo aérienne (vert : haie) et il est le même tout le long d'un côté de rue ; les trous d'1,2 m tous les 10 m sont refermés là où la haie continue.
- À faire de ton côté : te promener dans un quartier pavillonnaire et le long des routes de sortie, et dire s'il en reste de gênantes (ou s'il en manque).
![Avant](docs/captures/d304-clotures-rue-avant.jpg)
![Après](docs/captures/d304-clotures-rue-apres.jpg)

**Autun 3D dans DomoThib Games (23 novembre 2026)** (D305)
- Le jeu se construit aussi pour DomoThib (`npm run build -- --mode domothib`) et s'y déploie à chaque fusion dans `main` ; GitHub Pages continue en attendant la bascule.
- Dans DomoThib, ta partie et l'apparence de ton personnage sont enregistrées sur le serveur, à ton nom : tu les retrouves sur un autre écran. Réglages et lieux notés restent propres à chaque écran.
- Quand DomoThib met en pause (menu de sa poignée, application en arrière-plan, veille), le jeu s'arrête vraiment (image, son, horloge) et enregistre ; il repart à la reprise, sur l'écran que tu avais laissé.
- La poignée de DomoThib est en haut à droite ; sur la carte, « Lieux » et « Menu » se poussent pour lui laisser la place.
- Les données (≈ 105 Mo) sont rangées sous `public/immuable/<version>/` : DomoThib les garde en cache, et une partie se relance sans les retélécharger. Après une régénération des données : `python3 tools/data/data_version.py`.
- Jaquette provisoire (la mairie vue du Champ de Mars), à remplacer par la tienne (`public/jaquette.webp`, 640 × 360, 300 Ko au plus).
- À faire de ton côté : lancer le jeu depuis DomoThib sur le téléphone (poignée, pause par le menu de la poignée, reprise), reprendre la partie sur un autre écran, et l'essayer sur la tablette pour décider si elle peut être ajoutée aux écrans prévus.

**Chargement dans DomoThib : images de sols lues autrement (23 novembre 2026)** (D306)
- Dans DomoThib, le chargement s'arrêtait sur « ground/25_33_a.png : image illisible ». Les images (sols, carte, décalques) sont maintenant lues comme les autres données, avec un nouvel essai si le réseau ou le serveur flanche, et le code d'erreur dans le message si ça échoue encore.
- À faire de ton côté : relancer le jeu depuis DomoThib ; si un message d'erreur reste, me le donner tel quel (il dit maintenant la cause).

**Chargement dans DomoThib : moins de requêtes à la fois (23 novembre 2026)** (D307)
- Le chargement s'arrêtait sur « ground/25_33_a.png : 500 » : l'hôte des jeux refusait la rafale de fichiers du démarrage. Le jeu ne demande plus que six fichiers à la fois, et réessaie plus patiemment (jusqu'à 3,5 s).
- À faire de ton côté : relancer le jeu depuis DomoThib ; si l'erreur reste, il faudra les journaux du VPS (nginx et API) pour corriger l'hôte.

**Chargement dans DomoThib : l'erreur 500 venait du cache du navigateur (23 novembre 2026)** (D308)
- Les journaux du VPS l'ont montré : le serveur ne recevait même plus la demande de l'image. Une erreur du premier lancement avait été gardée par le navigateur pour un an (l'hôte des jeux marque tout ce qui est sous `immuable/` comme gardable un an, erreurs comprises).
- Le jeu, quand un fichier échoue, le redemande maintenant au serveur au lieu de relire le cache : l'erreur gardée disparaît d'elle-même au prochain lancement.
- À faire de ton côté : déployer, relancer depuis DomoThib. Côté DomoThib, l'hôte ne devrait garder un an que les réponses réussies (correction à faire dans `games.conf`).

**Plaisir de jeu, lot 1-1 : le sprint (24 novembre 2026)** (D309)
- La course existait déjà (joystick poussé presque à fond, Maj au clavier), mais elle se remarquait peu. Il y a maintenant un vrai **sprint** à 25 km/h : bouton rond « ≫ » au-dessus du bouton Sauter, ou F au clavier.
- Un appui l'allume (il devient ocre) : on sprinte dans la direction du joystick, même poussé à moitié, et le pouce droit reste libre pour regarder. Lâcher le joystick, ou toucher à nouveau le bouton, l'arrête.
- En sprint, la caméra s'élargit un peu, le personnage allonge la foulée et se penche ; un saut depuis un sprint porte un peu plus loin.
- Pas de jauge d'endurance pour l'instant (à voir plus tard).
- À faire de ton côté : sprinter dans le centre et dire si le bouton est bien placé, si la vitesse te plaît.
![Sprint](docs/captures/d309-sprint.jpg)

**Plaisir de jeu, lot 1-2 : guidage vers le repère et dernier véhicule (24 novembre 2026)** (D310)
- Quand tu poses un repère sur la carte, un **trait brique** te montre le chemin sur la minimap et sur la carte agrandie : par les rues en véhicule (sens uniques respectés), par les trottoirs et les chemins à pied.
- La distance affichée est celle du trajet, plus celle à vol d'oiseau. Si tu t'écartes du trait, il se recalcule ; il se recalcule aussi quand tu montes dans un véhicule ou que tu en descends.
- Ton **dernier véhicule** apparaît sur la minimap (une pastille bleu nuit, sur le bord s'il est loin) et sur la carte agrandie : plus besoin de chercher où tu l'as laissé.
- À faire de ton côté : poser un repère loin, y aller à pied puis en voiture, et dire si les chemins proposés sont bons.
![À pied](docs/captures/d310-guide-pied.jpg)
![En voiture](docs/captures/d310-guide-voiture.jpg)
![Carte agrandie](docs/captures/d310-guide-carte.jpg)

**Plaisir de jeu, lot 1-3 : sensations (24 novembre 2026)** (D311)
- **Grands sauts en véhicule** : quand un saut s'annonce long (15 m et plus), le temps ralentit pendant le vol, puis un bandeau s'affiche à la réception : « Saut 46 m ». Le ralenti se coupe dans les réglages (« Ralenti »).
- **Coups qui portent** : le temps se fige une fraction de seconde quand un coup de poing, de couteau ou de batte touche. Ça donne du poids aux coups.
- **Dérapages** en voiture (frein à main) : mesurés en mètres, avec un bandeau « Dérapage 42 m » à partir de 12 m.
- À faire de ton côté : sauter depuis les lacets des terrils ou une rampe de parking, faire déraper une voiture, et dire si le ralenti est trop long ou trop fort.
![Saut](docs/captures/d311-saut.jpg)

**Plaisir de jeu, lot 1-4 : carnet de records (24 novembre 2026)** (D312)
- Nouvel écran **🏆 Records** dans le menu pause : saut le plus long, vitesse maximale, roue arrière, roue avant, dérapage, temps tenu à 3 et à 5 étoiles, distances à pied et en véhicule.
- Les records sont gardés quand tu recommences une partie ; dans DomoThib, ils suivent ton compte comme ta partie.
- Quand tu bats un record, le bandeau l'annonce : « · record ! ».
![Records](docs/captures/d312-records.jpg)

**Plaisir de jeu, lot 1-5 : sons des pas et des passants (24 novembre 2026)** (D313)
- Les pas changent avec le sol : crissement sur le gravier et le schiste des terrils, froissement dans l'herbe, claquement sur les pavés, bruit habituel sur l'enrobé et les trottoirs.
- Dans une rue animée, on entend maintenant le murmure des passants (comme au marché), plus discret en voiture.
- À faire de ton côté : te promener avec le son (place du Champ de Mars, chemin du Vallon, pelouses, terrils) et dire ce que tu en penses. La page `?sounds` permet d'écouter chaque pas.

**Plaisir de jeu, lot 2-1 : halo lumineux la nuit et couleurs selon l'heure (24 novembre 2026)** (D314)
- **Le matin n'est plus le soir à l'envers** : l'aube est rose et douce, avec une brume plus proche ; le coucher est chaud et orangé.
- **Couleurs selon l'heure** : matin doux, midi franc (un peu plus de contraste), coucher chaud aux ombres violettes, nuit bleutée où les lumières restent chaudes.
- **Halo la nuit** autour des fenêtres allumées, des lampadaires, des façades éclairées par les projecteurs, des phares et du feu d'artifice : des anneaux nets autour des lumières, comme sur une affiche, plutôt qu'un flou. Rien de jour.
- Nouveau réglage **« Effets d'image »** : Aucun, Couleurs, Couleurs et halo (par défaut, à confirmer selon ton banc).
- **À faire de ton côté (important)** : passer le banc sur le téléphone selon le protocole de D314 (`?bench=1&fps=0`, puis `&post=0`, puis `&h=22`, puis 10 minutes de jeu de nuit) et m'envoyer les rapports. Me dire aussi si tu préfères les anneaux nets ou le halo continu (`?bloomsteps=0`), et si la nuit te paraît trop sombre ou trop bleue.
![Coucher, avant](docs/captures/d314-coucher-avant.jpg)
![Coucher, après](docs/captures/d314-coucher-apres.jpg)
![Hôtel de ville la nuit, avant](docs/captures/d314-mairie-nuit-avant.jpg)
![Hôtel de ville la nuit, après](docs/captures/d314-mairie-nuit-apres.jpg)
![Feu d'artifice](docs/captures/d314-feu-artifice.jpg)

**Plaisir de jeu, lot 2-2 : vent, nuages qui avancent, levers et couchers (24 novembre 2026)** (D315)
- **Du vent** dans la météo : calme dans la brume, léger par beau temps, fort sous l'orage, le plus souvent d'ouest. Les **nuages avancent** avec lui et changent lentement de forme ; la pluie et la neige penchent dans son sens.
- **Couchers et levers plus marqués** : du côté du soleil, l'horizon et la brume flamboient ; de l'autre côté, une bande bleu violet au ras de l'horizon et une bande rose au-dessus, les nuages roses. Le soleil couchant est plus orangé sur les façades, les ombres plus violettes. Le matin reste plus doux et plus rose que le soir.
- Nouveau réglage **« Ciel animé »** (Oui par défaut) : Non garde le ciel d'avant.
- À faire de ton côté : regarder un coucher de soleil en jeu (vers 19 h 30 en été), dos au soleil puis face à lui, et un jour de vent (orage) pour voir les nuages filer ; me dire si c'est trop rouge.
![Dos au soleil couchant, avant](docs/captures/d315-oppose-avant.jpg)
![Dos au soleil couchant, après](docs/captures/d315-oppose-apres.jpg)
![Face au soleil couchant](docs/captures/d315-soleil-apres.jpg)

**Plaisir de jeu, lot 2-3 : la mer vivante (24 novembre 2026)** (D316)
- **Des vagues** sur la mer autour de la ville, plus hautes par vent fort, dessinées en bandes nettes comme le reste.
- **Écume au rivage** : une nappe blanche qui monte et redescend sur la plage, et une ligne de vague qui arrive du large toutes les 7 à 8 secondes.
- **Reflets** : le ciel dans l'eau, un **chemin de paillettes** vers le soleil couchant (ou la lune la nuit), des crêtes blanches sous l'orage.
- Au passage, j'ai trouvé que l'écume d'avant ne s'était jamais vue : elle était posée du mauvais côté de la côte, sous la plage. C'est corrigé.
- Nouveau réglage **« Mer animée »** (Oui par défaut) : Non garde la mer plate d'avant.
- Les vagues sont calculées de la même façon pour l'affichage et pour le jeu : le jet-ski de la phase 5 pourra les suivre.
- À faire de ton côté : aller sur une plage (poser un repère au bord de l'eau sur la carte, par exemple à l'ouest de la ville, à 1,6 km de la place), regarder la mer le jour, au coucher et la nuit, et me dire si les vagues sont trop régulières.
![Sur la plage, avant](docs/captures/d316-plage-avant.jpg)
![Sur la plage, après](docs/captures/d316-plage-apres.jpg)
![Coucher face au large](docs/captures/d316-coucher-apres.jpg)
![Les trois nouveaux réglages de la phase 2](docs/captures/d316-reglages.jpg)

**Plaisir de jeu, lot 3-1 : l'argent (24 novembre 2026)** (D317)
- Ton **solde** s'affiche sous la date, à gauche ; chaque gain fait monter un « +250 € » ocre, chaque dépense un « −30 € » rouge.
- Un passant que tu **mets à terre** (renversé, frappé, touché) lâche **une fois sur trois de 5 à 40 €** : une liasse verte avec un petit faisceau, à ramasser en marchant dessus (elle disparaît au bout de 2 minutes). Une fois par passant ; pas pour ceux que la circulation renverse.
- **Mort** : l'hôpital envoie sa facture (10 % du solde, 1 000 € au plus), et **tu gardes tes armes** maintenant qu'elles vont s'acheter. **Arrestation** : amende de 15 % (2 500 € au plus), armes et véhicule confisqués comme avant. Pas de dette si tu n'as plus rien.
- Les **garages font payer** la réparation : 50 à 800 € selon les dégâts ; s'il te manque de l'argent, le garage le dit.
- La partie enregistrée garde ton argent (sauvegarde en version 6 ; une ancienne partie repart de 0 €). Une nouvelle partie repart de zéro ; les records restent.
- Rien à acheter encore : les magasins viennent aux lots 6 à 8 de la phase.
- À faire de ton côté : jouer un peu et dire si la place du solde te va, si les portefeuilles tombent trop souvent ou pas assez, et si les réparations sont trop chères.
![Le solde et un gain](docs/captures/pj3-argent.jpg)
![Des billets lâchés](docs/captures/pj3-billets.jpg)
![La facture de l'hôpital](docs/captures/pj3-mort-facture.jpg)
![Au volant](docs/captures/pj3-argent-voiture.jpg)

**Plaisir de jeu, lot 3-2 : les fiches des monuments, à relire (24 novembre 2026)** (D318)
- Les 20 fiches de la chasse aux monuments sont écrites dans `docs/fiches-monuments.md` : un texte court (600 caractères au plus), un « Le savais-tu ? » et les sources sous chacune.
- Je n'ai rien écrit sans source (Wikipédia et les ouvrages qu'il cite, base Mérimée, office de tourisme, la plaque de la Croix relevée pour le jeu). Quand les sources se contredisent, c'est noté sous la fiche.
- Il manque la date de l'hôtel de ville et deux « Le savais-tu ? » ; la gare est la fiche la plus maigre.
- À faire de ton côté : relire les fiches, corriger ce qui cloche, compléter les trous si tu sais, et dire si la gare reste dans la chasse.

**Plaisir de jeu, lot 3-3 : le carnet et les défis (24 novembre 2026)** (D319)
- Le menu pause a un **« 📖 Carnet »** à la place de « Records », avec deux onglets : **Défis** et **Records**. Les monuments et les objets cachés y auront leur onglet quand ils arriveront.
- **27 défis** : trois paliers (bronze 100 €, argent 300 €, or 800 €) pour chaque record. Par exemple un saut de 25, 50 ou 100 m, 120, 180 ou 250 km/h, 5, 25 ou 100 km à pied. Ils se gagnent pendant la partie : tes records d'avant ne comptent pas.
- Un défi gagné s'affiche en bandeau après celui de l'exploit (« Saut 62 m », puis « Défi argent : saut de 50 m »), et la prime arrive au solde.
- La découverte d'un lieu (monument, objet caché) passe par le même carnet : ce sera branché aux lots suivants.
- À faire de ton côté : dire si les paliers te semblent bien placés (trop faciles, trop durs).
![Un défi gagné](docs/captures/pj3-defi-bandeau.jpg)
![Le carnet, onglet Défis](docs/captures/pj3-carnet-defis.jpg)

**Plaisir de jeu, lot 3-4 : la chasse aux monuments (24 novembre 2026)** (D320)
- **Vingt monuments** à découvrir. Sur la carte agrandie, un « ? » gris marque chacun ; il devient une coche ocre une fois trouvé.
- Il suffit d'arriver devant, à pied ou en véhicule. Un bandeau « Découverte : Porte d'Arroux » s'affiche, la prime arrive au solde (600 € pour un grand monument, 300 € pour un petit, 5 000 € de plus pour les vingt), et un bouton **« 📖 Lire la fiche »** reste quelques secondes à l'écran.
- Dans le carnet, onglet **Monuments** : ceux que tu as trouvés, avec leur fiche (texte, « Le savais-tu ? », sources).
- Les fiches viennent directement de `docs/fiches-monuments.md` : corrige ce fichier, et le jeu suit.
- À faire de ton côté : relire les fiches et faire le tour de quelques monuments, en disant si la zone se déclenche trop tôt ou trop tard.
![Arrivée à la porte d'Arroux](docs/captures/pj3-decouverte.jpg)
![La fiche](docs/captures/pj3-fiche.jpg)
![Les « ? » sur la carte](docs/captures/pj3-carte-monuments.jpg)

**Plaisir de jeu, lot 3-5 : les pièces d'or sur les toits (24 novembre 2026)** (D321)
- **Trente statères d'or** sont cachés sur des toits : douze dans le centre, dix-huit ailleurs. Un tiers s'atteignent en grimpant un mur bas, un tiers en passant de toit en toit, un tiers demandent un saut ou un long chemin de toits.
- Elles ne sont pas sur la carte : on les **entend tinter** à moins de 25 m, plus fort en approchant. On les prend en passant dessus : 150 € chacune, 5 000 € de plus pour les trente.
- Dans le carnet, onglet **Pièces d'or** : le compte par quartier (le centre et quatre secteurs autour de la mairie).
- Le placement est calculé sur les vrais bâtiments, avec les règles d'escalade du jeu, et vérifié par un test.
- À faire de ton côté : chercher quelques pièces et dire si les difficiles sont vraiment atteignables, si le tintement aide assez.
![Une pièce sur un toit](docs/captures/pj3-piece.jpg)
![Le carnet, onglet Pièces d'or](docs/captures/pj3-carnet-pieces.jpg)

**Plaisir de jeu, lot 3-6 : les magasins et la nourriture (24 novembre 2026)** (D322)
- Devant un **commerce de bouche** (boulangerie, café, bar, kebab, McDonald's, restaurant, supérette, supermarché, station-service), à pied, le bouton **« Entrer »** ouvre un écran d'achat ; le jeu est en pause tant qu'il est ouvert.
- **Manger soigne tout de suite** : un café 2 € (+5 PV), un sandwich 7 € (+35), un menu 11 € (+60), un menu complet au restaurant 25 € (santé pleine)… Chaque commerce vend deux choses, selon son genre.
- Les **horaires** sont ceux de la ville vivante (D200). Fermé, le bouton dit « Fermé », et un appui affiche quand ça ouvre (« ouvre demain à 7 h »).
- Les **croix des pharmacies** coûtent maintenant 30 € et ne sont là qu'aux heures d'ouverture ; celles de l'hôpital restent gratuites.
- À faire de ton côté : dire si les prix et les soins te vont, et si l'on entre facilement dans les grandes surfaces (Leclerc, Intermarché).
![« Entrer »](docs/captures/pj3-boulangerie-entrer.jpg)
![L'écran d'achat](docs/captures/pj3-boulangerie-achat.jpg)

**Plaisir de jeu, lot 3-8 : les véhicules à acheter (24 novembre 2026)** (D323)
- **Dacia Autun** (Bellevue) et **Peugeot** (nord) vendent voitures et motos ; **Cycles Tacnet** et **Morvan Bike** vendent vélo, VTT et trottinette. De 200 € (vélo) à 30 000 € (sportive) ; tu choisis la couleur.
- Ton véhicule est **livré tout de suite devant le magasin**, et il est **à toi** : le prendre n'est pas un vol, il n'est jamais oublié où tu l'as laissé, et tu en as six au plus.
- **Détruit**, l'assurance le livre neuf devant le magasin une heure de jeu plus tard. Si tu es **arrêté** à son volant, il part à la **fourrière** : tu le récupères dans le carnet pour 300 €, devant la gendarmerie.
- Dans le carnet, onglet **Véhicules** : où ils sont, et un bouton pour poser le repère dessus.
- À faire de ton côté : en acheter un, le laisser, s'éloigner, revenir ; et dire si les prix te vont.
![Le concessionnaire](docs/captures/pj3-concession.jpg)
![Livrée](docs/captures/pj3-livraison.jpg)
![L'onglet Véhicules](docs/captures/pj3-carnet-vehicules.jpg)

**Plaisir de jeu, lot 3-7-1 : les armureries (25 novembre 2026)** (D324)
- **James** (au sud de la mairie) vend pistolet, fusil à pompe et fusil de précision, et leurs munitions ; le **Surplus Éduen** (avenue Charles-de-Gaulle) vend couteau, batte et fusil d'assaut, et ses balles. Aux heures des boutiques.
- Une arme achetée arrive chargée, en main. Les munitions se rachètent au chargeur.
- Les **caches ne reviennent plus** une fois prises : elles sont notées dans le carnet, onglet **Caches**.
- Suite : pistolet-mitrailleur, mitrailleuse, grenades, gilet pare-balles et fumigènes.
![Chez James](docs/captures/pj3-james.jpg)

**Plaisir de jeu, lot 3-7-2 : pistolet-mitrailleur et mitrailleuse (25 novembre 2026)** (D325)
- **Pistolet-mitrailleur** chez James (1 200 €) : il tire très vite, de près, sans grande précision.
- **Mitrailleuse** au Surplus Éduen (6 000 €) : bande de 100 balles, longue à recharger, et si lourde qu'on marche au pas en la portant.
- Les deux ont leur modèle en main, leur pose, leur son (page `?sounds`) et leurs munitions en vente. Les touches 1 à 9 choisissent l'arme.
![La mitrailleuse](docs/captures/pj3-lmg.jpg)
![Le Surplus Éduen](docs/captures/pj3-surplus.jpg)

**Plaisir de jeu, lot 3-7-3 : les grenades (25 novembre 2026)** (D326)
- Au **Surplus Éduen**, 150 € pièce, dix au plus.
- Grenade en main, **tiens le bouton rond** : la trajectoire s'affiche (petits cubes, point d'impact en rouge). **Relâche** : elle part là où tu regardes (regarde plus haut pour lancer plus loin, environ 20 m sur le plat), rebondit, roule, et **explose au bout de 3 secondes**, comme une voiture qui explose : blessures, véhicules abîmés, police prévenue.
- À faire de ton côté : en lancer quelques-unes et dire si la portée et la mèche te vont.
![L'arc de lancer](docs/captures/pj3-grenade-arc.jpg)
![L'explosion](docs/captures/pj3-grenade-explosion.jpg)

**Plaisir de jeu, lot 3-7-4 : gilet pare-balles et fumigènes (25 novembre 2026)** (D327)
- **Gilet pare-balles** au Surplus Éduen (500 €) : il prend la moitié de chaque balle tant qu'il lui reste des points ; une barre bleue sous la santé. Détruit à la mort, confisqué à l'arrestation.
- **Fumigènes** (80 €) : on les lance comme une grenade ; le nuage dure 12 s, et à moins de 7 m la police ne te voit plus et ne te tire plus dessus.
- **Phase 3 terminée côté code** (D317 à D327). À faire de ton côté : relire les fiches des monuments, et jouer : argent, carnet, magasins, véhicules, armes.
![Gilet et fumigène](docs/captures/pj3-fumigene.jpg)

**Plaisir de jeu, phase 4, lot 1 : les événements et le vol à l'arraché (25 novembre 2026)** (D328)
- La ville a maintenant un **directeur d'événements** : de temps en temps, quelque chose se passe près de toi, puis se termine tout seul si tu ne fais rien. Premier événement : **le vol à l'arraché**.
- Un passant rejoint quelqu'un qui porte un sac, le lui **arrache** et s'enfuit en courant ; la victime tombe, crie, une **bulle « Au voleur ! »** apparaît au-dessus d'elle (au bord de l'écran, avec une flèche, si c'est hors champ), et elle montre le voleur du bras. Sur la minimap : un « ! » ocre pour la scène, un point rouge pour le voleur.
- Le voleur court plus vite que toi, moins vite que ton **sprint** : touche-le en sprintant (il est **plaqué**), frappe-le ou renverse-le, et le **sac tombe**. Ramasse-le, puis **« Rendre »** près de la victime : « Merci ! » et **100 à 250 €**. Ou **« Fouiller »** : tu gardes ce qu'il contient (30 à 120 €), mais si quelqu'un te voit, c'est un vol (une étoile).
- Arrêter le voleur n'est pas une agression ; le tuer reste un meurtre.
- Les passants **fuient vraiment** maintenant : après un coup, un tir, un meurtre, ils choisissent les rues qui les éloignent de la scène, au lieu de seulement faire demi-tour.
- Carnet : nouvel onglet **« Faits divers »**, avec trois défis (voleurs rattrapés, fugitifs arrêtés, bonnes actions) et le **journal du jour** (« Vol à l'arraché, rue du Général André Demetz · sac rendu »).
- Nouveau réglage **« Événements »** : Aucun, Rares, Normaux (par défaut), Fréquents. Pour essayer tout de suite : `?event=vol`.
- Honnêtement : avec un seul événement pour l'instant, on voit un vol toutes les 8 à 10 minutes au centre. Le rythme viendra avec les suivants (pickpocket et chien échappé au lot 2).
- À faire de ton côté : jouer au centre avec `?event=vol`, et dire si la scène se lit bien sur le téléphone (distance, bulle), si le voleur est trop rapide ou trop lent, si la prime te va.
![Le vol](docs/captures/pj4-vol-arrache.jpg)
![Le sac au sol](docs/captures/pj4-vol-sac.jpg)
![« Rendre »](docs/captures/pj4-vol-rendre.jpg)
![Merci, et le premier défi](docs/captures/pj4-vol-merci.jpg)
![Le carnet, onglet Faits divers](docs/captures/pj4-carnet-faits.jpg)

**Plaisir de jeu, phase 4, lot 2 : le pickpocket et le chien échappé (25 novembre 2026)** (D329)
- **Pickpocket** : quand tu marches dans une rue animée avec de l'argent sur toi, quelqu'un te frôle et te prend 10 % de ton solde (20 à 200 €) : « −80 € », bulle « Hé ! Mon portefeuille ! » au-dessus de toi. Il s'éloigne l'air de rien, puis se met à courir dès que tu te retournes vers lui ou que tu cours. Rattrape-le (plaque-le en sprint, frappe-le) : il lâche les billets, ton argent **plus 50 €**.
- **Chien échappé** : un promeneur lâche la laisse ; le chien file au galop, aboie, s'arrête renifler, son maître lui court après en criant son nom. Si tu lui cours dessus, il détale ; **approche-le au pas** (il s'arrête, curieux), puis **« Attraper »**, et ramène-le en laisse à son maître : **« Rendre »**, « Merci ! », 60 à 120 €. Une voiture qui le frôle l'effraie pour de bon (il n'est jamais blessé).
- Plaquer un fuyard marche maintenant même quand tu étais déjà collé à lui (avant, il trébuchait au contact et le plaquage ne passait pas).
- Un pickpocket rattrapé compte comme un voleur rattrapé ; un chien rendu, comme une bonne action (carnet, « Faits divers »).
- Pour essayer tout de suite : `?event=pickpocket` (dans une rue animée, avec de l'argent : `&money=500`) et `?event=chien`.
- À faire de ton côté : dire si la part volée (10 %) te va, si le pickpocket se remarque assez, si le chien est trop farouche ou trop facile.
![Pickpocket](docs/captures/pj4-pickpocket.jpg)
![Les billets lâchés](docs/captures/pj4-pickpocket-billets.jpg)
![Argent récupéré, premier défi](docs/captures/pj4-pickpocket-recupere.jpg)
![Le chien, sa maîtresse accourt](docs/captures/pj4-chien-attraper.jpg)
![En laisse jusqu'à sa maîtresse](docs/captures/pj4-chien-rendre.jpg)
![« Merci ! »](docs/captures/pj4-chien-merci.jpg)

**Plaisir de jeu, phase 4, lots 3 et 4 : l'accident et la course-poursuite (25 novembre 2026)** (D330, D331)
- **Accident** : un peu plus loin devant toi, deux voitures de la circulation de travers, cabossées, **feux de détresse** ; leurs conducteurs sont descendus et **se disputent** (« Vous m'avez coupé la route ! », « C'est vous qui avez freiné ! »), en se montrant du doigt ; des curieux regardent, téléphone à la main ; ça **klaxonne** derrière. Une minute plus tard, une **patrouille** arrive sirène, se gare ; un gendarme fait le **constat** (« Bonjour, vos papiers. »), puis « Circulez ! » et chacun repart. Tu peux **prendre une des voitures** (personne au volant : son conducteur crie « Ma voiture ! »). Plus fréquent sous la pluie.
- **Course-poursuite** : surtout le soir, une voiture rapide **passe près de toi** toutes sirènes derrière elle (une ou deux gendarmeries) ; elle grille les feux, prend les sens interdits. Soit elle s'échappe, soit elle se fait coincer : le conducteur se rend **les mains en l'air**, ou s'enfuit **à pied** et un gendarme lui court après, l'arrête et l'emmène dans la voiture. **Aide la police** (percute sa voiture, plaque-le à pied) : **prime de la gendarmerie, 500 €**, et un « fugitif arrêté » au carnet.
- Sous le capot : chaque voiture de police peut maintenant poursuivre **sa propre cible** (pas seulement toi), ce qui sert aussi à la patrouille de l'accident.
- Pour essayer tout de suite : `?event=accident` et `?event=poursuite` (avec la circulation allumée).
- À faire de ton côté : dire si les accidents sont trop rares ou trop fréquents, si la police n'arrête pas le fugitif trop vite (mesuré : 5 arrestations sur 7, en 45 à 70 s), si 500 € te va.
![Accident : la dispute](docs/captures/pj4-accident.jpg)
![Accident : le constat](docs/captures/pj4-accident-constat.jpg)
- Pas de capture de la poursuite : le rendu des captures est trop lent pour une voiture à 50 km/h (elle est déjà sortie du cadre). À voir sur le téléphone avec `?event=poursuite&h=21`.

**Plaisir de jeu, phase 4, lots 5 et 6 : le malaise et la rixe (25 novembre 2026)** (D332, D333)
- **Malaise** : devant toi, un passant s'arrête, la main sur la poitrine, et s'effondre. Quelqu'un se penche sur lui (« Monsieur, ça va ? »), un autre appelle les secours. Une minute plus tard, le **fourgon des pompiers** arrive, sirène deux tons (il vient du côté de la caserne de l'avenue André Frenaud) ; deux pompiers s'agenouillent près de lui, puis il se relève, ou ils l'emmènent dans le fourgon. Tu peux **l'aider** avant eux : **« Aider »**, tu mets un genou à terre quelques secondes, il reprend ses esprits : « Merci… ça va mieux. », **80 €**.
- **Rixe** : le soir, surtout le vendredi et le samedi, devant un bar ou un restaurant, deux ou trois personnes se disputent (« Qu'est-ce que tu regardes ? »), puis se battent **aux poings**, des curieux regardent. Une patrouille finit par arriver : l'un s'enfuit, l'autre lève les mains et part dans la voiture. Tu peux les **séparer** (**« Séparer »**, 50 €), ou t'en mêler : frapper l'un d'eux est une agression, et il s'en prend alors à toi.
- Nouveau véhicule : le **fourgon des pompiers** (rouge, bande blanche, POMPIERS sur les flancs, gyrophares bleus) ; nouvelles poses : main sur la poitrine, effondré, à genoux, poings levés.
- Garée sur une scène, une voiture de police ou de pompiers garde ses gyrophares mais **coupe sa sirène**.
- Pour essayer tout de suite : `?event=malaise` et `?event=rixe&h=21` (avec la circulation allumée).
- À faire de ton côté : écouter la sirène des pompiers (page `?sounds`), dire si les pompiers arrivent assez vite (environ 1 min 10), si la rixe se remarque assez, si les coups reçus (8 points de vie) sont trop forts.
- Honnêtement : dans la capture, le fourgon des pompiers n'est pas arrivé à temps (coincé dans la circulation, il ne double pas), et le malade s'est relevé seul au bout de 2 minutes ; dans les essais, c'est une fois sur trois. Dis-moi si tu le vois souvent : je le ferai naître plus près.
![Malaise : un passant s'est effondré, une passante se penche sur lui](docs/captures/pj4-malaise.jpg)
![Le bouton « Aider »](docs/captures/pj4-malaise-aider.jpg)
![Rixe devant une terrasse, le soir](docs/captures/pj4-rixe.jpg)
![« Gendarmerie ! On se calme ! » : l'un lève les mains, l'autre s'enfuit](docs/captures/pj4-rixe-gendarme.jpg)

**Plaisir de jeu, phase 4, lots 7 et 8 : conducteurs, mariage, feu de poubelle (26 novembre 2026)** (D334, D335)
- **Conducteur énervé** : tu accroches une voiture en roulant doucement ; une fois sur quatre, elle s'arrête, klaxonne, et le conducteur descend te dire sa façon de penser (« Non mais ça va pas ?! »). Reste sans bouger : il se calme (« Bon… faites attention ! ») ; reste collé à lui à pied : il te bouscule ; repars : il te suit en klaxonnant.
- **Livreur pressé** : le matin, une camionnette arrive à fond en klaxonnant, pile en double file devant toi, le livreur court livrer et revient. Tu peux lui prendre sa camionnette pendant ce temps.
- **Accident en direct** : une voiture fonce vers toi en grillant les feux ; une fois sur deux environ, elle percute une autre voiture pour de vrai, et c'est la scène d'accident (dispute, patrouille, constat).
- **Mariage** : le samedi après-midi à l'hôtel de ville, des invités endimanchés, les mariés qui sortent sous les applaudissements et les cloches, puis le cortège qui part en klaxonnant sans arrêt (la voiture des mariés est blanche).
- **Feu de poubelle** : le soir, une corbeille de rue prend feu, des curieux regardent, les pompiers viennent l'éteindre. Ne t'approche pas trop : ça brûle.
- Pour essayer : `?event=enerve`, `?event=livreur&h=9`, `?event=chauffard`, `?event=mariage&h=15&at=26,22`, `?event=feu&h=21` (avec la circulation).
- À faire de ton côté : dire si le conducteur énervé ne revient pas trop souvent, si les klaxons du cortège ne sont pas pénibles, si le feu se voit assez ; écouter les applaudissements (page `?sounds`).
- Captures imparfaites : la bulle du conducteur énervé est à moitié cachée par le bandeau d'un monument découvert en chemin ; le cortège qui part ne se lit pas sur une image fixe (pas gardée) ; l'accident en direct n'a pas eu de choc pendant la capture (pas d'image).
![Conducteur énervé : « Vous avez vu ma voiture ? »](docs/captures/pj4-enerve.jpg)
![Livreur pressé : la camionnette en double file, « Un colis ! Signez là »](docs/captures/pj4-livreur.jpg)
![Mariage : les invités sur le parvis de l'hôtel de ville](docs/captures/pj4-mariage.jpg)
![Feu de poubelle, le soir](docs/captures/pj4-feu.jpg)
![Les pompiers arrivent : « On s'en occupe, reculez ! »](docs/captures/pj4-feu-pompiers.jpg)

**Plaisir de jeu, phase 4, lots 9 et 10 : le braquage, et le bilan de la phase (26 novembre 2026)** (D336, D337)
- **Braquage** (avec ton accord) : le soir, un homme cagoulé sort en courant d'un commerce ouvert, pistolet à la main ; l'alarme sonne, le commerçant crie « Au voleur ! Il a une arme ! ». Si tu le menaces d'une arme ou que tu lui coupes la route, il s'arrête et **te tire dessus** (trois coups au plus, 12 points chacun). Plaque-le : il lâche son pistolet (tu peux le ramasser), lève les mains, une patrouille l'emmène : **800 €**.
- **Carnet « Faits divers »** : nouvelle section « Déjà vu en ville » : les treize sortes de faits divers, combien de fois tu as vu chacune, « ? » pour celles que tu n'as pas encore vues.
- **Phase 4 terminée côté code** : treize événements (le tableau est dans D337). Les fréquences restent celles du plan : c'est à toi de dire, en jouant, ce qui revient trop ou pas assez.
- **À faire de ton côté** (protocole dans D337) : le banc `?bench=1&crowd=100&sim=1&traffic=20&events=1` sur le téléphone (et sans `&events=1` pour comparer), puis vingt minutes de jeu avec « Événements : Fréquents ».
- Pour essayer le braquage : `?event=braquage&h=20`.
![Braquage : le commerçant crie « Au voleur ! Il a une arme ! » (le braqueur, lui, est caché derrière le personnage sur cette capture)](docs/captures/pj4-braquage.jpg)

**Grand Theft Autun : nom, jaquette, écran de chargement, arrivée en train (26 novembre 2026)** (D338, plan `docs/plans/lancement.md`)
- Le jeu s'appelle **Grand Theft Autun** (DomoThib le lit dans `domothib.json` : rien à changer de son côté ; l'identifiant `autun-3d` et les sauvegardes restent).
- **Logo et jaquette provisoires** : faits avec une police de repli, la police des titres de GTA (Pricedown) n'étant pas téléchargeable d'ici. Dépose le fichier dans `.cache/fonts/` et lance `python3 tools/logo/make_art.py` : logo et jaquette sont refaits.
- **Écran de chargement** : huit captures du jeu qui défilent (zoom lent, fondu), le logo, l'avancement, puis « Touche l'écran pour jouer ».
- **Nouvelle partie** : à la gare, 8 h 12. Un autorail TER entre en gare, s'arrête le long du quai 1, le personnage descend (cinématique de 26 s, un toucher la passe). Puis le prologue « Le retour » : SMS de Jojo, objectif, repère jusqu'au café du Champ de Mars, trois répliques, « Prologue terminé ». La partie en cours reprend directement, comme avant.
- Textes du prologue à relire dans `src/core/story.ts`.
- À faire de ton côté : fournir la police ; lancer une nouvelle partie sur le téléphone (chargement, cinématique, marche jusqu'à Jojo) ; dire si le rythme des plans et les textes te vont.
![Chargement](docs/captures/d338-chargement.jpg)
![Touche l'écran](docs/captures/d338-touche-pour-jouer.jpg)
![Le train approche](docs/captures/d338-intro-train.jpg)
![Le train passe](docs/captures/d338-intro-quai.jpg)
![La descente](docs/captures/d338-intro-descente.jpg)
![SMS de Jojo](docs/captures/d338-sms-jojo.jpg)
![Prologue terminé](docs/captures/d338-prologue-fin.jpg)

**Police du titre : Anton (26 novembre 2026)** (D339)
- Pricedown étant payante, le logo et la jaquette sont faits avec **Anton**, police libre que tu as choisie parmi huit. Le fichier est dans le dépôt : `python3 tools/logo/make_art.py` refait tout.
![Jaquette et logo](docs/captures/d339-intro-logo.jpg)

**Guidage en véhicule : le trait n'apparaissait pas sur la minimap (12 décembre 2026)** (D340)
- Cause principale : en véhicule, le repère se rattachait à la route la plus proche même quand on ne peut pas y entrer (par exemple un sens unique qui sort d'une impasse, près du Champ de Mars). Il n'y avait alors aucun itinéraire, donc aucun trait. Le repère et le départ ne se rattachent plus qu'au réseau où l'on peut circuler.
- Le départ est aussi cherché jusqu'à 300 m d'une rue (au lieu de 80 m), et le dernier trait reste affiché quand un recalcul échoue au lieu de disparaître.
- Sur 400 trajets au hasard : 396 itinéraires en véhicule au lieu de 355.
- Le compteur de vitesse ne recouvre plus le bas de la minimap, et le trait a un liseré sombre pour mieux se détacher des toits.
- À faire de ton côté : essayer en voiture et à moto sur le téléphone, dire si la place du compteur et la lisibilité du trait te vont.
![En voiture, repère près du Champ de Mars ; en voiture et à pied, repère au nord-ouest](docs/captures/d340-guidage-vehicule.jpg)

**Police : moins vite alertée, étoiles selon la gravité (13 décembre 2026)** (D341)
- **Un crime sans témoin n'est plus signalé.** Un passant ne témoigne que s'il voit la scène, sans mur entre lui et toi, à moins de 25 m. Un coup de feu ou une explosion s'entendent aussi de près. La victime qu'on vient de frapper ou de renverser ne compte pas comme témoin, sauf le conducteur à qui on prend sa voiture.
- **Tout le monde n'appelle pas** : environ un témoin sur trois pour un passant renversé, plus de la moitié pour une agression, toujours pour un meurtre ou une arme. **Un témoin tué avant la fin de son appel (6 s) n'appelle plus.**
- **Les étoiles suivent la gravité, plus le cumul** : renverser dix passants ou percuter dix fois la police reste une étoile. ★ délits (vol, passant renversé, agression, vitesse ou feu rouge devant la police) ; ★★ refus d'obtempérer, coup de feu, explosion, gendarme frappé, meurtre ; ★★★ tirer sur un gendarme, ou trois meurtres en deux minutes ; ★★★★ gendarme tué ; ★★★★★ second gendarme tué, ou six meurtres en deux minutes.
- À faire de ton côté : jouer un moment (agressions dans une ruelle vide, puis devant du monde ; une course qui renverse des passants ; une fusillade) et dire si la police te semble maintenant trop, ou pas assez, présente. Les rayons et les probabilités se règlent facilement.
