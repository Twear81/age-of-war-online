import { getAgeDef, getSpecialDef, getTurretDef, getUnitDef } from "../data";
import { BALANCE } from "../data/balance";
import type { UnitDef, UnitRole } from "../data/types";
import { baseX, direction, edgeDistance, midField, opponent, spawnX } from "./geometry";
import type { GameEvent, GameState, PlayerIndex, PlayerState, UnitState } from "./types";

const PLAYERS: readonly PlayerIndex[] = [0, 1];

interface Hit {
  attacker: PlayerIndex;
  amount: number;
  /** Unité ciblée, ou null si la cible est la base adverse. */
  unit: UnitState | null;
  /** Coup porté par une unité : lui seul recharge l'attaque spéciale et rapporte de l'or sur la base. */
  byUnit: boolean;
}

/** Multiplicateur de dégâts selon les rôles de l'attaquant et de la cible (contres). */
export function roleMultiplier(attacker: UnitRole, target: UnitRole): number {
  return BALANCE.roleCounters[attacker]?.[target] ?? 1;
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
    const bonus = holdsEnemyHalf(state, player) ? 1 + BALANCE.frontIncomeBonus : 1;
    p.gold += getAgeDef(p.age).passiveGoldPerSecond * bonus * dt;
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

/** Vrai si l'unité la plus avancée du joueur a franchi le milieu du terrain. */
export function holdsEnemyHalf(state: GameState, player: PlayerIndex): boolean {
  const dir = direction(player);
  const mid = midField();
  return state.units.some((u) => u.owner === player && (u.x - mid) * dir > 0);
}

/** Nombre d'unités du joueur sur le terrain. */
export function unitsOnField(state: GameState, player: PlayerIndex): number {
  let count = 0;
  for (const u of state.units) if (u.owner === player) count++;
  return count;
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
  // Terrain plein : l'unité prête attend qu'une place se libère.
  if (unitsOnField(state, player) >= BALANCE.maxUnitsOnField) return;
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
    if (!target) {
      hits.push({ attacker: unit.owner, amount: def.damage, unit: null, byUnit: true });
    } else {
      const amount = Math.round(def.damage * roleMultiplier(def.role, unitDef(target).role));
      hits.push({ attacker: unit.owner, amount, unit: target, byUnit: true });
      if (def.role === "heavy") hits.push(...splashHits(state, unit, def, target));
    }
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
      hits.push({ attacker: player, amount: def.damage, unit: target, byUnit: false });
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

/** Éclaboussure d'une unité lourde : une part des dégâts touche les autres ennemis collés à la cible. */
function splashHits(state: GameState, unit: UnitState, def: UnitDef, target: UnitState): Hit[] {
  const hits: Hit[] = [];
  const targetSize = unitDef(target).size;
  for (const other of state.units) {
    if (other === target || other.owner === unit.owner || other.hp <= 0) continue;
    const otherDef = unitDef(other);
    if (edgeDistance(target.x, targetSize, other.x, otherDef.size) > BALANCE.heavySplashRadius) {
      continue;
    }
    const amount = Math.round(
      def.damage * BALANCE.heavySplashRatio * roleMultiplier(def.role, otherDef.role),
    );
    hits.push({ attacker: unit.owner, amount, unit: other, byUnit: true });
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
    const { fromX, toX } = special;
    for (const unit of state.units) {
      if (unit.owner === special.owner || unit.x < fromX || unit.x > toX) continue;
      hits.push({ attacker: special.owner, amount: def.damagePerPulse, unit, byUnit: false });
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
      if (hit.byUnit) {
        attackerState.gold += effective * BALANCE.baseDamageGold;
        chargeSpecial(attackerState, effective);
      }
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
    if (hit.byUnit) chargeSpecial(attackerState, effective);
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

/** Les dégâts infligés par ses unités rapprochent l'attaque spéciale (recharge complète à `chargeDamage`). */
function chargeSpecial(player: PlayerState, damage: number): void {
  if (player.specialCooldown <= 0) return;
  const def = getSpecialDef(getAgeDef(player.age).special);
  if (!def) return;
  player.specialCooldown = Math.max(
    0,
    player.specialCooldown - (damage / def.chargeDamage) * def.cooldown,
  );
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
