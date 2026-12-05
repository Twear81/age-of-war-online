import { AGES, type GameEvent, getAgeDef, getUnitDef } from "@aow/shared";
import { effect } from "@preact/signals";
import Phaser from "phaser";
import type { MatchSession } from "../app/session";
import { cameraInput, cameraScroll } from "../app/store";
import { queueAssets } from "../assets/manifest";
import { AudioManager, SFX } from "../audio/AudioManager";
import { sfxCandidates, spatialize, turretSfx, unitSfx } from "../audio/sfxKeys";
import { InterpolationBuffer } from "../net/interpolation";
import type { RemoteState } from "../net/types";
import { facing, setViewSeat, VIEW_WIDTH, WORLD_WIDTH, worldX } from "../render/layout";
import { playerColor } from "../render/palette";
import type { BaseView, EffectsView, SceneryView, UnitView, ViewFactory } from "../render/types";
import { defaultViewFactory } from "../render/views";
import { CAMERA, centerOn, edgeScrollSpeed, stepCamera } from "./camera";

/** Musique de partie : fichier `music/battle.(ogg|mp3)` (voir docs/assets.md). */
const BATTLE_MUSIC = "battle";

/**
 * Champ de bataille : affiche l'état serveur interpolé, joue effets et sons à partir des
 * événements, pilote la caméra. Aucune règle de jeu n'est décidée ici et aucune commande
 * n'est envoyée d'ici (c'est le rôle de l'interface).
 */
export class BattleScene extends Phaser.Scene {
  private readonly units = new Map<number, UnitView>();
  /** Unités mortes (animation en cours) à ne pas recréer avant le prochain patch. */
  private readonly dead = new Set<number>();
  private readonly buffer = new InterpolationBuffer(100);
  private bases!: [BaseView, BaseView];
  private effects!: EffectsView;
  private scenery!: SceneryView;
  private audio!: AudioManager;
  private readonly cleanups: (() => void)[] = [];
  private cameraPlaced = false;
  private fieldReady = false;
  private lastPhase = "";

  constructor(
    private readonly session: MatchSession,
    /** Facteur de rendu du canevas (voir createBattle) : la caméra zoome d'autant. */
    private readonly zoom = 1,
    private readonly views: ViewFactory = defaultViewFactory,
  ) {
    super("battle");
  }

  private get state(): RemoteState {
    return this.session.state;
  }

  preload(): void {
    queueAssets(this.load);
  }

  create(): void {
    // Zoom depuis le coin haut gauche : scrollX reste l'abscisse du bord gauche de la vue. Pas de
    // bornes Phaser (pensées pour un zoom centré) : le défilement est déjà borné par stepCamera.
    this.cameras.main.setOrigin(0, 0).setZoom(this.zoom);
    this.audio = new AudioManager(this.sound);
    this.buildField();

    this.cleanups.push(this.session.onEvents((events) => this.playEvents(events)));
    this.cleanups.push(
      effect(() => {
        void this.session.version.value; // abonnement aux patchs d'état
        this.recordSnapshot();
      }),
    );
    let rejections = this.session.rejections.peek();
    this.cleanups.push(
      effect(() => {
        const count = this.session.rejections.value;
        if (count !== rejections) this.audio.play(SFX.reject, { vary: false });
        rejections = count;
      }),
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.teardown());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.teardown());
  }

  /**
   * Construit décor, bases et effets dès que le siège est connu : la vue est en miroir pour le
   * joueur 1 (sa base à gauche), il faut donc savoir de quel côté on est avant de placer quoi que ce soit.
   */
  private buildField(): boolean {
    if (this.fieldReady) return true;
    const seat = this.session.mySeat();
    if (seat === null) return false;
    setViewSeat(seat);
    this.scenery = this.views.createScenery(this);
    this.bases = [this.views.createBase(this, 0), this.views.createBase(this, 1)];
    this.effects = this.views.createEffects(this);
    this.fieldReady = true;
    return true;
  }

  private teardown(): void {
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    setViewSeat(null);
    this.audio?.destroy();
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

  // ── Effets et sons ─────────────────────────────────────────────
  private playEvents(events: GameEvent[]): void {
    if (!this.fieldReady) return;
    const seat = this.session.mySeat();
    for (const e of events) {
      switch (e.type) {
        case "spawn":
          // Signature sonore de l'ère (tambours, cor, roulement, culasse, téléportation).
          if (e.owner === seat)
            this.audio.play(
              sfxCandidates(SFX.spawn, AGES[this.state.players?.[e.owner]?.age ?? 0]?.id),
              this.at(this.bases[e.owner].x),
            );
          break;
        case "attack": {
          const color = playerColor(e.owner);
          if (e.attackerId === null) {
            const slot = e.turretSlot ?? 0;
            const base = this.bases[e.owner];
            base.turretFire(slot);
            const muzzle = base.turretMuzzle(slot);
            const turretId = this.state.players?.[e.owner]?.turrets[slot]?.turretId;
            this.effects.projectile({
              fromX: muzzle.x,
              fromY: muzzle.y,
              toX: worldX(e.toX),
              color,
              assetId: turretId,
              big: true,
            });
            this.audio.play(turretSfx(SFX.turretShot, turretId), this.at(muzzle.x));
          } else {
            const view = this.units.get(e.attackerId);
            view?.attack();
            if (e.ranged) {
              const unitId = this.state.units?.get(String(e.attackerId))?.unitId;
              this.effects.projectile({
                fromX: view?.x ?? worldX(e.fromX),
                toX: worldX(e.toX),
                color,
                assetId: unitId,
              });
              this.audio.play(unitSfx(SFX.shot, unitId), this.at(view?.x ?? worldX(e.fromX)));
            } else {
              this.audio.play(
                unitSfx(SFX.melee, view?.unitId),
                this.at(view?.x ?? worldX(e.fromX)),
              );
            }
          }
          break;
        }
        case "damage": {
          if (e.target === "base") {
            const base = this.bases[e.owner];
            base.flash();
            if (e.owner === seat) {
              this.cameras.main.shake(80, 0.002);
              this.audio.play(SFX.baseHit, this.at(base.x));
            }
          } else {
            // Pas de chiffre sur les unités : l'éclair blanc et la barre de vie suffisent.
            const view = this.units.get(e.targetId);
            view?.flash();
            this.effects.impact(view?.x ?? worldX(e.x), playerColor(e.owner));
          }
          break;
        }
        case "death": {
          const view = this.units.get(e.unitId);
          if (view) this.audio.play(unitSfx(SFX.death, view.unitId), this.at(view.x));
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
          const who = e.player === seat ? "Vous passez" : "L'adversaire passe";
          this.session.toast(`${who} à l'âge : ${AGES[e.age]?.name ?? "?"} !`, toneOf(e.player));
          this.effects.evolve(this.bases[e.player].x, playerColor(e.player));
          this.audio.play(SFX.evolve, { vary: false });
          break;
        }
        case "special": {
          this.effects.specialStart(e.specialId, worldX(e.fromX), worldX(e.toX), facing(e.player));
          this.audio.play(sfxCandidates(SFX.special, e.specialId), { vary: false });
          if (e.player !== seat) this.session.toast("Attaque spéciale adverse !", "danger");
          break;
        }
        case "specialPulse":
          this.effects.specialPulse(e.specialId, worldX(e.fromX), worldX(e.toX), facing(e.player));
          this.audio.play(
            sfxCandidates(SFX.specialHit, e.specialId),
            this.at(worldX((e.fromX + e.toX) / 2)),
          );
          break;
        case "turret":
          if (e.player === seat) this.audio.play(e.turretId ? SFX.turretBuild : SFX.turretSell);
          break;
        case "gameOver":
          this.audio.stopMusic();
          if (e.winner !== null)
            this.audio.play(e.winner === seat ? SFX.victory : SFX.defeat, { vary: false });
          break;
      }
    }
  }

  /** Volume et panoramique d'un son émis en `x` (monde), selon la caméra. */
  private at(x: number): { volume: number; pan: number } {
    const cam = this.cameras.main;
    return spatialize(x, cam.scrollX + VIEW_WIDTH / 2, VIEW_WIDTH / 2);
  }

  // ── Boucle de rendu ────────────────────────────────────────────
  override update(_time: number, deltaMs: number): void {
    const state = this.state;
    if (!state?.players || state.players.length < 2) return;
    if (!this.buildField()) return;
    const seat = this.session.mySeat();

    this.updateCamera(deltaMs / 1000, seat);
    this.syncUnits(state);
    for (const i of [0, 1] as const) {
      const p = state.players[i];
      if (!p) continue;
      this.bases[i].setHp(p.baseHp, getAgeDef(p.age).baseMaxHp);
      this.bases[i].setAge(p.age);
      this.bases[i].setTurrets(Array.from(p.turrets, (t) => t.turretId));
    }
    const me = seat === null ? undefined : state.players[seat];
    if (me) this.scenery.setAge(me.age);

    if (state.phase !== this.lastPhase) {
      this.lastPhase = state.phase;
      // Chaque manche (y compris une revanche) commence caméra sur sa propre base.
      if (state.phase === "countdown") this.cameraPlaced = false;
      if (state.phase === "playing") this.audio.playMusic(BATTLE_MUSIC);
      else if (state.phase !== "ended") this.audio.stopMusic();
    }
  }

  private updateCamera(dt: number, seat: 0 | 1 | null): void {
    const cam = this.cameras.main;
    if (!this.cameraPlaced && seat !== null) {
      // Départ sur sa propre base (toujours à gauche grâce au miroir), côté champ de bataille.
      cam.scrollX = centerOn(this.bases[seat].x + 400, VIEW_WIDTH, WORLD_WIDTH);
      this.cameraPlaced = true;
    }
    const keyboard = (cameraInput.right.value ? 1 : 0) - (cameraInput.left.value ? 1 : 0);
    const velocity =
      edgeScrollSpeed(cameraInput.pointerX.value, VIEW_WIDTH) + keyboard * CAMERA.keyboardSpeed;
    if (velocity !== 0) cameraInput.target.value = null;
    const target = cameraInput.target.value;
    cam.scrollX = stepCamera(cam.scrollX, velocity, target, dt, VIEW_WIDTH, WORLD_WIDTH);
    if (target !== null && Math.abs(cam.scrollX - target) < 0.5) cameraInput.target.value = null;
    if (Math.abs(cameraScroll.peek() - cam.scrollX) > 0.25) cameraScroll.value = cam.scrollX;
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
        view = this.views.createUnit(this, unit);
        this.units.set(unit.id, view);
      }
      const x = this.buffer.sample(unit.id, now) ?? unit.x;
      view.setX(worldX(x));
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
}

function toneOf(player: number) {
  return player === 0 ? ("blue" as const) : ("red" as const);
}
