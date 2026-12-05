import type { TurretDef } from "./types";

export const TURRETS: Readonly<Record<string, TurretDef>> = {
  rockThrower: {
    id: "rockThrower",
    name: "Lance-pierres",
    age: 0,
    cost: 100,
    damage: 10,
    range: 200,
    attackCooldown: 1.0,
  },
  ballista: {
    id: "ballista",
    name: "Baliste",
    age: 1,
    cost: 300,
    damage: 32,
    range: 240,
    attackCooldown: 1.3,
  },
};
