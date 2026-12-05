import { getAgeDef, getSpecialDef, getTurretDef, getUnitDef } from "../data";
import { BALANCE } from "../data/balance";
import type { UnitDef } from "../data/types";
import { baseX, direction, edgeDistance, opponent, spawnX, specialZone } from "./geometry";
import type { GameEvent, GameState, PlayerIndex, UnitState } from "./types";

const PLAYERS: readonly PlayerIndex[] = [0, 1];

interface Hit {
  attacker: PlayerIndex;
  amount: number;
  /** Unité ciblée, ou null si la cible est la base adverse. */
  unit: UnitState | null;
}

function unitDef(unit: UnitState): UnitDef {
  const def = getUnitDef(unit.unitId);
  if (!def) throw new Error(`Unité inconnue : ${unit.unitId}`);
  return def;
}

/**
 * Avance la simulation de `dt` secondes. Déterministe : mêmes entrées → même état.
 * Modifie `state` en place (aucun effet de bord hors de `state`) et le renvoie.
 *
 * Ordre d'un pas : revenu → production → recharges → combat (unités, tourelles et vagues
 * d'attaques spéciales, résolus simultanément) → morts et récompenses → déplacement → victoire.
 */
export function step(state: GameState, dt: number): GameState {
  if (state.phase !== "playing") return state;
  state.tick += 1;
  state.time += dt;

  for (const player of PLAYERS) {
    const p = state.players[player];
    p.gold += getAgeDef(p.age).passiveGoldPerSecond * dt;
    advanceProduction(state, player, dt);
  }

  for (const unit of state.units) unit.cooldown = Math.max(0, unit.cooldown - dt);
  for (const player of PLAYERS) {
    const p = state.players[player];
    p.specialCooldown = Math.max(0, p.specialCooldown - dt);
    for (const turret of p.turrets) {
      if (turret) turret.cooldown = Math.max(0, turret.cooldown - dt);
    }
  }

  const hits = resolveAttacks(state);
  hits.push(...resolveSpecials(state, dt));
  applyHits(state, hits);
  moveUnits(state, dt);
  checkVictory(state);
  return state;
}

/** Renvoie les événements accumulés et vide la liste. */
export function takeEvents(state: GameState): GameEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}

function advanceProduction(state: GameState, player: PlayerIndex, dt: number): void {
  const head = state.players[player].queue[0];
  if (!head) return;
  head.remaining = Math.max(0, head.remaining - dt);
  if (head.remaining > 0) return;

  const def = getUnitDef(head.unitId);
  if (!def) {
    state.players[player].queue.shift();
    return;
  }
  const x = spawnX(player);
  // L'unité attend si un allié occupe encore le point d'apparition.
  const blocked = state.units.some(
    (u) => u.owner === player && edgeDistance(u.x, unitDef(u).size, x, def.size) < BALANCE.allyGap,
  );
  if (blocked) return;

  state.players[player].queue.shift();
  const unit: UnitState = {
    id: state.nextId++,
    owner: player,
    unitId: def.id,
    x,
    hp: def.hp,
    cooldown: 0,
    action: "walk",
  };
  state.units.push(unit);
  state.events.push({ type: "spawn", unitId: unit.id, owner: player, x });
}

/** Ennemi vivant le plus proche (bord à bord) dans la portée donnée, depuis un objet en `x` de largeur `width`. */
function nearestEnemyInRange(
  state: GameState,
  owner: PlayerIndex,
  x: number,
  width: number,
  range: number,
): UnitState | null {
  let best: UnitState | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const other of state.units) {
    if (other.owner === owner || other.hp <= 0) continue;
    const dist = edgeDistance(x, width, other.x, unitDef(other).size);
    if (dist <= range && dist < bestDist) {
      best = other;
      bestDist = dist;
    }
  }
  return best;
}

/** Choisit les cibles et déclenche les attaques prêtes. Les dégâts sont appliqués ensuite, simultanément. */
function resolveAttacks(state: GameState): Hit[] {
  const hits: Hit[] = [];

  for (const unit of state.units) {
    const def = unitDef(unit);
    const enemy = opponent(unit.owner);
    const target = nearestEnemyInRange(state, unit.owner, unit.x, def.size, def.range);
    const baseInRange =
      edgeDistance(unit.x, def.size, baseX(enemy), BALANCE.baseWidth) <= def.range;

    if (!target && !baseInRange) {
      unit.action = "walk";
      continue;
    }
    unit.action = "attack";
    if (unit.cooldown > 0) continue;

    unit.cooldown = def.attackCooldown;
    hits.push({ attacker: unit.owner, amount: def.damage, unit: target });
    state.events.push({
      type: "attack",
      attackerId: unit.id,
      owner: unit.owner,
      fromX: unit.x,
      toX: target ? target.x : baseX(enemy),
      ranged: def.projectile,
      turretSlot: null,
    });
  }

  for (const player of PLAYERS) {
    const turrets = state.players[player].turrets;
    for (let slot = 0; slot < turrets.length; slot++) {
      const turret = turrets[slot];
      if (!turret || turret.cooldown > 0) continue;
      const def = getTurretDef(turret.turretId);
      if (!def) continue;
      const x = baseX(player);
      const target = nearestEnemyInRange(state, player, x, BALANCE.baseWidth, def.range);
      if (!target) continue;
      turret.cooldown = def.attackCooldown;
      hits.push({ attacker: player, amount: def.damage, unit: target });
      state.events.push({
        type: "attack",
        attackerId: null,
        turretSlot: slot,
        owner: player,
        fromX: x,
        toX: target.x,
        ranged: true,
      });
    }
  }

  return hits;
}

/** Fait tomber les vagues des attaques spéciales en cours : chaque vague touche tous les ennemis de la zone. */
function resolveSpecials(state: GameState, dt: number): Hit[] {
  const hits: Hit[] = [];
  for (const special of state.specials) {
    special.nextPulseIn -= dt;
    if (special.nextPulseIn > 1e-9) continue;
    const def = getSpecialDef(special.specialId);
    if (!def) {
      special.pulsesLeft = 0;
      continue;
    }
    special.pulsesLeft -= 1;
    special.nextPulseIn += def.pulseInterval;
    const [fromX, toX] = specialZone(special.owner, def.reach);
    for (const unit of state.units) {
      if (unit.owner === special.owner || unit.x < fromX || unit.x > toX) continue;
      hits.push({ attacker: special.owner, amount: def.damagePerPulse, unit });
    }
    state.events.push({
      type: "specialPulse",
      player: special.owner,
      specialId: def.id,
      fromX,
      toX,
    });
  }
  state.specials = state.specials.filter((s) => s.pulsesLeft > 0);
  return hits;
}

function applyHits(state: GameState, hits: Hit[]): void {
  for (const hit of hits) {
    const victim = opponent(hit.attacker);
    const attackerState = state.players[hit.attacker];
    const victimState = state.players[victim];

    if (hit.unit === null) {
      const effective = Math.min(hit.amount, Math.max(0, victimState.baseHp));
      if (effective <= 0) continue;
      victimState.baseHp -= effective;
      attackerState.xp += effective * BALANCE.xpPerDamageDealt;
      victimState.xp += effective * BALANCE.xpPerDamageTaken;
      state.events.push({
        type: "damage",
        target: "base",
        targetId: victim,
        owner: victim,
        amount: effective,
        x: baseX(victim),
      });
      continue;
    }

    const unit = hit.unit;
    if (unit.hp <= 0) continue; // déjà tuée par un coup précédent de ce pas
    const effective = Math.min(hit.amount, unit.hp);
    unit.hp -= effective;
    attackerState.xp += effective * BALANCE.xpPerDamageDealt;
    victimState.xp += effective * BALANCE.xpPerDamageTaken;
    state.events.push({
      type: "damage",
      target: "unit",
      targetId: unit.id,
      owner: unit.owner,
      amount: effective,
      x: unit.x,
    });
    if (unit.hp <= 0) {
      const def = unitDef(unit);
      attackerState.gold += def.goldReward;
      attackerState.xp += def.xpReward;
      state.events.push({
        type: "death",
        unitId: unit.id,
        owner: unit.owner,
        killer: hit.attacker,
        x: unit.x,
      });
    }
  }
  state.units = state.units.filter((u) => u.hp > 0);
}

/** Les unités qui n'attaquent pas avancent, sans dépasser l'allié de devant ni traverser l'ennemi. */
function moveUnits(state: GameState, dt: number): void {
  // Les unités de tête bougent d'abord, pour que celles de derrière voient leur nouvelle position.
  const ordered = [...state.units].sort((a, b) => {
    if (a.owner !== b.owner) return a.owner - b.owner;
    return direction(a.owner) * (b.x - a.x) || a.id - b.id;
  });

  for (const unit of ordered) {
    if (unit.action === "attack") continue;
    const def = unitDef(unit);
    const dir = direction(unit.owner);
    const enemy = opponent(unit.owner);
    let limit = unit.x + dir * def.speed * dt;
    const clamp = (value: number) => {
      limit = dir > 0 ? Math.min(limit, value) : Math.max(limit, value);
    };

    clamp(baseX(enemy) - dir * ((BALANCE.baseWidth + def.size) / 2));
    for (const other of state.units) {
      if (other === unit || (other.x - unit.x) * dir <= 0) continue; // seulement devant
      const otherSize = unitDef(other).size;
      const gap = other.owner === unit.owner ? BALANCE.allyGap : 0;
      clamp(other.x - dir * ((otherSize + def.size) / 2 + gap));
    }

    if ((limit - unit.x) * dir > 0) {
      unit.x = limit;
      unit.action = "walk";
    } else {
      unit.action = "idle";
    }
  }
}

function checkVictory(state: GameState): void {
  const dead0 = state.players[0].baseHp <= 0;
  const dead1 = state.players[1].baseHp <= 0;
  if (!dead0 && !dead1) return;
  state.phase = "ended";
  if (dead0 && dead1) {
    state.winner = null;
    state.endReason = "draw";
  } else {
    state.winner = dead0 ? 1 : 0;
    state.endReason = "base_destroyed";
  }
  state.events.push({ type: "gameOver", winner: state.winner, reason: state.endReason });
}
