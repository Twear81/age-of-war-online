import Phaser from "phaser";
import { assetKey } from "../../assets/resolve";
import { ASSET_RESOLUTION, FONT, GROUND_Y } from "../layout";
import type { EffectsView, ProjectileOptions } from "../types";

const UNIT_Y = GROUND_Y - 22;

/** Apparence cosmétique des attaques spéciales (sans asset `projectiles/<specialId>.png`). */
const SPECIAL_LOOK: Record<string, { color: number; size: number; count: number; beam?: boolean }> =
  {
    meteorShower: { color: 0xff8a3d, size: 9, count: 7 },
    arrowRain: { color: 0xe8d9b0, size: 3, count: 14 },
    cannonBarrage: { color: 0x2b2b2b, size: 8, count: 8 },
    airStrike: { color: 0x9aa4ad, size: 6, count: 9 },
    orbitalLaser: { color: 0x7af0ff, size: 6, count: 3, beam: true },
  };

/** Effets cosmétiques : chiffres de dégâts, projectiles, impacts, attaques spéciales, évolution. */
export class BattleEffects implements EffectsView {
  constructor(private readonly scene: Phaser.Scene) {}

  damageNumber(x: number, amount: number, color: number, high = false): void {
    const y = high ? GROUND_Y - 250 : GROUND_Y - 64;
    const text = this.scene.add
      .text(x + Phaser.Math.Between(-8, 8), y, `-${Math.round(amount).toLocaleString("fr-FR")}`, {
        fontFamily: FONT,
        fontSize: high ? "20px" : "15px",
        fontStyle: "bold",
        color: Phaser.Display.Color.IntegerToColor(color).rgba,
        stroke: "#000000",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(50);
    this.scene.tweens.add({
      targets: text,
      y: y - 38,
      alpha: 0,
      duration: 750,
      ease: "Cubic.Out",
      onComplete: () => text.destroy(),
    });
  }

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

  specialStart(_specialId: string, fromX: number, toX: number): void {
    const shade = this.scene.add
      .rectangle(fromX, 0, toX - fromX, GROUND_Y, 0x000000, 0)
      .setOrigin(0, 0)
      .setDepth(3);
    this.scene.tweens.add({
      targets: shade,
      fillAlpha: 0.28,
      duration: 250,
      yoyo: true,
      hold: 2600,
      onComplete: () => shade.destroy(),
    });
  }

  specialPulse(specialId: string, fromX: number, toX: number): void {
    const look = SPECIAL_LOOK[specialId] ?? { color: 0xffffff, size: 6, count: 6 };
    const key = assetKey.projectile(specialId);
    const hasAsset = this.scene.textures.exists(key);
    for (let i = 0; i < look.count; i++) {
      const x = Phaser.Math.Between(Math.round(fromX), Math.round(toX));
      const delay = Phaser.Math.Between(0, 220);
      if (look.beam && !hasAsset) {
        this.beam(x, look.color, delay);
        continue;
      }
      const startX = x - 120;
      const obj: Phaser.GameObjects.Image | Phaser.GameObjects.Arc = hasAsset
        ? this.scene.add
            .image(startX, -20, key)
            .setScale(1 / ASSET_RESOLUTION)
            .setRotation(Math.atan2(UNIT_Y + 20, x - startX))
        : this.scene.add.circle(startX, -20, look.size, look.color);
      obj.setDepth(45).setAlpha(0);
      this.scene.tweens.add({
        targets: obj,
        x,
        y: UNIT_Y,
        alpha: 1,
        delay,
        duration: 380,
        ease: "Quad.In",
        onComplete: () => {
          obj.destroy();
          this.impact(x, look.color);
        },
      });
    }
  }

  private beam(x: number, color: number, delay: number): void {
    const beam = this.scene.add
      .rectangle(x, 0, 14, UNIT_Y, color, 0.85)
      .setOrigin(0.5, 0)
      .setDepth(45)
      .setScale(0.2, 1)
      .setAlpha(0);
    this.scene.tweens.add({
      targets: beam,
      scaleX: 1,
      alpha: 1,
      delay,
      duration: 120,
      yoyo: true,
      hold: 120,
      onComplete: () => beam.destroy(),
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
  }
}
