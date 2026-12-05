import { getUnitDef, type UnitDef } from "@aow/shared";
import Phaser from "phaser";
import type { RemoteUnit } from "../../net/types";
import { GROUND_Y, WORLD_SCALE, worldToScreenX } from "../layout";
import { ageColor, hpColor, playerColor } from "../palette";
import type { UnitView } from "../types";

const HP_BAR_HEIGHT = 4;

/** Unité dessinée en formes géométriques : carré (mêlée), triangle (distance), bloc arrondi (lourde). */
export class ShapeUnitView implements UnitView {
  readonly id: number;
  private readonly def: UnitDef;
  private readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Shape;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly hpWidth: number;
  private readonly bodyColor: number;
  private readonly dir: 1 | -1;
  private readonly bodyHeight: number;
  private walkTween: Phaser.Tweens.Tween | null = null;
  private dying = false;

  constructor(
    private readonly scene: Phaser.Scene,
    unit: RemoteUnit,
  ) {
    const def = getUnitDef(unit.unitId);
    if (!def) throw new Error(`Unité inconnue : ${unit.unitId}`);
    this.def = def;
    this.id = unit.id;
    this.dir = unit.owner === 0 ? 1 : -1;
    this.bodyColor = ageColor(def.age);
    const outline = playerColor(unit.owner);
    const w = def.size * WORLD_SCALE;

    let body: Phaser.GameObjects.Shape;
    let h: number;
    switch (def.role) {
      case "ranged":
        h = w * 1.5;
        body = scene.add.triangle(0, -h / 2, 0, h, w / 2, 0, w, h, this.bodyColor);
        break;
      case "heavy":
      case "elite": {
        h = w * 0.9;
        const rect = scene.add.rectangle(0, -h / 2, w, h, this.bodyColor);
        rect.setRounded(6);
        body = rect;
        break;
      }
      default:
        h = w * 1.3;
        body = scene.add.rectangle(0, -h / 2, w, h, this.bodyColor);
    }
    body.setStrokeStyle(3, outline);
    this.body = body;
    this.bodyHeight = h;

    // « Œil » côté marche, pour lire le sens d'un coup d'œil.
    const eye = scene.add.circle((this.dir * w) / 4, -h * 0.7, Math.max(2, w / 9), 0xffffff);
    const barY = -h - 10;
    this.hpWidth = Math.max(18, w);
    const hpBack = scene.add.rectangle(0, barY, this.hpWidth + 2, HP_BAR_HEIGHT + 2, 0x000000, 0.6);
    this.hpFill = scene.add.rectangle(
      -this.hpWidth / 2,
      barY,
      this.hpWidth,
      HP_BAR_HEIGHT,
      hpColor(1),
    );
    this.hpFill.setOrigin(0, 0.5);

    this.root = scene.add.container(worldToScreenX(unit.x), GROUND_Y, [
      body,
      eye,
      hpBack,
      this.hpFill,
    ]);
    this.root.setDepth(10 + (def.role === "heavy" ? 0 : 1));
    this.setHp(unit.hp);

    // Apparition
    this.root.setScale(0.2);
    scene.tweens.add({ targets: this.root, scale: 1, duration: 180, ease: "Back.Out" });
  }

  get screenX(): number {
    return this.root.x;
  }

  setScreenX(x: number): void {
    if (!this.dying) this.root.x = x;
  }

  setHp(hp: number): void {
    const ratio = Phaser.Math.Clamp(hp / this.def.hp, 0, 1);
    this.hpFill.width = this.hpWidth * ratio;
    this.hpFill.fillColor = hpColor(ratio);
  }

  setAction(action: RemoteUnit["action"]): void {
    if (this.dying) return;
    if (action === "walk") {
      this.walkTween ??= this.scene.tweens.add({
        targets: this.body,
        y: -this.bodyHeight / 2 - 3,
        duration: 160 + this.def.size * 3,
        yoyo: true,
        repeat: -1,
        ease: "Sine.InOut",
      });
      this.walkTween.resume();
    } else if (this.walkTween) {
      this.walkTween.pause();
      this.body.y = -this.bodyHeight / 2;
    }
  }

  flash(): void {
    if (this.dying) return;
    this.body.fillColor = 0xffffff;
    this.scene.time.delayedCall(70, () => {
      if (!this.dying) this.body.fillColor = this.bodyColor;
    });
  }

  attack(): void {
    if (this.dying) return;
    const lunge = this.def.role === "ranged" ? 3 : 8;
    this.scene.tweens.add({
      targets: this.body,
      x: this.dir * lunge,
      duration: 70,
      yoyo: true,
      ease: "Quad.Out",
    });
  }

  die(): void {
    if (this.dying) return;
    this.dying = true;
    this.walkTween?.stop();
    this.body.fillColor = 0xffffff;
    const x = this.root.x;
    // Petite secousse puis écrasement et fondu.
    this.scene.tweens.add({
      targets: this.root,
      x: { from: x - 3, to: x + 3 },
      duration: 40,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        this.scene.tweens.add({
          targets: this.root,
          alpha: 0,
          scaleY: 0.1,
          duration: 220,
          ease: "Quad.In",
          onComplete: () => this.destroy(),
        });
      },
    });
  }

  destroy(): void {
    this.walkTween?.stop();
    this.root.destroy();
  }
}
