/**
 * Palette commune : chaque âge a sa matière (fourrure/os/pierre → acier/bois → laiton/cuir →
 * kaki/acier bronzé → blanc/cyan lumineux) mais toutes les couleurs partagent la même saturation
 * modérée et le même contour, ce qui garde une direction artistique unique.
 */
export const C = {
  skin: "#e2a97c",
  skinDark: "#b97b52",
  hairDark: "#3b2618",
  hairBrown: "#6a4022",
  hairBlond: "#d8a548",
  eye: "#1d1724",
  white: "#f3ecdc",

  // Préhistoire
  fur: "#a8733f",
  furDark: "#6f4927",
  furLight: "#d4ab72",
  bone: "#efe2c0",
  stone: "#9c968a",
  stoneDark: "#6f6a62",
  wood: "#8f5c33",
  woodLight: "#b47c46",
  leather: "#9c6236",
  rope: "#c9a66b",
  raptor: "#6f9a4a",
  raptorBelly: "#d9c98e",
  raptorStripe: "#45682f",

  // Moyen Âge
  steel: "#b9c4ce",
  steelDark: "#7c8894",
  clothRed: "#b2423d",
  clothBlue: "#3f62a3",
  clothGreen: "#4f7a3a",
  gold: "#e3b44a",
  horse: "#a8724a",
  horseDark: "#5e3b26",

  // Renaissance
  brass: "#d7a440",
  coatBlue: "#30507e",
  coatRed: "#a33c3c",
  hat: "#2f2b36",
  feather: "#f4efe2",
  linen: "#ebe2cc",
  iron: "#4b4e57",
  ironLight: "#6e7380",

  // Ère moderne
  olive: "#6f7d40",
  oliveDark: "#4f5a2e",
  khaki: "#b8a878",
  gunmetal: "#4a5059",
  black: "#2c2f35",
  tankGreen: "#667a3d",

  // Futur
  armor: "#e6ebf1",
  armorMid: "#a7b4c4",
  armorDark: "#2c3445",
  glow: "#5ef0ff",
  glowHot: "#ff5ad6",
  visor: "#3fd2ff",
} as const;

/** Lueur douce (aura) d'une couleur : utilisée pour l'énergie du futur et les flammes. */
export const GLOW_OPACITY = 0.35;
