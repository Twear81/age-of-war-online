import { AGES } from "@aow/shared";
import type Phaser from "phaser";
import { assetKey } from "../../assets/resolve";
import { GROUND_Y, VIEW_HEIGHT, WORLD_WIDTH } from "../layout";
import { hsl } from "../palette";
import type { SceneryView } from "../types";
import { SceneryAmbience } from "./Ambience";

/**
 * Décor : image `backgrounds/<ageId>.png` étirée sur tout le terrain si elle est fournie,
 * sinon ciel en dégradé et collines teintées par l'âge du joueur local. Sur l'image, une ambiance
 * animée (nuages, fumées, oiseaux, moulins…) est jouée par `SceneryAmbience`.
 */
export class BattleScenery implements SceneryView {
  private readonly sky: Phaser.GameObjects.Graphics;
  private readonly hills: Phaser.GameObjects.Graphics;
  private readonly image: Phaser.GameObjects.Image;
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly ambience: SceneryAmbience;
  private age = -1;

  constructor(private readonly scene: Phaser.Scene) {
    this.sky = scene.add.graphics().setDepth(-30);
    this.hills = scene.add.graphics().setDepth(-20);
    this.image = scene.add.image(0, 0, "__DEFAULT").setOrigin(0, 0).setDepth(-25).setVisible(false);

    const ground = scene.add.graphics().setDepth(-10);
    this.ground = ground;
    this.ambience = new SceneryAmbience(scene);
    ground.fillStyle(0x3b3326, 1);
    ground.fillRect(0, GROUND_Y, WORLD_WIDTH, VIEW_HEIGHT - GROUND_Y);
    ground.fillStyle(0x5a4c36, 1);
    ground.fillRect(0, GROUND_Y, WORLD_WIDTH, 4);
    // Repères tous les 200 px : on sent le défilement même sans décor.
    ground.fillStyle(0x4a3f2e, 1);
    for (let x = 100; x < WORLD_WIDTH; x += 200) ground.fillRect(x, GROUND_Y + 14, 40, 4);
    ground.fillStyle(0x6b5a40, 0.9);
    ground.fillRect(WORLD_WIDTH / 2 - 2, GROUND_Y + 6, 4, 34);

    this.setAge(0);
  }

  setAge(age: number): void {
    if (age === this.age) return;
    this.age = age;
    const def = AGES[age];
    const hue = def?.hue ?? 210;
    const key = assetKey.background(def?.id ?? "");
    const hasImage = this.scene.textures.exists(key);
    this.image.setVisible(hasImage);
    this.hills.setVisible(!hasImage);
    // Le décor fourni couvre toute la hauteur, sol compris (docs/assets.md).
    this.ground.setVisible(!hasImage);
    if (hasImage) {
      this.image.setTexture(key);
      this.image.setDisplaySize(WORLD_WIDTH, VIEW_HEIGHT);
    }
    // L'ambiance suit les points d'ancrage de l'image : sans image, pas d'ambiance.
    this.ambience.setAge(hasImage ? (def?.id ?? null) : null);

    this.sky.clear();
    const top = hsl(hue, 0.35, 0.16);
    const low = hsl(hue, 0.3, 0.32);
    this.sky.fillGradientStyle(top, top, low, low, 1);
    this.sky.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);

    this.hills.clear();
    this.drawHills(hsl(hue, 0.25, 0.22), 0.55, 140, 0.0031);
    this.drawHills(hsl(hue, 0.25, 0.27), 0.75, 80, 0.0057);
  }

  /** Ligne de collines déterministe (somme de sinus) : pas d'aléatoire, rendu identique partout. */
  private drawHills(color: number, alpha: number, amplitude: number, freq: number): void {
    const g = this.hills;
    g.fillStyle(color, alpha);
    g.beginPath();
    g.moveTo(0, GROUND_Y);
    for (let x = 0; x <= WORLD_WIDTH; x += 20) {
      const y =
        GROUND_Y -
        amplitude * (0.55 + 0.3 * Math.sin(x * freq) + 0.15 * Math.sin(x * freq * 2.7 + 1.3));
      g.lineTo(x, y);
    }
    g.lineTo(WORLD_WIDTH, GROUND_Y);
    g.closePath();
    g.fillPath();
  }
}
