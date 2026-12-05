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
    damagePerPulse: 15,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1400,
  },
  arrowRain: {
    id: "arrowRain",
    name: "Pluie de flèches",
    cooldown: 60,
    damagePerPulse: 45,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1400,
  },
  cannonBarrage: {
    id: "cannonBarrage",
    name: "Barrage d'artillerie",
    cooldown: 60,
    damagePerPulse: 130,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1400,
  },
  airStrike: {
    id: "airStrike",
    name: "Frappe aérienne",
    cooldown: 60,
    damagePerPulse: 400,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1400,
  },
  orbitalLaser: {
    id: "orbitalLaser",
    name: "Laser orbital",
    cooldown: 60,
    damagePerPulse: 1200,
    pulses: 6,
    pulseInterval: 0.5,
    reach: 1400,
  },
};
