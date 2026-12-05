/**
 * Squelette humanoïde articulé, vu de profil et tourné vers la droite (+x).
 * Repère « rig » : 36 unités de haut, origine au sol sous les hanches. Le personnage est ensuite
 * mis à l'échelle de l'unité. Angles en degrés, « vers l'avant » positif, 0 = membre vers le bas.
 */
import { C } from "./palette";
import { g, mixColor, Pen, shade } from "./svg";

/** Tête un peu plus grosse que nature : silhouette cartoon lisible à petite taille. */
const HEAD_SCALE = 1.2;

export const RIG = {
  height: 36,
  hipY: -15,
  thigh: 7.5,
  shin: 6.3,
  footDrop: 1.5,
  upperArm: 5.6,
  forearm: 5.2,
  shoulderY: -11,
  headY: -16.6,
} as const;

export type WeaponKind =
  | "club"
  | "sling"
  | "spear"
  | "sword"
  | "bow"
  | "lance"
  | "rapier"
  | "musket"
  | "knife"
  | "rifle"
  | "energyBlade"
  | "plasmaRifle"
  | "hammer"
  | "none";

export type HeadGear =
  | "shaggy"
  | "boneBand"
  | "nasal"
  | "hood"
  | "greatHelm"
  | "plumedHat"
  | "morion"
  | "bandana"
  | "combat"
  | "cyberVisor"
  | "dome"
  | "titanHelm";

export type TorsoStyle =
  | "fur"
  | "tunic"
  | "mail"
  | "plate"
  | "doublet"
  | "coat"
  | "fatigues"
  | "vest"
  | "suit";

export interface Look {
  skin: string;
  hair?: string;
  beard?: string;
  head: HeadGear;
  /** Couleur principale du casque / couvre-chef. */
  gear: string;
  gearAccent?: string;
  torso: TorsoStyle;
  top: string;
  topAccent?: string;
  sleeves?: string;
  legs: string;
  boots: string;
  belt?: string;
  /** Largeur du torse (1 = standard). */
  bulk?: number;
  shoulderPad?: string;
  weapon: WeaponKind;
  shield?: string;
  /** Couleur d'énergie (lames, visières) pour le futur. */
  glow?: string;
  faceDetail?: "paint" | "scar" | "none";
}

export interface Pose {
  thighF: number;
  kneeF: number;
  thighB: number;
  kneeB: number;
  armF: number;
  elbowF: number;
  armB: number;
  elbowB: number;
  lean: number;
  head: number;
  /** Arme : angle absolu (90 = horizontale vers l'avant). */
  wpn: number;
  /** Déplacement vertical (négatif = vers le haut) ajouté après la mise au sol. */
  bob: number;
  x: number;
  /** Rotation du corps entier autour des pieds (mort), négatif = chute vers l'arrière. */
  rot: number;
  flash: number;
  draw: number;
  /** Projectile visible (pierre de fronde, flèche encochée). */
  ammo: boolean;
  /** Ne pas recaler les pieds au sol (assis sur une monture). */
  seated: boolean;
  /** Lueur de charge (énergie) 0..1. */
  charge: number;
}

export const BASE_POSE: Pose = {
  thighF: 6,
  kneeF: 6,
  thighB: -6,
  kneeB: 6,
  armF: 15,
  elbowF: 25,
  armB: -10,
  elbowB: 20,
  lean: 3,
  head: 0,
  wpn: 150,
  bob: 0,
  x: 0,
  rot: 0,
  flash: 0,
  draw: 0,
  ammo: false,
  seated: false,
  charge: 0,
};

const rad = (d: number) => (d * Math.PI) / 180;

/** Position de la cheville (repère rig) pour une jambe. */
function ankle(thigh: number, knee: number): { x: number; y: number } {
  const kx = RIG.thigh * Math.sin(rad(thigh));
  const ky = RIG.hipY + RIG.thigh * Math.cos(rad(thigh));
  const shin = thigh - knee;
  return { x: kx + RIG.shin * Math.sin(rad(shin)), y: ky + RIG.shin * Math.cos(rad(shin)) };
}

/** Décalage vertical qui pose le pied le plus bas exactement au sol. */
export function groundOffset(p: Pose): number {
  const a = ankle(p.thighF, p.kneeF);
  const b = ankle(p.thighB, p.kneeB);
  return -(Math.max(a.y, b.y) + RIG.footDrop);
}

// ------------------------------------------------------------------ parties

function leg(pen: Pen, look: Look, thigh: number, knee: number, back: boolean): string {
  const k = back ? 0.2 : 0;
  const pants = k ? shade(look.legs, k) : look.legs;
  const boots = k ? shade(look.boots, k) : look.boots;
  const bulk = look.bulk ?? 1;
  const tw = 4.2 * Math.min(1.35, bulk);
  const foot = pen.path(`M-2 -1.2 L1.4 -1.2 Q3.9 -0.9 3.9 0.6 L3.9 1.5 L-2.1 1.5 Z`, {
    fill: boots,
  });
  const shinPart =
    look.torso === "fur"
      ? pen.limb(RIG.shin, 3.6, look.skin === C.skin && k ? shade(look.skin, k) : look.skin)
      : pen.limb(RIG.shin, tw * 0.9, pants);
  const wrap =
    look.torso === "fur" ? pen.rect(-2.1, 2.6, 4.2, 2.2, 1, { fill: shade(C.fur, k) }) : "";
  const shin = g(
    0,
    RIG.thigh,
    -(thigh - knee) + thigh,
    shinPart,
    wrap,
    g(0, RIG.shin, thigh - knee, foot),
  );
  return g(0, RIG.hipY, -thigh, pen.limb(RIG.thigh, tw, pants), shin);
}

function arm(
  pen: Pen,
  look: Look,
  shoulder: number,
  elbow: number,
  back: boolean,
  hand: string,
): string {
  const k = back ? 0.2 : 0;
  const sleeve = look.sleeves ?? look.top;
  const s = k ? shade(sleeve, k) : sleeve;
  const skin = k ? shade(look.skin, k) : look.skin;
  const bare = look.torso === "fur";
  const bulk = look.bulk ?? 1;
  const w = 3.4 * Math.min(1.3, bulk);
  const glove =
    look.torso === "suit" || look.torso === "plate" ? (k ? shade(look.top, k) : look.top) : skin;
  const forearm = g(
    0,
    RIG.upperArm,
    -elbow,
    pen.limb(RIG.forearm, w * 0.92, bare ? skin : s),
    g(0, RIG.forearm, 0, hand, pen.circle(0, 0, 1.75 * Math.min(1.25, bulk), { fill: glove })),
  );
  const pad = look.shoulderPad
    ? pen.ellipse(0, 0.6, w * 0.95, 2.6, {
        fill: k ? shade(look.shoulderPad, k) : look.shoulderPad,
      })
    : "";
  return g(0, 0, -shoulder, pen.limb(RIG.upperArm, w, bare ? skin : s), forearm, pad);
}

function torso(pen: Pen, look: Look): string {
  const b = look.bulk ?? 1;
  const w = 7.8 * b;
  const top = look.top;
  const parts: string[] = [];
  switch (look.torso) {
    case "fur":
      parts.push(
        pen.path(
          `M${-w / 2} -12 Q0 -13.4 ${w / 2} -12 L${w / 2 + 0.6} 0.4 L${w / 4} -0.8 L0 1 L${-w / 4} -0.6 L${-w / 2 - 0.4} 0.6 Z`,
          { fill: top },
        ),
        pen.circle(-1.2, -7.5, 0.8, { fill: shade(top, 0.35), line: 0 }),
        pen.circle(1.6, -4.2, 0.7, { fill: shade(top, 0.35), line: 0 }),
        pen.path(`M${-w / 2 + 0.6} -12.2 L${w / 2 - 0.4} -4.4`, {
          fill: "none",
          stroke: C.rope,
          line: 1.2,
        }),
      );
      break;
    default: {
      parts.push(pen.rect(-w / 2, -12.6, w, 13.6, 2.6 * b, { fill: top }));
      const acc = look.topAccent;
      if (look.torso === "mail")
        parts.push(pen.rect(-w / 2 + 0.6, -5.4, w - 1.2, 5.6, 1.4, { fill: acc ?? C.clothRed }));
      if (look.torso === "tunic" && acc)
        parts.push(
          pen.path(`M${-w / 2 + 1} -12.4 L0 -8 L${w / 2 - 1} -12.4`, {
            fill: "none",
            stroke: acc,
            line: 1.1,
          }),
        );
      if (look.torso === "plate")
        parts.push(
          pen.path(`M${-w / 2 + 1} -7 Q0 -5.6 ${w / 2 - 1} -7`, {
            fill: "none",
            line: pen.lw * 0.7,
          }),
          pen.circle(w / 4, -10, 0.9, { fill: acc ?? C.gold }),
        );
      if (look.torso === "doublet" || look.torso === "coat") {
        parts.push(pen.rect(-0.6, -12, 2.6, 11, 0.8, { fill: acc ?? C.linen }));
        for (let i = 0; i < 3; i++)
          parts.push(pen.circle(2.6, -10 + i * 3, 0.55, { fill: C.brass, line: 0 }));
      }
      if (look.torso === "coat")
        parts.push(
          pen.path(`M${-w / 2} -2 L${-w / 2 - 1} 3.2 L${w / 2 + 1} 3.2 L${w / 2} -2 Z`, {
            fill: top,
          }),
        );
      if (look.torso === "fatigues" || look.torso === "vest") {
        parts.push(pen.rect(-w / 2 + 0.6, -10.5, w - 1.2, 7.4, 1.6, { fill: acc ?? C.oliveDark }));
        parts.push(pen.rect(1.2, -9, 2.6, 2.6, 0.6, { fill: shade(acc ?? C.oliveDark, 0.2) }));
      }
      if (look.torso === "suit") {
        parts.push(
          pen.path(`M${-w / 2 + 0.8} -6.5 L${w / 2 - 0.8} -6.5`, {
            fill: "none",
            line: pen.lw * 0.7,
          }),
        );
        parts.push(
          pen.circle(1.4, -9.6, 1.25, {
            fill: look.glow ?? C.glow,
            cel: false,
            line: pen.lw * 0.7,
          }),
        );
      }
    }
  }
  if (look.belt) parts.push(pen.rect(-w / 2 - 0.2, -2.4, w + 0.4, 2, 0.6, { fill: look.belt }));
  return g(0, RIG.hipY, 0, ...parts);
}

function head(pen: Pen, look: Look): string {
  const r = 4.6;
  const glow = look.glow ?? C.glow;
  const gear = look.gear;
  const acc = look.gearAccent ?? C.gold;
  const back: string[] = [];
  const front: string[] = [];
  const faceCovered =
    look.head === "greatHelm" || look.head === "cyberVisor" || look.head === "titanHelm";

  switch (look.head) {
    case "shaggy":
      back.push(
        pen.path(
          `M-5.2 1.5 Q-6.6 -3.5 -3 -5.6 Q1 -7.6 4.4 -4.2 Q3 -3.6 2 -3.9 Q0 -2 -1.6 -2.6 Q-1.8 0 -3 2.6 Z`,
          { fill: look.hair ?? C.hairDark },
        ),
      );
      break;
    case "boneBand":
      back.push(
        pen.path(`M-5 1.8 Q-6.4 -3 -3 -5.4 Q1 -7.4 4.4 -4 Q2 -3.2 -1.4 -3 Q-2 0 -2.8 2.6 Z`, {
          fill: look.hair ?? C.hairBrown,
        }),
      );
      front.push(
        pen.path(`M-4.6 -2.4 Q0 -4.6 4.5 -2.2`, { fill: "none", stroke: C.leather, line: 1.4 }),
      );
      front.push(
        g(
          -3.6,
          -4.6,
          -35,
          pen.rect(-0.7, -2.6, 1.4, 5.2, 0.7, { fill: C.bone }),
          pen.circle(0, -2.6, 0.9, { fill: C.bone }),
          pen.circle(0, 2.6, 0.9, { fill: C.bone }),
        ),
      );
      break;
    case "nasal":
      front.push(pen.path(`M-4.9 -0.6 Q-5 -6.4 0.2 -6.6 Q5.2 -6.4 5 -0.6 Z`, { fill: gear }));
      front.push(pen.rect(2.6, -1.4, 1.4, 4.2, 0.6, { fill: gear }));
      front.push(pen.path(`M-4.9 -0.9 L5 -0.9`, { fill: "none", stroke: acc, line: 0.9 }));
      break;
    case "hood":
      back.push(
        pen.path(
          `M-5.6 3.6 Q-7 -5 0 -6.6 Q5.6 -6.4 5.6 -1.2 L4.2 -1.6 Q2 -3.2 -1.6 -1.6 L-2.2 4.6 Z`,
          { fill: gear },
        ),
      );
      front.push(
        pen.path(`M5.6 -1.2 Q2 -3.6 -1.6 -1.6`, {
          fill: "none",
          stroke: shade(gear, 0.3),
          line: 0.8,
        }),
      );
      break;
    case "greatHelm":
      front.push(pen.rect(-5, -6.6, 10.2, 11.4, 2.2, { fill: gear }));
      front.push(pen.rect(0.4, -2.4, 4.8, 1.2, 0.5, { fill: C.eye, cel: false, line: 0 }));
      front.push(
        pen.path(`M2.6 0.6 L2.6 4`, { fill: "none", stroke: shade(gear, 0.4), line: 0.7 }),
      );
      front.push(
        pen.path(`M-1 -6.6 Q-6 -11 -8.4 -6.4 Q-6 -7.6 -3.4 -6.4 Z`, {
          fill: look.gearAccent ?? C.clothRed,
        }),
      );
      break;
    case "plumedHat":
      back.push(
        pen.path(`M-4.6 1.6 Q-6.2 -2.6 -2.6 -4.8 L-1.8 2.8 Z`, { fill: look.hair ?? C.hairBrown }),
      );
      front.push(
        pen.path(`M-8 -2.4 Q0 -4.6 8.2 -2.8 Q8.6 -1.6 7 -1.6 Q0 -3 -7.6 -1.2 Z`, { fill: gear }),
      );
      front.push(pen.path(`M-4 -2.8 Q-3.6 -8 0.4 -8 Q4.2 -7.8 4 -3 Z`, { fill: gear }));
      front.push(pen.path(`M-1 -6.4 Q-6 -12 -10.4 -8.6 Q-6.4 -9 -3 -5.4 Z`, { fill: C.feather }));
      front.push(pen.path(`M-4 -3.6 L4 -3.8`, { fill: "none", stroke: acc, line: 1 }));
      break;
    case "morion":
      front.push(
        pen.path(
          `M-7.4 -1.2 Q-6 -1 -4.2 -2 Q-4 -7.2 0.4 -7.2 Q4.6 -7 4.6 -2 Q6.2 -1 7.6 -1.6 Q6.6 0.4 0 -0.8 Q-6.6 0.6 -7.4 -1.2 Z`,
          { fill: gear },
        ),
      );
      front.push(pen.path(`M-1.6 -7 Q0.4 -10.4 2.4 -7`, { fill: gear }));
      break;
    case "bandana":
      back.push(
        pen.path(`M-4.8 1 Q-5.6 -4 -1 -5.4 Q3.8 -5.8 4.6 -2.2 Z`, {
          fill: look.hair ?? C.hairDark,
        }),
      );
      front.push(
        pen.path(`M-4.9 -2.2 Q0 -5.6 4.8 -2.6 L4.6 -1 Q0 -3.8 -4.9 -0.6 Z`, { fill: gear }),
      );
      front.push(pen.path(`M-4.6 -1.6 L-7.6 0.6 L-6.8 -1.6 L-8 -3 Z`, { fill: gear }));
      break;
    case "combat":
      front.push(
        pen.path(`M-5.6 0.2 Q-5.6 -6.8 0.2 -6.8 Q5.8 -6.8 5.6 0 Q4 -1 0 -1 Q-4 -1 -5.6 0.2 Z`, {
          fill: gear,
        }),
      );
      front.push(
        pen.path(`M-3.4 -5.6 Q0 -6.6 3.6 -5.6`, {
          fill: "none",
          stroke: shade(gear, 0.35),
          line: 0.7,
        }),
      );
      front.push(
        pen.path(`M3.4 -0.6 Q4.4 3 2.6 4.6`, { fill: "none", stroke: C.black, line: 0.6 }),
      );
      break;
    case "cyberVisor":
    case "titanHelm":
    case "dome": {
      const big = look.head === "titanHelm";
      front.push(
        pen.path(`M-5.2 2.4 Q-5.8 -6.8 0.2 -6.8 Q5.8 -6.8 5.6 0.4 Q5.4 3.6 3.6 4.8 L-3.4 4.8 Z`, {
          fill: gear,
        }),
      );
      if (look.head === "dome") {
        front.push(
          pen.path(`M0.6 -3 Q4.8 -3.6 5.4 -0.2 Q5.2 1.4 4 1.6 L0.6 1.6 Z`, {
            fill: look.gearAccent ?? C.visor,
            cel: false,
          }),
        );
        front.push(
          pen.path(`M1.6 -2 L3.6 -2.2`, {
            fill: "none",
            stroke: "#ffffff",
            line: 0.6,
            opacity: 0.8,
          }),
        );
      } else {
        front.push(
          pen.ellipse(3, -1.2, 4, big ? 2.4 : 1.6, {
            fill: glow,
            opacity: 0.35,
            line: 0,
            cel: false,
          }),
        );
        front.push(
          pen.rect(0.4, big ? -2.4 : -1.9, 5.2, big ? 2.4 : 1.4, 0.7, {
            fill: glow,
            cel: false,
            line: pen.lw * 0.7,
          }),
        );
      }
      if (big)
        front.push(
          pen.path(`M-3.6 -6.4 L-1.6 -10 L0.6 -6.6 Z`, { fill: look.gearAccent ?? C.glowHot }),
        );
      front.push(
        pen.path(`M-3 -1 L-0.6 -1 L-0.6 2.6`, {
          fill: "none",
          stroke: shade(gear, 0.4),
          line: 0.6,
        }),
      );
      break;
    }
  }

  const face: string[] = [];
  face.push(pen.circle(0, 0, r, { fill: look.skin }));
  if (!faceCovered) {
    face.push(pen.ellipse(4.5, 0.6, 1.2, 1.1, { fill: look.skin, line: pen.lw * 0.8 }));
    face.push(pen.ellipse(2.5, -0.6, 0.75, 1.1, { fill: C.eye, cel: false, line: 0 }));
    face.push(pen.circle(2.75, -1, 0.28, { fill: "#ffffff", cel: false, line: 0 }));
    face.push(pen.path(`M1.4 -2.4 L3.4 -2`, { fill: "none", stroke: C.eye, line: 0.65 }));
    face.push(pen.circle(-0.8, 0.4, 0.95, { fill: shade(look.skin, 0.15), line: pen.lw * 0.7 }));
    if (look.beard)
      face.push(
        pen.path(`M-1.6 1.6 Q-1 5.8 2.4 5.6 Q5.4 5 5 2.4 Q3 3.2 1.2 1.6 Q0 0.6 -1.6 1.6 Z`, {
          fill: look.beard,
        }),
      );
    if (look.faceDetail === "paint")
      face.push(pen.path(`M1.4 0.8 L4 1`, { fill: "none", stroke: C.black, line: 0.7 }));
    if (look.faceDetail === "scar")
      face.push(
        pen.path(`M2.6 1.2 L3.6 3`, { fill: "none", stroke: shade(look.skin, 0.4), line: 0.5 }),
      );
  }
  return [...back, ...face, ...front].join("");
}

// ------------------------------------------------------------------ armes

function flashFx(pen: Pen, y: number, s: number): string {
  if (s <= 0) return "";
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = (i % 2 ? 1.6 : i === 0 ? 7 : 3.8) * s;
    pts.push([Math.sin(a) * r * 0.75, y + 2 + Math.cos(a) * r]);
  }
  return (
    pen.circle(0, y + 2.6, 4 * s, { fill: "#ffd76a", opacity: 0.45, line: 0, cel: false }) +
    pen.poly(pts, { fill: "#ffe9a0", stroke: "#ff9a2e", line: 0.6, cel: false })
  );
}

/** Arme dessinée dans le repère de la main : axe principal vers +y. */
function weapon(pen: Pen, look: Look, p: Pose): string {
  const glow = look.glow ?? C.glow;
  switch (look.weapon) {
    case "club":
      return (
        pen.rect(-0.9, -2.4, 1.8, 9, 0.9, { fill: C.wood }) +
        pen.path(`M-1.2 5 Q-3.2 9.6 -2.4 13.4 Q0 15 2.4 13.4 Q3.3 9.6 1.2 5 Z`, {
          fill: C.woodLight,
        }) +
        pen.circle(-0.8, 10.4, 0.55, { fill: C.wood, line: 0 }) +
        pen.circle(0.9, 12.4, 0.5, { fill: C.wood, line: 0 })
      );
    case "sling":
      return (
        pen.line(0, 0, -0.9, 7, 0.5, C.rope) +
        pen.line(0, 0, 0.9, 7, 0.5, C.rope) +
        pen.ellipse(0, 7.6, 1.5, 1.1, { fill: C.leather }) +
        (p.ammo ? pen.circle(0, 7.4, 1.25, { fill: C.stone }) : "")
      );
    case "spear":
      return (
        pen.stroke(0, -6, 0, 16, 1.1, C.wood) +
        pen.path(`M-1.6 15.4 L0 21.6 L1.6 15.4 Q0 14.6 -1.6 15.4 Z`, { fill: C.stone }) +
        pen.line(-1.3, 14.4, 1.3, 15, 0.8, C.rope)
      );
    case "sword":
      return (
        pen.rect(-0.7, -2.6, 1.4, 4, 0.6, { fill: C.leather }) +
        pen.rect(-2.8, 1.2, 5.6, 1.3, 0.6, { fill: C.gold }) +
        pen.path(`M-1.05 2.5 L-1.05 13.6 L0 15.8 L1.05 13.6 L1.05 2.5 Z`, {
          fill: C.steel,
          angle: "h",
        }) +
        pen.line(0, 3.4, 0, 13.4, 0.35, mixColor(C.steel, "#ffffff", 0.5))
      );
    case "bow": {
      const d = p.draw;
      const sy = -3.6 - d;
      return (
        pen.path(`M-9 -3.6 Q-5.2 2.2 0 1 Q5.2 2.2 9 -3.6`, {
          fill: "none",
          stroke: C.wood,
          line: 1.8,
          cel: false,
        }) +
        pen.path(`M-9 -3.6 Q-5.2 2.2 0 1 Q5.2 2.2 9 -3.6`, {
          fill: "none",
          stroke: C.woodLight,
          line: 0.9,
          cel: false,
        }) +
        pen.line(-9, -3.6, 0, sy, 0.35, C.linen) +
        pen.line(9, -3.6, 0, sy, 0.35, C.linen) +
        (p.ammo
          ? pen.stroke(0, sy, 0, sy + 15, 0.5, C.woodLight) +
            pen.poly(
              [
                [-1, sy + 14.4],
                [0, sy + 17],
                [1, sy + 14.4],
              ],
              { fill: C.steel, line: 0.5 },
            ) +
            pen.poly(
              [
                [0, sy],
                [-1.2, sy + 1.6],
                [-1.2, sy + 3],
                [0, sy + 2],
              ],
              { fill: C.clothRed, line: 0.4 },
            )
          : "")
      );
    }
    case "lance":
      return (
        pen.path(`M-1.6 -7 L1.6 -7 L0.9 30 L0 33 L-0.9 30 Z`, { fill: C.linen, angle: "h" }) +
        pen.path(`M-1.5 0 L1.5 0 L1.3 5 L-1.3 5 Z`, { fill: C.clothRed, line: 0 }) +
        pen.path(`M-1.2 12 L1.2 12 L1.05 16 L-1.05 16 Z`, { fill: C.clothRed, line: 0 }) +
        pen.path(`M-3.6 3.6 L0 -1.6 L3.6 3.6 Q0 5 -3.6 3.6 Z`, { fill: C.steel })
      );
    case "rapier":
      return (
        pen.rect(-0.6, -2.6, 1.2, 3.8, 0.5, { fill: C.leather }) +
        pen.path(`M-2.6 1 Q0 3.8 2.6 1 Z`, { fill: C.brass }) +
        pen.path(`M-0.5 2.4 L-0.4 17 L0 18.6 L0.4 17 L0.5 2.4 Z`, { fill: C.steel, line: 0.6 })
      );
    case "musket":
      return (
        pen.path(`M-1.4 -7.6 L1.6 -7.2 L1.4 2.6 L-0.6 4.4 L-1.4 1 Z`, { fill: C.wood }) +
        pen.rect(-0.75, 0, 1.5, 17.6, 0.6, { fill: C.iron, angle: "h" }) +
        pen.rect(-1.2, 2.6, 2.4, 6.2, 0.8, { fill: C.woodLight }) +
        pen.circle(1.3, 0.8, 0.8, { fill: C.brass, line: 0.5 }) +
        flashFx(pen, 17.6, p.flash)
      );
    case "knife":
      return (
        pen.rect(-0.7, -2.2, 1.4, 3.4, 0.6, { fill: C.black }) +
        pen.rect(-1.8, 1, 3.6, 0.9, 0.4, { fill: C.gunmetal }) +
        pen.path(`M-0.9 1.9 L-0.9 7.2 L0.2 8.8 L1.1 6.4 L1.1 1.9 Z`, { fill: C.steel, line: 0.6 })
      );
    case "rifle":
      return (
        pen.path(`M-1.6 -7.4 L1.4 -7 L1.4 -1 L-0.4 -0.6 Z`, { fill: C.black }) +
        pen.rect(-1.5, -1.6, 3, 9, 0.6, { fill: C.gunmetal, angle: "h" }) +
        pen.rect(-2.8, 2.6, 2.2, 3.2, 0.5, { fill: C.black }) +
        pen.rect(-0.6, 7, 1.2, 8, 0.4, { fill: C.black }) +
        pen.rect(0.9, 1, 1.4, 3, 0.4, { fill: C.black }) +
        flashFx(pen, 15, p.flash)
      );
    case "energyBlade":
      return (
        pen.rect(-0.9, -2.4, 1.8, 4.6, 0.6, { fill: C.armorDark }) +
        pen.rect(-1.8, 1.6, 3.6, 1, 0.4, { fill: C.armorMid }) +
        pen.path(`M-2 2.4 L-1.9 14 L0 18 L1.9 14 L2 2.4 Z`, {
          fill: glow,
          opacity: 0.3,
          line: 0,
          cel: false,
        }) +
        pen.path(`M-0.9 2.6 L-0.9 14 L0 16.4 L0.9 14 L0.9 2.6 Z`, {
          fill: "#effdff",
          stroke: glow,
          line: 0.7,
          cel: false,
        })
      );
    case "plasmaRifle":
      return (
        pen.path(`M-1.8 -6.6 L1.6 -6 L1.8 1 L-1 1.6 Z`, { fill: C.armorMid }) +
        pen.path(`M-2 -1 L2 -1 L1.6 12 L-1.4 12 Z`, { fill: C.armor, angle: "h" }) +
        pen.rect(-3.2, 2.4, 2.2, 3, 0.6, { fill: C.armorDark }) +
        pen.rect(-0.5, 3, 1, 6, 0.4, { fill: glow, cel: false, line: 0 }) +
        pen.rect(-0.8, 12, 1.6, 3, 0.5, { fill: C.armorDark }) +
        (p.flash > 0
          ? pen.circle(0, 16.6, 4.2 * p.flash, { fill: glow, opacity: 0.45, line: 0, cel: false }) +
            pen.circle(0, 16.6, 2 * p.flash, {
              fill: "#f2ffff",
              stroke: glow,
              line: 0.7,
              cel: false,
            })
          : "")
      );
    case "hammer":
      return (
        pen.rect(-1, -4, 2, 20, 0.8, { fill: C.armorDark }) +
        pen.rect(-5.2, 14, 10.4, 7.4, 1.6, { fill: C.armor, angle: "h" }) +
        pen.rect(-5.4, 16.6, 10.8, 2.2, 0.6, { fill: glow, cel: false, line: pen.lw * 0.7 }) +
        (p.charge > 0
          ? pen.ellipse(0, 17.6, 9 * p.charge, 7 * p.charge, {
              fill: glow,
              opacity: 0.3,
              line: 0,
              cel: false,
            })
          : "")
      );
    case "none":
      return "";
  }
}

function shield(pen: Pen, color: string): string {
  return (
    pen.circle(0.6, 0, 5.6, { fill: C.wood }) +
    pen.circle(0.6, 0, 4.4, { fill: color, line: pen.lw * 0.6 }) +
    pen.path(`M0.6 -4.4 L0.6 4.4 M-3.8 0 L5 0`, {
      fill: "none",
      stroke: shade(color, 0.3),
      line: 0.8,
    }) +
    pen.circle(0.6, 0, 1.5, { fill: C.steel })
  );
}

// ------------------------------------------------------------------ assemblage

/** Dessine le personnage complet (repère rig, pieds au sol à l'origine). */
export function drawHumanoid(pen: Pen, look: Look, pose: Pose): string {
  const p = pose;
  const y = p.seated ? p.bob : groundOffset(p) + p.bob;
  // Le torse penché vers l'avant fait reculer un bras pendant : on compense pour l'arme.
  const fwdAbsF = p.armF + p.elbowF - p.lean;
  const handF = g(0, 0, -(p.wpn - fwdAbsF), weapon(pen, look, p));
  const fwdAbsB = p.armB + p.elbowB - p.lean;
  const handB = look.shield ? g(0, 0, fwdAbsB, shield(pen, look.shield)) : "";

  const shoulderX = 0.3;
  const upper = g(
    0,
    RIG.hipY,
    p.lean,
    g(shoulderX, RIG.shoulderY + 0.2, 0, arm(pen, look, p.armB, p.elbowB, true, handB)),
    g(0, -RIG.hipY, 0, torso(pen, look)),
    g(
      0.6,
      RIG.headY - 0.6,
      p.head,
      `<g transform="scale(${HEAD_SCALE})">${head(new Pen(pen.defs, pen.scale * HEAD_SCALE), look)}</g>`,
    ),
    g(shoulderX, RIG.shoulderY, 0, arm(pen, look, p.armF, p.elbowF, false, handF)),
  );
  const body = [
    leg(pen, look, p.thighB, p.kneeB, true),
    leg(pen, look, p.thighF, p.kneeF, false),
    upper,
  ].join("");
  return g(p.x, y, p.rot, body);
}
