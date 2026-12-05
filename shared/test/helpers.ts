import { AGES, BALANCE, getUnitDef } from "../src/data";
import { type GameState, type PlayerIndex, step, type UnitState } from "../src/sim";

export const DT = 1 / BALANCE.tickRate;

/** Simule `seconds` secondes par pas fixes de 1/20 s. */
export function run(state: GameState, seconds: number): GameState {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) step(state, DT);
  return state;
}

/** Place directement une unité sur le terrain (sans passer par la production), PV complets par défaut. */
export function placeUnit(
  state: GameState,
  owner: PlayerIndex,
  unitId: string,
  x: number,
  hp?: number,
): UnitState {
  const def = getUnitDef(unitId);
  if (!def) throw new Error(`unité inconnue ${unitId}`);
  const unit: UnitState = {
    id: state.nextId++,
    owner,
    unitId,
    x,
    hp: hp ?? def.hp,
    cooldown: 0,
    action: "walk",
  };
  state.units.push(unit);
  return unit;
}

/** Revenu passif gagné en `seconds` secondes à l'âge donné (pour les assertions d'or). */
export function passiveGold(seconds: number, age = 0): number {
  return (AGES[age]?.passiveGoldPerSecond ?? 0) * seconds;
}
