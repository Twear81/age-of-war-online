import type { UnitDef, UnitRole } from "./types";

type Row = [
  id: string,
  name: string,
  role: UnitRole,
  age: number,
  cost: number,
  hp: number,
  damage: number,
  range: number,
  attackCooldown: number,
  speed: number,
  buildTime: number,
  xpReward: number,
  size: number,
];

/**
 * Multiplicateurs appliqués au catalogue ci-dessous : des unités plus solides et plus chères
 * (moins nombreuses, chaque achat compte davantage face aux tourelles et à la base).
 */
const UNIT_STRENGTH = 1.6;
const UNIT_COST = 1.5;
/** Récompense en or pour le tueur, en proportion du coût de l'unité. */
const GOLD_REWARD_RATIO = 0.7;
/** Au-delà de cette portée, l'attaque est rendue comme un tir (projectile). */
const PROJECTILE_MIN_RANGE = 40;

/**
 * Catalogue des unités, une ligne par unité (coût, PV et dégâts avant multiplicateurs) :
 * id, nom, rôle, âge, coût, PV, dégâts, portée, recharge, vitesse, production, XP, taille.
 */
const ROWS: readonly Row[] = [
  // ── Âge 0 : Préhistoire ─────────────────────────────────────────────────────────
  ["clubman", "Massier", "melee", 0, 15, 55, 9, 4, 1.0, 55, 1.0, 30, 22],
  ["slinger", "Frondeur", "ranged", 0, 25, 40, 6, 150, 1.2, 52, 1.5, 40, 20],
  ["dinoRider", "Dompteur de raptor", "heavy", 0, 100, 300, 26, 6, 1.6, 42, 4.0, 120, 36],
  // ── Âge 1 : Médiéval ────────────────────────────────────────────────────────────
  ["swordsman", "Homme d'armes", "melee", 1, 50, 170, 24, 4, 1.0, 56, 1.2, 80, 24],
  ["archer", "Archer", "ranged", 1, 75, 120, 17, 170, 1.2, 53, 1.8, 100, 22],
  ["knight", "Chevalier", "heavy", 1, 300, 950, 70, 8, 1.6, 46, 4.5, 300, 42],
  // ── Âge 2 : Renaissance ─────────────────────────────────────────────────────────
  ["duelist", "Bretteur", "melee", 2, 160, 520, 65, 4, 0.9, 58, 1.4, 210, 24],
  ["musketeer", "Mousquetaire", "ranged", 2, 240, 360, 48, 190, 1.4, 54, 2.0, 260, 22],
  ["cannon", "Couleuvrinier", "heavy", 2, 950, 2400, 170, 140, 2.2, 34, 5.0, 780, 48],
  // ── Âge 3 : Moderne ─────────────────────────────────────────────────────────────
  ["commando", "Commando", "melee", 3, 500, 1600, 170, 6, 0.8, 60, 1.6, 550, 24],
  ["rifleman", "Tireur", "ranged", 3, 750, 1100, 130, 210, 1.2, 55, 2.2, 680, 22],
  ["tank", "Char", "heavy", 3, 3000, 8000, 500, 160, 2.0, 38, 5.5, 2000, 56],
  // ── Âge 4 : Futur ───────────────────────────────────────────────────────────────
  ["cyborg", "Cyborg", "melee", 4, 1500, 5000, 460, 6, 0.8, 62, 1.8, 1400, 26],
  ["plasmaTrooper", "Soldat plasma", "ranged", 4, 2300, 3400, 360, 230, 1.1, 56, 2.4, 1800, 24],
  ["mech", "Méca", "heavy", 4, 9000, 24_000, 1350, 170, 1.8, 36, 6.0, 5200, 60],
  ["titan", "Titan", "elite", 4, 25_000, 70_000, 3600, 12, 1.4, 30, 10.0, 12_000, 72],
];

function toDef([
  id,
  name,
  role,
  age,
  cost,
  hp,
  damage,
  range,
  attackCooldown,
  speed,
  buildTime,
  xpReward,
  size,
]: Row): UnitDef {
  const price = Math.round(cost * UNIT_COST);
  return {
    id,
    name,
    role,
    age,
    cost: price,
    hp: Math.round(hp * UNIT_STRENGTH),
    damage: Math.round(damage * UNIT_STRENGTH),
    range,
    attackCooldown,
    speed,
    buildTime,
    goldReward: Math.round(price * GOLD_REWARD_RATIO),
    xpReward,
    size,
    projectile: range >= PROJECTILE_MIN_RANGE,
  };
}

/** Catalogue des unités indexé par id. */
export const UNITS: Readonly<Record<string, UnitDef>> = Object.fromEntries(
  ROWS.map((row) => [row[0], toDef(row)]),
);
