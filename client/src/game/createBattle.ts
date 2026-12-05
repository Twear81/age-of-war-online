import Phaser from "phaser";
import type { MatchSession } from "../app/session";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../render/layout";
import { BattleScene } from "./BattleScene";

/**
 * Crée le jeu Phaser dans `parent` (élément déjà dimensionné en 16:9 par l'interface).
 * La scène travaille toujours en 1280×720 unités ; le canevas, lui, est rendu à la résolution réelle
 * de l'écran (jusqu'à ×2) et la caméra zoome d'autant, pour que rien ne soit étiré ni pixelisé.
 */
export function createBattle(parent: HTMLElement, session: MatchSession): Phaser.Game {
  const zoom = renderZoom(parent);
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: VIEW_WIDTH * zoom,
    height: VIEW_HEIGHT * zoom,
    backgroundColor: "#10131a",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // L'interface (DOM) gère toutes les entrées : la scène n'écoute ni souris ni clavier.
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { disableWebAudio: false },
    banner: false,
    scene: new BattleScene(session, zoom),
  });
}

/** Facteur de rendu : pixels physiques du conteneur / 1280, par pas de 0,25, entre 1 et 2. */
export function renderZoom(parent: HTMLElement): number {
  const ratio = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const width = Math.max(parent.clientWidth, window.innerWidth * 0.5) * ratio;
  return Math.min(2, Math.max(1, Math.ceil((width / VIEW_WIDTH) * 4) / 4));
}
