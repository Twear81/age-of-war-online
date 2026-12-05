/**
 * Liste des parties en attente d'un adversaire, affichée dans le menu. Chaque salon publie ses
 * métadonnées (phase, pseudo de l'hôte) ; on ne montre que ceux qui attendent un second joueur.
 */

/** Métadonnées publiées par un salon (`GameRoom.publishLobby`). */
export interface LobbyMetadata {
  phase: string;
  host: string;
  createdAt: number;
}

/** Partie ouverte telle que renvoyée par `GET /api/rooms`. */
export interface OpenRoom {
  code: string;
  host: string;
  /** Depuis combien de secondes la partie attend. */
  waitingSeconds: number;
}

/** Sous-ensemble du cache de salon Colyseus utile ici. */
export interface RoomCacheLike {
  roomId: string;
  clients: number;
  maxClients: number;
  locked?: boolean;
  metadata?: Partial<LobbyMetadata> | null;
}

/** Nombre maximal de parties listées. */
export const MAX_LISTED_ROOMS = 20;

export function listOpenRooms(rooms: readonly RoomCacheLike[], now: number): OpenRoom[] {
  return rooms
    .filter(
      (r) =>
        !r.locked &&
        r.clients > 0 &&
        r.clients < r.maxClients &&
        r.metadata?.phase === "waiting" &&
        typeof r.metadata.host === "string",
    )
    .map((r) => ({
      code: r.roomId,
      host: r.metadata?.host ?? "",
      waitingSeconds: Math.max(0, Math.round((now - (r.metadata?.createdAt ?? now)) / 1000)),
    }))
    .sort((a, b) => a.waitingSeconds - b.waitingSeconds)
    .slice(0, MAX_LISTED_ROOMS);
}
