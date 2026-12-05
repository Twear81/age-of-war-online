import type { TurretDef } from "./types";

type Row = [
  id: string,
  name: string,
  age: number,
  cost: number,
  damage: number,
  range: number,
  attackCooldown: number,
];

/** Catalogue des tourelles : id, nom, âge, coût, dégâts, portée (depuis le bord de la base), recharge. */
const ROWS: readonly Row[] = [
  // ── Âge 0 : Préhistoire ─────────────────────────────
  ["slingTower", "Tour à fronde", 0, 100, 10, 200, 1.0],
  ["rockCatapult", "Catapulte à pierres", 0, 220, 24, 230, 1.4],
  ["boneBallista", "Baliste en os", 0, 500, 55, 260, 1.8],
  // ── Âge 1 : Médiéval ────────────────────────────────
  ["crossbowTower", "Tour d'arbalète", 1, 330, 32, 240, 1.0],
  ["mangonel", "Mangonneau", 1, 700, 72, 270, 1.5],
  ["trebuchet", "Trébuchet", 1, 1650, 180, 300, 2.2],
  // ── Âge 2 : Renaissance ─────────────────────────────
  ["culverin", "Couleuvrine", 2, 1000, 100, 250, 1.0],
  ["mortar", "Mortier", 2, 2100, 220, 290, 1.6],
  ["bombard", "Bombarde", 2, 5000, 560, 320, 2.2],
  // ── Âge 3 : Moderne ─────────────────────────────────
  ["machineGun", "Mitrailleuse", 3, 3300, 110, 260, 0.35],
  ["rocketLauncher", "Lance-roquettes", 3, 6800, 700, 300, 1.6],
  ["howitzer", "Obusier", 3, 16_500, 1800, 340, 2.4],
  // ── Âge 4 : Futur ───────────────────────────────────
  ["laserTurret", "Tourelle laser", 4, 10_000, 330, 280, 0.35],
  ["ionCannon", "Canon ionique", 4, 21_000, 2100, 320, 1.6],
  ["plasmaTower", "Tour à plasma", 4, 50_000, 5400, 360, 2.4],
];

/** Multiplicateur de dégâts des tourelles : la défense seule ne doit pas suffire. */
const TURRET_DAMAGE = 0.75;

export const TURRETS: Readonly<Record<string, TurretDef>> = Object.fromEntries(
  ROWS.map(([id, name, age, cost, damage, range, attackCooldown]) => [
    id,
    { id, name, age, cost, damage: Math.round(damage * TURRET_DAMAGE), range, attackCooldown },
  ]),
);
