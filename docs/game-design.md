# Game design

Toutes les valeurs ci-dessous viennent de `shared/src/data/` : **c'est le code qui fait foi**.
Ce document explique les règles ; les tableaux donnent les valeurs du prototype.

## Terrain

- Une ligne horizontale de `fieldWidth = 1200` unités de monde (axe X uniquement).
- Base du joueur 0 en `x = 60` (gauche), base du joueur 1 en `x = 1140` (droite), largeur `60`.
- Les unités apparaissent à `spawnOffset = 44` devant leur base et marchent vers la base adverse.
- Distances (portée, contact, espacement) mesurées **bord à bord** : `|xa − xb| − (largeurA + largeurB) / 2`.

## Déroulement d'un pas de simulation (20 pas/s)

1. **Revenu passif** : chaque joueur gagne `passiveGoldPerSecond × dt`.
2. **Production** : la tête de file décompte son temps ; une fois prête, elle apparaît si aucun allié
   n'occupe le point d'apparition (sinon elle attend). Une seule unité sort par pas et par joueur.
3. **Recharges** : les délais d'attaque des unités et des tourelles diminuent.
4. **Combat**, résolu **simultanément** (tous les coups sont choisis, puis appliqués) :
   - chaque unité cible l'**ennemi le plus proche à portée** ; à défaut, la **base adverse** si elle est à portée ;
   - une unité qui a une cible ne bouge pas ; elle frappe dès que sa recharge est à 0 ;
   - chaque tourelle tire sur l'ennemi le plus proche à portée de sa base.
5. **Morts et récompenses** : une unité à 0 PV est retirée ; son tueur gagne `goldReward` et `xpReward`.
6. **Déplacement** : les unités sans cible avancent à leur vitesse, sans dépasser l'allié de devant
   (espacement `allyGap = 4`), sans traverser un ennemi, sans entrer dans la base adverse.
   Une unité à distance bloquée derrière un allié tire si un ennemi est à portée.
7. **Victoire** : une base à 0 PV perd. Les deux au même pas : match nul.

Les attaques à distance sont **instantanées** (pas de projectile simulé) ; le client dessine un projectile cosmétique.

## Économie

| Paramètre           | Valeur                                          |
| ------------------- | ----------------------------------------------- |
| Or de départ        | 175                                             |
| Revenu passif       | 2,5 or/s                                        |
| Récompense de kill  | `goldReward` de l'unité tuée (≈ 1,3 × son coût) |
| File de production  | 5 unités max, l'or est débité à l'achat         |
| Revente de tourelle | 50 % du prix                                    |

## Expérience et âges

- XP gagnée : `0,5` par point de dégât **infligé**, `0,25` par point de dégât **subi** (unités et base),
  plus `xpReward` de chaque unité tuée.
- L'XP est **cumulative** (non consommée par l'évolution).
- `evolve` passe à l'âge suivant si `xp ≥ xpToNextAge`. La base gagne la différence de PV max entre les deux âges.
- On ne peut produire que les unités de **son âge courant** ; la tourelle achetable est celle de l'âge courant.

| Âge | Nom         | XP pour évoluer | PV max base | Tourelle      |
| --- | ----------- | --------------- | ----------- | ------------- |
| 0   | Préhistoire | 1500            | 1000        | Lance-pierres |
| 1   | Antiquité   | —               | 1600        | Baliste       |

## Unités

| Id        | Nom         | Âge | Rôle     | Coût | PV  | Dégâts | Portée | Recharge (s) | Vitesse | Prod. (s) | Or  | XP  | Largeur |
| --------- | ----------- | --- | -------- | ---- | --- | ------ | ------ | ------------ | ------- | --------- | --- | --- | ------- |
| clubman   | Gourdin     | 0   | mêlée    | 15   | 55  | 9      | 4      | 1,0          | 42      | 1,0       | 20  | 30  | 22      |
| slinger   | Frondeur    | 0   | distance | 25   | 40  | 6      | 120    | 1,2          | 40      | 1,5       | 33  | 40  | 20      |
| dinoRider | Dino        | 0   | lourde   | 100  | 300 | 26     | 6      | 1,6          | 30      | 4,0       | 130 | 120 | 36      |
| swordsman | Légionnaire | 1   | mêlée    | 50   | 170 | 24     | 4      | 1,0          | 44      | 1,2       | 65  | 80  | 24      |
| archer    | Archer      | 1   | distance | 75   | 110 | 17     | 150    | 1,2          | 42      | 1,8       | 98  | 100 | 22      |
| elephant  | Éléphant    | 1   | lourde   | 300  | 950 | 70     | 8      | 1,8          | 28      | 5,0       | 390 | 300 | 44      |

## Tourelles

Un seul emplacement par base. Il faut vendre la tourelle existante avant d'en acheter une autre.

| Id          | Nom           | Âge | Coût | Dégâts | Portée (depuis le bord de la base) | Recharge (s) |
| ----------- | ------------- | --- | ---- | ------ | ---------------------------------- | ------------ |
| rockThrower | Lance-pierres | 0   | 100  | 10     | 200                                | 1,0          |
| ballista    | Baliste       | 1   | 300  | 32     | 240                                | 1,3          |

## Fin de partie

- Base à 0 PV → victoire de l'adversaire (`base_destroyed`), ou nul (`draw`).
- Déconnexion non résorbée en 30 s → victoire de l'adversaire (`forfeit`).
- Après la fin, la simulation est figée et toute commande est refusée (`not_playing`).
- « Revanche » : quand les deux joueurs l'ont demandée, une nouvelle partie démarre (compte à rebours 3 s).

## Modifier l'équilibrage

Éditer `shared/src/data/*.ts`, lancer `npm test`, puis mettre à jour les tableaux de ce document dans le même commit.
