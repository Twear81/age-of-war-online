import {
  applyCommand,
  BALANCE,
  createGame,
  forfeit,
  type GameState,
  type PlayerIndex,
  step,
  takeEvents,
} from "@aow/shared";
import { type Client, CloseCode, Room } from "@colyseus/core";
import { config } from "../config";
import type { LobbyMetadata } from "../lobby";
import { randomRoomCode } from "../roomCode";
import { GameStateSchema, PlayerSchema } from "../schema";
import { syncState } from "../sync";
import { type CommandMessage, parseCommand, sanitizeName } from "../validation";

/** Ensemble (presence) des codes de salon en cours d'utilisation. */
const ROOM_CODES_KEY = "aow:room-codes";

export type RoomPhase = "waiting" | "countdown" | "playing" | "ended";

interface JoinOptions {
  name?: unknown;
}

/**
 * Salon d'une partie 1v1. Aucune règle de jeu ici : le salon gère le cycle de vie
 * (attente → compte à rebours → partie → fin → revanche), la reconnexion, et délègue
 * tout le gameplay à la simulation de `@aow/shared`.
 */
export class GameRoom extends Room<{ state: GameStateSchema }> {
  override maxClients = 2;
  override maxMessagesPerSecond = 30;
  override state = new GameStateSchema();

  /** Durée de la fenêtre de reconnexion (modifiable dans les tests). */
  reconnectSeconds = config.reconnectSeconds;

  private sim: GameState = createGame();
  /** Instant de création (horloge murale), pour l'ancienneté affichée dans le menu. */
  private readonly createdAt = Date.now();
  /** Instant (horloge du salon, ms) de la déconnexion de chaque siège. */
  private disconnectedAt = new Map<PlayerIndex, number>();

  override messages = {
    spawn: (client: Client, payload: unknown) => this.onCommand(client, "spawn", payload),
    buyTurret: (client: Client, payload: unknown) => this.onCommand(client, "buyTurret", payload),
    sellTurret: (client: Client, payload: unknown) => this.onCommand(client, "sellTurret", payload),
    buySlot: (client: Client, payload: unknown) => this.onCommand(client, "buySlot", payload),
    cancelSpawn: (client: Client, payload: unknown) =>
      this.onCommand(client, "cancelSpawn", payload),
    special: (client: Client, payload: unknown) => this.onCommand(client, "special", payload),
    evolve: (client: Client, payload: unknown) => this.onCommand(client, "evolve", payload),
    rematch: (client: Client) => this.onRematch(client),
  } satisfies Record<CommandMessage | "rematch", unknown>;

  override async onCreate(): Promise<void> {
    this.roomId = await this.reserveCode();
    this.state.code = this.roomId;
    this.state.players.push(new PlayerSchema(), new PlayerSchema());
    syncState(this.sim, this.state);
    // Privé : on ne rejoint qu'avec le code (joinById), jamais par matchmaking.
    await this.setPrivate(true);
    this.setFixedTimestep((ctx) => this.update(ctx.dt), BALANCE.tickRate);
  }

  override onJoin(client: Client, options?: JoinOptions): void {
    const seat = this.state.players.findIndex((p) => !p.occupied);
    const player = this.state.players[seat];
    if (seat < 0 || !player) throw new Error("Salon complet");
    player.occupied = true;
    player.sessionId = client.sessionId;
    player.name = sanitizeName(options?.name, `Joueur ${seat + 1}`);
    player.connected = true;
    player.rematch = false;
    client.send("welcome", { player: seat, code: this.roomId });
    this.startCountdownIfReady();
    this.publishLobby();
  }

  override onDrop(client: Client): void {
    const seat = this.seatOf(client);
    if (seat === null) return;
    const player = this.state.players[seat];
    if (player) player.connected = false;
    this.disconnectedAt.set(seat, this.clock.currentTime);
    this.refreshReconnectTimeout();
    this.allowReconnection(client, this.reconnectSeconds);
  }

  override onReconnect(client: Client): void {
    const seat = this.seatOf(client);
    if (seat === null) return;
    const player = this.state.players[seat];
    if (player) player.connected = true;
    this.disconnectedAt.delete(seat);
    this.refreshReconnectTimeout();
    client.send("welcome", { player: seat, code: this.roomId });
    this.startCountdownIfReady();
  }

  override onLeave(client: Client, code?: number): void {
    const seat = this.seatOf(client);
    if (seat === null) return;
    this.disconnectedAt.delete(seat);
    const player = this.state.players[seat];
    const phase = this.phase;

    if (phase === "countdown" || phase === "playing") {
      // Départ volontaire ou reconnexion expirée : victoire de l'adversaire.
      forfeit(this.sim, seat);
      this.flushEvents();
      this.endGame();
    } else if (phase === "waiting") {
      this.state.players[seat] = new PlayerSchema();
      this.publishLobby();
      return;
    }

    if (player) {
      player.connected = false;
      player.occupied = false;
      player.sessionId = "";
    }
    for (const p of this.state.players) p.rematch = false;
    this.refreshReconnectTimeout();
    if (code !== CloseCode.CONSENTED)
      console.info(`[${this.roomId}] joueur ${seat} perdu (${code})`);
  }

  override async onDispose(): Promise<void> {
    await this.presence.srem(ROOM_CODES_KEY, this.roomId);
  }

  private get phase(): RoomPhase {
    return this.state.phase as RoomPhase;
  }

  private update(dt: number): void {
    switch (this.phase) {
      case "countdown":
        this.state.countdown = Math.max(0, this.state.countdown - dt);
        if (this.state.countdown <= 0) this.state.phase = "playing";
        return;
      case "playing":
        this.refreshReconnectTimeout();
        // Partie en pause tant qu'un joueur est déconnecté.
        if (this.disconnectedAt.size > 0) return;
        for (let i = 0; i < config.simSpeed && this.sim.phase === "playing"; i++)
          step(this.sim, dt);
        this.flushEvents();
        syncState(this.sim, this.state);
        if (this.sim.phase === "ended") this.endGame();
        return;
      default:
        this.refreshReconnectTimeout();
    }
  }

  private onCommand(client: Client, type: CommandMessage, payload: unknown): void {
    const seat = this.seatOf(client);
    if (seat === null) return;
    if (this.phase !== "playing") {
      client.send("rejected", { command: type, reason: "not_playing" });
      return;
    }
    const command = parseCommand(type, payload);
    if (!command) {
      client.send("rejected", { command: type, reason: "invalid_command" });
      return;
    }
    const result = applyCommand(this.sim, seat, command);
    if (!result.ok) {
      client.send("rejected", { command: type, reason: result.reason });
      return;
    }
    syncState(this.sim, this.state);
  }

  private onRematch(client: Client): void {
    const seat = this.seatOf(client);
    if (seat === null || this.phase !== "ended") return;
    const player = this.state.players[seat];
    if (!player) return;
    player.rematch = true;
    const everyone = this.state.players.every((p) => p.occupied && p.connected && p.rematch);
    if (everyone) this.startCountdownIfReady();
  }

  private startCountdownIfReady(): void {
    const phase = this.phase;
    if (phase !== "waiting" && phase !== "ended") return;
    const ready = this.state.players.every((p) => p.occupied && p.connected);
    if (!ready) return;
    if (phase === "ended" && !this.state.players.every((p) => p.rematch)) return;

    this.sim = createGame();
    this.state.units.clear();
    for (const p of this.state.players) {
      p.rematch = false;
      p.queue.clear();
    }
    syncState(this.sim, this.state);
    this.state.winner = -1;
    this.state.endReason = "";
    this.state.countdown = BALANCE.countdownSeconds;
    this.state.phase = "countdown";
    this.broadcast("countdown", { seconds: BALANCE.countdownSeconds });
    this.publishLobby();
  }

  /** Métadonnées lues par `GET /api/rooms` : la partie n'est listée que tant qu'elle attend. */
  private publishLobby(): void {
    const host = this.state.players.find((p) => p.occupied)?.name ?? "";
    const metadata: LobbyMetadata = { phase: this.phase, host, createdAt: this.createdAt };
    void this.setMetadata(metadata);
  }

  private endGame(): void {
    syncState(this.sim, this.state);
    this.state.phase = "ended";
    this.publishLobby();
    this.state.winner = this.sim.winner ?? -1;
    this.state.endReason = this.sim.endReason ?? "";
    for (const p of this.state.players) p.rematch = false;
  }

  /** Diffuse les événements de simulation (effets visuels) accumulés depuis le dernier envoi. */
  private flushEvents(): void {
    const events = takeEvents(this.sim);
    if (events.length > 0) this.broadcast("events", events);
  }

  private refreshReconnectTimeout(): void {
    let remaining = 0;
    for (const since of this.disconnectedAt.values()) {
      const left = this.reconnectSeconds - (this.clock.currentTime - since) / 1000;
      remaining = Math.max(remaining, left);
    }
    this.state.reconnectTimeout = Math.max(0, remaining);
  }

  private seatOf(client: Client): PlayerIndex | null {
    const seat = this.state.players.findIndex((p) => p.sessionId === client.sessionId);
    return seat === 0 || seat === 1 ? seat : null;
  }

  private async reserveCode(): Promise<string> {
    const used = new Set<string>((await this.presence.smembers(ROOM_CODES_KEY)) ?? []);
    let code = randomRoomCode();
    while (used.has(code)) code = randomRoomCode();
    await this.presence.sadd(ROOM_CODES_KEY, code);
    return code;
  }
}
