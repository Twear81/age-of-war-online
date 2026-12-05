/**
 * Rôle d'une unité. L'ordre définit le raccourci clavier (1, 2, 3, 4).
 * `elite` n'existe qu'au dernier âge.
 */
export type UnitRole = "melee" | "ranged" | "heavy" | "elite";

export interface UnitDef {
  /** Identifiant stable : sert aussi de clé d'asset (sprite, sons) côté client. */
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
  /** Attaque à distance (projectile visuel) même si l'unité n'est pas du rôle `ranged`. */
  projectile: boolean;
}

export interface TurretDef {
  /** Identifiant stable : sert aussi de clé d'asset côté client. */
  id: string;
  name: string;
  age: number;
  cost: number;
  damage: number;
  /** Portée mesurée depuis le bord de la base. */
  range: number;
  attackCooldown: number;
}

/** Attaque spéciale : frappe toutes les unités ennemies d'une zone, en plusieurs vagues. */
export interface SpecialDef {
  id: string;
  name: string;
  /** Recharge après utilisation (s), réduite par les dégâts que vos unités infligent. */
  cooldown: number;
  /**
   * Dégâts que vos unités doivent infliger (unités ou base adverses) pour recharger
   * entièrement l'attaque, sans attendre.
   */
  chargeDamage: number;
  /** Dégâts infligés à chaque unité ennemie de la zone, à chaque vague. */
  damagePerPulse: number;
  /** Nombre de vagues. */
  pulses: number;
  /** Secondes entre deux vagues (la première tombe après ce délai). */
  pulseInterval: number;
  /** Largeur de la zone touchée, placée sur l'ennemi le plus avancé. */
  width: number;
}

export interface AgeDef {
  id: string;
  name: string;
  /** XP cumulée nécessaire pour passer à l'âge SUIVANT (null pour le dernier âge). */
  xpToNextAge: number | null;
  /** PV max de la base à cet âge. */
  baseMaxHp: number;
  /** Revenu passif à cet âge (or / s). */
  passiveGoldPerSecond: number;
  /** Unités de l'âge, dans l'ordre mêlée, distance, lourde (+ élite au dernier âge). */
  units: readonly string[];
  /** Tourelles achetables dans cet âge, de la plus légère à la plus lourde. */
  turrets: readonly [string, string, string];
  /** Attaque spéciale de l'âge. */
  special: string;
  /** Teinte d'affichage (0-360) : le client l'utilise pour colorer l'âge sans assets. */
  hue: number;
}
