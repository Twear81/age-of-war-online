import { signal } from "@preact/signals";
import type { MatchSession } from "./session";

/** Écran affiché. */
export type Screen = { name: "menu"; message?: string } | { name: "match"; session: MatchSession };

export const screen = signal<Screen>({ name: "menu" });

/** Sous-menu ouvert dans la barre d'actions (en haut à droite). */
export type ActionMenu = "root" | "units" | "turrets" | "sell";
export const actionMenu = signal<ActionMenu>("root");

/**
 * Pont entre l'interface (DOM) et la caméra Phaser.
 * L'interface écrit les intentions, la scène les applique et publie la position réelle.
 */
export const cameraInput = {
  /** Abscisse de la souris en px écran logiques (0-1280), null si hors jeu ou sur un bouton. */
  pointerX: signal<number | null>(null),
  /** Touches de défilement maintenues. */
  left: signal(false),
  right: signal(false),
  /** Cible demandée (défilement monde), par la mini-carte ou un raccourci. */
  target: signal<number | null>(null),
};

/** Position réelle de la caméra (défilement monde), publiée par la scène à chaque image. */
export const cameraScroll = signal(0);

export function openMenu(): void {
  actionMenu.value = "root";
  screen.value = { name: "menu" };
}
