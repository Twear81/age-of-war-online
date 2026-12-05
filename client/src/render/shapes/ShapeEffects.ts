import Phaser from "phaser";
import { FONT, GROUND_Y } from "../layout";
import type { EffectsView } from "../types";

const TURRET_Y = GROUND_Y - 150;
const UNIT_Y = GROUND_Y - 22;

/** Effets cosmétiques : chiffres de dégâts, projectiles, impacts. */
export class ShapeEffects implements EffectsView {
  constructor(private readonly scene: Phaser.Scene) {}

  damageNumber(screenX: number, amount: number, color: number, high = false): void {
    const y = high ? GROUND_Y - 200 : GROUND_Y - 60;
    const text = this.scene.add
      .text(screenX + Phaser.Math.Between(-8, 8), y, `-${Math.round(amount)}`, {
        fontFamily: FONT,
        fontSize: high ? "18px" : "14px",
        fontStyle: "bold",
        color: Phaser.Display.Color.IntegerToColor(color).rgba,
        stroke: "#000000",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(50);
    this.scene.tweens.add({
      targets: text,
      y: y - 36,
      alpha: 0,
      duration: 700,
      ease: "Cubic.Out",
      onComplete: () => text.destroy(),
    });
  }

  projectile(fromX: number, toX: number, color: number, fromTurret: boolean): void {
    const startY = fromTurret ? TURRET_Y : UNIT_Y - 10;
    const dot = this.scene.add.circle(fromX, startY, fromTurret ? 5 : 3, color).setDepth(40);
    const distance = Math.abs(toX - fromX);
    const arc = Math.min(60, distance * 0.25);
    const progress = { t: 0 };
    this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration: Phaser.Math.Clamp(distance * 1.2, 80, 300),
      onUpdate: () => {
        const t = progress.t;
        dot.x = fromX + (toX - fromX) * t;
        dot.y = startY + (UNIT_Y - startY) * t - arc * 4 * t * (1 - t);
      },
      onComplete: () => dot.destroy(),
    });
  }

  impact(screenX: number, color: number): void {
    const ring = this.scene.add.circle(screenX, UNIT_Y, 6, color, 0.7).setDepth(40);
    this.scene.tweens.add({
      targets: ring,
      scale: 2.2,
      alpha: 0,
      duration: 220,
      onComplete: () => ring.destroy(),
    });
  }
}
