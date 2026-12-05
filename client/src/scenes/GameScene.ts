import { AGES, type GameEvent, getAgeDef, getUnitDef } from "@aow/shared";
import type { Room } from "@colyseus/sdk";
import Phaser from "phaser";
import { forgetRoom, rejectReasonText, rememberRoom } from "../net/connection";
import { InterpolationBuffer } from "../net/interpolation";
import type { RejectedMessage, RemoteState } from "../net/types";
import { FIELD_LEFT, FIELD_WIDTH_PX, GAME_WIDTH, GROUND_Y, worldToScreenX } from "../render/layout";
import { PLAYER_COLORS_CSS, playerColor, SCENERY } from "../render/palette";
import { shapeViewFactory } from "../render/shapes";
import type { BaseView, EffectsView, UnitView, ViewFactory } from "../render/types";
import { Hud } from "../ui/Hud";
import { Overlay } from "../ui/Overlay";
import { Toast } from "../ui/Toast";
import { FONT, TEXT, UI_COLORS } from "../ui/theme";

/** Usine de rendu active : remplacer par une fabrique de sprites pour changer le visuel. */
const VIEWS: ViewFactory = shapeViewFactory;

const END_REASON: Record<string, string> = {
  base_destroyed: "Base détruite",
  forfeit: "Abandon / déconnexion",
  draw: "Les deux bases sont tombées en même temps",
};

/**
 * Scène de partie : affiche l'état serveur (interpolé), joue les effets à partir des événements,
 * et transforme les clics/touches en commandes. Aucune règle de jeu n'est décidée ici.
 */
export class GameScene extends Phaser.Scene {
  private room!: Room;
  private seat: 0 | 1 | null = null;
  private readonly units = new Map<number, UnitView>();
  /** Unités mortes (animation en cours) à ne pas recréer avant le prochain patch. */
  private readonly dead = new Set<number>();
  private readonly buffer = new InterpolationBuffer(100);
  private bases!: [BaseView, BaseView];
  private effects!: EffectsView;
  private hud!: Hud;
  private overlay!: Overlay;
  private toast!: Toast;
  private banner!: Phaser.GameObjects.Text;
  private dropped = false;
  private leaving = false;

  constructor() {
    super("game");
  }

  init(data: { room: Room }): void {
    this.room = data.room;
    this.seat = null;
    this.units.clear();
    this.dead.clear();
    this.buffer.clear();
    this.dropped = false;
    this.leaving = false;
  }

  private get state(): RemoteState {
    return this.room.state as RemoteState;
  }

  create(): void {
    this.drawScenery();
    this.bases = [VIEWS.createBase(this, 0), VIEWS.createBase(this, 1)];
    this.effects = VIEWS.createEffects(this);
    this.hud = new Hud(this, {
      spawn: (slot) => this.spawn(slot),
      turret: () => this.toggleTurret(),
      evolve: () => this.room.send("evolve"),
    });
    this.banner = this.add
      .text(GAME_WIDTH / 2, 80, "", {
        fontFamily: FONT,
        fontSize: "18px",
        fontStyle: "bold",
        color: TEXT.danger,
        backgroundColor: "#000000aa",
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(150)
      .setVisible(false);
    this.toast = new Toast(this, GAME_WIDTH / 2, 130);
    this.overlay = new Overlay(this);

    this.bindNetwork();
    this.bindKeyboard();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.room.removeAllListeners());
  }

  // ── Réseau ─────────────────────────────────────────────────────
  private bindNetwork(): void {
    const room = this.room;
    room.onMessage("welcome", (msg: { player: 0 | 1 }) => {
      this.seat = msg.player;
    });
    room.onMessage("countdown", () => {});
    room.onMessage("events", (events: GameEvent[]) => this.playEvents(events));
    room.onMessage("rejected", (msg: RejectedMessage) =>
      this.toast.show(rejectReasonText(msg.reason), TEXT.danger),
    );
    room.onStateChange(() => this.recordSnapshot());
    room.onDrop(() => {
      this.dropped = true;
    });
    room.onReconnect(() => {
      this.dropped = false;
      rememberRoom(room);
    });
    room.onLeave(() => {
      if (this.leaving) return;
      forgetRoom();
      this.scene.start("menu", { message: "Connexion au salon perdue." });
    });
  }

  private recordSnapshot(): void {
    const now = performance.now();
    const alive = new Set<number>();
    this.state.units?.forEach((u) => {
      alive.add(u.id);
      this.buffer.push(u.id, now, u.x);
    });
    this.buffer.retain(alive);
  }

  private mySeat(): 0 | 1 | null {
    if (this.seat !== null) return this.seat;
    const players = this.state.players;
    if (!players) return null;
    for (let i = 0; i < players.length; i++) {
      if (players[i]?.sessionId === this.room.sessionId) return i === 0 ? 0 : 1;
    }
    return null;
  }

  // ── Commandes ──────────────────────────────────────────────────
  private spawn(slot: 0 | 1 | 2): void {
    const seat = this.mySeat();
    const me = seat === null ? undefined : this.state.players[seat];
    if (!me) return;
    const unitId = getAgeDef(me.age).units[slot];
    this.room.send("spawn", { unitId });
  }

  private toggleTurret(): void {
    const seat = this.mySeat();
    const me = seat === null ? undefined : this.state.players[seat];
    if (!me) return;
    // Adaptation transitoire (emplacement 0 uniquement) : la refonte de l'interface gère les 4 emplacements.
    if (me.turrets[0]?.turretId) this.room.send("sellTurret", { slot: 0 });
    else this.room.send("buyTurret", { turretId: getAgeDef(me.age).turrets[0] });
  }

  private bindKeyboard(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    const playing = () => this.state.phase === "playing";
    const bind = (key: string, action: () => void) =>
      kb.on(`keydown-${key}`, () => {
        if (playing()) action();
      });
    bind("ONE", () => this.spawn(0));
    bind("TWO", () => this.spawn(1));
    bind("THREE", () => this.spawn(2));
    bind("NUMPAD_ONE", () => this.spawn(0));
    bind("NUMPAD_TWO", () => this.spawn(1));
    bind("NUMPAD_THREE", () => this.spawn(2));
    bind("T", () => this.toggleTurret());
    bind("E", () => this.room.send("evolve"));
  }

  private leave(): void {
    this.leaving = true;
    forgetRoom();
    void this.room.leave(true);
    this.scene.start("menu");
  }

  // ── Effets ─────────────────────────────────────────────────────
  private playEvents(events: GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case "attack": {
          const color = playerColor(e.owner);
          if (e.attackerId === null) {
            this.bases[e.owner].turretFire();
            this.effects.projectile(worldToScreenX(e.fromX), worldToScreenX(e.toX), color, true);
          } else {
            this.units.get(e.attackerId)?.attack();
            if (e.ranged) {
              const from = this.units.get(e.attackerId)?.screenX ?? worldToScreenX(e.fromX);
              this.effects.projectile(from, worldToScreenX(e.toX), color, false);
            }
          }
          break;
        }
        case "damage": {
          if (e.target === "base") {
            this.bases[e.owner].flash();
            this.effects.damageNumber(this.bases[e.owner].screenX, e.amount, 0xffd166, true);
            if (e.owner === this.mySeat()) this.cameras.main.shake(80, 0.002);
          } else {
            const view = this.units.get(e.targetId);
            view?.flash();
            const x = view?.screenX ?? worldToScreenX(e.x);
            this.effects.damageNumber(x, e.amount, 0xffffff);
            this.effects.impact(x, playerColor(e.owner));
          }
          break;
        }
        case "death": {
          const view = this.units.get(e.unitId);
          if (view) {
            view.die();
            this.units.delete(e.unitId);
          }
          this.dead.add(e.unitId);
          this.buffer.remove(e.unitId);
          this.cameras.main.shake(90, 0.0025);
          break;
        }
        case "evolve": {
          const who = e.player === this.mySeat() ? "Vous passez" : "L'adversaire passe";
          this.toast.show(
            `${who} à l'âge : ${AGES[e.age]?.name ?? "?"} !`,
            PLAYER_COLORS_CSS[e.player],
          );
          break;
        }
        default:
          break;
      }
    }
  }

  // ── Boucle de rendu ────────────────────────────────────────────
  override update(): void {
    const state = this.state;
    if (!state?.players || state.players.length < 2) return;
    this.syncUnits(state);
    for (const i of [0, 1] as const) {
      const p = state.players[i];
      if (!p) continue;
      this.bases[i].setHp(p.baseHp, getAgeDef(p.age).baseMaxHp);
      this.bases[i].setAge(p.age);
      this.bases[i].setTurret(p.turrets[0]?.turretId ?? "");
    }
    const seat = this.mySeat();
    this.hud.update(state, seat);
    this.updateOverlay(state, seat);
  }

  private syncUnits(state: RemoteState): void {
    const now = performance.now();
    const present = new Set<number>();
    state.units.forEach((unit) => {
      present.add(unit.id);
      if (this.dead.has(unit.id)) return;
      let view = this.units.get(unit.id);
      if (!view) {
        if (!getUnitDef(unit.unitId)) return;
        view = VIEWS.createUnit(this, unit);
        this.units.set(unit.id, view);
      }
      const x = this.buffer.sample(unit.id, now) ?? unit.x;
      view.setScreenX(worldToScreenX(x));
      view.setHp(unit.hp);
      view.setAction(unit.action);
    });
    for (const [id, view] of this.units) {
      if (!present.has(id)) {
        view.destroy();
        this.units.delete(id);
      }
    }
    for (const id of this.dead) if (!present.has(id)) this.dead.delete(id);
  }

  private updateOverlay(state: RemoteState, seat: 0 | 1 | null): void {
    // Bandeau de connexion
    if (this.dropped) {
      this.banner.setText("Connexion perdue — reconnexion en cours…").setVisible(true);
    } else if (state.reconnectTimeout > 0) {
      const s = Math.ceil(state.reconnectTimeout);
      this.banner
        .setText(`Adversaire déconnecté — partie en pause (forfait dans ${s} s)`)
        .setVisible(true);
    } else {
      this.banner.setVisible(false);
    }

    switch (state.phase) {
      case "waiting":
        this.overlay.show(
          "waiting",
          state.code,
          "Code du salon — donnez-le à votre adversaire.\nLa partie démarre dès qu'il rejoint.",
          [
            { label: "Copier le code", onClick: () => this.copyCode(state.code) },
            { label: "Quitter", onClick: () => this.leave(), accent: 0xe5484d },
          ],
        );
        break;
      case "countdown": {
        const n = Math.max(1, Math.ceil(state.countdown));
        const side = seat === 0 ? "à gauche (bleu)" : "à droite (rouge)";
        this.overlay.show(`countdown`, String(n), `Votre base est ${side}.`);
        break;
      }
      case "ended":
        this.showEnd(state, seat);
        break;
      default:
        this.overlay.hide();
    }
  }

  private showEnd(state: RemoteState, seat: 0 | 1 | null): void {
    const won = state.winner === seat;
    const draw = state.winner === -1;
    const title = draw ? "Match nul" : won ? "Victoire !" : "Défaite";
    const color = draw ? TEXT.normal : won ? TEXT.success : TEXT.danger;
    const me = seat === null ? undefined : state.players[seat];
    const other = seat === null ? undefined : state.players[seat === 0 ? 1 : 0];
    const opponentHere = Boolean(other?.occupied && other.connected);

    let info = END_REASON[state.endReason] ?? "";
    if (!opponentHere) info += "\nL'adversaire a quitté le salon.";
    else if (me?.rematch) info += "\nEn attente de l'adversaire pour la revanche…";
    else if (other?.rematch) info += "\nL'adversaire propose une revanche !";

    const key = `ended:${opponentHere}`;
    const buttons = opponentHere
      ? [
          {
            label: "Revanche",
            onClick: () => this.room.send("rematch"),
            accent: 0x5ad16b,
          },
          { label: "Menu", onClick: () => this.leave() },
        ]
      : [{ label: "Menu", onClick: () => this.leave() }];
    this.overlay.show(key, title, info, buttons, color);
    this.overlay.button(0)?.setEnabled(!(opponentHere && me?.rematch));
  }

  private copyCode(code: string): void {
    void navigator.clipboard
      ?.writeText(code)
      .then(() => this.toast.show("Code copié !", TEXT.success))
      .catch(() => this.toast.show(`Code : ${code}`));
  }

  private drawScenery(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(SCENERY.sky, SCENERY.sky, SCENERY.skyLow, SCENERY.skyLow, 1);
    g.fillRect(0, 56, GAME_WIDTH, GROUND_Y - 56);
    g.fillStyle(SCENERY.ground, 1);
    g.fillRect(0, GROUND_Y, GAME_WIDTH, 480 - GROUND_Y);
    g.fillStyle(SCENERY.groundLine, 1);
    g.fillRect(0, GROUND_Y, GAME_WIDTH, 3);
    // Repères du terrain (milieu)
    g.fillStyle(UI_COLORS.panelBorder, 0.6);
    g.fillRect(FIELD_LEFT + FIELD_WIDTH_PX / 2 - 1, GROUND_Y + 6, 2, 30);
  }
}
