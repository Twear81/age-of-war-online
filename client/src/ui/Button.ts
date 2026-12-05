import type Phaser from "phaser";
import { FONT, UI_COLORS } from "./theme";

export interface ButtonOptions {
  label: string;
  sub?: string;
  /** Raccourci clavier affiché sur le bouton (ex. "1", "T"). */
  hint?: string;
  accent?: number;
  fontSize?: number;
  onClick: () => void;
}

/**
 * Bouton cliquable (souris et tactile). Toute action du jeu passe par un bouton ;
 * les raccourcis clavier appellent la même fonction `onClick`.
 */
export class Button {
  readonly root: Phaser.GameObjects.Container;
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;
  private readonly sub: Phaser.GameObjects.Text | null;
  private readonly accent: number;
  private enabled = true;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    private readonly options: ButtonOptions,
  ) {
    this.accent = options.accent ?? UI_COLORS.accent;
    this.bg = scene.add.rectangle(0, 0, width, height, UI_COLORS.button);
    this.bg.setStrokeStyle(2, this.accent, 0.9);
    this.bg.setRounded(8);
    const hasSub = options.sub !== undefined;
    this.label = scene.add
      .text(0, hasSub ? -12 : 0, options.label, {
        fontFamily: FONT,
        fontSize: `${options.fontSize ?? 18}px`,
        fontStyle: "bold",
        color: "#ffffff",
        align: "center",
      })
      .setOrigin(0.5);
    this.sub = hasSub
      ? scene.add
          .text(0, 14, options.sub ?? "", {
            fontFamily: FONT,
            fontSize: "14px",
            color: "#c9d2e3",
            align: "center",
          })
          .setOrigin(0.5)
      : null;
    const children: Phaser.GameObjects.GameObject[] = [this.bg, this.label];
    if (this.sub) children.push(this.sub);
    if (options.hint) {
      const hint = scene.add
        .text(-width / 2 + 8, -height / 2 + 6, options.hint, {
          fontFamily: FONT,
          fontSize: "12px",
          fontStyle: "bold",
          color: "#10131a",
          backgroundColor: "#c9d2e3",
          padding: { x: 4, y: 1 },
        })
        .setOrigin(0, 0);
      children.push(hint);
    }
    this.root = scene.add.container(x, y, children);

    this.bg.setInteractive({ useHandCursor: true });
    this.bg.on("pointerover", () => this.bg.setFillStyle(UI_COLORS.buttonHover));
    this.bg.on("pointerout", () => this.bg.setFillStyle(UI_COLORS.button));
    this.bg.on("pointerdown", () => this.press());
  }

  /** Déclenche l'action (clic, toucher ou raccourci clavier) avec un retour visuel. */
  press(): void {
    if (!this.root.visible) return;
    this.scene.tweens.add({ targets: this.root, scale: 0.94, duration: 50, yoyo: true });
    this.options.onClick();
  }

  setLabel(text: string): this {
    this.label.setText(text);
    return this;
  }

  setSub(text: string): this {
    this.sub?.setText(text);
    return this;
  }

  /** Aspect « indisponible » (reste cliquable : le serveur répond par un message explicite). */
  setEnabled(enabled: boolean): this {
    if (enabled === this.enabled) return this;
    this.enabled = enabled;
    this.root.setAlpha(enabled ? 1 : 0.45);
    return this;
  }

  setHighlight(on: boolean): this {
    this.bg.setStrokeStyle(on ? 4 : 2, on ? 0xffffff : this.accent, on ? 1 : 0.9);
    return this;
  }

  setVisible(visible: boolean): this {
    this.root.setVisible(visible);
    return this;
  }
}
