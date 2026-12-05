import Phaser from "phaser";
import { assetKey } from "../../assets/resolve";
import { ASSET_RESOLUTION, GROUND_Y, VIEW_WIDTH } from "../layout";
import type { EffectsView, ProjectileOptions } from "../types";

const UNIT_Y = GROUND_Y - 22;
/** Profondeurs : traces au sol sous les unités, explosions et pluies au-dessus. */
const DEPTH = { decal: 4, back: 9, front: 45, flash: 48 } as const;

/** Textures de particules dessinées à l'exécution (aucun fichier requis). */
const TEX = {
  soft: "fx:soft",
  chunk: "fx:chunk",
  streak: "fx:streak",
  ring: "fx:ring",
  jet: "fx:jet",
} as const;

/** Palette des explosions : feu, fumée, terre soulevée. */
const FIRE = [0xfff3b0, 0xffc04a, 0xff7a1f, 0xc2361c];
const SMOKE = [0x8a7f78, 0x5d5551, 0x3a3533];
const DIRT = [0x7a5634, 0x5a3e25, 0x9c7a4f];

/** Liste de coordonnées → points Phaser (pour `fillPoints`). */
const pts = (...xy: number[]): Phaser.Math.Vector2[] =>
  Array.from(
    { length: xy.length / 2 },
    (_, i) => new Phaser.Math.Vector2(xy[2 * i], xy[2 * i + 1]),
  );

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;
type EmitterConfig = Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;

/**
 * Effets cosmétiques : projectiles, impacts, évolution et mise en scène des attaques spéciales
 * (une par âge : météores, volée de flèches, boulets, frappe aérienne, laser orbital).
 * Rien ici n'influence la partie : la simulation a déjà appliqué les dégâts.
 */
export class BattleEffects implements EffectsView {
  constructor(private readonly scene: Phaser.Scene) {
    this.createTextures();
  }

  // ── Textures procédurales ────────────────────────────────────────
  private createTextures(): void {
    const textures = this.scene.textures;
    if (!textures.exists(TEX.soft)) {
      const c = textures.createCanvas(TEX.soft, 64, 64);
      const ctx = c?.getContext();
      if (c && ctx) {
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.35, "rgba(255,255,255,0.75)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
        c.refresh();
      }
    }
    if (!textures.exists(TEX.chunk)) {
      const g = this.scene.make.graphics({}, false);
      g.fillStyle(0xffffff).fillRect(0, 0, 6, 5);
      g.generateTexture(TEX.chunk, 6, 5);
      g.destroy();
    }
    if (!textures.exists(TEX.streak)) {
      const c = textures.createCanvas(TEX.streak, 64, 8);
      const ctx = c?.getContext();
      if (c && ctx) {
        const g = ctx.createLinearGradient(0, 0, 64, 0);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(1, "rgba(255,255,255,1)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(32, 4, 32, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        c.refresh();
      }
    }
    if (!textures.exists(TEX.jet)) {
      // Silhouette de chasseur tournée vers la droite (ombre chinoise sur le ciel).
      const g = this.scene.make.graphics({}, false);
      g.fillStyle(0x3d4652);
      g.fillPoints(pts(0, 9, 10, 6, 44, 6, 60, 10, 44, 14, 10, 14), true);
      g.fillStyle(0x2a313a);
      g.fillPoints(pts(22, 10, 34, 10, 18, 22, 12, 22), true);
      g.fillPoints(pts(2, 9, 10, 9, 4, 0, 0, 0), true);
      g.fillStyle(0x9fd8ff).fillEllipse(44, 8, 8, 3);
      g.generateTexture(TEX.jet, 62, 24);
      g.destroy();
    }
    if (!textures.exists(TEX.ring)) {
      const g = this.scene.make.graphics({}, false);
      g.lineStyle(6, 0xffffff).strokeCircle(64, 64, 58);
      g.generateTexture(TEX.ring, 128, 128);
      g.destroy();
    }
  }

  /** Émetteur jetable : explose une fois puis se détruit. */
  private burst(x: number, y: number, texture: string, count: number, config: EmitterConfig): void {
    const emitter = this.scene.add.particles(x, y, texture, { ...config, emitting: false });
    emitter.setDepth(config.blendMode === "ADD" ? DEPTH.flash : DEPTH.front);
    emitter.explode(count);
    const life = typeof config.lifespan === "number" ? config.lifespan : 1500;
    this.scene.time.delayedCall(life + 200, () => emitter.destroy());
  }

  /** Traînée attachée à un objet en mouvement (feu, fumée). */
  private trail(target: Phaser.GameObjects.GameObject, config: EmitterConfig): Emitter {
    const emitter = this.scene.add.particles(0, 0, TEX.soft, config);
    emitter.startFollow(target as Phaser.GameObjects.Image);
    emitter.setDepth(DEPTH.front - 1);
    return emitter;
  }

  private stopTrail(emitter: Emitter): void {
    emitter.stop();
    const life = 1200;
    this.scene.time.delayedCall(life, () => emitter.destroy());
  }

  private shake(intensity: number, ms = 160): void {
    this.scene.cameras.main.shake(ms, intensity);
  }

  /** Lueur additive qui s'étend et s'éteint. */
  private glow(x: number, y: number, color: number, size: number, ms: number): void {
    const flash = this.scene.add
      .image(x, y, TEX.soft)
      .setTint(color)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.flash)
      .setAlpha(0.65)
      .setScale(size / 64);
    this.scene.tweens.add({
      targets: flash,
      scale: (size * 1.8) / 64,
      alpha: 0,
      duration: ms,
      ease: "Quad.Out",
      onComplete: () => flash.destroy(),
    });
  }

  /** Onde de choc au sol. */
  private shockwave(x: number, color: number, size: number): void {
    const ring = this.scene.add
      .image(x, GROUND_Y - 4, TEX.ring)
      .setTint(color)
      .setDepth(DEPTH.front)
      .setScale(0.1, 0.03)
      .setAlpha(0.8);
    this.scene.tweens.add({
      targets: ring,
      scaleX: size / 64,
      scaleY: size / 300,
      alpha: 0,
      duration: 380,
      ease: "Cubic.Out",
      onComplete: () => ring.destroy(),
    });
  }

  /** Trace brûlée au sol qui s'estompe. */
  private scorch(x: number, width: number, color = 0x1a1210): void {
    const mark = this.scene.add
      .ellipse(x, GROUND_Y + 3, width, width * 0.18, color, 0.55)
      .setDepth(DEPTH.decal);
    this.scene.tweens.add({
      targets: mark,
      alpha: 0,
      delay: 1800,
      duration: 1400,
      onComplete: () => mark.destroy(),
    });
  }

  /** Explosion complète : éclair, boule de feu, fumée, terre, onde, secousse. */
  private explosion(x: number, size: number, fire = FIRE, smoke = SMOKE): void {
    const y = GROUND_Y - 6;
    this.glow(x, y - size * 0.3, fire[1] ?? 0xffc04a, size * 1.4, 260);
    this.burst(x, y, TEX.soft, Math.round(10 + size / 4), {
      speed: { min: size * 0.8, max: size * 2.6 },
      angle: { min: 200, max: 340 },
      scale: { start: size / 70, end: 0 },
      color: fire,
      colorEase: "Quad.Out",
      lifespan: 520,
      blendMode: "ADD",
      gravityY: -60,
    });
    this.burst(x, y - 6, TEX.soft, Math.round(6 + size / 6), {
      speed: { min: 15, max: size * 0.9 },
      angle: { min: 220, max: 320 },
      scale: { start: size / 90, end: size / 40 },
      alpha: { start: 0.55, end: 0 },
      color: smoke,
      lifespan: 1500,
      gravityY: -40,
    });
    this.burst(x, y, TEX.chunk, Math.round(6 + size / 5), {
      speed: { min: size * 2, max: size * 4.5 },
      angle: { min: 225, max: 315 },
      rotate: { min: 0, max: 360 },
      scale: { start: 1, end: 0.6 },
      color: DIRT,
      lifespan: 900,
      gravityY: 900,
    });
    this.shockwave(x, 0xffe2a8, size * 1.3);
    this.scorch(x, size * 1.2);
  }

  /** Abscisse du hors-champ côté lanceur (les tirs viennent de chez lui). */
  private launchX(fromX: number, toX: number, dir: 1 | -1): number {
    const cam = this.scene.cameras.main;
    const near = dir > 0 ? Math.min(fromX, toX) : Math.max(fromX, toX);
    return dir > 0
      ? Math.min(near, cam.scrollX) - 120
      : Math.max(near, cam.scrollX + VIEW_WIDTH) + 120;
  }

  private projectileImage(key: string, x: number, y: number, scale = 1): Phaser.GameObjects.Image {
    const has = this.scene.textures.exists(key);
    const img = this.scene.add.image(x, y, has ? key : TEX.soft).setDepth(DEPTH.front);
    if (has) img.setScale(scale / ASSET_RESOLUTION);
    else img.setScale(0.25 * scale).setTint(0x333333);
    return img;
  }

  // ── Projectiles et impacts ordinaires ────────────────────────────
  projectile({ fromX, fromY, toX, color, assetId, big }: ProjectileOptions): void {
    const startY = fromY ?? UNIT_Y - 10;
    const key = assetId ? assetKey.projectile(assetId) : "";
    const obj: Phaser.GameObjects.Image | Phaser.GameObjects.Arc =
      key && this.scene.textures.exists(key)
        ? this.scene.add.image(fromX, startY, key).setScale(1 / ASSET_RESOLUTION)
        : this.scene.add.circle(fromX, startY, big ? 5 : 3, color);
    obj.setDepth(40);
    const distance = Math.abs(toX - fromX);
    const arc = Math.min(70, distance * 0.25);
    const progress = { t: 0 };
    this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration: Phaser.Math.Clamp(distance * 1.1, 80, 340),
      onUpdate: () => {
        const t = progress.t;
        obj.x = fromX + (toX - fromX) * t;
        obj.y = startY + (UNIT_Y - startY) * t - arc * 4 * t * (1 - t);
        // Les images regardent vers la droite : on les oriente selon la tangente de la trajectoire.
        obj.rotation = Math.atan2(UNIT_Y - startY - arc * 4 * (1 - 2 * t), toX - fromX);
      },
      onComplete: () => obj.destroy(),
    });
  }

  impact(x: number, color: number): void {
    const ring = this.scene.add.circle(x, UNIT_Y, 6, color, 0.7).setDepth(40);
    this.scene.tweens.add({
      targets: ring,
      scale: 2.2,
      alpha: 0,
      duration: 220,
      onComplete: () => ring.destroy(),
    });
  }

  // ── Attaques spéciales ───────────────────────────────────────────
  specialStart(specialId: string, fromX: number, toX: number, dir: 1 | -1): void {
    const lo = Math.min(fromX, toX);
    const hi = Math.max(fromX, toX);
    switch (specialId) {
      case "airStrike":
        this.jets(lo, hi, dir);
        break;
      case "orbitalLaser":
        this.orbitalCharge(lo, hi);
        break;
      case "meteorShower":
        this.skyGlow(lo, hi, 0xff6a2a);
        break;
      default:
        break;
    }
  }

  specialPulse(specialId: string, fromX: number, toX: number, dir: 1 | -1): void {
    const lo = Math.min(fromX, toX);
    const hi = Math.max(fromX, toX);
    const pick = () => Phaser.Math.FloatBetween(lo, hi);
    switch (specialId) {
      case "meteorShower":
        for (let i = 0; i < 4; i++) this.meteor(pick(), dir, i * 110);
        break;
      case "arrowRain":
        this.volley(lo, hi, dir);
        break;
      case "cannonBarrage":
        for (let i = 0; i < 4; i++) this.cannonball(lo, hi, pick(), dir, i * 90);
        break;
      case "airStrike":
        for (let i = 0; i < 4; i++) this.bomb(pick(), dir, i * 80);
        break;
      case "orbitalLaser":
        this.laserStrike(lo, hi);
        break;
      default:
        for (let i = 0; i < 4; i++)
          this.scene.time.delayedCall(i * 90, () => this.explosion(pick(), 40));
    }
  }

  /** Ciel qui rougeoit au-dessus de la zone (sans assombrir l'écran). */
  private skyGlow(lo: number, hi: number, color: number): void {
    const glow = this.scene.add
      .image((lo + hi) / 2, 0, TEX.soft)
      .setTint(color)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.back)
      .setScale((hi - lo) / 40, 6)
      .setAlpha(0);
    this.scene.tweens.add({
      targets: glow,
      alpha: 0.35,
      duration: 500,
      yoyo: true,
      hold: 2400,
      onComplete: () => glow.destroy(),
    });
  }

  /** Météore enflammé : tombe en diagonale avec une traînée de feu, explose au sol. */
  private meteor(x: number, dir: 1 | -1, delay: number): void {
    this.scene.time.delayedCall(delay, () => {
      const startX = x - dir * 340;
      const startY = -60;
      const rock = this.projectileImage(assetKey.projectile("meteorShower"), startX, startY, 3);
      rock.setRotation(Math.atan2(GROUND_Y - startY, x - startX));
      const fire = this.trail(rock, {
        speed: { min: 10, max: 40 },
        scale: { start: 0.55, end: 0.1 },
        alpha: { start: 0.7, end: 0 },
        color: [0xffd27a, 0xff7a1f, 0xc2361c, 0x5a1a0e],
        lifespan: 420,
        frequency: 14,
        blendMode: "ADD",
      });
      const smoke = this.trail(rock, {
        speed: { min: 5, max: 20 },
        scale: { start: 0.5, end: 1.4 },
        alpha: { start: 0.35, end: 0 },
        color: SMOKE,
        lifespan: 900,
        frequency: 30,
      });
      this.scene.tweens.add({
        targets: rock,
        x,
        y: GROUND_Y - 8,
        duration: 520,
        ease: "Quad.In",
        onComplete: () => {
          rock.destroy();
          this.stopTrail(fire);
          this.stopTrail(smoke);
          this.explosion(x, 70);
          this.burst(x, GROUND_Y - 8, TEX.chunk, 10, {
            speed: { min: 120, max: 300 },
            angle: { min: 230, max: 310 },
            scale: { start: 1.6, end: 1 },
            color: [0x6b5f55, 0x4a423c],
            lifespan: 1000,
            gravityY: 1000,
            rotate: { min: 0, max: 360 },
          });
          this.shake(0.006, 180);
        },
      });
    });
  }

  /** Volée de flèches tirée depuis le camp du lanceur : arcs, puis flèches plantées au sol. */
  private volley(lo: number, hi: number, dir: 1 | -1): void {
    const key = assetKey.projectile("arrowRain");
    const origin = this.launchX(lo, hi, dir);
    for (let i = 0; i < 16; i++) {
      const x = Phaser.Math.FloatBetween(lo, hi);
      const delay = Phaser.Math.Between(0, 260);
      this.scene.time.delayedCall(delay, () => {
        const startY = GROUND_Y - 160;
        const arrow = this.projectileImage(key, origin, startY, 1.3);
        const height = Phaser.Math.Between(280, 380);
        const p = { t: 0 };
        this.scene.tweens.add({
          targets: p,
          t: 1,
          duration: Phaser.Math.Between(620, 760),
          ease: "Linear",
          onUpdate: () => {
            const t = p.t;
            arrow.x = origin + (x - origin) * t;
            arrow.y = startY + (GROUND_Y - 4 - startY) * t - height * 4 * t * (1 - t);
            const vy = GROUND_Y - 4 - startY - height * 4 * (1 - 2 * t);
            arrow.rotation = Math.atan2(vy, x - origin);
          },
          onComplete: () => {
            // Flèche plantée, puis disparaît.
            this.burst(x, GROUND_Y, TEX.soft, 3, {
              speed: { min: 10, max: 40 },
              angle: { min: 220, max: 320 },
              scale: { start: 0.25, end: 0.6 },
              alpha: { start: 0.5, end: 0 },
              color: [0xb59a72],
              lifespan: 500,
            });
            this.scene.tweens.add({
              targets: arrow,
              alpha: 0,
              delay: 900,
              duration: 400,
              onComplete: () => arrow.destroy(),
            });
          },
        });
      });
    }
  }

  /** Boulet sifflant tiré depuis le camp du lanceur, traînée de fumée, explosion de poudre. */
  private cannonball(lo: number, hi: number, x: number, dir: 1 | -1, delay: number): void {
    this.scene.time.delayedCall(delay, () => {
      const origin = this.launchX(lo, hi, dir);
      const startY = GROUND_Y - 120;
      const ball = this.projectileImage(assetKey.projectile("cannonBarrage"), origin, startY, 1.5);
      const smoke = this.trail(ball, {
        speed: { min: 4, max: 16 },
        scale: { start: 0.35, end: 1.1 },
        alpha: { start: 0.45, end: 0 },
        color: [0xe8e2d8, 0xa8a29a],
        lifespan: 800,
        frequency: 18,
      });
      const height = 260;
      const p = { t: 0 };
      this.scene.tweens.add({
        targets: p,
        t: 1,
        duration: 680,
        onUpdate: () => {
          const t = p.t;
          ball.x = origin + (x - origin) * t;
          ball.y = startY + (GROUND_Y - 8 - startY) * t - height * 4 * t * (1 - t);
          ball.rotation += 0.3;
        },
        onComplete: () => {
          ball.destroy();
          this.stopTrail(smoke);
          this.explosion(x, 55, FIRE, [0xd8d2c8, 0x9a948c, 0x5d5551]);
          this.shake(0.004, 140);
        },
      });
    });
  }

  /** Escadrille qui traverse le ciel au lancement de la frappe aérienne. */
  private jets(lo: number, hi: number, dir: 1 | -1): void {
    const key = assetKey.projectile("airStrikeJet");
    const startX = this.launchX(lo, hi, dir);
    const endX =
      dir > 0
        ? Math.max(hi, this.scene.cameras.main.scrollX + VIEW_WIDTH) + 300
        : Math.min(lo, this.scene.cameras.main.scrollX) - 300;
    [0, 1, 2].forEach((i) => {
      const y = 70 + i * 34;
      const has = this.scene.textures.exists(key);
      const jet = this.scene.add
        .image(startX - dir * i * 90, y, has ? key : TEX.jet)
        .setScale(has ? 1 / ASSET_RESOLUTION : 1.3)
        .setDepth(DEPTH.front)
        .setFlipX(dir < 0);
      const contrail = this.trail(jet, {
        speed: 0,
        scale: { start: 0.25, end: 0.8 },
        alpha: { start: 0.5, end: 0 },
        color: [0xffffff, 0xdfe6ee],
        lifespan: 1400,
        frequency: 16,
      });
      this.scene.tweens.add({
        targets: jet,
        x: endX - dir * i * 90,
        duration: 3200,
        delay: i * 120,
        onComplete: () => {
          jet.destroy();
          this.stopTrail(contrail);
        },
      });
    });
  }

  /** Bombe larguée depuis le ciel : chute en sifflant, grosse explosion. */
  private bomb(x: number, dir: 1 | -1, delay: number): void {
    this.scene.time.delayedCall(delay, () => {
      const startX = x - dir * 160;
      const bomb = this.projectileImage(assetKey.projectile("airStrike"), startX, 90, 1.4);
      this.scene.tweens.add({
        targets: bomb,
        x,
        y: GROUND_Y - 8,
        rotation: { from: 0.2 * dir, to: 1.3 * dir },
        duration: 560,
        ease: "Quad.In",
        onComplete: () => {
          bomb.destroy();
          this.explosion(x, 85);
          this.shake(0.007, 200);
        },
      });
    });
  }

  /** Charge du laser orbital : réticules et lueur au zénith. */
  private orbitalCharge(lo: number, hi: number): void {
    for (let i = 0; i < 3; i++) {
      const x = lo + ((i + 0.5) / 3) * (hi - lo);
      const reticle = this.scene.add
        .image(x, GROUND_Y - 4, TEX.ring)
        .setTint(0x7af0ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH.front)
        .setScale(0.9, 0.18)
        .setAlpha(0);
      this.scene.tweens.add({
        targets: reticle,
        alpha: 0.9,
        scaleX: 0.35,
        scaleY: 0.07,
        duration: 450,
        yoyo: true,
        repeat: 1,
        delay: i * 120,
        onComplete: () => reticle.destroy(),
      });
    }
    this.skyGlow(lo, hi, 0x3fd2ff);
  }

  /** Faisceau orbital : colonne de lumière qui balaie une partie de la zone. */
  private laserStrike(lo: number, hi: number): void {
    const width = hi - lo;
    const from = lo + Math.random() * width * 0.6;
    const to = Math.min(hi, from + width * 0.4);
    const beam = this.scene.add.container(from, 0).setDepth(DEPTH.flash);
    const outer = this.scene.add
      .rectangle(0, 0, 44, GROUND_Y, 0x3fd2ff, 0.45)
      .setOrigin(0.5, 0)
      .setBlendMode(Phaser.BlendModes.ADD);
    const core = this.scene.add
      .rectangle(0, 0, 14, GROUND_Y, 0xeaffff, 0.95)
      .setOrigin(0.5, 0)
      .setBlendMode(Phaser.BlendModes.ADD);
    const foot = this.scene.add
      .image(0, GROUND_Y - 6, TEX.soft)
      .setTint(0x7af0ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(2.4, 1.2);
    beam.add([outer, core, foot]);
    beam.setScale(0.1, 1);
    const sparks = this.scene.add.particles(0, GROUND_Y - 6, TEX.streak, {
      speed: { min: 120, max: 360 },
      angle: { min: 200, max: 340 },
      scale: { start: 0.5, end: 0 },
      color: [0xffffff, 0x7af0ff, 0x3f8cff],
      lifespan: 450,
      frequency: 14,
      quantity: 3,
      gravityY: 500,
      blendMode: "ADD",
      rotate: { min: 0, max: 360 },
    });
    sparks.setDepth(DEPTH.flash);
    sparks.startFollow(beam, 0, GROUND_Y - 6);
    this.scene.tweens.add({ targets: beam, scaleX: 1, duration: 90, ease: "Quad.Out" });
    this.scene.tweens.add({
      targets: outer,
      scaleX: { from: 0.8, to: 1.25 },
      duration: 60,
      yoyo: true,
      repeat: -1,
    });
    const scorchEvery = this.scene.time.addEvent({
      delay: 60,
      loop: true,
      callback: () => this.scorch(beam.x, 34, 0x16323a),
    });
    this.shake(0.004, 420);
    this.scene.tweens.add({
      targets: beam,
      x: to,
      duration: 420,
      ease: "Sine.InOut",
      onComplete: () => {
        scorchEvery.remove();
        sparks.stop();
        this.glow(beam.x, GROUND_Y - 20, 0x7af0ff, 90, 300);
        this.scene.tweens.add({
          targets: beam,
          scaleX: 0,
          alpha: 0,
          duration: 140,
          onComplete: () => beam.destroy(),
        });
        this.scene.time.delayedCall(600, () => sparks.destroy());
      },
    });
  }

  evolve(x: number, color: number): void {
    const ring = this.scene.add.circle(x, GROUND_Y - 90, 30, color, 0.5).setDepth(6);
    this.scene.tweens.add({
      targets: ring,
      scale: 6,
      alpha: 0,
      duration: 900,
      ease: "Cubic.Out",
      onComplete: () => ring.destroy(),
    });
    this.burst(x, GROUND_Y - 90, TEX.soft, 30, {
      speed: { min: 60, max: 220 },
      scale: { start: 0.4, end: 0 },
      color: [0xffffff, color],
      lifespan: 900,
      blendMode: "ADD",
    });
  }
}
