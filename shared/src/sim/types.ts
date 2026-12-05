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
  /** Emplacements de tourelle débloqués (longueur = nombre d'emplacements), null = vide. */
  turrets: (TurretState | null)[];
  /**
   * Secondes avant de pouvoir relancer l'attaque spéciale (0 = prête). Diminue avec le temps
   * et plus vite quand ses unités infligent des dégâts.
   */
  specialCooldown: number;
}

/** Attaque spéciale en cours : ses vagues tombent à intervalle régulier. */
export interface ActiveSpecial {
  owner: PlayerIndex;
  specialId: string;
  pulsesLeft: number;
  /** Secondes avant la prochaine vague. */
  nextPulseIn: number;
  /** Zone frappée, fixée au lancement [min, max]. */
  fromX: number;
  toX: number;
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
      /** Id de l'unité attaquante, ou null si c'est une tourelle. */
      attackerId: number | null;
      /** Emplacement de la tourelle qui tire (null pour une unité). */
      turretSlot: number | null;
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
  | {
      type: "special";
      player: PlayerIndex;
      specialId: string;
      /** Zone touchée [fromX, toX] (fromX < toX). */
      fromX: number;
      toX: number;
    }
  | { type: "specialPulse"; player: PlayerIndex; specialId: string; fromX: number; toX: number }
  | { type: "turret"; player: PlayerIndex; slot: number; turretId: string | null }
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
  /** Attaques spéciales dont toutes les vagues ne sont pas encore tombées. */
  specials: ActiveSpecial[];
  nextId: number;
  /** Événements accumulés depuis le dernier `takeEvents` (commandes et pas de simulation). */
  events: GameEvent[];
}

export type Command =
  | { type: "spawn"; unitId: string }
  /** Retire l'unité à cette position de la file (0 = en cours de production) et la rembourse. */
  | { type: "cancelSpawn"; position: number }
  /** `slot` absent : premier emplacement libre. */
  | { type: "buyTurret"; turretId: string; slot?: number }
  | { type: "sellTurret"; slot: number }
  | { type: "buySlot" }
  | { type: "evolve" }
  | { type: "special" };

export type RejectReason =
  | "not_playing"
  | "unknown_unit"
  | "unknown_turret"
  | "wrong_age"
  | "not_enough_gold"
  | "queue_full"
  | "invalid_position"
  | "invalid_slot"
  | "slot_occupied"
  | "no_free_slot"
  | "slot_empty"
  | "max_slots"
  | "max_age"
  | "not_enough_xp"
  | "special_cooldown";

export type CommandResult = { ok: true } | { ok: false; reason: RejectReason };
