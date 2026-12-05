import { getAgeDef, getSpecialDef, getTurretDef, getUnitDef, MAX_AGE } from "../data";
import { BALANCE, MAX_TURRET_SLOTS } from "../data/balance";
import { opponent, specialZone } from "./geometry";
import type { Command, CommandResult, GameState, PlayerIndex, RejectReason } from "./types";

const OK: CommandResult = { ok: true };
const reject = (reason: RejectReason): CommandResult => ({ ok: false, reason });

/**
 * Valide puis applique une commande d'un joueur. Ne fait rien si la commande est refusée.
 * C'est l'unique point d'entrée des actions joueur dans la simulation.
 */
export function applyCommand(
  state: GameState,
  player: PlayerIndex,
  command: Command,
): CommandResult {
  if (state.phase !== "playing") return reject("not_playing");
  const p = state.players[player];

  switch (command.type) {
    case "spawn": {
      const def = getUnitDef(command.unitId);
      if (!def) return reject("unknown_unit");
      if (def.age !== p.age) return reject("wrong_age");
      if (p.queue.length >= BALANCE.maxQueueSize) return reject("queue_full");
      if (p.gold < def.cost) return reject("not_enough_gold");
      p.gold -= def.cost;
      p.queue.push({ unitId: def.id, remaining: def.buildTime });
      return OK;
    }
    case "cancelSpawn": {
      const { position } = command;
      if (!Number.isInteger(position) || position < 0 || position >= p.queue.length) {
        return reject("invalid_position");
      }
      const [item] = p.queue.splice(position, 1);
      const def = item ? getUnitDef(item.unitId) : undefined;
      p.gold += Math.floor((def?.cost ?? 0) * BALANCE.cancelRefundRatio);
      return OK;
    }
    case "buyTurret": {
      const def = getTurretDef(command.turretId);
      if (!def) return reject("unknown_turret");
      if (def.age !== p.age) return reject("wrong_age");
      let slot = command.slot;
      if (slot === undefined) {
        slot = p.turrets.indexOf(null);
        if (slot < 0) return reject("no_free_slot");
      } else if (!Number.isInteger(slot) || slot < 0 || slot >= p.turrets.length) {
        return reject("invalid_slot");
      } else if (p.turrets[slot] !== null) {
        return reject("slot_occupied");
      }
      if (p.gold < def.cost) return reject("not_enough_gold");
      p.gold -= def.cost;
      p.turrets[slot] = { turretId: def.id, cooldown: 0 };
      state.events.push({ type: "turret", player, slot, turretId: def.id });
      return OK;
    }
    case "sellTurret": {
      const { slot } = command;
      if (!Number.isInteger(slot) || slot < 0 || slot >= p.turrets.length) {
        return reject("invalid_slot");
      }
      const turret = p.turrets[slot];
      if (!turret) return reject("slot_empty");
      const def = getTurretDef(turret.turretId);
      p.gold += Math.floor((def?.cost ?? 0) * BALANCE.turretSellRatio);
      p.turrets[slot] = null;
      state.events.push({ type: "turret", player, slot, turretId: null });
      return OK;
    }
    case "buySlot": {
      if (p.turrets.length >= MAX_TURRET_SLOTS) return reject("max_slots");
      const cost = BALANCE.turretSlotCosts[p.turrets.length - 1] ?? 0;
      if (p.gold < cost) return reject("not_enough_gold");
      p.gold -= cost;
      p.turrets.push(null);
      return OK;
    }
    case "evolve": {
      if (p.age >= MAX_AGE) return reject("max_age");
      const current = getAgeDef(p.age);
      if (current.xpToNextAge === null || p.xp < current.xpToNextAge) {
        return reject("not_enough_xp");
      }
      const next = getAgeDef(p.age + 1);
      p.age += 1;
      // La base gagne la différence de PV max entre les deux âges.
      p.baseHp += next.baseMaxHp - current.baseMaxHp;
      state.events.push({ type: "evolve", player, age: p.age });
      return OK;
    }
    case "special": {
      if (p.specialCooldown > 0) return reject("special_cooldown");
      const def = getSpecialDef(getAgeDef(p.age).special);
      if (!def) return reject("special_cooldown");
      p.specialCooldown = def.cooldown;
      const [fromX, toX] = specialZone(state, player, def.width);
      state.specials.push({
        owner: player,
        specialId: def.id,
        pulsesLeft: def.pulses,
        nextPulseIn: def.pulseInterval,
        fromX,
        toX,
      });
      state.events.push({ type: "special", player, specialId: def.id, fromX, toX });
      return OK;
    }
  }
}

/** Coût du prochain emplacement de tourelle, ou null si le maximum est atteint. */
export function nextSlotCost(slots: number): number | null {
  return slots >= MAX_TURRET_SLOTS ? null : (BALANCE.turretSlotCosts[slots - 1] ?? null);
}

/** Abandon (ex. déconnexion définitive) : l'adversaire gagne immédiatement. */
export function forfeit(state: GameState, loser: PlayerIndex): void {
  if (state.phase !== "playing") return;
  state.phase = "ended";
  state.winner = opponent(loser);
  state.endReason = "forfeit";
  state.events.push({ type: "gameOver", winner: state.winner, reason: "forfeit" });
}
