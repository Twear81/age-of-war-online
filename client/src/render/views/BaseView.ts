import { AGES, BALANCE, getTurretDef, MAX_TURRET_SLOTS } from "@aow/shared";
import Phaser from "phaser";
import { assetKey } from "../../assets/resolve";
import { ASSET_RESOLUTION, BASE_HEIGHT, FONT, facing, GROUND_Y, worldX } from "../layout";
import { ageColor, hpColor, playerColor } from "../palette";
import type { BaseView } from "../types";

const HP_BAR_WIDTH = 110;
/** Espacement vertical des emplacements de tourelle sur la façade de la tour. */
const SLOT_SPACING = 38;
const FIRST_SLOT_Y = -62;

interface Slot {
  root: Phaser.GameObjects.Container;
  platform: Phaser.GameObjects.Rectangle;
  turret: Phaser.GameObjects.Container;
  turretId: string;
}

/**
 * Base : image `bases/<ageId>-<camp>.png` (ou `bases/<ageId>.png`) si fournie, sinon tour géométrique.
 * Les emplacements de tourelle sont empilés sur la façade tournée vers l'ennemi.
 */
export class BattleBaseView implements BaseView {
  readonly x: number;
  private readonly root: Phaser.GameObjects.Container;
  private readonly shapeTower: Phaser.GameObjects.Container;
  private readonly roof: Phaser.GameObjects.Triangle;
  private readonly image: Phaser.GameObjects.Image;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly slots: Slot[] = [];
  private readonly dir: 1 | -1;
  private readonly width: number;
  private readonly player: 0 | 1;
  private age = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    player: 0 | 1,
  ) {
    this.player = player;
    this.dir = facing(player);
    this.x = worldX(BALANCE.baseX[player]);
    const w = BALANCE.baseWidth;
    this.width = w;
    const color = playerColor(player);

    // Tour géométrique (repli sans asset)
    const tower = scene.add.rectangle(0, -BASE_HEIGHT / 2, w, BASE_HEIGHT, color, 0.9);
    tower.setStrokeStyle(3, 0xffffff, 0.25);
    const crenels = [-1, 0, 1].map((i) =>
      scene.add.rectangle(i * (w / 3), -BASE_HEIGHT - 8, w / 5, 16, color, 0.9),
    );
    const door = scene.add.rectangle(0, -20, w * 0.36, 40, 0x000000, 0.45).setRounded(8);
    this.roof = scene.add.triangle(0, -BASE_HEIGHT - 40, 0, 30, w / 2, 0, w, 30, ageColor(0));
    this.shapeTower = scene.add.container(0, 0, [tower, ...crenels, door, this.roof]);

    this.image = scene.add.image(0, 0, "__DEFAULT").setOrigin(0.5, 1).setVisible(false);
    this.image.setFlipX(this.dir < 0);

    for (let i = 0; i < MAX_TURRET_SLOTS; i++) this.slots.push(this.createSlot(i, color));

    const barY = -BASE_HEIGHT - 74;
    const hpBack = scene.add.rectangle(0, barY, HP_BAR_WIDTH + 4, 12, 0x000000, 0.65);
    this.hpFill = scene.add
      .rectangle(-HP_BAR_WIDTH / 2, barY, HP_BAR_WIDTH, 8, hpColor(1))
      .setOrigin(0, 0.5);
    this.hpText = scene.add
      .text(0, barY - 15, "", {
        fontFamily: FONT,
        fontSize: "14px",
        fontStyle: "bold",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 3,
        resolution: 2,
      })
      .setOrigin(0.5);

    this.root = scene.add.container(this.x, GROUND_Y, [
      this.shapeTower,
      this.image,
      ...this.slots.map((s) => s.root),
      hpBack,
      this.hpFill,
      this.hpText,
    ]);
    this.root.setDepth(5);
    this.setAge(0);
  }

  private createSlot(index: number, color: number): Slot {
    const scene = this.scene;
    const x = this.dir * (this.width / 2 + 10);
    const y = FIRST_SLOT_Y - index * SLOT_SPACING;
    const platform = scene.add.rectangle(0, 8, 30, 6, 0x2a2a2a).setStrokeStyle(2, color, 0.8);
    const turret = scene.add.container(0, 0);
    const root = scene.add.container(x, y, [platform, turret]).setVisible(false);
    return { root, platform, turret, turretId: "" };
  }

  setHp(hp: number, maxHp: number): void {
    const ratio = Phaser.Math.Clamp(hp / maxHp, 0, 1);
    this.hpFill.width = HP_BAR_WIDTH * ratio;
    this.hpFill.fillColor = hpColor(ratio);
    this.hpText.setText(`${Math.ceil(Math.max(0, hp)).toLocaleString("fr-FR")}`);
  }

  setAge(age: number): void {
    if (age === this.age) return;
    this.age = age;
    this.roof.fillColor = ageColor(age);
    // Variante aux couleurs du camp (`bases/<âge>-<camp>`), sinon image commune de l'âge.
    const ageId = AGES[age]?.id ?? "";
    const own = assetKey.base(`${ageId}-${this.player}`);
    const key = this.scene.textures.exists(own) ? own : assetKey.base(ageId);
    const hasImage = this.scene.textures.exists(key);
    this.shapeTower.setVisible(!hasImage);
    this.image.setVisible(hasImage);
    if (hasImage) {
      this.image.setTexture(key);
      this.image.setScale(1 / ASSET_RESOLUTION);
    }
  }

  setTurrets(turretIds: readonly string[]): void {
    this.slots.forEach((slot, i) => {
      const unlocked = i < turretIds.length;
      slot.root.setVisible(unlocked);
      const id = unlocked ? (turretIds[i] ?? "") : "";
      if (id === slot.turretId) return;
      slot.turretId = id;
      slot.turret.removeAll(true);
      if (id) this.drawTurret(slot, id);
    });
  }

  private drawTurret(slot: Slot, turretId: string): void {
    const scene = this.scene;
    const key = assetKey.turret(turretId);
    if (scene.textures.exists(key)) {
      const img = scene.add
        .image(0, 6, key)
        .setOrigin(0.5, 1)
        .setFlipX(this.dir < 0);
      img.setScale(1 / ASSET_RESOLUTION);
      slot.turret.add(img);
      return;
    }
    const def = getTurretDef(turretId);
    const tier = def ? Math.max(0, AGES[def.age]?.turrets.indexOf(turretId) ?? 0) : 0;
    const size = 16 + tier * 5;
    const body = scene.add
      .rectangle(0, 0, size + 6, size * 0.75, ageColor(def?.age ?? 0, 0.5))
      .setStrokeStyle(2, 0xffffff, 0.5);
    const barrel = scene.add.rectangle(
      this.dir * (size / 2 + 6),
      -2,
      14 + tier * 4,
      4 + tier,
      0xdddddd,
    );
    barrel.setName("barrel");
    slot.turret.add([barrel, body]);
  }

  flash(): void {
    this.root.setAlpha(0.55);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 120 });
  }

  turretFire(slot: number): void {
    const target = this.slots[slot]?.turret;
    if (!target) return;
    this.scene.tweens.add({
      targets: target,
      x: -this.dir * 4,
      duration: 60,
      yoyo: true,
    });
  }

  turretMuzzle(slot: number): { x: number; y: number } {
    return {
      x: this.x + this.dir * (this.width / 2 + 30),
      y: GROUND_Y + FIRST_SLOT_Y - slot * SLOT_SPACING,
    };
  }
}
