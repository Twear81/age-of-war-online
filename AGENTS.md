# AGENTS.md — Age of War Versus

Jeu de stratégie 2D 1v1 en ligne (navigateur, PC) inspiré d'Age of War : deux bases sur une ligne,
on produit des unités, on évolue d'âge, on détruit la base adverse.
Monorepo TypeScript : simulation pure partagée (`shared`), serveur autoritaire Colyseus (`server`),
client Preact (interface) + Phaser 4 (champ de bataille) (`client`).

## Commandes

| Commande              | Rôle                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| `npm install`         | Installe tout le monorepo (npm workspaces)                                                       |
| `npm run dev`         | Serveur (tsx watch, :2567) + client (Vite, :5173) en parallèle, hot reload                       |
| `npm test`            | Tests unitaires et d'intégration (Vitest)                                                        |
| `npm run lint`        | Biome (lint + format, lecture seule) ; `npm run format` corrige                                  |
| `npm run typecheck`   | `tsc --noEmit` dans chaque package + `scripts/`                                                  |
| `npm run build`       | Build Vite du client puis bundle esbuild du serveur                                              |
| `npm start`           | Lance le serveur de production (sert le client + WebSocket sur un seul port)                     |
| `npm run e2e`         | Bot de bout en bout : lance un serveur, deux clients jouent jusqu'à la victoire                  |
| `npm run e2e:browser` | Après `build` : deux onglets Chromium (Playwright) jouent, captures dans `test-results/browser/` |
| `npm run assets:sfx`  | Régénère les bruitages par synthèse (`scripts/assets/`, ffmpeg requis)                           |
| `npm run assets:art`  | Régénère les graphismes (`scripts/assets/art/`, rendu Chromium via Playwright)                   |

## Invariants d'architecture (non négociables)

1. **Toute la logique de jeu vit dans `shared/src/sim`** (fonctions pures, déterministes, sans horloge ni aléatoire).
2. **Le serveur est l'unique autorité** : il appelle `step()` à 20 ticks/s et `applyCommand()` pour chaque commande reçue.
3. **Le client ne fait jamais tourner de simulation qui fasse autorité** : il envoie des commandes et interpole l'état reçu.
4. **Le client n'envoie que des commandes** (`spawn`, `cancelSpawn`, `buyTurret`, `sellTurret`, `buySlot`, `evolve`, `special`, `rematch`). Tout est revalidé côté serveur.
5. **Toutes les valeurs d'équilibrage sont dans `shared/src/data`** — jamais de nombre magique de gameplay ailleurs.
6. **`shared` n'importe ni Colyseus, ni Phaser, ni Node** (aucune dépendance réseau/rendu).
7. **Le rendu est isolé** : une vue par type d'entité dans `client/src/render/` ; les assets se déposent par convention
   (`docs/assets.md`), sans toucher la logique.

Détails : [docs/architecture.md](docs/architecture.md).

## Conventions de code

- TypeScript strict (`tsconfig.base.json` étendu par chaque package), modules ESM, imports sans extension.
- Biome fait foi pour le style (2 espaces, guillemets doubles, 100 colonnes). Pas d'autre formateur.
- Noms de code en anglais ; commentaires, docs et textes d'interface en français.
- Types de données en `interface`/`type` simples et sérialisables dans `shared` (pas de classes).
- Pas de `any` sauf frontière réseau documentée ; préférer `unknown` + validation.
- Un test Vitest par règle de jeu ajoutée ou modifiée (`shared/test/`).

## Definition of done

- [ ] `npm run lint`, `npm run typecheck`, `npm test` passent ; `npm run build` réussit.
- [ ] Toute nouvelle règle de jeu est couverte par un test dans `shared/test/`.
- [ ] Changement réseau/serveur : `npm run e2e` passe. Changement client visible : `npm run e2e:browser` passe.
- [ ] **Règle permanente : toute modification des règles, du protocole ou du déploiement met à jour
      le doc correspondant (`docs/game-design.md`, `docs/protocol.md`, `docs/deployment.md`) dans le même commit.**
- [ ] Choix d'architecture structurant : nouvel ADR dans `docs/decisions/`.
- [ ] Commit clair, au présent, préfixé par le périmètre (`shared:`, `server:`, `client:`, `docs:`, `build:`).

## Documentation

- [docs/game-design.md](docs/game-design.md) — règles, unités, économie, équilibrage
- [docs/architecture.md](docs/architecture.md) — packages, flux de données, boucle de tick, rendu
- [docs/protocol.md](docs/protocol.md) — messages client ↔ serveur, schéma d'état, codes d'erreur
- [docs/deployment.md](docs/deployment.md) — Docker, Caddy, Authelia, variables d'environnement
- [docs/assets.md](docs/assets.md) — conventions des sprites, sons, musique ; droits
- [docs/reference-analysis.md](docs/reference-analysis.md) — analyse du genre (âges, gameplay, UI) et écarts assumés
- [docs/decisions/](docs/decisions/) — ADR (contexte, décision, conséquences)
- Règles locales : [shared/AGENTS.md](shared/AGENTS.md), [server/AGENTS.md](server/AGENTS.md), [client/AGENTS.md](client/AGENTS.md)
