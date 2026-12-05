import type Phaser from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "../render/layout";
import { Button } from "./Button";
import { FONT, TEXT, UI_COLORS } from "./theme";

interface OverlayButton {
  label: string;
  onClick: () => void;
  accent?: number;
}

/**
 * Panneau central modal (attente du 2e joueur, compte à rebours, fin de partie).
 * Contenu reconstruit uniquement quand la clé d'affichage change.
 */
export class Overlay {
  private readonly root: Phaser.GameObjects.Container;
  private readonly title: Phaser.GameObjects.Text;
  private readonly subtitle: Phaser.GameObjects.Text;
  private buttons: Button[] = [];
  private key = "";

  constructor(private readonly scene: Phaser.Scene) {
    const shade = scene.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, UI_COLORS.overlay, 0.55)
      .setOrigin(0, 0)
      .setInteractive(); // bloque les clics vers le jeu derrière
    const panel = scene.add.rectangle(GAME_WIDTH / 2, 300, 620, 300, UI_COLORS.panel, 0.96);
    panel.setStrokeStyle(2, UI_COLORS.panelBorder).setRounded(14);
    this.title = scene.add
      .text(GAME_WIDTH / 2, 215, "", {
        fontFamily: FONT,
        fontSize: "44px",
        fontStyle: "bold",
        color: TEXT.normal,
        align: "center",
      })
      .setOrigin(0.5);
    this.subtitle = scene.add
      .text(GAME_WIDTH / 2, 295, "", {
        fontFamily: FONT,
        fontSize: "18px",
        color: TEXT.dim,
        align: "center",
        wordWrap: { width: 560 },
      })
      .setOrigin(0.5);
    this.root = scene.add.container(0, 0, [shade, panel, this.title, this.subtitle]);
    this.root.setDepth(100).setVisible(false);
  }

  /** Affiche le panneau. `key` identifie le contenu : les boutons ne sont recréés que si elle change. */
  show(
    key: string,
    title: string,
    subtitle: string,
    buttons: OverlayButton[] = [],
    titleColor: string = TEXT.normal,
  ): void {
    this.root.setVisible(true);
    this.title.setText(title).setColor(titleColor);
    this.subtitle.setText(subtitle);
    if (key === this.key) return;
    this.key = key;
    for (const b of this.buttons) b.root.destroy();
    const width = 220;
    const gap = 24;
    const total = buttons.length * width + (buttons.length - 1) * gap;
    this.buttons = buttons.map((b, i) => {
      const x = GAME_WIDTH / 2 - total / 2 + width / 2 + i * (width + gap);
      const button = new Button(this.scene, x, 395, width, 52, {
        label: b.label,
        onClick: b.onClick,
        ...(b.accent === undefined ? {} : { accent: b.accent }),
      });
      this.root.add(button.root);
      return button;
    });
  }

  hide(): void {
    if (!this.root.visible) return;
    this.root.setVisible(false);
    this.key = "";
    for (const b of this.buttons) b.root.destroy();
    this.buttons = [];
  }

  /** Accès au bouton n° i (pour changer son libellé, ex. « En attente… »). */
  button(i: number): Button | undefined {
    return this.buttons[i];
  }
}
