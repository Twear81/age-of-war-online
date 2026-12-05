import type { Command } from "@aow/shared";

/** Messages client → serveur acceptés (voir docs/protocol.md). */
export const COMMAND_MESSAGES = ["spawn", "buyTurret", "sellTurret", "evolve"] as const;
export type CommandMessage = (typeof COMMAND_MESSAGES)[number];

/** Convertit un message réseau (non fiable) en commande de simulation, ou null s'il est invalide. */
export function parseCommand(type: CommandMessage, payload: unknown): Command | null {
  switch (type) {
    case "spawn": {
      if (typeof payload !== "object" || payload === null) return null;
      const unitId = (payload as { unitId?: unknown }).unitId;
      if (typeof unitId !== "string" || unitId.length === 0 || unitId.length > 32) return null;
      return { type: "spawn", unitId };
    }
    case "buyTurret":
    case "sellTurret":
    case "evolve":
      return { type };
  }
}

/** Pseudo affiché : chaîne courte, nettoyée ; valeur par défaut sinon. */
export function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const name = raw
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .slice(0, 16);
  return name.length > 0 ? name : fallback;
}
