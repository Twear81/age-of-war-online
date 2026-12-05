import { BALANCE } from "../data/balance";
import type { PlayerIndex } from "./types";

/** Sens de marche des unités d'un joueur : +1 vers la droite, -1 vers la gauche. */
export function direction(owner: PlayerIndex): 1 | -1 {
  return owner === 0 ? 1 : -1;
}

export function opponent(player: PlayerIndex): PlayerIndex {
  return player === 0 ? 1 : 0;
}

export function baseX(player: PlayerIndex): number {
  return BALANCE.baseX[player];
}

export function spawnX(player: PlayerIndex): number {
  return baseX(player) + direction(player) * BALANCE.spawnOffset;
}

/** Distance bord à bord entre deux objets centrés en `xa` et `xb`, de largeurs `wa` et `wb`. */
export function edgeDistance(xa: number, wa: number, xb: number, wb: number): number {
  return Math.abs(xa - xb) - (wa + wb) / 2;
}

/** Zone [min, max] balayée par une attaque spéciale du joueur, de profondeur `reach` depuis sa base. */
export function specialZone(player: PlayerIndex, reach: number): [number, number] {
  const from = baseX(player);
  const to = from + direction(player) * reach;
  return from < to ? [from, to] : [to, from];
}
