/** Index d'un joueur : 0 = base à gauche, 1 = base à droite. */
export type PlayerIndex = 0 | 1;

export type Phase = "playing" | "ended";

export type EndReason = "base_destroyed" | "forfeit" | "draw";

export interface QueueItem {
  unitId: string;
  /** Secondes de production restantes (0 = prête, en attente d'un emplacement libre). */
  remaining: number;
}

export interface TurretState {
  turretId: string;
  cooldown: number;
}

export interface PlayerState {
  gold: number;
  xp: number;
  age: number;
  baseHp: number;
  queue: QueueItem[];
  turret: TurretState | null;
}

export type UnitAction = "walk" | "idle" | "attack";

export interface UnitState {
  id: number;
  owner: PlayerIndex;
  unitId: string;
  x: number;
  hp: number;
  cooldown: number;
  action: UnitAction;
}

/** Événements produits pendant UN pas de simulation (effets visuels côté client). */
export type GameEvent =
  | { type: "spawn"; unitId: number; owner: PlayerIndex; x: number }
  | {
      type: "attack";
      /** Id de l'unité attaquante, ou null si c'est la tourelle. */
      attackerId: number | null;
      owner: PlayerIndex;
      fromX: number;
      toX: number;
      ranged: boolean;
    }
  | {
      type: "damage";
      target: "unit" | "base";
      /** Id de l'unité touchée, ou index du joueur dont la base est touchée. */
      targetId: number;
      owner: PlayerIndex;
      amount: number;
      x: number;
    }
  | { type: "death"; unitId: number; owner: PlayerIndex; killer: PlayerIndex; x: number }
  | { type: "evolve"; player: PlayerIndex; age: number }
  | { type: "gameOver"; winner: PlayerIndex | null; reason: EndReason };

export interface GameState {
  /** Nombre de pas simulés. */
  tick: number;
  /** Temps de jeu simulé (s). */
  time: number;
  phase: Phase;
  /** Gagnant, ou null (partie en cours ou match nul). */
  winner: PlayerIndex | null;
  endReason: EndReason | null;
  players: [PlayerState, PlayerState];
  units: UnitState[];
  nextId: number;
  /** Événements accumulés depuis le dernier `takeEvents` (commandes et pas de simulation). */
  events: GameEvent[];
}

export type Command =
  | { type: "spawn"; unitId: string }
  | { type: "buyTurret" }
  | { type: "sellTurret" }
  | { type: "evolve" };

export type RejectReason =
  | "not_playing"
  | "unknown_unit"
  | "wrong_age"
  | "not_enough_gold"
  | "queue_full"
  | "turret_slot_full"
  | "no_turret"
  | "max_age"
  | "not_enough_xp";

export type CommandResult = { ok: true } | { ok: false; reason: RejectReason };
