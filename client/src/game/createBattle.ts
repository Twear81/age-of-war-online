import Phaser from "phaser";
import type { MatchSession } from "../app/session";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../render/layout";
import { BattleScene } from "./BattleScene";

/**
 * Crée le jeu Phaser dans `parent` (élément déjà dimensionné en 16:9 par l'interface).
 * Le canevas a une résolution logique fixe de 1280×720 et s'adapte au conteneur (Scale.FIT).
 */
export function createBattle(parent: HTMLElement, session: MatchSession): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: VIEW_WIDTH,
    height: VIEW_HEIGHT,
    backgroundColor: "#10131a",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // L'interface (DOM) gère toutes les entrées : la scène n'écoute ni souris ni clavier.
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { disableWebAudio: false },
    banner: false,
    scene: new BattleScene(session),
  });
}
