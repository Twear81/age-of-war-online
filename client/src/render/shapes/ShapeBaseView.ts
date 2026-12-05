import { BALANCE, getTurretDef } from "@aow/shared";
import Phaser from "phaser";
import { FONT, GROUND_Y, WORLD_SCALE, worldToScreenX } from "../layout";
import { ageColor, hpColor, playerColor } from "../palette";
import type { BaseView } from "../types";

const BASE_HEIGHT = 110;
const HP_BAR_WIDTH = 90;

/** Base : tour colorée du joueur, toit teinté par l'âge, barre de PV, emplacement de tourelle. */
export class ShapeBaseView implements BaseView {
  readonly screenX: number;
  private readonly root: Phaser.GameObjects.Container;
  private readonly roof: Phaser.GameObjects.Triangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly turret: Phaser.GameObjects.Container;
  private readonly turretBody: Phaser.GameObjects.Rectangle;
  private readonly barrel: Phaser.GameObjects.Rectangle;
  private readonly dir: 1 | -1;

  constructor(
    private readonly scene: Phaser.Scene,
    player: 0 | 1,
  ) {
    this.dir = player === 0 ? 1 : -1;
    this.screenX = worldToScreenX(BALANCE.baseX[player]);
    const w = BALANCE.baseWidth * WORLD_SCALE;
    const color = playerColor(player);

    const tower = scene.add.rectangle(0, -BASE_HEIGHT / 2, w, BASE_HEIGHT, color, 0.85);
    tower.setStrokeStyle(3, 0xffffff, 0.25);
    const door = scene.add.rectangle(0, -14, w * 0.35, 28, 0x000000, 0.45);
    this.roof = scene.add.triangle(
      0,
      -BASE_HEIGHT - 16,
      0,
      32,
      w / 2 + 8,
      0,
      w + 16,
      32,
      ageColor(0),
    );

    this.turretBody = scene.add.rectangle(0, 0, 26, 16, ageColor(0));
    this.turretBody.setStrokeStyle(2, color);
    this.barrel = scene.add.rectangle((this.dir * 18) / 2 + this.dir * 4, -2, 18, 5, 0xdddddd);
    this.turret = scene.add.container(0, -BASE_HEIGHT - 40, [this.barrel, this.turretBody]);
    this.turret.setVisible(false);

    const barY = -BASE_HEIGHT - 70;
    const hpBack = scene.add.rectangle(0, barY, HP_BAR_WIDTH + 4, 10, 0x000000, 0.6);
    this.hpFill = scene.add.rectangle(-HP_BAR_WIDTH / 2, barY, HP_BAR_WIDTH, 6, hpColor(1));
    this.hpFill.setOrigin(0, 0.5);
    this.hpText = scene.add
      .text(0, barY - 14, "", { fontFamily: FONT, fontSize: "13px", color: "#ffffff" })
      .setOrigin(0.5, 0.5);

    this.root = scene.add.container(this.screenX, GROUND_Y, [
      tower,
      door,
      this.roof,
      this.turret,
      hpBack,
      this.hpFill,
      this.hpText,
    ]);
    this.root.setDepth(5);
  }

  setHp(hp: number, maxHp: number): void {
    const ratio = Phaser.Math.Clamp(hp / maxHp, 0, 1);
    this.hpFill.width = HP_BAR_WIDTH * ratio;
    this.hpFill.fillColor = hpColor(ratio);
    this.hpText.setText(`${Math.ceil(Math.max(0, hp))} / ${maxHp}`);
  }

  setAge(age: number): void {
    this.roof.fillColor = ageColor(age);
  }

  setTurret(turretId: string): void {
    const def = turretId ? getTurretDef(turretId) : undefined;
    this.turret.setVisible(Boolean(def));
    if (def) this.turretBody.fillColor = ageColor(def.age);
  }

  flash(): void {
    this.root.setAlpha(0.55);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 120 });
  }

  turretFire(): void {
    this.scene.tweens.add({
      targets: this.barrel,
      x: this.barrel.x - this.dir * 5,
      duration: 60,
      yoyo: true,
    });
  }

  /** Point de départ des tirs de tourelle (coordonnées écran). */
  get turretY(): number {
    return GROUND_Y - BASE_HEIGHT - 40;
  }
}
