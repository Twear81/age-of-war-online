import type { RejectReason } from "@aow/shared";
import { Client, type Room } from "@colyseus/sdk";

export const ROOM_NAME = "game";
const TOKEN_KEY = "aow:reconnectionToken";

/** URL du serveur : variable Vite, sinon port 2567 en dev, sinon même origine (prod). */
export function serverUrl(): string {
  const fromEnv = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (fromEnv) return fromEnv;
  if (import.meta.env.DEV) return `${location.protocol}//${location.hostname}:2567`;
  return location.origin;
}

let client: Client | null = null;
function getClient(): Client {
  client ??= new Client(serverUrl());
  return client;
}

/**
 * Le serveur envoie `welcome` dès l'entrée, avant que la scène de jeu ne s'abonne :
 * on enregistre un gestionnaire neutre pour éviter l'avertissement du SDK.
 */
function prepare(room: Room): Room {
  room.onMessage("welcome", () => {});
  rememberRoom(room);
  return room;
}

/** Mémorise le jeton de reconnexion (survit à un rechargement de page). */
export function rememberRoom(room: Room): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, room.reconnectionToken);
  } catch {
    // stockage indisponible (navigation privée) : la reconnexion auto du SDK reste active
  }
}

export function forgetRoom(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignoré
  }
}

export async function createRoom(name: string): Promise<Room> {
  return prepare(await getClient().create(ROOM_NAME, { name }));
}

export async function joinRoom(code: string, name: string): Promise<Room> {
  return prepare(await getClient().joinById(code.trim().toUpperCase(), { name }));
}

/** Tente de reprendre la partie en cours après un rechargement de page. */
export async function resumeRoom(): Promise<Room | null> {
  let token: string | null = null;
  try {
    token = sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
  if (!token) return null;
  try {
    return prepare(await getClient().reconnect(token));
  } catch {
    forgetRoom();
    return null;
  }
}

/** Textes des refus : le type garantit qu'aucun code du protocole n'est oublié. */
const REASONS: Record<RejectReason | "invalid_command", string> = {
  not_playing: "La partie n'est pas en cours",
  invalid_command: "Commande invalide",
  unknown_unit: "Unité inconnue",
  unknown_turret: "Tourelle inconnue",
  wrong_age: "Pas disponible à cet âge",
  not_enough_gold: "Or insuffisant",
  queue_full: "File de production pleine",
  invalid_position: "Rien à annuler à cette place",
  invalid_slot: "Emplacement inexistant",
  slot_occupied: "Emplacement déjà occupé",
  no_free_slot: "Aucun emplacement de tourelle libre",
  slot_empty: "Aucune tourelle à vendre ici",
  max_slots: "Nombre maximal d'emplacements atteint",
  max_age: "Dernier âge atteint",
  not_enough_xp: "XP insuffisante pour évoluer",
  special_cooldown: "Attaque spéciale en recharge",
};

export function rejectReasonText(reason: string): string {
  return Object.hasOwn(REASONS, reason) ? REASONS[reason as keyof typeof REASONS] : reason;
}
