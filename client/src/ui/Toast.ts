import type Phaser from "phaser";
import { FONT, TEXT } from "./theme";

/** Message éphémère au centre-haut de l'écran (refus de commande, évolution…). */
export class Toast {
  private readonly text: Phaser.GameObjects.Text;
  private tween: Phaser.Tweens.Tween | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    this.text = scene.add
      .text(x, y, "", {
        fontFamily: FONT,
        fontSize: "20px",
        fontStyle: "bold",
        color: TEXT.normal,
        backgroundColor: "#000000aa",
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(200)
      .setAlpha(0);
  }

  show(message: string, color: string = TEXT.normal, durationMs = 1600): void {
    this.tween?.stop();
    this.text.setText(message).setColor(color).setAlpha(1);
    this.tween = this.scene.tweens.add({
      targets: this.text,
      alpha: 0,
      delay: durationMs,
      duration: 300,
    });
  }
}
