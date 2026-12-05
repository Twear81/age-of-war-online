import Phaser from "phaser";
import { WORLD_WIDTH } from "../layout";
import { type AgeAnchors, SCENERY_ANCHORS } from "../sceneryAnchors";

/** Juste devant l'image du décor (-25), derrière le sol de secours (-10) et tout le reste. */
const DEPTH = -24;

/** Textures dessinées à l'exécution (aucun fichier requis). */
const TEX = {
  puff: "amb:puff",
  cloud: (i: number) => `amb:cloud${i}`,
  bird: "amb:bird",
  ptero: "amb:ptero",
  blade: "amb:blade",
  banner: "amb:banner",
  heli: "amb:heli",
  craft: "amb:craft",
  beam: "amb:beam",
} as const;
const CLOUD_VARIANTS = 3;
/** Les textures sont dessinées en ×2 puis réduites : nettes quand le canevas est zoomé. */
const HD = 2;

interface Ambient {
  /** Couleur des nuages, ×teinte (blanc = inchangé). */
  cloudTint: number;
  cloudCount: number;
  birdTint: number;
  birds: number;
  /** Ptérosaures au lieu d'oiseaux. */
  pterosaurs?: boolean;
  smokeTint: number;
  /** Hélicoptère qui traverse le ciel de temps en temps. */
  helicopter?: boolean;
  /** Montgolfière à la dérive. */
  balloon?: boolean;
  /** Engins volants rapides (futur). */
  aircraft?: number;
  /** Étoiles qui scintillent (futur). */
  stars?: number;
}

const AMBIENT: Record<string, Ambient> = {
  prehistory: {
    cloudTint: 0xffe2c4,
    cloudCount: 4,
    birdTint: 0x5a3a32,
    birds: 3,
    pterosaurs: true,
    smokeTint: 0x6e5650,
  },
  medieval: {
    cloudTint: 0xffffff,
    cloudCount: 6,
    birdTint: 0x3a4a5a,
    birds: 6,
    smokeTint: 0x9a948c,
  },
  renaissance: {
    cloudTint: 0xfff2dc,
    cloudCount: 5,
    birdTint: 0x6a4a3a,
    birds: 5,
    smokeTint: 0x9a8a7a,
    balloon: true,
  },
  modern: {
    cloudTint: 0xd8d6cf,
    cloudCount: 5,
    birdTint: 0x3a3a3a,
    birds: 3,
    smokeTint: 0x3c3a3a,
    helicopter: true,
  },
  future: {
    cloudTint: 0xffffff,
    cloudCount: 0,
    birdTint: 0,
    birds: 0,
    smokeTint: 0x5a5080,
    aircraft: 7,
    stars: 40,
  },
};

/** Objet qui dérive horizontalement et réapparaît de l'autre côté. */
interface Drifter {
  obj: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject;
  speed: number;
  /** Battement d'ailes / roulis : fréquence (rad/s), 0 = aucun. */
  flap: number;
  phase: number;
  baseY: number;
  bob: number;
  margin: number;
}

/** Pseudo-aléatoire déterministe (même ambiance d'une partie à l'autre, sans Math.random). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Ambiance animée posée sur l'image du décor : nuages qui dérivent, oiseaux qui battent des ailes,
 * fumée des volcans et cheminées, lueur de lave, ailes de moulin, bannières, projecteurs, engins
 * volants, étoiles. Purement décoratif ; les positions fixes viennent de `sceneryAnchors.ts`.
 */
export class SceneryAmbience {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly drifters: Drifter[] = [];
  private readonly spinners: { obj: Phaser.GameObjects.Image; speed: number }[] = [];
  private readonly wavers: { obj: Phaser.GameObjects.Image; phase: number }[] = [];
  private time = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.createTextures();
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  /** Remplace l'ambiance par celle de l'âge donné (rien si l'âge n'a pas d'ambiance). */
  setAge(ageId: string | null): void {
    this.clear();
    const ambient = ageId ? AMBIENT[ageId] : undefined;
    const anchors = ageId ? SCENERY_ANCHORS[ageId] : undefined;
    if (!ambient || !anchors) return;
    const r = rng(ageId?.length ?? 1);
    this.clouds(ambient, anchors, r);
    this.birds(ambient, anchors, r);
    for (const c of anchors.craters ?? []) this.crater(c.x, c.y, ambient.smokeTint);
    for (const s of anchors.smokes ?? []) this.smoke(s.x, s.y, ambient.smokeTint, 0.6);
    for (const m of anchors.windmills ?? []) this.windmill(m.x, m.y, m.radius, r);
    for (const b of anchors.banners ?? []) this.bannerAt(b.x, b.y, r);
    for (const s of anchors.searchlights ?? []) this.searchlight(s.x, s.y, r);
    for (const b of anchors.beacons ?? []) this.beacon(b.x, b.y, r);
    if (ambient.helicopter) this.helicopter(r);
    if (ambient.balloon) this.balloon(r);
    for (let i = 0; i < (ambient.aircraft ?? 0); i++) this.aircraft(r, i);
    for (let i = 0; i < (ambient.stars ?? 0); i++) this.star(r);
  }

  destroy(): void {
    this.clear();
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
  }

  private clear(): void {
    for (const obj of this.objects) {
      this.scene.tweens.killTweensOf(obj);
      obj.destroy();
    }
    this.objects.length = 0;
    this.drifters.length = 0;
    this.spinners.length = 0;
    this.wavers.length = 0;
  }

  private track<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.objects.push(obj);
    return obj;
  }

  private image(x: number, y: number, key: string, scale = 1): Phaser.GameObjects.Image {
    return this.track(
      this.scene.add
        .image(x, y, key)
        .setDepth(DEPTH)
        .setScale(scale / HD),
    );
  }

  private update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.1, deltaMs / 1000);
    this.time += dt;
    for (const d of this.drifters) {
      d.obj.x += d.speed * dt;
      if (d.speed > 0 && d.obj.x > WORLD_WIDTH + d.margin) d.obj.x = -d.margin;
      if (d.speed < 0 && d.obj.x < -d.margin) d.obj.x = WORLD_WIDTH + d.margin;
      if (d.bob) d.obj.y = d.baseY + Math.sin(this.time * 0.8 + d.phase) * d.bob;
      if (d.flap) {
        const sx = Math.abs(d.obj.scaleX);
        // Ailes : l'image s'écrase verticalement puis se retourne (battement).
        d.obj.scaleY = sx * Math.cos(this.time * d.flap + d.phase);
      }
    }
    for (const s of this.spinners) s.obj.rotation += s.speed * dt;
    for (const w of this.wavers) {
      const k = Math.sin(this.time * 5 + w.phase);
      w.obj.scaleX = (0.85 + 0.15 * k) / HD;
      w.obj.rotation = 0.06 * Math.sin(this.time * 3.1 + w.phase);
    }
  }

  // ── Éléments ─────────────────────────────────────────────────────

  private clouds(a: Ambient, anchors: AgeAnchors, r: () => number): void {
    const [top, bottom] = anchors.cloudBand;
    for (let i = 0; i < a.cloudCount; i++) {
      const scale = 0.7 + r() * 0.8;
      const img = this.image(
        r() * WORLD_WIDTH,
        top + r() * (bottom - top),
        TEX.cloud(i % CLOUD_VARIANTS),
        scale,
      )
        .setTint(a.cloudTint)
        .setAlpha(0.75 + r() * 0.2);
      if (r() < 0.5) img.setFlipX(true);
      this.drifters.push({
        obj: img,
        speed: 4 + r() * 8 + scale * 3,
        flap: 0,
        phase: 0,
        baseY: img.y,
        bob: 0,
        margin: 160,
      });
    }
  }

  private birds(a: Ambient, anchors: AgeAnchors, r: () => number): void {
    const band = anchors.birdBand;
    if (!band || a.birds <= 0) return;
    for (let i = 0; i < a.birds; i++) {
      const dir = r() < 0.5 ? 1 : -1;
      const scale = a.pterosaurs ? 0.9 + r() * 0.5 : 0.6 + r() * 0.5;
      const img = this.image(
        r() * WORLD_WIDTH,
        band[0] + r() * (band[1] - band[0]),
        a.pterosaurs ? TEX.ptero : TEX.bird,
        scale,
      ).setTint(a.birdTint);
      img.setFlipX(dir < 0);
      this.drifters.push({
        obj: img,
        speed: dir * (a.pterosaurs ? 22 + r() * 14 : 30 + r() * 25),
        flap: a.pterosaurs ? 3 + r() : 7 + r() * 4,
        phase: r() * Math.PI * 2,
        baseY: img.y,
        bob: 4 + r() * 6,
        margin: 40,
      });
    }
  }

  /** Panache de fumée qui monte, grossit, dérive avec le vent et s'efface. */
  private smoke(x: number, y: number, tint: number, size: number): void {
    const emitter = this.scene.add.particles(x, y, TEX.puff, {
      lifespan: 7000,
      frequency: 260,
      speedY: { min: -26, max: -16 },
      speedX: { min: 3, max: 10 },
      accelerationX: 2.5,
      scale: { start: 0.25 * size, end: 1.15 * size },
      alpha: { start: 0.5, end: 0 },
      tint,
    });
    emitter.setDepth(DEPTH);
    emitter.fastForward(7000);
    this.track(emitter);
  }

  private crater(x: number, y: number, smokeTint: number): void {
    this.smoke(x, y - 4, smokeTint, 1.25);
    // Lueur de lave qui palpite.
    const glow = this.image(x, y + 2, TEX.puff, 2.2)
      .setTint(0xff7a2a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.35)
      .setScale(2.2 / HD, 0.8 / HD);
    this.scene.tweens.add({
      targets: glow,
      alpha: 0.75,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    // Braises projetées de temps en temps.
    const embers = this.scene.add.particles(x, y, TEX.puff, {
      lifespan: 1600,
      frequency: 140,
      speedY: { min: -70, max: -30 },
      speedX: { min: -25, max: 25 },
      gravityY: 40,
      scale: { start: 0.07, end: 0.02 },
      alpha: { start: 1, end: 0 },
      tint: [0xffd27a, 0xff9a3a, 0xff5a1f],
      blendMode: Phaser.BlendModes.ADD,
    });
    embers.setDepth(DEPTH);
    this.track(embers);
  }

  private windmill(x: number, y: number, radius: number, r: () => number): void {
    const blades = this.image(x, y, TEX.blade, radius / 50).setRotation(r() * Math.PI);
    this.spinners.push({ obj: blades, speed: 0.6 + r() * 0.3 });
  }

  private bannerAt(x: number, y: number, r: () => number): void {
    const flag = this.image(x, y, TEX.banner).setOrigin(0, 0.15);
    this.wavers.push({ obj: flag, phase: r() * 6 });
  }

  /** Faisceau de projecteur qui balaie lentement le ciel. */
  private searchlight(x: number, y: number, r: () => number): void {
    const beam = this.image(x, y, TEX.beam)
      .setOrigin(0.5, 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.22)
      .setRotation(-0.4);
    this.scene.tweens.add({
      targets: beam,
      rotation: 0.4,
      duration: 5000 + r() * 2000,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
      delay: r() * 2000,
    });
  }

  private beacon(x: number, y: number, r: () => number): void {
    const light = this.image(x, y, TEX.puff, 0.45)
      .setTint(0xff5ad6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.15);
    this.scene.tweens.add({
      targets: light,
      alpha: 1,
      duration: 260,
      yoyo: true,
      hold: 120,
      repeat: -1,
      repeatDelay: 1400 + r() * 900,
      delay: r() * 1500,
    });
  }

  private helicopter(r: () => number): void {
    const heli = this.image(r() * WORLD_WIDTH, 110 + r() * 40, TEX.heli, 0.9).setTint(0x3a4048);
    heli.setFlipX(true);
    this.drifters.push({
      obj: heli,
      speed: -38,
      flap: 0,
      phase: 0,
      baseY: heli.y,
      bob: 3,
      margin: 300,
    });
    // Rotor : un trait qui s'élargit et se resserre très vite.
    const rotor = this.track(this.scene.add.rectangle(heli.x, heli.y - 9, 46, 1.6, 0x2a2e34));
    rotor.setDepth(DEPTH);
    this.drifters.push({
      obj: rotor,
      speed: -38,
      flap: 0,
      phase: 0,
      baseY: rotor.y,
      bob: 3,
      margin: 300,
    });
    this.scene.tweens.add({ targets: rotor, scaleX: 0.15, duration: 60, yoyo: true, repeat: -1 });
  }

  private balloon(r: () => number): void {
    const g = this.track(this.scene.add.container(r() * WORLD_WIDTH, 150));
    const env = this.scene.add.ellipse(0, 0, 52, 58, 0xc9553e);
    const stripe = this.scene.add.ellipse(0, 0, 20, 58, 0xe8c060);
    const basket = this.scene.add.rectangle(0, 42, 12, 8, 0x7a5233);
    const ropeL = this.scene.add.line(0, 0, -10, 24, -5, 38, 0x4a3a2a).setOrigin(0, 0);
    const ropeR = this.scene.add.line(0, 0, 10, 24, 5, 38, 0x4a3a2a).setOrigin(0, 0);
    g.add([ropeL, ropeR, env, stripe, basket]);
    g.setDepth(DEPTH);
    this.drifters.push({ obj: g, speed: 6, flap: 0, phase: 1, baseY: 150, bob: 8, margin: 60 });
  }

  /** Engin volant du futur : coque claire et traînée lumineuse, dans les deux sens. */
  private aircraft(r: () => number, i: number): void {
    const dir = i % 2 ? 1 : -1;
    const color = r() < 0.5 ? 0x5ef0ff : 0xff5ad6;
    const craft = this.image(
      r() * WORLD_WIDTH,
      230 + r() * 180,
      TEX.craft,
      0.6 + r() * 0.5,
    ).setTint(color);
    craft.setFlipX(dir < 0);
    craft.setBlendMode(Phaser.BlendModes.ADD);
    this.drifters.push({
      obj: craft,
      speed: dir * (110 + r() * 160),
      flap: 0,
      phase: r() * 6,
      baseY: craft.y,
      bob: 2,
      margin: 120,
    });
  }

  private star(r: () => number): void {
    const star = this.image(r() * WORLD_WIDTH, r() * 300, TEX.puff, 0.08 + r() * 0.08)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.2);
    this.scene.tweens.add({
      targets: star,
      alpha: 0.9,
      duration: 700 + r() * 1500,
      yoyo: true,
      repeat: -1,
      delay: r() * 3000,
      ease: "Sine.easeInOut",
    });
  }

  // ── Textures procédurales ────────────────────────────────────────

  private createTextures(): void {
    const textures = this.scene.textures;
    const canvas = (
      key: string,
      w: number,
      h: number,
      draw: (ctx: CanvasRenderingContext2D) => void,
    ) => {
      if (textures.exists(key)) return;
      const c = textures.createCanvas(key, w * HD, h * HD);
      const ctx = c?.getContext();
      if (!c || !ctx) return;
      ctx.scale(HD, HD);
      draw(ctx);
      c.refresh();
    };

    canvas(TEX.puff, 64, 64, (ctx) => {
      // Disque à bord parfaitement transparent (pas d'arête visible une fois tourné ou empilé).
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.4, "rgba(255,255,255,0.55)");
      g.addColorStop(0.75, "rgba(255,255,255,0.15)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(32, 32, 30, 0, Math.PI * 2);
      ctx.fill();
    });

    // Nuages : boules blanches, ventre ombré. Trois silhouettes différentes.
    const shapes: [number, number, number][][] = [
      [
        [40, 44, 22],
        [66, 34, 28],
        [96, 42, 22],
        [118, 50, 14],
      ],
      [
        [30, 48, 16],
        [54, 38, 24],
        [84, 40, 20],
        [104, 48, 14],
      ],
      [
        [36, 46, 20],
        [62, 30, 22],
        [86, 36, 26],
        [116, 44, 18],
        [138, 50, 12],
      ],
    ];
    shapes.forEach((balls, i) => {
      canvas(TEX.cloud(i), 160, 76, (ctx) => {
        ctx.fillStyle = "rgba(170,180,200,0.55)";
        ctx.beginPath();
        ctx.ellipse(82, 60, 70, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        for (const [x, y, rad] of balls) {
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.ellipse(80, 56, 68, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        // ombre douce sous le nuage
        const g = ctx.createLinearGradient(0, 40, 0, 68);
        g.addColorStop(0, "rgba(120,130,160,0)");
        g.addColorStop(1, "rgba(120,130,160,0.35)");
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 160, 76);
        ctx.globalCompositeOperation = "source-over";
      });
    });

    canvas(TEX.bird, 24, 12, (ctx) => {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(2, 8);
      ctx.quadraticCurveTo(7, 1, 12, 7);
      ctx.quadraticCurveTo(17, 1, 22, 8);
      ctx.stroke();
    });

    canvas(TEX.ptero, 48, 20, (ctx) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(2, 12);
      ctx.lineTo(18, 4);
      ctx.lineTo(24, 10);
      ctx.lineTo(30, 4);
      ctx.lineTo(46, 12);
      ctx.lineTo(28, 13);
      ctx.lineTo(36, 9);
      ctx.lineTo(24, 15);
      ctx.lineTo(12, 13);
      ctx.closePath();
      ctx.fill();
      // tête et crête vers la droite
      ctx.beginPath();
      ctx.moveTo(24, 10);
      ctx.lineTo(34, 11);
      ctx.lineTo(26, 13);
      ctx.fill();
    });

    canvas(TEX.blade, 104, 104, (ctx) => {
      ctx.translate(52, 52);
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.rotate((k * Math.PI) / 2);
        ctx.fillStyle = "#6a4a32";
        ctx.fillRect(-1.5, 0, 3, 50);
        ctx.fillStyle = "#e6d4ae";
        ctx.fillRect(2, 12, 10, 37);
        ctx.strokeStyle = "#5a3e2a";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(2, 12, 10, 37);
        ctx.strokeStyle = "rgba(106,74,50,0.7)";
        ctx.lineWidth = 0.8;
        for (let y = 18; y < 49; y += 7) {
          ctx.beginPath();
          ctx.moveTo(2, y);
          ctx.lineTo(12, y);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.fillStyle = "#4a3426";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    canvas(TEX.banner, 26, 18, (ctx) => {
      ctx.fillStyle = "#b8463c";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(26, 3);
      ctx.lineTo(20, 8);
      ctx.lineTo(26, 13);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e8c060";
      ctx.fillRect(4, 6, 6, 4);
    });

    canvas(TEX.heli, 64, 24, (ctx) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(20, 14, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(32, 11, 28, 3);
      ctx.fillRect(56, 6, 3, 9);
      ctx.fillRect(19, 4, 2, 4);
      ctx.fillRect(8, 21, 26, 1.5);
    });

    canvas(TEX.craft, 96, 10, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 80, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(255,255,255,0.8)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 4, 80, 2);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(86, 5, 9, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    canvas(TEX.beam, 120, 420, (ctx) => {
      const g = ctx.createLinearGradient(0, 420, 0, 0);
      g.addColorStop(0, "rgba(255,250,220,0.9)");
      g.addColorStop(1, "rgba(255,250,220,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(56, 420);
      ctx.lineTo(0, 0);
      ctx.lineTo(120, 0);
      ctx.lineTo(64, 420);
      ctx.closePath();
      ctx.fill();
    });
  }
}
