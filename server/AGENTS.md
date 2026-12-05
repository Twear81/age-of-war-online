# server — règles locales

- Le serveur **ne contient pas de règle de jeu** : il appelle `applyCommand()` et `step()` de `@aow/shared`,
  puis recopie l'état de la simulation dans le schéma Colyseus (`src/schema.ts`, via `src/sync.ts`).
- Boucle fixe à 20 ticks/s (`setFixedTimestep`). Pas d'horloge murale dans la logique.
- Toute entrée client est `unknown` jusqu'à validation (`src/validation.ts`).
- Changement de message, de schéma ou de code d'erreur : mettre à jour `docs/protocol.md` dans le même commit.
- Tests d'intégration dans `test/` avec `@colyseus/testing`.
