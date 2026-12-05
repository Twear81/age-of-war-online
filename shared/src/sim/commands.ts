import { getAgeDef, getTurretDef, getUnitDef, MAX_AGE } from "../data";
import { BALANCE } from "../data/balance";
import { opponent } from "./geometry";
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
    case "buyTurret": {
      if (p.turret) return reject("turret_slot_full");
      const def = getTurretDef(getAgeDef(p.age).turret);
      if (!def) return reject("unknown_unit");
      if (p.gold < def.cost) return reject("not_enough_gold");
      p.gold -= def.cost;
      p.turret = { turretId: def.id, cooldown: 0 };
      return OK;
    }
    case "sellTurret": {
      if (!p.turret) return reject("no_turret");
      const def = getTurretDef(p.turret.turretId);
      p.gold += Math.floor((def?.cost ?? 0) * BALANCE.turretSellRatio);
      p.turret = null;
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
  }
}

/** Abandon (ex. déconnexion définitive) : l'adversaire gagne immédiatement. */
export function forfeit(state: GameState, loser: PlayerIndex): void {
  if (state.phase !== "playing") return;
  state.phase = "ended";
  state.winner = opponent(loser);
  state.endReason = "forfeit";
  state.events.push({ type: "gameOver", winner: state.winner, reason: "forfeit" });
}
