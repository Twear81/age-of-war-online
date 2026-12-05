import type { SpecialDef } from "./types";

/**
 * Attaques spéciales, une par âge. Gratuites, longue recharge ; elles balaient la moitié
 * du terrain la plus proche de sa base (les bases ne sont jamais touchées).
 */
export const SPECIALS: Readonly<Record<string, SpecialDef>> = {
  meteorShower: {
    id: "meteorShower",
    name: "Pluie de météores",
    cooldown: 60,
    damagePerPulse: 24,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1000,
  },
  arrowRain: {
    id: "arrowRain",
    name: "Pluie de flèches",
    cooldown: 60,
    damagePerPulse: 72,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1000,
  },
  cannonBarrage: {
    id: "cannonBarrage",
    name: "Barrage d'artillerie",
    cooldown: 60,
    damagePerPulse: 210,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1000,
  },
  airStrike: {
    id: "airStrike",
    name: "Frappe aérienne",
    cooldown: 60,
    damagePerPulse: 640,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1000,
  },
  orbitalLaser: {
    id: "orbitalLaser",
    name: "Laser orbital",
    cooldown: 60,
    damagePerPulse: 1920,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1000,
  },
};
