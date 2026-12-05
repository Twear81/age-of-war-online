/**
 * Caméra horizontale du champ de bataille : calculs purs (testés), sans Phaser.
 * Le défilement vient de trois sources : la souris près d'un bord, le clavier, la mini-carte.
 */

export interface EdgeScrollConfig {
  /** Largeur de la zone sensible de chaque bord (px écran). */
  zone: number;
  /** Vitesse maximale, atteinte tout au bord (px monde / s). */
  maxSpeed: number;
}

export const CAMERA = {
  edge: { zone: 70, maxSpeed: 1100 } satisfies EdgeScrollConfig,
  /** Vitesse du défilement au clavier (px monde / s). */
  keyboardSpeed: 900,
  /** Lissage vers une cible (mini-carte) : fraction de l'écart rattrapée par seconde (1 - e^-k·dt). */
  followRate: 12,
} as const;

/**
 * Vitesse de défilement due à la souris : nulle au centre, croissante en s'enfonçant dans
 * la zone d'un bord (négative à gauche). `pointerX` null = souris hors du jeu ou sur l'interface.
 */
export function edgeScrollSpeed(
  pointerX: number | null,
  viewWidth: number,
  config: EdgeScrollConfig = CAMERA.edge,
): number {
  if (pointerX === null || pointerX < 0 || pointerX > viewWidth) return 0;
  if (pointerX < config.zone) return -config.maxSpeed * depth(config.zone - pointerX, config.zone);
  const right = viewWidth - config.zone;
  if (pointerX > right) return config.maxSpeed * depth(pointerX - right, config.zone);
  return 0;
}

/** Progression non linéaire dans la zone : démarrage doux, pleine vitesse au bord. */
function depth(into: number, zone: number): number {
  const t = Math.min(1, Math.max(0, into / zone));
  return 0.25 + 0.75 * t * t;
}

/** Borne le défilement pour que la vue reste dans le monde. */
export function clampScroll(scrollX: number, viewWidth: number, worldWidth: number): number {
  return Math.min(Math.max(0, scrollX), Math.max(0, worldWidth - viewWidth));
}

/** Défilement qui centre la vue sur `worldX` (mini-carte, raccourcis). */
export function centerOn(worldX: number, viewWidth: number, worldWidth: number): number {
  return clampScroll(worldX - viewWidth / 2, viewWidth, worldWidth);
}

/** Avance la caméra d'un pas : vitesse (souris + clavier) ou rapprochement d'une cible. */
export function stepCamera(
  scrollX: number,
  velocity: number,
  target: number | null,
  dt: number,
  viewWidth: number,
  worldWidth: number,
): number {
  let next = scrollX;
  if (velocity !== 0) next += velocity * dt;
  else if (target !== null) next += (target - scrollX) * (1 - Math.exp(-CAMERA.followRate * dt));
  return clampScroll(next, viewWidth, worldWidth);
}
