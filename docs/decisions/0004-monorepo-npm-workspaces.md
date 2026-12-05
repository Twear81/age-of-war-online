# ADR-0004 — Monorepo npm workspaces

- Statut : Acceptée (2026-12-05)

## Contexte

Trois packages (`shared`, `server`, `client`) partagent types et données. On veut un outillage minimal,
sans gestionnaire supplémentaire (pnpm, Nx, Turborepo).

## Décision

Un dépôt unique avec **npm workspaces**. `@aow/shared` est consommé **depuis ses sources TypeScript**
(`exports` → `src/index.ts`) : Vite (client), tsx (serveur en dev) et Vitest les transpilent directement.
En production, le serveur est bundlé par esbuild (shared inliné, dépendances npm externes).
Un `tsconfig.base.json` strict est étendu par chaque package ; Biome assure lint et format.

## Conséquences

- Pas d'étape de build pour `shared` ni de `watch` à lancer en dev.
- `@aow/shared` est une `devDependency` du serveur et du client (il est inliné au build).
- TypeScript 5.9 (stable) plutôt que la 7.x native, pour la compatibilité de l'outillage.
