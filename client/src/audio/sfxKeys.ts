import { AGES, getTurretDef, getUnitDef } from "@aow/shared";

/**
 * Variantes d'un bruitage, de la plus précise à la plus générale :
 * `shot-tank` → `shot-modern` → `shot`. Le premier fichier présent est joué (voir docs/assets.md).
 */
export function sfxCandidates(base: string, ...qualifiers: (string | undefined)[]): string[] {
  const keys = qualifiers.filter((q): q is string => Boolean(q)).map((q) => `${base}-${q}`);
  keys.push(base);
  return keys;
}

/** Variantes pour une unité : son identifiant, puis son âge. */
export function unitSfx(base: string, unitId: string | undefined): string[] {
  const def = unitId ? getUnitDef(unitId) : undefined;
  return sfxCandidates(base, def?.id, def ? AGES[def.age]?.id : undefined);
}

/** Variantes pour une tourelle : son identifiant, puis son âge. */
export function turretSfx(base: string, turretId: string | undefined): string[] {
  const def = turretId ? getTurretDef(turretId) : undefined;
  return sfxCandidates(base, def?.id, def ? AGES[def.age]?.id : undefined);
}

/** Atténuation et panoramique d'un son selon sa position par rapport à la caméra. */
export function spatialize(
  worldX: number,
  cameraCenter: number,
  halfView: number,
): { volume: number; pan: number } {
  const offset = (worldX - cameraCenter) / halfView;
  const outside = Math.max(0, Math.abs(offset) - 1);
  return {
    volume: Math.max(0.3, 1 - outside * 0.6),
    pan: Math.max(-1, Math.min(1, offset)) * 0.5,
  };
}
