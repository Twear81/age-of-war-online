import { type SchemaType, schema, t } from "@colyseus/schema";

/**
 * Projection réseau de l'état de jeu (voir docs/protocol.md).
 * Ce n'est PAS l'état de simulation : il est recopié depuis `@aow/shared` à chaque tick (src/sync.ts).
 */

export const QueueItemSchema = schema(
  {
    unitId: t.string().default(""),
    /** Secondes restantes avant la sortie de l'unité. */
    remaining: t.float32().default(0),
  },
  "QueueItem",
);
export type QueueItemSchema = SchemaType<typeof QueueItemSchema>;

export const TurretSlotSchema = schema(
  {
    /** Id de la tourelle installée, ou "" si l'emplacement est vide. */
    turretId: t.string().default(""),
  },
  "TurretSlot",
);
export type TurretSlotSchema = SchemaType<typeof TurretSlotSchema>;

export const PlayerSchema = schema(
  {
    /** Siège occupé par une session (même déconnectée). */
    occupied: t.boolean().default(false),
    sessionId: t.string().default(""),
    name: t.string().default(""),
    connected: t.boolean().default(false),
    /** Le joueur a demandé une revanche. */
    rematch: t.boolean().default(false),
    gold: t.uint32().default(0),
    xp: t.uint32().default(0),
    age: t.uint8().default(0),
    baseHp: t.float32().default(0),
    queue: t.array(QueueItemSchema),
    /** Emplacements de tourelle débloqués (1 à 4), dans l'ordre (0 = le plus bas). */
    turrets: t.array(TurretSlotSchema),
    /** Secondes avant de pouvoir relancer l'attaque spéciale (0 = prête). */
    specialCooldown: t.float32().default(0),
  },
  "Player",
);
export type PlayerSchema = SchemaType<typeof PlayerSchema>;

export const UnitSchema = schema(
  {
    id: t.uint32().default(0),
    owner: t.uint8().default(0),
    unitId: t.string().default(""),
    x: t.float32().default(0),
    hp: t.float32().default(0),
    /** "walk" | "idle" | "attack" */
    action: t.string().default("walk"),
  },
  "Unit",
);
export type UnitSchema = SchemaType<typeof UnitSchema>;

export const GameStateSchema = schema(
  {
    /** Code court du salon (= roomId). */
    code: t.string().default(""),
    /** "waiting" | "countdown" | "playing" | "ended" */
    phase: t.string().default("waiting"),
    /** Secondes restantes du compte à rebours (phase "countdown"). */
    countdown: t.float32().default(0),
    /** Secondes restantes avant forfait d'un joueur déconnecté (0 = personne). */
    reconnectTimeout: t.float32().default(0),
    /** Gagnant : 0, 1, ou -1 (aucun / nul). */
    winner: t.int8().default(-1),
    /** "" | "base_destroyed" | "forfeit" | "draw" */
    endReason: t.string().default(""),
    /** Temps de jeu simulé (s). */
    time: t.float32().default(0),
    players: t.array(PlayerSchema),
    /** Unités vivantes, indexées par leur id (en chaîne). */
    units: t.map(UnitSchema),
  },
  "GameState",
);
export type GameStateSchema = SchemaType<typeof GameStateSchema>;
