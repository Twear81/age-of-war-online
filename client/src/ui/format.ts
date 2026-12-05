const NUMBER = new Intl.NumberFormat("fr-FR");

/** 12 345 */
export function fmt(n: number): string {
  return NUMBER.format(Math.floor(n));
}

/** 1,5 s */
export function fmtSeconds(s: number): string {
  return `${String(Math.round(s * 10) / 10).replace(".", ",")} s`;
}

export const ROLE_LABEL: Record<string, string> = {
  melee: "Mêlée",
  ranged: "Distance",
  heavy: "Lourde",
  elite: "Élite",
};
