import type { SpecialDef } from "./types";

/**
 * Attaques spéciales, une par âge. Gratuites ; la jauge se remplit lentement avec le temps
 * et surtout grâce aux dégâts de vos unités. Elles frappent une zone de 600 placée sur
 * l'ennemi le plus avancé (les bases ne sont jamais touchées) : elles blessent une vague
 * sans la rayer de la carte.
 */
export const SPECIALS: Readonly<Record<string, SpecialDef>> = {
  meteorShower: {
    id: "meteorShower",
    name: "Pluie de météores",
    cooldown: 120,
    chargeDamage: 1800,
    damagePerPulse: 10,
    pulses: 6,
    pulseInterval: 0.5,
    width: 600,
  },
  arrowRain: {
    id: "arrowRain",
    name: "Pluie de flèches",
    cooldown: 120,
    chargeDamage: 5000,
    damagePerPulse: 29,
    pulses: 6,
    pulseInterval: 0.5,
    width: 600,
  },
  cannonBarrage: {
    id: "cannonBarrage",
    name: "Barrage d'artillerie",
    cooldown: 120,
    chargeDamage: 15_000,
    damagePerPulse: 84,
    pulses: 6,
    pulseInterval: 0.5,
    width: 600,
  },
  airStrike: {
    id: "airStrike",
    name: "Frappe aérienne",
    cooldown: 120,
    chargeDamage: 45_000,
    damagePerPulse: 256,
    pulses: 6,
    pulseInterval: 0.5,
    width: 600,
  },
  orbitalLaser: {
    id: "orbitalLaser",
    name: "Laser orbital",
    cooldown: 120,
    chargeDamage: 125_000,
    damagePerPulse: 768,
    pulses: 6,
    pulseInterval: 0.5,
    width: 600,
  },
};
