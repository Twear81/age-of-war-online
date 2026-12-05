# Game design

Toutes les valeurs ci-dessous viennent de `shared/src/data/` : **c'est le code qui fait foi**.
Les tableaux sont générés par `npx tsx scripts/design-tables.ts` (à recoller ici à chaque changement d'équilibrage).
L'analyse du genre qui a guidé cette version est dans [reference-analysis.md](reference-analysis.md).

## Terrain

- Une ligne horizontale de `fieldWidth = 1700` unités de monde (axe X uniquement), soit **un écran et un tiers** :
  les armées se rencontrent vite, la caméra du client défile un peu (bords de l'écran, flèches, mini-carte).
- Base du joueur 0 en `x = 80` (gauche), base du joueur 1 en `x = 1620` (droite), largeur `90`.
- Les unités apparaissent à `spawnOffset = 64` devant leur base et marchent vers la base adverse.
- Distances (portée, contact, espacement) mesurées **bord à bord** : `|xa − xb| − (largeurA + largeurB) / 2`.

## Déroulement d'un pas de simulation (20 pas/s)

1. **Revenu passif** : chaque joueur gagne `passiveGoldPerSecond` de **son âge** × `dt`.
2. **Production** : la tête de file décompte son temps ; une fois prête, elle apparaît si aucun allié
   n'occupe le point d'apparition (sinon elle attend). Une seule unité sort par pas et par joueur.
3. **Recharges** : unités, tourelles et attaque spéciale.
4. **Combat**, résolu **simultanément** (tous les coups sont choisis, puis appliqués) :
   - chaque unité cible l'**ennemi le plus proche à portée** ; à défaut, la **base adverse** si elle est à portée ;
   - une unité qui a une cible ne bouge pas ; elle frappe dès que sa recharge est à 0 ;
   - chaque **tourelle installée** (un tir par emplacement) vise l'ennemi le plus proche à portée de sa base ;
   - chaque **vague d'attaque spéciale** due frappe toutes les unités ennemies de sa zone.
5. **Morts et récompenses** : une unité à 0 PV est retirée ; son tueur gagne `goldReward` et `xpReward`.
6. **Déplacement** : les unités sans cible avancent à leur vitesse, sans dépasser l'allié de devant
   (espacement `allyGap = 4`), sans traverser un ennemi, sans entrer dans la base adverse.
   Une unité à distance bloquée derrière un allié tire si un ennemi est à portée.
7. **Victoire** : une base à 0 PV perd. Les deux au même pas : match nul.

Les attaques à distance sont **instantanées** (pas de projectile simulé) ; le client dessine un projectile
cosmétique (`projectile = true` pour toute unité de portée ≥ 40).

## Économie

| Paramètre                | Valeur                                             |
| ------------------------ | -------------------------------------------------- |
| Or de départ             | 175                                                |
| Revenu passif            | selon l'âge (2,5 → 120 or/s)                       |
| Récompense de kill       | `goldReward` de l'unité tuée (= 1,3 × son coût)    |
| File de production       | 5 unités max, l'or est débité à l'achat            |
| Annulation (file)        | 100 % du prix rendu, même en cours de production   |
| Revente de tourelle      | 50 % du prix                                       |
| Emplacements de tourelle | 1 offert, puis 400 / 2000 / 8000 or (4 au maximum) |

## Expérience et âges

- XP gagnée : `0,5` par point de dégât **infligé**, `0,25` par point de dégât **subi** (unités et base),
  plus `xpReward` de chaque unité tuée.
- L'XP est **cumulative** (non consommée par l'évolution).
- `evolve` passe à l'âge suivant si `xp ≥ xpToNextAge`. La base gagne la différence de PV max entre les deux âges.
- On ne peut produire que les unités de **son âge courant** et acheter que ses tourelles. Les tourelles déjà
  installées restent en place après une évolution ; les unités en file sortent normalement.
- Le **dernier âge** ajoute une 4ᵉ unité, d'élite (touche `4`).
- Repère d'équilibrage : d'un âge à l'autre, coûts × ~3,3, PV × ~3,1, dégâts × ~2,8 ; une unité d'un âge
  supérieur vaut largement plusieurs unités du même rôle de l'âge précédent. Les unités sont volontairement
  **chères et solides** (catalogue × 1,5 en coût, × 1,6 en PV et dégâts, `UNIT_COST` / `UNIT_STRENGTH`) :
  moins nombreuses, chaque achat pèse face aux tourelles. Une partie entre bots
  (`npx tsx scripts/balance.ts`) atteint le dernier âge en ~13 min.

## Attaque spéciale

- Une par âge, **gratuite**, recharge de 60 s (prête en début de partie et non remise à zéro par l'évolution).
- Frappe **toutes les unités ennemies** situées à moins de `reach = 1000` du centre de sa base
  (un peu plus de la moitié du terrain), en `pulses = 6` vagues espacées de `0,5 s`.
- Ne touche jamais les bases ni les alliés. Les kills rapportent or et XP comme les autres.

## Tourelles

- Chaque base a **1 emplacement** au départ ; `buySlot` en ajoute (prix croissants), jusqu'à **4**.
- `buyTurret` installe une tourelle **de l'âge courant** dans un emplacement libre (le premier par défaut).
- `sellTurret` revend la tourelle d'un emplacement pour 50 % de son prix ; l'emplacement reste acquis.
- Toutes les tourelles tirent depuis la base, portée mesurée depuis son bord.

## Valeurs

### Âges

| Âge | Nom         | XP pour évoluer | PV max base | Or passif/s | Attaque spéciale     |
| --- | ----------- | --------------- | ----------- | ----------- | -------------------- |
| 0   | Préhistoire | 2100            | 1000        | 2,5         | Pluie de météores    |
| 1   | Médiéval    | 8400            | 2200        | 6           | Pluie de flèches     |
| 2   | Renaissance | 31000           | 4800        | 16          | Barrage d'artillerie |
| 3   | Moderne     | 112000          | 10500       | 45          | Frappe aérienne      |
| 4   | Futur       | —               | 23000       | 120         | Laser orbital        |

### Unités

| Id            | Nom                | Âge | Rôle     | Coût  | PV     | Dégâts | Portée | Rech. | Vit. | Prod. | Or    | XP    | Larg. |
| ------------- | ------------------ | --- | -------- | ----- | ------ | ------ | ------ | ----- | ---- | ----- | ----- | ----- | ----- |
| clubman       | Massier            | 0   | mêlée    | 23    | 88     | 14     | 4      | 1     | 55   | 1     | 30    | 30    | 22    |
| slinger       | Frondeur           | 0   | distance | 38    | 64     | 10     | 150    | 1,2   | 52   | 1,5   | 49    | 40    | 20    |
| dinoRider     | Dompteur de raptor | 0   | lourde   | 150   | 480    | 42     | 6      | 1,6   | 42   | 4     | 195   | 120   | 36    |
| swordsman     | Homme d'armes      | 1   | mêlée    | 75    | 272    | 38     | 4      | 1     | 56   | 1,2   | 98    | 80    | 24    |
| archer        | Archer             | 1   | distance | 113   | 192    | 27     | 170    | 1,2   | 53   | 1,8   | 147   | 100   | 22    |
| knight        | Chevalier          | 1   | lourde   | 450   | 1520   | 112    | 8      | 1,6   | 46   | 4,5   | 585   | 300   | 42    |
| duelist       | Bretteur           | 2   | mêlée    | 240   | 832    | 104    | 4      | 0,9   | 58   | 1,4   | 312   | 210   | 24    |
| musketeer     | Mousquetaire       | 2   | distance | 360   | 576    | 77     | 190    | 1,4   | 54   | 2     | 468   | 260   | 22    |
| cannon        | Couleuvrinier      | 2   | lourde   | 1425  | 3840   | 272    | 140    | 2,2   | 34   | 5     | 1853  | 780   | 48    |
| commando      | Commando           | 3   | mêlée    | 750   | 2560   | 272    | 6      | 0,8   | 60   | 1,6   | 975   | 550   | 24    |
| rifleman      | Tireur             | 3   | distance | 1125  | 1760   | 208    | 210    | 1,2   | 55   | 2,2   | 1463  | 680   | 22    |
| tank          | Char               | 3   | lourde   | 4500  | 12800  | 800    | 160    | 2     | 38   | 5,5   | 5850  | 2000  | 56    |
| cyborg        | Cyborg             | 4   | mêlée    | 2250  | 8000   | 736    | 6      | 0,8   | 62   | 1,8   | 2925  | 1400  | 26    |
| plasmaTrooper | Soldat plasma      | 4   | distance | 3450  | 5440   | 576    | 230    | 1,1   | 56   | 2,4   | 4485  | 1800  | 24    |
| mech          | Méca               | 4   | lourde   | 13500 | 38400  | 2160   | 170    | 1,8   | 36   | 6     | 17550 | 5200  | 60    |
| titan         | Titan              | 4   | élite    | 37500 | 112000 | 5760   | 12     | 1,4   | 30   | 10    | 48750 | 12000 | 72    |

### Tourelles

| Id             | Nom                 | Âge | Coût  | Dégâts | Portée | Rech. (s) | DPS  |
| -------------- | ------------------- | --- | ----- | ------ | ------ | --------- | ---- |
| slingTower     | Tour à fronde       | 0   | 100   | 10     | 200    | 1         | 10   |
| rockCatapult   | Catapulte à pierres | 0   | 220   | 24     | 230    | 1,4       | 17   |
| boneBallista   | Baliste en os       | 0   | 500   | 55     | 260    | 1,8       | 31   |
| crossbowTower  | Tour d'arbalète     | 1   | 330   | 32     | 240    | 1         | 32   |
| mangonel       | Mangonneau          | 1   | 700   | 72     | 270    | 1,5       | 48   |
| trebuchet      | Trébuchet           | 1   | 1650  | 180    | 300    | 2,2       | 82   |
| culverin       | Couleuvrine         | 2   | 1000  | 100    | 250    | 1         | 100  |
| mortar         | Mortier             | 2   | 2100  | 220    | 290    | 1,6       | 138  |
| bombard        | Bombarde            | 2   | 5000  | 560    | 320    | 2,2       | 255  |
| machineGun     | Mitrailleuse        | 3   | 3300  | 110    | 260    | 0,35      | 314  |
| rocketLauncher | Lance-roquettes     | 3   | 6800  | 700    | 300    | 1,6       | 438  |
| howitzer       | Obusier             | 3   | 16500 | 1800   | 340    | 2,4       | 750  |
| laserTurret    | Tourelle laser      | 4   | 10000 | 330    | 280    | 0,35      | 943  |
| ionCannon      | Canon ionique       | 4   | 21000 | 2100   | 320    | 1,6       | 1313 |
| plasmaTower    | Tour à plasma       | 4   | 50000 | 5400   | 360    | 2,4       | 2250 |

### Attaques spéciales

| Id            | Nom                  | Recharge (s) | Dégâts/vague | Vagues | Intervalle (s) | Profondeur |
| ------------- | -------------------- | ------------ | ------------ | ------ | -------------- | ---------- |
| meteorShower  | Pluie de météores    | 60           | 24           | 6      | 0,5            | 1000       |
| arrowRain     | Pluie de flèches     | 60           | 72           | 6      | 0,5            | 1000       |
| cannonBarrage | Barrage d'artillerie | 60           | 210          | 6      | 0,5            | 1000       |
| airStrike     | Frappe aérienne      | 60           | 640          | 6      | 0,5            | 1000       |
| orbitalLaser  | Laser orbital        | 60           | 1920         | 6      | 0,5            | 1000       |

Emplacements de tourelle : 1 offert, puis 400 / 2000 / 8000 or.

## Fin de partie

- Base à 0 PV → victoire de l'adversaire (`base_destroyed`), ou nul (`draw`).
- Déconnexion non résorbée en 30 s → victoire de l'adversaire (`forfeit`).
- Après la fin, la simulation est figée et toute commande est refusée (`not_playing`).
- « Revanche » : quand les deux joueurs l'ont demandée, une nouvelle partie démarre (compte à rebours 3 s).

## Modifier l'équilibrage

1. Éditer `shared/src/data/*.ts` et lancer `npm test`.
2. Vérifier le rythme : `npx tsx scripts/balance.ts` (bots dans la simulation pure).
3. Régénérer les tableaux (`npx tsx scripts/design-tables.ts`) et les recoller ici, **dans le même commit**.
