import type { AgeDef } from "./types";

/**
 * Les cinq âges. Règle d'équilibrage : chaque âge multiplie les coûts par ~3,3,
 * les PV par ~3,1 et les dégâts par ~2,8 ; la base grandit moins vite (~×2,2).
 */
export const AGES: readonly AgeDef[] = [
  {
    id: "prehistory",
    name: "Préhistoire",
    xpToNextAge: 2100,
    baseMaxHp: 1000,
    passiveGoldPerSecond: 2.5,
    units: ["clubman", "slinger", "dinoRider"],
    turrets: ["slingTower", "rockCatapult", "boneBallista"],
    special: "meteorShower",
    hue: 30,
  },
  {
    id: "medieval",
    name: "Médiéval",
    xpToNextAge: 8400,
    baseMaxHp: 2200,
    passiveGoldPerSecond: 6,
    units: ["swordsman", "archer", "knight"],
    turrets: ["crossbowTower", "mangonel", "trebuchet"],
    special: "arrowRain",
    hue: 210,
  },
  {
    id: "renaissance",
    name: "Renaissance",
    xpToNextAge: 31_000,
    baseMaxHp: 4800,
    passiveGoldPerSecond: 16,
    units: ["duelist", "musketeer", "cannon"],
    turrets: ["culverin", "mortar", "bombard"],
    special: "cannonBarrage",
    hue: 0,
  },
  {
    id: "modern",
    name: "Moderne",
    xpToNextAge: 112_000,
    baseMaxHp: 10_500,
    passiveGoldPerSecond: 45,
    units: ["commando", "rifleman", "tank"],
    turrets: ["machineGun", "rocketLauncher", "howitzer"],
    special: "airStrike",
    hue: 100,
  },
  {
    id: "future",
    name: "Futur",
    xpToNextAge: null,
    baseMaxHp: 23_000,
    passiveGoldPerSecond: 120,
    units: ["cyborg", "plasmaTrooper", "mech", "titan"],
    turrets: ["laserTurret", "ionCannon", "plasmaTower"],
    special: "orbitalLaser",
    hue: 280,
  },
];
