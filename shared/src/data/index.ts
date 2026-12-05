import { AGES } from "./ages";
import { SPECIALS } from "./specials";
import { TURRETS } from "./turrets";
import type { AgeDef, SpecialDef, TurretDef, UnitDef } from "./types";
import { UNITS } from "./units";

export { AGES } from "./ages";
export { BALANCE, MAX_TURRET_SLOTS } from "./balance";
export { SPECIALS } from "./specials";
export { TURRETS } from "./turrets";
export type { AgeDef, SpecialDef, TurretDef, UnitDef, UnitRole } from "./types";
export { UNITS } from "./units";

export function getUnitDef(unitId: string): UnitDef | undefined {
  return Object.hasOwn(UNITS, unitId) ? UNITS[unitId] : undefined;
}

export function getTurretDef(turretId: string): TurretDef | undefined {
  return Object.hasOwn(TURRETS, turretId) ? TURRETS[turretId] : undefined;
}

export function getSpecialDef(specialId: string): SpecialDef | undefined {
  return Object.hasOwn(SPECIALS, specialId) ? SPECIALS[specialId] : undefined;
}

export function getAgeDef(age: number): AgeDef {
  const def = AGES[age];
  if (!def) throw new Error(`Âge inconnu : ${age}`);
  return def;
}

export const MAX_AGE = AGES.length - 1;
