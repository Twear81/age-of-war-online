# ADR-0002 — Simulation pure dans un package partagé

- Statut : Acceptée (2026-12-05)

## Contexte

Les règles (déplacement, combat, économie, évolution) doivent être testables sans réseau ni rendu,
et l'équilibrage doit être modifiable en un seul endroit.

## Décision

Toute la logique vit dans `shared/src/sim` sous forme de fonctions pures et déterministes :
`createGame()`, `step(state, dt)`, `applyCommand(state, player, cmd)`. L'état est un objet JS simple.
Les constantes d'équilibrage sont dans `shared/src/data`. `shared` n'a aucune dépendance runtime.

## Conséquences

- Tests unitaires rapides et exhaustifs (Vitest), sans mock réseau.
- Le serveur recopie l'état simulé dans le schéma Colyseus à chaque tick (coût négligeable à cette échelle).
- Les événements visuels (coups, morts, tirs) sont produits par la simulation dans `state.events`
  et diffusés tels quels par le serveur.
- Le client peut importer les données (coûts, noms) pour l'affichage sans dupliquer les valeurs.
