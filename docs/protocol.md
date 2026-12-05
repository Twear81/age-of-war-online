# Protocole réseau

Transport : WebSocket Colyseus 0.18 sur le même port que le HTTP (2567 par défaut).
Un seul type de salon : **`game`** (classe `server/src/rooms/GameRoom.ts`).

## Cycle de vie d'un salon

```
create("game") ──► waiting ──(2 joueurs connectés)──► countdown (3 s) ──► playing ──► ended
                      ▲                                                       │
                      └──────────── les deux envoient "rematch" ─── countdown ◄┘
```

- **Créer** : `client.create("game", { name })`. Le serveur remplace le `roomId` par un **code de 5 caractères**
  (alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, sans 0/O/1/I/L). Le salon est **privé** (invisible au matchmaking),
  mais listé dans le menu tant qu'il attend un adversaire (`GET /api/rooms`, voir HTTP).
- **Rejoindre** : `client.joinById(code, { name })`. Le client met le code en majuscules. 2 joueurs max.
- `name` : optionnel, nettoyé (lettres, chiffres, espace, `_`, `-`), 16 caractères max.
- Le joueur qui crée occupe le **siège 0** (base gauche), celui qui rejoint le **siège 1** (base droite).

## Messages client → serveur

| Type          | Charge utile                           | Effet                                                                        |
| ------------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| `spawn`       | `{ unitId: string }`                   | Achète une unité de l'âge courant et l'ajoute à la file                      |
| `cancelSpawn` | `{ position: integer }`                | Retire l'unité à cette position de la file (0 = en cours) et rembourse 100 % |
| `buyTurret`   | `{ turretId: string, slot?: integer }` | Installe une tourelle de l'âge courant (sans `slot` : 1er emplacement libre) |
| `sellTurret`  | `{ slot: integer }`                    | Revend la tourelle de l'emplacement (50 %)                                   |
| `buySlot`     | —                                      | Achète l'emplacement de tourelle suivant (4 au maximum)                      |
| `evolve`      | —                                      | Passe à l'âge suivant si l'XP suffit                                         |
| `special`     | —                                      | Lance l'attaque spéciale de l'âge si elle est rechargée                      |
| `rematch`     | —                                      | Demande une revanche (phase `ended` uniquement)                              |

Toute commande est revalidée par `applyCommand` (`shared/src/sim/commands.ts`). Limite : 30 messages/s par client.

## Messages serveur → client

| Type        | Charge utile                                                     | Quand                                          |
| ----------- | ---------------------------------------------------------------- | ---------------------------------------------- |
| `welcome`   | `{ player: 0 \| 1, code: string }`                               | À l'entrée et après chaque reconnexion         |
| `countdown` | `{ seconds: number }`                                            | Début d'un compte à rebours                    |
| `events`    | `GameEvent[]` (voir `shared/src/sim/types.ts`)                   | Après chaque tick qui a produit des événements |
| `rejected`  | `{ command: string, reason: RejectReason \| "invalid_command" }` | Commande refusée                               |

### `GameEvent` (effets visuels)

| `type`         | Champs                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------- |
| `spawn`        | `unitId, owner, x`                                                                       |
| `attack`       | `attackerId` (null = tourelle), `turretSlot` (null = unité), `owner, fromX, toX, ranged` |
| `damage`       | `target: "unit" \| "base", targetId, owner, amount, x`                                   |
| `death`        | `unitId, owner, killer, x`                                                               |
| `evolve`       | `player, age`                                                                            |
| `special`      | `player, specialId, fromX, toX` : attaque spéciale lancée (zone touchée)                 |
| `specialPulse` | `player, specialId, fromX, toX` : une vague tombe                                        |
| `turret`       | `player, slot, turretId` (null = revendue)                                               |
| `gameOver`     | `winner` (null = nul), `reason`                                                          |

### Codes de refus

`not_playing`, `invalid_command`, `unknown_unit`, `unknown_turret`, `wrong_age`, `not_enough_gold`,
`queue_full`, `invalid_position`, `invalid_slot`, `slot_occupied`, `no_free_slot`, `slot_empty`, `max_slots`, `max_age`,
`not_enough_xp`, `special_cooldown`.

## État synchronisé (schéma Colyseus)

Défini dans `server/src/schema.ts` (API `schema()` / `t` de `@colyseus/schema` v5), alimenté par `server/src/sync.ts`.
C'est une **projection** de l'état de simulation, envoyée en delta à chaque patch (50 ms).

```
GameState
├─ code: string                 code du salon
├─ phase: string                "waiting" | "countdown" | "playing" | "ended"
├─ countdown: float32           secondes restantes du compte à rebours
├─ reconnectTimeout: float32    secondes avant forfait d'un joueur déconnecté (0 = aucun)
├─ winner: int8                 0, 1, ou -1 (aucun / nul)
├─ endReason: string            "" | "base_destroyed" | "forfeit" | "draw"
├─ time: float32                temps de jeu simulé
├─ players: Player[2]
│   ├─ occupied, connected, rematch: boolean
│   ├─ sessionId, name: string
│   ├─ gold, xp: uint32 (arrondis à l'entier inférieur)
│   ├─ age: uint8 ; baseHp: float32
│   ├─ queue: QueueItem[]       { unitId: string, remaining: float32 }
│   ├─ turrets: TurretSlot[]    { turretId: string } ("" = vide), 1 à 4 emplacements
│   └─ specialCooldown: float32 secondes avant de pouvoir relancer l'attaque spéciale (jauge : diminue
│                    avec le temps et avec les dégâts infligés par ses unités ; vaut 120 en début de partie)
└─ units: Map<string(id), Unit>
    └─ id: uint32, owner: uint8, unitId: string, x: float32, hp: float32, action: "walk" | "idle" | "attack"
```

Les valeurs dérivables des données (PV max, coûts, noms, seuils d'XP) ne sont **pas** synchronisées :
le client les lit dans `@aow/shared` (`UNITS`, `AGES`, `TURRETS`, `SPECIALS`, `BALANCE`).

## Déconnexion et reconnexion

- Coupure non volontaire : le siège est conservé **30 s** (`RECONNECT_SECONDS`), `connected = false`,
  `reconnectTimeout` décompte, et **la partie est en pause** (la simulation n'avance pas).
- Le SDK client retente automatiquement (même objet `Room`) ; en secours, le client conserve
  `room.reconnectionToken` en `sessionStorage` et appelle `client.reconnect(token)`.
- Délai expiré, ou départ volontaire (`room.leave()`) pendant `countdown`/`playing` : **forfait**
  (`endReason = "forfeit"`), victoire de l'adversaire.
- En phase `waiting`, un départ libère le siège ; en phase `ended`, la revanche devient impossible.

## HTTP

| Route            | Rôle                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------ |
| `GET /healthz`   | `{"status":"ok"}` (healthcheck Docker)                                                     |
| `GET /api/rooms` | Parties en attente d'un adversaire : `{"rooms":[{"code","host","waitingSeconds"}]}`        |
| `GET /*`         | Fichiers statiques du build client (production), voir en-têtes de cache dans deployment.md |

`/api/rooms` liste au plus 20 salons, du plus récent au plus ancien : ceux en phase `waiting` avec un seul
joueur. Le salon publie ses métadonnées Colyseus `{ phase, host, createdAt }` à chaque entrée, départ ou
changement de phase. Le menu du client interroge la route toutes les 3 s ; rejoindre depuis la liste revient
à un `joinById(code)`. Les salons restent privés pour le matchmaking (`join`/`joinOrCreate` impossibles).
