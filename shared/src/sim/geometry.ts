import { BALANCE } from "../data/balance";
import type { GameState, PlayerIndex } from "./types";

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

/**
 * Zone [min, max] frappée par une attaque spéciale du joueur, de largeur `width` : elle démarre
 * un peu en arrière de l'ennemi le plus avancé et s'étend vers la base adverse. Sans ennemi
 * sur le terrain, elle part de sa propre base. Elle reste toujours entre les deux bases.
 */
export function specialZone(
  state: GameState,
  player: PlayerIndex,
  width: number,
): [number, number] {
  const dir = direction(player);
  const near = baseX(player);
  const span = Math.abs(baseX(opponent(player)) - near);
  // Position mesurée depuis sa base, dans le sens de marche de ses unités.
  let front: number | null = null;
  for (const unit of state.units) {
    if (unit.owner === player || unit.hp <= 0) continue;
    const t = (unit.x - near) * dir;
    if (front === null || t < front) front = t;
  }
  const lead = front === null ? 0 : front - BALANCE.specialZoneLead;
  const start = Math.max(0, Math.min(lead, span - width));
  const a = near + dir * start;
  const b = near + dir * (start + width);
  return a < b ? [a, b] : [b, a];
}

/** Position du milieu du terrain, entre les deux bases. */
export function midField(): number {
  return (BALANCE.baseX[0] + BALANCE.baseX[1]) / 2;
}
