# Architecture

## Vue d'ensemble

```
┌──────── client (Preact + Phaser 4 + Vite) ───────┐        ┌──────────── server (Node + Colyseus 0.18) ────────────┐
│ ui/ (Preact, DOM)                                 │        │ GameRoom (salon "game", code court, privé)            │
│  ├─ MenuScreen ── create/joinById ─────────────────────────►  messages: spawn/buyTurret/sellTurret/buySlot/       │
│  ├─ Hud / ActionBar ── session.send(commande) ─────────────►            evolve/special/rematch                    │
│  └─ Overlays, Minimap, AudioControls              │  WS    │     └─ parseCommand → applyCommand(sim) ──┐          │
│ app/ MatchSession (signals) ◄── patchs d'état ◄────────────┤   setFixedTimestep 20 Hz: step(sim, dt) ◄─┤          │
│ game/ BattleScene (Phaser) ◄── broadcast "events" ◄────────┤     syncState(sim → schéma), takeEvents ──┘          │
│  ├─ InterpolationBuffer, caméra                   │        │   express: client statique + /healthz (même port)    │
│  └─ ViewFactory (render/) + AudioManager          │        │                                                       │
└───────────────────────────────────────────────────┘        └───────────────────────────────────────────────────────┘
                         ▲                                                        ▲
                         └──────────── @aow/shared (données + simulation pure) ───┘
```

## Packages

| Package                  | Contenu                                                   | Dépendances runtime                                    |
| ------------------------ | --------------------------------------------------------- | ------------------------------------------------------ |
| `shared` (`@aow/shared`) | `src/data` (équilibrage), `src/sim` (simulation)          | aucune                                                 |
| `server` (`@aow/server`) | salon Colyseus, schéma, synchronisation, validation, HTTP | `colyseus`, `@colyseus/schema`, `express`              |
| `client` (`@aow/client`) | interface Preact, champ de bataille Phaser, réseau, audio | `preact`, `@preact/signals`, `phaser`, `@colyseus/sdk` |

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

Interface en **Preact** (DOM), champ de bataille en **Phaser** (voir [ADR-0005](decisions/0005-ui-preact-phaser-terrain.md)).

| Dossier   | Rôle                                                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`    | état applicatif : `MatchSession` (salon, état distant, événements, toasts), `store` (écran, menu, caméra), réglages audio              |
| `ui/`     | composants Preact : `Stage` (scène 16:9 + mise à l'échelle), `menu/`, `match/` (HUD, barre d'actions, mini-carte, calques), raccourcis |
| `game/`   | `BattleScene` (Phaser : synchronisation des vues, effets, sons), `camera.ts` (calculs purs), `createBattle`                            |
| `render/` | **couche de rendu isolée** : contrats (`types.ts`), mise en page, palette, implémentation `views/`                                     |
| `assets/` | découverte des assets par convention (`files/`, voir [assets.md](assets.md))                                                           |
| `audio/`  | `AudioManager` : musique en boucle, bruitages limités, volumes liés aux réglages                                                       |
| `net/`    | connexion Colyseus, jeton de reconnexion, types de l'état distant, `InterpolationBuffer`                                               |

### Écran de partie

```
┌ Ressources ─────────┐┌ Production ────┐            ┌ Unités ┐┌Tourelles┐┌ Vendre ┐┌ Emplac.┐┌ Évoluer┐
│ or, XP, âge, bases  ││ file de 5      │            └────────┘└─────────┘└────────┘└────────┘└────────┘
└─────────────────────┘└────────────────┘                (sous-menus au même endroit, avec « Retour »)
◄ zone de défilement                     champ de bataille (Phaser)                 zone de défilement ►
┌ Attaque spéciale ┐   ┌──────────────── mini-carte (clic = caméra) ────────────────┐   Abandonner / audio
```

### Caméra

Le monde (1700 px) est plus large que la vue (1280 px). La caméra défile :

- **souris près d'un bord** (zone de 70 px, vitesse croissante jusqu'au bord) — sauf au-dessus de l'interface ;
- **clavier** `←` `→` (ou `A` `D`) ;
- **mini-carte** : clic ou glisser, la caméra rejoint la cible en douceur.

Les calculs sont des fonctions pures (`game/camera.ts`, testées). Preact publie l'entrée dans des signals
(`cameraInput`), Phaser applique le pas à chaque image et republie la position (`cameraScroll`) pour la mini-carte.
En début de partie, la caméra est placée sur la base du joueur.

**Netteté** : la scène raisonne toujours en 1280×720 unités, mais le canevas est créé à la résolution réelle
du conteneur (facteur de 1 à 2 selon la taille et la densité de l'écran, `renderZoom` dans `game/createBattle.ts`)
et la caméra zoome d'autant depuis son coin haut gauche (`scrollX` reste le bord gauche de la vue). Les sprites
(3 px par unité) et les décors (2 px par unité) restent donc nets en 1440p ou sur écran Retina.

### Interpolation

À chaque patch (`room.onStateChange`), la position de chaque unité est enregistrée avec l'heure locale.
Le rendu affiche le monde **100 ms dans le passé** et interpole linéairement entre les deux échantillons qui
encadrent cet instant (pas d'extrapolation). Les patchs arrivant toutes les 50 ms, il y a presque toujours deux
échantillons disponibles : le mouvement est fluide malgré une simulation à 20 Hz.

### Couche de rendu remplaçable

`BattleScene` ne connaît que `ViewFactory` / `UnitView` / `BaseView` / `EffectsView` / `SceneryView`
(`render/types.ts`). L'implémentation `render/views/` utilise une image si l'asset existe (sprite, planche
Aseprite animée, décor, base, tourelle, projectile), sinon des formes géométriques. Ajouter des sprites ne
demande donc **aucun code** : voir [assets.md](assets.md).

Sur l'image de décor, `SceneryAmbience` (`render/views/Ambience.ts`) joue une ambiance animée par âge
(textures procédurales, particules et tweens Phaser, pseudo-aléatoire à graine fixe), placée d'après
`render/sceneryAnchors.ts`. Purement décorative, elle n'existe pas sans image de décor.

### Entrées

Chaque action a un bouton (vrai `<button>`) et un raccourci clavier qui appellent la même fonction
(`ui/match/actions.ts`). Les raccourcis lisent `KeyboardEvent.code` (touches physiques, fonctionne en AZERTY) :
`U` `T` `V` ouvrent les sous-menus Unités / Tourelles / Vendre, `1`–`4` agissent dans le sous-menu ouvert
(unités par défaut), `P` achète un emplacement, `E` fait évoluer, `Espace` lance l'attaque spéciale, `Échap` revient.
Les boutons « indisponibles » restent cliquables : le serveur répond par un refus explicite affiché en toast.

## Test de bout en bout (`scripts/e2e.ts`)

`npm run e2e` lance le vrai serveur dans un processus séparé (`SIM_SPEED=10` : une partie complète en ~20 s réelles),
connecte deux clients `@colyseus/sdk`, et vérifie : salon par code, compte à rebours, refus de commande,
pause + reconnexion après une coupure, victoire par destruction de base, refus après la fin, revanche.
`npm run e2e -- --dist` fait de même avec le serveur de production (`server/dist`).

## Test de rendu navigateur (`scripts/browser-e2e.ts`)

`npm run build && npm run e2e:browser` lance le serveur de production et pilote **deux onglets Chromium**
(Playwright, headless) : création d'un salon, connexion par code, compte à rebours, canevas réellement rendu
(analyse des couleurs d'une capture), barre d'actions en haut à droite, défilement par les bords (et absence de
défilement au-dessus de l'interface), production au bouton et au clavier, tourelle, attaque spéciale, mini-carte,
abandon → écran de victoire. Toute erreur JavaScript fait échouer le test. Captures : `test-results/browser/`.
Premier lancement : `npx playwright install chromium` (ou `--with-deps` sur une machine vierge).

## Build et exécution

- Dev : `tsx watch` (serveur, :2567) et Vite (client, :5173) ; le client vise `http://<hôte>:2567`.
- Prod : `vite build` → `client/dist` ; esbuild bundle le serveur → `server/dist/index.js` ; le serveur sert
  `client/dist` et le WebSocket sur **un seul port**. Détails : [deployment.md](deployment.md).
