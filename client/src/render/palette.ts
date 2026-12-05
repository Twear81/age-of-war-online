import { AGES } from "@aow/shared";

/** Une couleur par joueur : bleu (gauche), rouge (droite). */
export const PLAYER_COLORS = [0x4ea8ff, 0xff6b5a] as const;
export const PLAYER_COLORS_CSS = ["#4ea8ff", "#ff6b5a"] as const;

export function playerColor(player: number): number {
  return PLAYER_COLORS[player === 1 ? 1 : 0];
}

/** HSL (h en degrés, s et l dans [0,1]) → entier 0xRRGGBB. */
export function hsl(h: number, s: number, l: number): number {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to255 = (v: number) => Math.round(v * 255);
  return (to255(f(0)) << 16) | (to255(f(8)) << 8) | to255(f(4));
}

/** Une teinte par âge (définie dans shared/src/data/ages.ts). */
export function ageColor(age: number, lightness = 0.55): number {
  return hsl(AGES[age]?.hue ?? 0, 0.45, lightness);
}

export function hpColor(ratio: number): number {
  if (ratio > 0.6) return 0x5ad16b;
  if (ratio > 0.3) return 0xf2c14e;
  return 0xe5484d;
}

/** Couleurs du décor. */
export const SCENERY = {
  sky: 0x1a2236,
  skyLow: 0x27324d,
  ground: 0x3b3326,
  groundLine: 0x5a4c36,
} as const;
