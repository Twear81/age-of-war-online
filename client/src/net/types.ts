/**
 * Vue typée de l'état synchronisé par le serveur (miroir de server/src/schema.ts, voir docs/protocol.md).
 * Le client décode l'état par réflexion : ces types ne servent qu'à la lecture.
 */
export type RoomPhase = "waiting" | "countdown" | "playing" | "ended";

export interface RemoteQueueItem {
  unitId: string;
  remaining: number;
}

export interface RemotePlayer {
  occupied: boolean;
  sessionId: string;
  name: string;
  connected: boolean;
  rematch: boolean;
  gold: number;
  xp: number;
  age: number;
  baseHp: number;
  queue: ArrayLike<RemoteQueueItem> & Iterable<RemoteQueueItem>;
  turrets: ArrayLike<{ turretId: string }> & Iterable<{ turretId: string }>;
  specialCooldown: number;
}

export interface RemoteUnit {
  id: number;
  owner: number;
  unitId: string;
  x: number;
  hp: number;
  action: "walk" | "idle" | "attack";
}

export interface RemoteState {
  code: string;
  phase: RoomPhase;
  countdown: number;
  reconnectTimeout: number;
  winner: number;
  endReason: "" | "base_destroyed" | "forfeit" | "draw";
  time: number;
  players: ArrayLike<RemotePlayer> & Iterable<RemotePlayer>;
  units: {
    size: number;
    get(key: string): RemoteUnit | undefined;
    forEach(cb: (unit: RemoteUnit, key: string) => void): void;
  };
}

export interface RejectedMessage {
  command: string;
  reason: string;
}
