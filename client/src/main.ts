import Phaser from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "./render/layout";
import { GameScene } from "./scenes/GameScene";
import { MenuScene } from "./scenes/MenuScene";

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: "#10131a",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // Nécessaire pour les champs de saisie (pseudo, code) du menu.
  dom: { createContainer: true },
  scene: [MenuScene, GameScene],
});
