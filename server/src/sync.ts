import type { GameState } from "@aow/shared";
import {
  type GameStateSchema,
  type PlayerSchema,
  QueueItemSchema,
  TurretSlotSchema,
  UnitSchema,
} from "./schema";

/** Recopie l'état de simulation dans le schéma Colyseus (seuls les champs modifiés partent sur le réseau). */
export function syncState(sim: GameState, state: GameStateSchema): void {
  state.time = sim.time;

  sim.players.forEach((p, index) => {
    const ps = state.players[index] as PlayerSchema | undefined;
    if (!ps) return;
    ps.gold = Math.floor(p.gold);
    ps.xp = Math.floor(p.xp);
    ps.age = p.age;
    ps.baseHp = p.baseHp;
    ps.specialCooldown = p.specialCooldown;

    while (ps.turrets.length > p.turrets.length) ps.turrets.pop();
    p.turrets.forEach((turret, i) => {
      let ts = ps.turrets[i];
      if (!ts) {
        ts = new TurretSlotSchema();
        ps.turrets.push(ts);
      }
      ts.turretId = turret?.turretId ?? "";
    });

    while (ps.queue.length > p.queue.length) ps.queue.pop();
    p.queue.forEach((item, i) => {
      let qs = ps.queue[i];
      if (!qs) {
        qs = new QueueItemSchema();
        ps.queue.push(qs);
      }
      qs.unitId = item.unitId;
      qs.remaining = item.remaining;
    });
  });

  const alive = new Set<string>();
  for (const unit of sim.units) {
    const key = String(unit.id);
    alive.add(key);
    let us = state.units.get(key);
    if (!us) {
      us = new UnitSchema({ id: unit.id, owner: unit.owner, unitId: unit.unitId });
      state.units.set(key, us);
    }
    us.x = unit.x;
    us.hp = unit.hp;
    us.action = unit.action;
  }
  for (const key of [...state.units.keys()]) {
    if (!alive.has(key)) state.units.delete(key);
  }
}
