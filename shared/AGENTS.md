# shared — règles locales

- **Aucune dépendance réseau ou rendu** : pas d'import de `colyseus`, `@colyseus/*`, `phaser`, ni d'API Node/DOM.
- **Fonctions pures et déterministes** : pas de `Math.random`, `Date.now`, `setTimeout`. Le temps n'entre que via `dt`.
- `src/data/` : uniquement des constantes d'équilibrage typées (unités, âges, tourelles, économie). Aucune logique.
- `src/sim/` : `createGame()`, `step(state, dt)`, `applyCommand(state, player, command)`. L'état est un objet simple (JSON-sérialisable).
- **Tout est testé** : chaque règle a un test dans `test/`. Un changement de règle = test + `docs/game-design.md` dans le même commit.
