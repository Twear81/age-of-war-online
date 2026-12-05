import { BALANCE } from "@aow/shared";

/** Résolution logique de l'écran (la scène est mise à l'échelle pour remplir la fenêtre en 16:9). */
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

/**
 * Le monde affiché fait la largeur du terrain de simulation : 1 unité de monde = 1 px.
 * Avec 1700 px de terrain pour 1280 px d'écran, la caméra défile un peu.
 */
export const WORLD_WIDTH = BALANCE.fieldWidth;

/** Ligne du sol (px). Au-dessus : le ciel et le HUD ; en dessous : la mini-carte. */
export const GROUND_Y = 590;
/**
 * Résolution des images fournies : pixels par unité de monde. Les sprites, tourelles et bases sont
 * affichés à l'échelle 1 / ASSET_RESOLUTION (voir docs/assets.md), sans recadrage.
 */
export const ASSET_RESOLUTION = 3;

/** Hauteur d'une tour de base. */
export const BASE_HEIGHT = 170;

/** Abscisse monde → abscisse dans le monde Phaser (identité : gardée pour la lisibilité). */
export function worldX(x: number): number {
  return x;
}

export const FONT = "'Trebuchet MS', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
