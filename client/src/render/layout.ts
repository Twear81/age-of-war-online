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

/**
 * Vue en miroir : chaque joueur voit sa base à gauche. Pour le joueur 1 (base à droite dans la
 * simulation), l'affichage inverse l'axe X. Purement visuel : la simulation ne change pas.
 */
export function mirrorX(x: number, seat: 0 | 1 | null): number {
  return seat === 1 ? WORLD_WIDTH - x : x;
}

let viewSeat: 0 | 1 | null = null;

/** Fixe le point de vue du champ de bataille (appelé dès que le siège du joueur est connu). */
export function setViewSeat(seat: 0 | 1 | null): void {
  viewSeat = seat;
}

/** Abscisse de simulation → abscisse affichée dans le monde Phaser (miroir pour le joueur 1). */
export function worldX(x: number): number {
  return mirrorX(x, viewSeat);
}

/** Sens d'avancée à l'écran des unités d'un joueur : +1 vers la droite, -1 vers la gauche. */
export function facing(owner: 0 | 1): 1 | -1 {
  return (owner === 0) === (viewSeat !== 1) ? 1 : -1;
}

export const FONT = "'Trebuchet MS', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
