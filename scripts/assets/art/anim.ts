/**
 * Animations des humanoïdes : marche (8 images), attente (4), attaque (6), mort (6).
 * Chaque « port d'arme » (carry) a sa pose de transport et sa séquence d'attaque.
 */
import { BASE_POSE, type Pose } from "./humanoid";

export type Carry = "melee" | "thrust" | "sling" | "bow" | "gun" | "hammer";
export type Tag = "walk" | "idle" | "attack" | "death";

export const FRAME_COUNT: Record<Tag, number> = { walk: 8, idle: 4, attack: 6, death: 6 };
/** Durée d'affichage d'une image, en ms. */
export const FRAME_MS: Record<Tag, number> = { walk: 85, idle: 170, attack: 65, death: 95 };

const P = (o: Partial<Pose>): Pose => ({ ...BASE_POSE, ...o });

/** Pose de transport de l'arme (bras avant et arrière), sans les jambes. */
function carry(c: Carry, swing: number): Partial<Pose> {
  switch (c) {
    case "melee":
      return { armF: 22 + swing * 0.4, elbowF: 70, wpn: 150, armB: -swing, elbowB: 25 };
    case "thrust":
      return { armF: 30 + swing * 0.3, elbowF: 70, wpn: 100, armB: -swing, elbowB: 25 };
    case "sling":
      return { armF: swing, elbowF: 20, wpn: 4, armB: -swing, elbowB: 25, ammo: true };
    case "bow":
      return { armF: 32, elbowF: 22, wpn: 96, armB: -swing, elbowB: 30 };
    case "gun":
      return { armF: 48, elbowF: 72, wpn: 94, armB: 52, elbowB: 60, head: 2 };
    case "hammer":
      return { armF: 28, elbowF: 60, wpn: 155, armB: 22, elbowB: 70 };
  }
}

export function walk(c: Carry): Pose[] {
  const n = FRAME_COUNT.walk;
  return Array.from({ length: n }, (_, i) => {
    const p = (i / n) * Math.PI * 2;
    const s = Math.sin(p);
    const cs = Math.cos(p);
    return P({
      thighF: 26 * s,
      kneeF: 6 + 34 * Math.max(0, cs),
      thighB: -26 * s,
      kneeB: 6 + 34 * Math.max(0, -cs),
      lean: 5,
      bob: -0.5 * Math.abs(cs),
      head: 1.5 * Math.sin(p * 2),
      ...carry(c, 18 * s),
    });
  });
}

export function idle(c: Carry): Pose[] {
  const n = FRAME_COUNT.idle;
  return Array.from({ length: n }, (_, i) => {
    const b = Math.sin((i / n) * Math.PI * 2);
    const base = carry(c, 0);
    return P({
      thighF: 9,
      kneeF: 8,
      thighB: -7,
      kneeB: 5,
      lean: 2 + b * 0.8,
      bob: -0.35 - 0.35 * b,
      head: -b,
      ...base,
      armF: (base.armF ?? 0) + b * 2,
      armB: (base.armB ?? 0) - b * 2,
      ammo: c === "bow" ? false : base.ammo,
    });
  });
}

const STANCE = { thighF: 14, kneeF: 10, thighB: -12, kneeB: 6 };
const LUNGE = { thighF: 32, kneeF: 26, thighB: -18, kneeB: 4 };

export function attack(c: Carry): Pose[] {
  const k = carry(c, 0);
  switch (c) {
    case "melee":
      return [
        P({ ...k, ...STANCE, armF: 70, elbowF: 70, wpn: 185, lean: 0 }),
        P({ ...k, ...STANCE, armF: 150, elbowF: 35, wpn: 215, lean: -7, head: -4 }),
        P({ ...k, ...STANCE, armF: 168, elbowF: 22, wpn: 228, lean: -9, head: -5 }),
        P({ ...k, ...LUNGE, armF: 100, elbowF: 8, wpn: 110, lean: 12, head: 4, armB: -30 }),
        P({ ...k, ...LUNGE, armF: 62, elbowF: 12, wpn: 62, lean: 14, head: 5, armB: -35 }),
        P({ ...k, ...STANCE, armF: 34, elbowF: 50, wpn: 120, lean: 6 }),
      ];
    case "thrust":
      return [
        P({ ...k, ...STANCE, armF: 40, elbowF: 85, wpn: 98, lean: 2 }),
        P({ ...k, ...STANCE, armF: 22, elbowF: 115, wpn: 96, lean: -5, armB: -40, elbowB: 60 }),
        P({ ...k, ...LUNGE, armF: 86, elbowF: 6, wpn: 92, lean: 13, armB: -45, elbowB: 30 }),
        P({ ...k, ...LUNGE, armF: 90, elbowF: 2, wpn: 91, lean: 15, armB: -50, elbowB: 30 }),
        P({ ...k, ...STANCE, armF: 62, elbowF: 40, wpn: 95, lean: 6 }),
        P({ ...k, ...STANCE, armF: 36, elbowF: 70, wpn: 99, lean: 3 }),
      ];
    case "sling":
      return [
        P({ ...k, ...STANCE, armF: 140, elbowF: 22, wpn: 170, ammo: true, lean: -3 }),
        P({ ...k, ...STANCE, armF: 160, elbowF: 10, wpn: 262, ammo: true, lean: -4 }),
        P({ ...k, ...STANCE, armF: 166, elbowF: 6, wpn: 352, ammo: true, lean: -3 }),
        P({ ...k, ...STANCE, armF: 150, elbowF: 6, wpn: 440, ammo: true, lean: 2 }),
        P({ ...k, ...LUNGE, armF: 108, elbowF: 8, wpn: 128, ammo: false, lean: 10, armB: -40 }),
        P({ ...k, ...STANCE, armF: 52, elbowF: 26, wpn: 40, ammo: false, lean: 5 }),
      ];
    case "bow":
      return [
        P({ ...k, ...STANCE, armF: 72, elbowF: 14, wpn: 90, ammo: true, armB: 62, elbowB: 70 }),
        P({
          ...k,
          ...STANCE,
          armF: 86,
          elbowF: 3,
          wpn: 90,
          ammo: true,
          draw: 2,
          armB: 78,
          elbowB: 120,
        }),
        P({
          ...k,
          ...STANCE,
          armF: 88,
          elbowF: 0,
          wpn: 90,
          ammo: true,
          draw: 4,
          armB: 84,
          elbowB: 150,
          lean: -2,
        }),
        P({
          ...k,
          ...STANCE,
          armF: 88,
          elbowF: 0,
          wpn: 90,
          ammo: false,
          draw: 0,
          armB: 60,
          elbowB: 110,
          lean: -3,
        }),
        P({ ...k, ...STANCE, armF: 82, elbowF: 6, wpn: 90, armB: 30, elbowB: 70 }),
        P({ ...k, ...STANCE, armF: 52, elbowF: 18, wpn: 92, armB: 0, elbowB: 40 }),
      ];
    case "gun":
      return [
        P({ ...k, ...STANCE, armF: 72, elbowF: 88, wpn: 90, armB: 78, elbowB: 30, head: 5 }),
        P({
          ...k,
          ...STANCE,
          armF: 72,
          elbowF: 88,
          wpn: 95,
          armB: 78,
          elbowB: 30,
          head: 5,
          flash: 1,
          x: -0.7,
        }),
        P({
          ...k,
          ...STANCE,
          armF: 74,
          elbowF: 92,
          wpn: 100,
          armB: 80,
          elbowB: 34,
          head: 3,
          flash: 0.55,
          x: -1,
          lean: -2,
        }),
        P({
          ...k,
          ...STANCE,
          armF: 72,
          elbowF: 90,
          wpn: 95,
          armB: 78,
          elbowB: 32,
          head: 4,
          x: -0.5,
        }),
        P({ ...k, ...STANCE, armF: 70, elbowF: 88, wpn: 91, armB: 76, elbowB: 30, head: 5 }),
        P({ ...k, ...STANCE }),
      ];
    case "hammer":
      return [
        P({ ...k, ...STANCE, armF: 140, elbowF: 35, wpn: 200, armB: 130, elbowB: 40, lean: -4 }),
        P({
          ...k,
          ...STANCE,
          armF: 168,
          elbowF: 22,
          wpn: 240,
          armB: 160,
          elbowB: 28,
          lean: -8,
          charge: 0.5,
        }),
        P({
          ...k,
          ...STANCE,
          armF: 176,
          elbowF: 18,
          wpn: 252,
          armB: 168,
          elbowB: 22,
          lean: -9,
          charge: 1,
        }),
        P({
          ...k,
          ...LUNGE,
          armF: 95,
          elbowF: 2,
          wpn: 95,
          armB: 88,
          elbowB: 6,
          lean: 14,
          charge: 1,
        }),
        P({
          ...k,
          ...LUNGE,
          armF: 55,
          elbowF: 0,
          wpn: 28,
          armB: 50,
          elbowB: 4,
          lean: 18,
          charge: 0.6,
        }),
        P({ ...k, ...STANCE, armF: 40, elbowF: 40, wpn: 110, armB: 30, elbowB: 50, lean: 8 }),
      ];
  }
}

export function death(c: Carry): Pose[] {
  const k = carry(c, 0);
  const rots = [-6, -22, -46, -68, -84, -86];
  return rots.map((rot, i) => {
    const s = Math.sin((-rot * Math.PI) / 180);
    const t = i / 5;
    return P({
      ...k,
      thighF: 18 + 10 * t,
      kneeF: 30 - 20 * t,
      thighB: 4,
      kneeB: 24 - 16 * t,
      armF: 60 + 70 * Math.min(1, t * 2) - 30 * t,
      elbowF: 30,
      armB: 50 + 60 * Math.min(1, t * 2),
      elbowB: 20,
      wpn: (k.wpn ?? 120) + 40 * t,
      lean: -8 - 6 * t,
      head: -14 * Math.min(1, t * 1.5),
      rot,
      x: 19 * s,
      bob: -4.4 * s + (i === 4 ? -0.8 : 0),
      seated: true,
      ammo: false,
    });
  });
}

export function humanoidAnims(c: Carry): Record<Tag, Pose[]> {
  return { walk: walk(c), idle: idle(c), attack: attack(c), death: death(c) };
}
