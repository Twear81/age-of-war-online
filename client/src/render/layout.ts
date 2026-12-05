import { BALANCE } from "@aow/shared";

/** Résolution de référence (Scale.FIT adapte à la fenêtre). */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

/** Bande de terrain à l'écran. */
export const FIELD_LEFT = 40;
export const FIELD_WIDTH_PX = 1200;
export const GROUND_Y = 430;

/** Convertit une abscisse du monde de simulation en abscisse écran. */
export function worldToScreenX(x: number): number {
  return FIELD_LEFT + (x / BALANCE.fieldWidth) * FIELD_WIDTH_PX;
}

/** Facteur d'échelle monde → écran (pour les largeurs). */
export const WORLD_SCALE = FIELD_WIDTH_PX / BALANCE.fieldWidth;

export const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
