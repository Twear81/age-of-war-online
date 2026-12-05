import type { Command } from "@aow/shared";

/** Messages client → serveur acceptés (voir docs/protocol.md). */
export const COMMAND_MESSAGES = [
  "spawn",
  "cancelSpawn",
  "buyTurret",
  "sellTurret",
  "buySlot",
  "evolve",
  "special",
] as const;
export type CommandMessage = (typeof COMMAND_MESSAGES)[number];

/** Convertit un message réseau (non fiable) en commande de simulation, ou null s'il est invalide. */
export function parseCommand(type: CommandMessage, payload: unknown): Command | null {
  const fields = typeof payload === "object" && payload !== null ? (payload as Fields) : null;
  switch (type) {
    case "spawn": {
      const unitId = parseId(fields?.unitId);
      return unitId === null ? null : { type: "spawn", unitId };
    }
    case "cancelSpawn": {
      const position = parseSlot(fields?.position);
      return position === null ? null : { type: "cancelSpawn", position };
    }
    case "buyTurret": {
      const turretId = parseId(fields?.turretId);
      if (turretId === null) return null;
      if (fields?.slot === undefined) return { type: "buyTurret", turretId };
      const slot = parseSlot(fields.slot);
      return slot === null ? null : { type: "buyTurret", turretId, slot };
    }
    case "sellTurret": {
      const slot = parseSlot(fields?.slot);
      return slot === null ? null : { type: "sellTurret", slot };
    }
    case "buySlot":
    case "evolve":
    case "special":
      return { type };
  }
}

type Fields = Record<string, unknown>;

/** Identifiant de catalogue : chaîne non vide et courte (l'existence est vérifiée par la simulation). */
function parseId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= 32 ? value : null;
}

/** Index d'emplacement : petit entier positif (la validité est vérifiée par la simulation). */
function parseSlot(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 16
    ? value
    : null;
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
