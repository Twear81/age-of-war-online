# Analyse du jeu de référence

Age of War Versus s'inspire du **genre** popularisé par _Age of War_ (jeu Flash de 2007) : deux bases
aux extrémités d'une ligne, des unités qui avancent seules, une progression par âges. Ce document résume
ce qui définit ce genre et ce que le projet en retient. **On reprend des mécaniques, jamais l'expression :**
noms d'unités, chiffres, graphismes, sons et musique sont propres au projet (ou fournis par son auteur
avec les droits nécessaires, voir [assets.md](assets.md)).

Sources : guides et pages de présentation publics (les détails varient selon les versions, certains se contredisent).

## Boucle de jeu observée

| Élément    | Jeu de référence                                                                                           | Age of War Versus                                                                                                    |
| ---------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Adversaire | IA, niveaux de difficulté                                                                                  | Un autre joueur en ligne (1v1), serveur autoritaire                                                                  |
| Terrain    | Ligne horizontale ~2 écrans, caméra qui défile quand la souris touche un bord                              | Idem : 1700 unités de monde, défilement par les bords **+ flèches/A-D + mini-carte cliquable** (rien en survol seul) |
| Âges       | 5 (préhistoire → futur), chaque âge change unités, tourelles, base et décor                                | 5 âges : Préhistoire, Médiéval, Renaissance, Moderne, Futur                                                          |
| Unités     | 3 par âge (mêlée, distance, lourde) + une super-unité au dernier âge                                       | Idem (rôles `melee`, `ranged`, `heavy`, `elite`), contenu original                                                   |
| Production | File limitée, barre de progression                                                                         | File de 5, barre de progression + cases de file en haut au centre                                                    |
| Économie   | Or gagné surtout en tuant ; XP gagnée en combattant                                                        | Or passif (croît avec l'âge) + kills ; XP par dégâts infligés/subis + kills                                          |
| Évolution  | Bouton « évoluer » quand l'XP suffit ; la base se renforce                                                 | Idem ; XP cumulative, la base gagne la différence de PV                                                              |
| Tourelles  | Plusieurs types par âge, emplacements supplémentaires achetables sur la tour de la base, revente partielle | 3 tourelles par âge, 1 → 4 emplacements, revente 50 %                                                                |
| Spécial    | Une attaque spéciale par âge, gratuite, longue recharge, frappe une large zone                             | Variante : 6 vagues sur ~3 s, zone de 600 sur l'ennemi le plus avancé, jauge chargée par les dégâts                  |
| Fin        | Destruction de la base                                                                                     | Idem + forfait (déconnexion > 30 s) + revanche                                                                       |

## Interface (disposition retenue)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ Or  XP ▓▓▓░ (âge)        [■■□□□] production          [Unités][Tourelles]  │
│ PV base                                               [Vendre][+Empl.][Év.]│
│                                                                  [Spécial]│
│                                                                            │
│          (champ de bataille, caméra qui défile)                            │
│                                                                            │
│ [══════ mini-carte cliquable (position de la caméra) ══════]   [♪] [🔊]    │
└────────────────────────────────────────────────────────────────────────────┘
```

- **En haut à droite** : la barre d'actions. Les boutons _Unités_ et _Tourelles_ ouvrent un sous-menu
  à la même place (les choix + un bouton _Retour_), comme dans le jeu de référence. _Vendre_ ouvre la liste
  des emplacements occupés. _+Empl._ achète un emplacement, _Évoluer_ passe à l'âge suivant.
  _Spécial_ est juste en dessous, avec sa recharge visible.
- **En haut à gauche** : or, XP et progression vers l'âge suivant, PV des deux bases.
- **En haut au centre** : la production en cours et les cases de la file.
- Chaque bouton affiche son coût et son raccourci : aucune information n'est accessible uniquement au survol.

## Écarts assumés

- **Multijoueur** au lieu d'une IA : pause pendant une déconnexion, codes de salon, revanche.
- **Or passif** croissant par âge : évite qu'un joueur dominé ne puisse plus rien produire.
- **Accessibilité** : défilement aussi au clavier et par mini-carte, raccourcis pour toutes les actions.
- **Contenu original** : noms, valeurs, visuels et sons. La musique et les assets se branchent par
  convention de fichiers (voir [assets.md](assets.md)) ; aucun média du jeu de référence n'est inclus.
