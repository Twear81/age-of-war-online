import type { AgeDef } from "./types";

export const AGES: readonly AgeDef[] = [
  {
    id: "prehistory",
    name: "Préhistoire",
    xpToNextAge: 1500,
    baseMaxHp: 1000,
    units: ["clubman", "slinger", "dinoRider"],
    turret: "rockThrower",
    hue: 30,
  },
  {
    id: "antiquity",
    name: "Antiquité",
    xpToNextAge: null,
    baseMaxHp: 1600,
    units: ["swordsman", "archer", "elephant"],
    turret: "ballista",
    hue: 210,
  },
];
