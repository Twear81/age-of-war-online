import type { Command, GameEvent } from "@aow/shared";
import type { Room } from "@colyseus/sdk";
import { batch, signal } from "@preact/signals";
import { forgetRoom, rejectReasonText, rememberRoom } from "../net/connection";
import type { RejectedMessage, RemotePlayer, RemoteState } from "../net/types";

export type ToastTone = "info" | "success" | "danger" | "blue" | "red";

export interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

type EventListener = (events: GameEvent[]) => void;

const TOAST_MS = 2600;

/**
 * Une partie en cours côté client : enveloppe le salon Colyseus et expose des signaux
 * pour l'interface (Preact) et un flux d'événements pour le champ de bataille (Phaser).
 * C'est le seul endroit qui parle au réseau pendant une partie.
 */
export class MatchSession {
  /** Incrémenté à chaque patch d'état : lire `.value` abonne un composant aux changements. */
  readonly version = signal(0);
  readonly seat = signal<0 | 1 | null>(null);
  /** Notre connexion est coupée (le SDK retente). */
  readonly dropped = signal(false);
  readonly toasts = signal<Toast[]>([]);
  /** Le salon est fermé ou perdu : message pour le menu. */
  readonly closed = signal<string | null>(null);
  /** Incrémenté à chaque commande refusée par le serveur (son de refus). */
  readonly rejections = signal(0);

  private readonly listeners = new Set<EventListener>();
  private nextToast = 1;
  private leaving = false;

  constructor(readonly room: Room) {
    room.onMessage("welcome", (msg: { player: 0 | 1 }) => {
      this.seat.value = msg.player;
    });
    room.onMessage("countdown", () => {});
    room.onMessage("events", (events: GameEvent[]) => {
      for (const listener of this.listeners) listener(events);
    });
    room.onMessage("rejected", (msg: RejectedMessage) => {
      this.rejections.value++;
      this.toast(rejectReasonText(msg.reason), "danger");
    });
    room.onStateChange(() => {
      this.version.value++;
    });
    room.onDrop(() => {
      this.dropped.value = true;
    });
    room.onReconnect(() => {
      this.dropped.value = false;
      rememberRoom(room);
    });
    room.onLeave(() => {
      if (this.leaving) return;
      forgetRoom();
      this.closed.value = "Connexion au salon perdue.";
    });
  }

  get state(): RemoteState {
    return this.room.state as RemoteState;
  }

  /** Notre siège : message `welcome`, sinon déduit de l'état (avant sa réception). */
  mySeat(): 0 | 1 | null {
    if (this.seat.value !== null) return this.seat.value;
    const players = this.state.players;
    if (!players) return null;
    for (let i = 0; i < players.length; i++) {
      if (players[i]?.sessionId === this.room.sessionId) return i === 0 ? 0 : 1;
    }
    return null;
  }

  me(): RemotePlayer | undefined {
    const seat = this.mySeat();
    return seat === null ? undefined : this.state.players?.[seat];
  }

  opponent(): RemotePlayer | undefined {
    const seat = this.mySeat();
    return seat === null ? undefined : this.state.players?.[seat === 0 ? 1 : 0];
  }

  /** Abonne le rendu aux événements de jeu. Renvoie la fonction de désabonnement. */
  onEvents(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Envoie une commande de jeu (le serveur la revalide). */
  send(command: Command): void {
    const { type, ...payload } = command;
    this.room.send(type, payload);
  }

  rematch(): void {
    this.room.send("rematch");
  }

  leave(): void {
    this.leaving = true;
    forgetRoom();
    void this.room.leave(true);
  }

  toast(text: string, tone: ToastTone = "info"): void {
    const toast = { id: this.nextToast++, text, tone };
    batch(() => {
      this.toasts.value = [...this.toasts.value.slice(-3), toast];
    });
    setTimeout(() => {
      this.toasts.value = this.toasts.value.filter((t) => t.id !== toast.id);
    }, TOAST_MS);
  }

  dispose(): void {
    this.listeners.clear();
    this.room.removeAllListeners();
  }
}
