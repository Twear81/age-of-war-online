/** Rôle d'une unité. L'ordre définit le raccourci clavier (1, 2, 3). */
export type UnitRole = "melee" | "ranged" | "heavy";

export interface UnitDef {
  id: string;
  name: string;
  role: UnitRole;
  /** Index de l'âge auquel l'unité est disponible. */
  age: number;
  /** Coût en or. */
  cost: number;
  hp: number;
  /** Dégâts par attaque. */
  damage: number;
  /** Portée d'attaque, mesurée bord à bord (unités de monde). */
  range: number;
  /** Secondes entre deux attaques. */
  attackCooldown: number;
  /** Vitesse de déplacement (unités de monde / s). */
  speed: number;
  /** Temps de production (s). */
  buildTime: number;
  /** Or gagné par l'adversaire qui tue l'unité. */
  goldReward: number;
  /** XP gagnée par l'adversaire qui tue l'unité. */
  xpReward: number;
  /** Largeur au sol (unités de monde), sert aux collisions et à la portée. */
  size: number;
}

export interface TurretDef {
  id: string;
  name: string;
  age: number;
  cost: number;
  damage: number;
  /** Portée mesurée depuis le bord de la base. */
  range: number;
  attackCooldown: number;
}

export interface AgeDef {
  id: string;
  name: string;
  /** XP cumulée nécessaire pour passer à l'âge SUIVANT (null pour le dernier âge). */
  xpToNextAge: number | null;
  /** PV max de la base à cet âge. */
  baseMaxHp: number;
  /** Unités disponibles dans cet âge, dans l'ordre mêlée, distance, lourde. */
  units: readonly [string, string, string];
  /** Tourelle achetable dans cet âge. */
  turret: string;
  /** Teinte d'affichage (0-360) : le client l'utilise pour colorer l'âge. */
  hue: number;
}
