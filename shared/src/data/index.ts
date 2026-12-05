import { AGES } from "./ages";
import { TURRETS } from "./turrets";
import type { AgeDef, TurretDef, UnitDef } from "./types";
import { UNITS } from "./units";

export { AGES } from "./ages";
export { BALANCE } from "./balance";
export { TURRETS } from "./turrets";
export type { AgeDef, TurretDef, UnitDef, UnitRole } from "./types";
export { UNITS } from "./units";

export function getUnitDef(unitId: string): UnitDef | undefined {
  return Object.hasOwn(UNITS, unitId) ? UNITS[unitId] : undefined;
}

export function getTurretDef(turretId: string): TurretDef | undefined {
  return Object.hasOwn(TURRETS, turretId) ? TURRETS[turretId] : undefined;
}

export function getAgeDef(age: number): AgeDef {
  const def = AGES[age];
  if (!def) throw new Error(`Âge inconnu : ${age}`);
  return def;
}

export const MAX_AGE = AGES.length - 1;
