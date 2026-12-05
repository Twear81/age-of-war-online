import { getUnitDef, type UnitDef } from "@aow/shared";
import Phaser from "phaser";
import { assetKey } from "../../assets/resolve";
import type { RemoteUnit } from "../../net/types";
import { ASSET_RESOLUTION, facing, GROUND_Y, worldX } from "../layout";
import { ageColor, hpColor, playerColor } from "../palette";
import type { UnitView } from "../types";

const HP_BAR_HEIGHT = 4;
/** Hauteur d'affichage d'un sprite d'unité, en multiple de sa largeur au sol. */
const SPRITE_HEIGHT_RATIO = 1.6;
const FLASH_MS = 70;

type Body =
  | { kind: "shape"; obj: Phaser.GameObjects.Shape; baseY: number }
  | { kind: "sprite"; obj: Phaser.GameObjects.Sprite; baseY: number; animated: boolean };

/**
 * Unité : sprite `units/<unitId>.png` (animé si un JSON Aseprite l'accompagne), sinon forme
 * géométrique selon le rôle (carré mêlée, triangle distance, bloc lourd, bloc couronné élite).
 */
export class BattleUnitView implements UnitView {
  readonly id: number;
  private readonly def: UnitDef;
  private readonly root: Phaser.GameObjects.Container;
  private readonly body: Body;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly hpWidth: number;
  private readonly dir: 1 | -1;
  private readonly height: number;
  private walkTween: Phaser.Tweens.Tween | null = null;
  private currentAnim = "";
  private oneShot = false;
  private dying = false;

  constructor(
    private readonly scene: Phaser.Scene,
    unit: RemoteUnit,
  ) {
    const def = getUnitDef(unit.unitId);
    if (!def) throw new Error(`Unité inconnue : ${unit.unitId}`);
    this.def = def;
    this.id = unit.id;
    this.dir = facing(unit.owner === 1 ? 1 : 0);
    const outline = playerColor(unit.owner);
    const w = def.size;

    const children: Phaser.GameObjects.GameObject[] = [];
    const key = assetKey.unit(def.id);
    if (scene.textures.exists(key)) {
      const sprite = scene.add.sprite(0, 0, key).setOrigin(0.5, 1);
      const targetH = w * SPRITE_HEIGHT_RATIO;
      sprite.setScale(1 / ASSET_RESOLUTION);
      sprite.setFlipX(this.dir < 0); // les planches regardent vers la droite
      let animated = false;
      try {
        sprite.anims.createFromAseprite(key);
        animated = sprite.anims.get("walk") !== undefined;
      } catch {
        animated = false;
      }
      this.body = { kind: "sprite", obj: sprite, baseY: 0, animated };
      this.height = targetH;
      children.push(sprite);
      // Liseré au sol aux couleurs du joueur : les sprites ne portent pas forcément la couleur d'équipe.
      children.unshift(scene.add.ellipse(0, 0, w * 1.1, 8, outline, 0.55));
    } else {
      const { obj, h } = this.createShape(def, w, outline);
      this.body = { kind: "shape", obj, baseY: -h / 2 };
      this.height = h;
      children.push(obj);
      // « Œil » côté marche, pour lire le sens d'un coup d'œil.
      children.push(scene.add.circle((this.dir * w) / 4, -h * 0.72, Math.max(2, w / 9), 0xffffff));
    }

    const barY = -this.height - 10;
    this.hpWidth = Math.max(20, w);
    const hpBack = scene.add.rectangle(0, barY, this.hpWidth + 2, HP_BAR_HEIGHT + 2, 0x000000, 0.6);
    this.hpFill = scene.add
      .rectangle(-this.hpWidth / 2, barY, this.hpWidth, HP_BAR_HEIGHT, hpColor(1))
      .setOrigin(0, 0.5);
    children.push(hpBack, this.hpFill);

    this.root = scene.add.container(worldX(unit.x), GROUND_Y, children);
    this.root.setDepth(10 + (def.role === "heavy" || def.role === "elite" ? 0 : 1));
    this.setHp(unit.hp);

    // Apparition
    this.root.setScale(0.2);
    scene.tweens.add({ targets: this.root, scale: 1, duration: 180, ease: "Back.Out" });
  }

  private createShape(def: UnitDef, w: number, outline: number) {
    const scene = this.scene;
    const color = ageColor(def.age);
    let obj: Phaser.GameObjects.Shape;
    let h: number;
    switch (def.role) {
      case "ranged":
        h = w * 1.5;
        obj = scene.add.triangle(0, -h / 2, 0, h, w / 2, 0, w, h, color);
        break;
      case "heavy":
      case "elite": {
        h = w * (def.role === "elite" ? 1.25 : 0.9);
        obj = scene.add.rectangle(0, -h / 2, w, h, color).setRounded(def.role === "elite" ? 10 : 6);
        break;
      }
      default:
        h = w * 1.3;
        obj = scene.add.rectangle(0, -h / 2, w, h, color);
    }
    obj.setStrokeStyle(def.role === "elite" ? 4 : 3, outline);
    return { obj, h };
  }

  get unitId(): string {
    return this.def.id;
  }

  get x(): number {
    return this.root.x;
  }

  setX(x: number): void {
    if (!this.dying) this.root.x = x;
  }

  setHp(hp: number): void {
    const ratio = Phaser.Math.Clamp(hp / this.def.hp, 0, 1);
    this.hpFill.width = this.hpWidth * ratio;
    this.hpFill.fillColor = hpColor(ratio);
  }

  setAction(action: RemoteUnit["action"]): void {
    if (this.dying) return;
    if (this.body.kind === "sprite" && this.body.animated) {
      // Une attaque en cours (animation unique) n'est pas interrompue par l'attente.
      if (this.oneShot && action !== "walk") return;
      this.playAnim(action === "walk" ? "walk" : "idle");
      return;
    }
    const obj = this.body.obj;
    if (action === "walk") {
      this.walkTween ??= this.scene.tweens.add({
        targets: obj,
        y: this.body.baseY - 3,
        duration: 160 + this.def.size * 3,
        yoyo: true,
        repeat: -1,
        ease: "Sine.InOut",
      });
      this.walkTween.resume();
    } else if (this.walkTween) {
      this.walkTween.pause();
      obj.y = this.body.baseY;
    }
  }

  private playAnim(tag: string, once = false): void {
    if (this.body.kind !== "sprite" || !this.body.animated) return;
    const sprite = this.body.obj;
    if (sprite.anims.get(tag) === undefined) return;
    if (!once && this.currentAnim === tag) return;
    this.currentAnim = tag;
    this.oneShot = once;
    sprite.play({ key: tag, repeat: once ? 0 : -1 });
    if (once)
      sprite.once("animationcomplete", () => {
        this.currentAnim = "";
        this.oneShot = false;
      });
  }

  flash(): void {
    if (this.dying) return;
    if (this.body.kind === "shape") {
      const shape = this.body.obj;
      const color = shape.fillColor;
      shape.fillColor = 0xffffff;
      this.scene.time.delayedCall(FLASH_MS, () => {
        if (!this.dying) shape.fillColor = color;
      });
    } else {
      // Éclair blanc : teinte « remplissage » le temps d'un coup.
      const sprite = this.body.obj;
      sprite.tintMode = Phaser.TintModes.FILL;
      sprite.setTint(0xffffff);
      this.scene.time.delayedCall(FLASH_MS, () => {
        sprite.clearTint();
        sprite.tintMode = Phaser.TintModes.MULTIPLY;
      });
    }
  }

  attack(): void {
    if (this.dying) return;
    if (this.body.kind === "sprite" && this.body.animated && this.body.obj.anims.get("attack")) {
      this.playAnim("attack", true);
      return;
    }
    const lunge = this.def.role === "ranged" ? 3 : 8;
    this.scene.tweens.add({
      targets: this.body.obj,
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
    if (this.body.kind === "shape") this.body.obj.fillColor = 0xffffff;
    if (this.body.kind === "sprite" && this.body.animated && this.body.obj.anims.get("death")) {
      this.body.obj.play({ key: "death", repeat: 0 });
      this.body.obj.once("animationcomplete", () => this.fadeOut());
      return;
    }
    const x = this.root.x;
    // Petite secousse puis écrasement et fondu.
    this.scene.tweens.add({
      targets: this.root,
      x: { from: x - 3, to: x + 3 },
      duration: 40,
      yoyo: true,
      repeat: 2,
      onComplete: () => this.fadeOut(),
    });
  }

  private fadeOut(): void {
    this.scene.tweens.add({
      targets: this.root,
      alpha: 0,
      scaleY: 0.1,
      duration: 220,
      ease: "Quad.In",
      onComplete: () => this.destroy(),
    });
  }

  destroy(): void {
    this.walkTween?.stop();
    this.root.destroy();
  }
}
