# Architecture

## Vue d'ensemble

```
┌──────────── client (Phaser 4 + Vite) ────────────┐        ┌──────────── server (Node + Colyseus 0.18) ────────────┐
│ MenuScene ── create/joinById ──────────────────────────────► GameRoom (salon "game", code court, privé)            │
│ GameScene                                         │  WS    │   messages: spawn/buyTurret/sellTurret/evolve/rematch │
│  ├─ Hud / Button ── room.send(commande) ──────────────────►│     └─ parseCommand → applyCommand(sim) ──┐          │
│  ├─ InterpolationBuffer ◄── patchs d'état (50 ms) ◄────────┤   setFixedTimestep 20 Hz: step(sim, dt) ◄─┤          │
│  ├─ ViewFactory (render/) ◄─ broadcast "events" ◄──────────┤     syncState(sim → schéma), takeEvents ──┘          │
│  └─ Overlay / Toast                               │        │   express: client statique + /healthz (même port)    │
└───────────────────────────────────────────────────┘        └───────────────────────────────────────────────────────┘
                         ▲                                                        ▲
                         └──────────── @aow/shared (données + simulation pure) ───┘
```

## Packages

| Package                  | Contenu                                                   | Dépendances runtime                       |
| ------------------------ | --------------------------------------------------------- | ----------------------------------------- |
| `shared` (`@aow/shared`) | `src/data` (équilibrage), `src/sim` (simulation)          | aucune                                    |
| `server` (`@aow/server`) | salon Colyseus, schéma, synchronisation, validation, HTTP | `colyseus`, `@colyseus/schema`, `express` |
| `client` (`@aow/client`) | scènes Phaser, HUD, rendu, réseau, interpolation          | `phaser`, `@colyseus/sdk`                 |

`@aow/shared` est consommé depuis ses sources TypeScript (voir ADR-0004).

## Simulation (`shared/src/sim`)

- `createGame()` → état initial (objet JSON simple).
- `applyCommand(state, player, command)` → `{ ok: true }` ou `{ ok: false, reason }` ; seule porte d'entrée des actions.
- `step(state, dt)` → avance d'un pas ; ordre détaillé dans [game-design.md](game-design.md).
- `takeEvents(state)` → événements accumulés (spawn, attack, damage, death, evolve, gameOver), pour les effets visuels.
- `forfeit(state, loser)` → fin par abandon.

« Pure » signifie ici : déterministe, sans E/S, sans horloge ni aléatoire. Pour la performance, `step` et
`applyCommand` **modifient l'état reçu** au lieu d'en créer un nouveau ; rien d'autre n'est touché.

## Serveur (`server/src`)

| Fichier             | Rôle                                                                           |
| ------------------- | ------------------------------------------------------------------------------ |
| `index.ts`          | point d'entrée : `createServer().listen(PORT)`                                 |
| `app.ts`            | `defineServer` : salon `game`, routes Express (`/healthz`, statique)           |
| `rooms/GameRoom.ts` | cycle de vie du salon, boucle fixe 20 Hz, reconnexion, revanche                |
| `schema.ts`         | schéma Colyseus (projection réseau de l'état)                                  |
| `sync.ts`           | recopie simulation → schéma (diff minimal : seuls les champs modifiés partent) |
| `validation.ts`     | messages réseau `unknown` → `Command` typée ; nettoyage du pseudo              |
| `roomCode.ts`       | génération/normalisation des codes de salon                                    |
| `config.ts`         | variables d'environnement                                                      |

Boucle : `setFixedTimestep(ctx => update(ctx.dt), 20)`. En phase `playing`, et si personne n'est déconnecté :
`step` (exécuté `SIM_SPEED` fois, 1 par défaut) → diffusion des événements → `syncState` → détection de fin. Les commandes sont appliquées dès réception
(entre deux ticks) ; leurs effets partent au patch suivant.

## Client (`client/src`)

| Dossier   | Rôle                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------- |
| `scenes/` | `MenuScene` (pseudo, créer, rejoindre, reprise après rechargement) et `GameScene` (partie)          |
| `net/`    | connexion Colyseus, jeton de reconnexion, types de l'état distant, `InterpolationBuffer`            |
| `render/` | **couche de rendu isolée** : contrats (`types.ts`), mise en page, palette, implémentation `shapes/` |
| `ui/`     | `Hud`, `Button`, `Overlay`, `Toast`                                                                 |

### Interpolation

À chaque patch (`room.onStateChange`), la position de chaque unité est enregistrée avec l'heure locale.
Le rendu affiche le monde **100 ms dans le passé** et interpole linéairement entre les deux échantillons qui
encadrent cet instant (pas d'extrapolation). Les patchs arrivant toutes les 50 ms, il y a presque toujours deux
échantillons disponibles : le mouvement est fluide malgré une simulation à 20 Hz.

### Couche de rendu remplaçable

`GameScene` ne connaît que `ViewFactory` / `UnitView` / `BaseView` / `EffectsView` (`render/types.ts`).
Pour passer aux sprites : créer `render/sprites/` qui implémente ces interfaces, puis changer la constante
`VIEWS` dans `GameScene.ts`. Aucun changement de logique, de réseau ni de HUD n'est nécessaire.

### Entrées

Chaque action a un bouton (`ui/Button.ts`, clic ou toucher) et un raccourci clavier qui appelle la même fonction :
`1` `2` `3` (unités de l'âge courant), `T` (acheter la tourelle, ou la revendre si l'emplacement est occupé), `E` (évoluer).
Les boutons « indisponibles » restent cliquables : le serveur répond par un refus explicite affiché en toast.

## Test de bout en bout (`scripts/e2e.ts`)

`npm run e2e` lance le vrai serveur dans un processus séparé (`SIM_SPEED=6` pour une partie d'environ 30 s réelles),
connecte deux clients `@colyseus/sdk`, et vérifie : salon par code, compte à rebours, refus de commande,
pause + reconnexion après une coupure, victoire par destruction de base, refus après la fin, revanche.
`npm run e2e -- --dist` fait de même avec le serveur de production (`server/dist`).

## Build et exécution

- Dev : `tsx watch` (serveur, :2567) et Vite (client, :5173) ; le client vise `http://<hôte>:2567`.
- Prod : `vite build` → `client/dist` ; esbuild bundle le serveur → `server/dist/index.js` ; le serveur sert
  `client/dist` et le WebSocket sur **un seul port**. Détails : [deployment.md](deployment.md).
