/**
 * Tourelles (images fixes, tournées vers la droite, ancrage bas-centre) et projectiles
 * (tournés vers la droite, centrés : le client les oriente selon la trajectoire).
 */
import { TURRETS, UNITS } from "@aow/shared";
import { C } from "./palette";
import { Defs, g, OUTLINE, Pen, shade } from "./svg";

export interface StaticArt {
  w: number;
  h: number;
  defs: Defs;
  body: string;
}

/** Taille commune des tourelles (unités de monde). */
export const TURRET_BOX = { w: 62, h: 46 };

type Draw = (p: Pen) => string;

const woodPost = (p: Pen) =>
  p.path("M-13 0 L-10 -10 L10 -10 L13 0 Z", { fill: C.wood }) +
  p.path("M-11 -4 L11 -4", { fill: "none", stroke: shade(C.wood, 0.35), line: 0.8 }) +
  p.rect(-14, -12, 28, 3.4, 1, { fill: C.woodLight });
const stoneBase = (p: Pen) =>
  p.path("M-14 0 L-12 -11 L12 -11 L14 0 Z", { fill: C.stone }) +
  p.path("M-12 -5.5 L12 -5.5 M-4 -11 L-4 -5.5 M5 -5.5 L5 0", {
    fill: "none",
    stroke: C.stoneDark,
    line: 0.8,
  });
const brassMount = (p: Pen) =>
  p.path("M-14 0 L-11 -9 L11 -9 L14 0 Z", { fill: C.wood }) +
  p.rect(-12, -11, 24, 3, 1, { fill: C.brass });
const sandbags = (p: Pen) =>
  [-10, 0, 10].map((x) => p.ellipse(x, -3.4, 6, 3.6, { fill: C.khaki })).join("") +
  [-5, 5].map((x) => p.ellipse(x, -8.6, 6, 3.4, { fill: C.khaki })).join("");
const pylon = (p: Pen) =>
  p.path("M-12 0 L-8 -12 L8 -12 L12 0 Z", { fill: C.armor }) +
  p.rect(-6, -9, 12, 2, 1, { fill: C.glow, cel: false, line: p.lw * 0.6 });

const flame = (p: Pen, x: number, y: number) =>
  p.circle(x, y, 2, { fill: "#ffcf5a", opacity: 0.5, line: 0, cel: false });

const DRAW: Record<string, Draw> = {
  slingTower: (p) =>
    woodPost(p) +
    p.stroke(-2, -12, 6, -30, 1.6, C.wood) +
    p.stroke(6, -30, 12, -28, 1.2, C.wood) +
    p.line(12, -28, 15, -20, 0.6, C.rope) +
    p.ellipse(15, -19, 2, 1.4, { fill: C.leather }) +
    p.circle(15, -19.6, 1.5, { fill: C.stone }) +
    [-8, -4.5, -6.2]
      .map((x, i) => p.circle(x, -14.4 - (i === 2 ? 3 : 0), 2.4, { fill: C.stone }))
      .join(""),
  rockCatapult: (p) =>
    woodPost(p) +
    p.path("M-10 -12 L-4 -24 L2 -12", { fill: "none", stroke: OUTLINE, line: 3.2 }) +
    p.path("M-10 -12 L-4 -24 L2 -12", { fill: "none", stroke: C.wood, line: 1.8 }) +
    g(
      -4,
      -22,
      -62,
      p.rect(-1.2, -1.2, 2.4, 22, 1, { fill: C.woodLight }),
      p.path("M-3.2 19 Q0 25 3.2 19 Z", { fill: C.leather }),
      p.circle(0, 21.4, 3.2, { fill: C.stone }),
    ) +
    p.rect(-12, -18, 6, 6, 1.2, { fill: C.stoneDark }),
  boneBallista: (p) =>
    woodPost(p) +
    p.rect(-3, -20, 6, 8, 1, { fill: C.wood }) +
    p.path("M-10 -27 Q2 -22 -1 -19 Q2 -16 -10 -11", { fill: "none", stroke: OUTLINE, line: 3.6 }) +
    p.path("M-10 -27 Q2 -22 -1 -19 Q2 -16 -10 -11", { fill: "none", stroke: C.bone, line: 2.2 }) +
    p.line(-10, -27, -8, -19, 0.5, C.rope) +
    p.line(-10, -11, -8, -19, 0.5, C.rope) +
    p.rect(-10, -20.2, 24, 2.4, 1, { fill: C.wood, angle: "h" }) +
    p.stroke(-8, -19, 16, -19, 1, C.bone) +
    p.poly(
      [
        [16, -21],
        [21, -19],
        [16, -17],
      ],
      { fill: C.bone },
    ),
  crossbowTower: (p) =>
    stoneBase(p) +
    p.rect(-2.5, -18, 5, 7, 1, { fill: C.wood }) +
    p.rect(-12, -21, 26, 3.4, 1.2, { fill: C.wood, angle: "h" }) +
    p.path("M8 -31 Q14 -22 8 -12", { fill: "none", stroke: OUTLINE, line: 3 }) +
    p.path("M8 -31 Q14 -22 8 -12", { fill: "none", stroke: C.steel, line: 1.6 }) +
    p.line(8, -31, -6, -19.4, 0.5, C.linen) +
    p.line(8, -12, -6, -19.4, 0.5, C.linen) +
    p.stroke(-6, -19.4, 17, -19.4, 0.8, C.woodLight) +
    p.poly(
      [
        [17, -21],
        [21, -19.4],
        [17, -17.8],
      ],
      { fill: C.steel },
    ),
  mangonel: (p) =>
    stoneBase(p) +
    p.rect(-12, -16, 24, 5, 1.2, { fill: C.wood }) +
    p.path("M-6 -16 L0 -26 L6 -16", { fill: "none", stroke: OUTLINE, line: 3.2 }) +
    p.path("M-6 -16 L0 -26 L6 -16", { fill: "none", stroke: C.woodLight, line: 1.8 }) +
    g(
      0,
      -24,
      -70,
      p.rect(-1.3, -6, 2.6, 26, 1.2, { fill: C.wood }),
      p.path("M-3.6 18 Q0 25 3.6 18 Z", { fill: C.steelDark }),
      p.circle(0, 20.4, 3, { fill: C.stone }),
    ) +
    p.circle(-8, -16, 3, { fill: C.steelDark }),
  trebuchet: (p) =>
    stoneBase(p) +
    p.path("M-10 -11 L-2 -33 L6 -11", { fill: "none", stroke: OUTLINE, line: 3.4 }) +
    p.path("M-10 -11 L-2 -33 L6 -11", { fill: "none", stroke: C.wood, line: 2 }) +
    g(
      -2,
      -31,
      -125,
      p.rect(-1.3, -8, 2.6, 30, 1.2, { fill: C.woodLight }),
      p.line(0, 22, 3, 28, 0.5, C.rope),
      p.circle(3, 29, 2.8, { fill: C.stone }),
    ) +
    g(-2, -31, 55, p.rect(-4.5, 6, 9, 7, 1.4, { fill: C.steelDark })) +
    p.circle(-2, -31, 1.4, { fill: C.steel }),
  culverin: (p) =>
    brassMount(p) +
    p.circle(-4, -8, 5, { fill: C.wood }) +
    p.circle(-4, -8, 1.6, { fill: C.iron }) +
    g(
      0,
      -15,
      -6,
      p.rect(-12, -2.6, 32, 5.2, 2, { fill: C.brass, angle: "h" }),
      p.rect(18, -3.2, 3, 6.4, 1, { fill: C.brass }),
      p.rect(-6, -3, 2, 6, 0.6, { fill: shade(C.brass, 0.3) }),
    ),
  mortar: (p) =>
    brassMount(p) +
    g(
      0,
      -13,
      -45,
      p.path("M-6 -5 L14 -6.4 L14 6.4 L-6 5 Q-10 0 -6 -5 Z", { fill: C.iron, angle: "h" }),
      p.rect(12, -7.4, 4, 14.8, 1.4, { fill: C.ironLight }),
      p.rect(2, -6, 2, 12, 0.8, { fill: C.brass }),
    ),
  bombard: (p) =>
    brassMount(p) +
    g(
      0,
      -17,
      -8,
      p.path("M-14 -5 Q-18 0 -14 5 L18 7 L18 -7 Z", { fill: C.iron, angle: "h" }),
      p.rect(16, -8, 4.6, 16, 1.6, { fill: C.ironLight }),
      ...[-6, 2, 10].map((x) => p.rect(x, -6.4, 2.4, 12.8, 0.8, { fill: C.brass })),
    ) +
    p.circle(-4, -8, 5.4, { fill: C.wood }) +
    p.circle(-4, -8, 1.8, { fill: C.iron }),
  machineGun: (p) =>
    sandbags(p) +
    p.path("M-1 -12 L-3 -17 M1 -12 L3 -17", { fill: "none", stroke: C.black, line: 1.4 }) +
    p.rect(-8, -21, 14, 6, 1.4, { fill: C.gunmetal, angle: "h" }) +
    p.rect(6, -19.6, 15, 2.6, 1, { fill: C.black }) +
    p.rect(8, -20.6, 8, 4.6, 1.4, { fill: C.gunmetal }) +
    p.rect(-4, -16, 5, 6, 1, { fill: C.oliveDark }),
  rocketLauncher: (p) =>
    sandbags(p) +
    p.rect(-2, -16, 4, 6, 1, { fill: C.gunmetal }) +
    g(
      0,
      -19,
      -18,
      p.rect(-12, -6, 26, 12, 2, { fill: C.olive, angle: "h" }),
      ...[-3, 3].flatMap((y) => [
        p.circle(14, y, 2.4, { fill: C.black }),
        p.circle(14.6, y, 1.4, { fill: "#d84c3a", line: 0.5 }),
      ]),
      p.rect(-8, -4, 10, 2.4, 1, { fill: C.oliveDark }),
    ),
  howitzer: (p) =>
    p.circle(-6, -6, 6, { fill: C.black }) +
    p.circle(-6, -6, 2, { fill: C.gunmetal }) +
    p.path("M-14 -2 L-24 0", { fill: "none", stroke: OUTLINE, line: 3 }) +
    p.path("M-14 -2 L-24 0", { fill: "none", stroke: C.olive, line: 1.8 }) +
    g(
      -2,
      -14,
      -22,
      p.rect(-8, -3, 34, 6, 2, { fill: C.olive, angle: "h" }),
      p.rect(24, -4, 5, 8, 1.4, { fill: C.oliveDark }),
      p.rect(-10, -5, 12, 10, 2, { fill: C.oliveDark }),
    ) +
    p.path("M2 -6 L2 -22 L9 -20 L9 -6 Z", { fill: C.tankGreen }),
  laserTurret: (p) =>
    pylon(p) +
    p.path("M-9 -12 Q-9 -24 0 -24 Q9 -24 9 -12 Z", { fill: C.armor }) +
    p.rect(2, -21, 16, 4, 1.6, { fill: C.armorMid, angle: "h" }) +
    p.rect(16, -21.6, 3, 5.2, 1, { fill: C.armorDark }) +
    p.circle(20, -19, 2.4, { fill: C.glow, opacity: 0.45, line: 0, cel: false }) +
    p.circle(-1, -18, 2.2, { fill: C.glow, cel: false, line: p.lw * 0.6 }),
  ionCannon: (p) =>
    pylon(p) +
    g(
      0,
      -21,
      -10,
      p.rect(-10, -5, 26, 10, 3, { fill: C.armor, angle: "h" }),
      ...[2, 7, 12].map((x) =>
        p.ellipse(x, 0, 1.8, 6.4, { fill: C.glow, cel: false, line: p.lw * 0.6 }),
      ),
      p.rect(16, -3.4, 5, 6.8, 1.4, { fill: C.armorDark }),
    ) +
    p.circle(-6, -22, 3, { fill: C.armorMid }),
  plasmaTower: (p) =>
    pylon(p) +
    p.path("M-5 -12 L-3 -24 L3 -24 L5 -12 Z", { fill: C.armorMid }) +
    p.circle(0, -29, 8, { fill: C.glowHot, opacity: 0.3, line: 0, cel: false }) +
    p.circle(0, -29, 5, { fill: "#ffd8f4", stroke: C.glowHot, line: 1, cel: false }) +
    p.path("M-7 -26 Q0 -21 7 -26", { fill: "none", stroke: C.armor, line: 1.6 }) +
    p.circle(1.6, -30.4, 1.4, { fill: "#ffffff", line: 0, cel: false }),
};

export function turretArts(only?: (id: string) => boolean): Map<string, StaticArt> {
  const out = new Map<string, StaticArt>();
  for (const id of Object.keys(TURRETS)) {
    if (only && !only(id)) continue;
    const draw = DRAW[id];
    if (!draw) throw new Error(`Pas de direction artistique pour la tourelle ${id}`);
    const defs = new Defs();
    out.set(id, { ...TURRET_BOX, defs, body: draw(new Pen(defs)) });
  }
  return out;
}

// ------------------------------------------------------------------ projectiles

const stone = (p: Pen, r: number) => p.circle(0, 0, r, { fill: C.stone });
const arrow = (p: Pen, len: number, tip: string, shaft: string = C.woodLight) =>
  p.stroke(-len / 2, 0, len / 2 - 2, 0, 0.7, shaft) +
  p.poly(
    [
      [len / 2 - 3, -1.6],
      [len / 2 + 1, 0],
      [len / 2 - 3, 1.6],
    ],
    { fill: tip, line: 0.6 },
  ) +
  p.poly(
    [
      [-len / 2, 0],
      [-len / 2 - 2, -1.8],
      [-len / 2 + 2, -1.8],
      [-len / 2 + 3, 0],
    ],
    { fill: C.clothRed, line: 0.5 },
  );
const ball = (p: Pen, r: number) => p.circle(0, 0, r, { fill: C.iron });
const tracer = (p: Pen, len: number) =>
  p.path(`M${-len} 0 L0 -0.9 Q1.6 0 0 0.9 Z`, {
    fill: "#ffe9a0",
    stroke: "#ff9a2e",
    line: 0.4,
    cel: false,
  });
const shell = (p: Pen, len: number, color: string) =>
  p.path(`M${-len / 2} -2 L${len / 4} -2 Q${len / 2 + 2} 0 ${len / 4} 2 L${-len / 2} 2 Z`, {
    fill: color,
  }) + p.circle(-len / 2 - 2, 0, 1.6, { fill: "#ffcf5a", opacity: 0.8, line: 0, cel: false });
const energy = (p: Pen, len: number, color: string, core = "#f2ffff") =>
  p.ellipse(0, 0, len / 2 + 2, 3.6, { fill: color, opacity: 0.35, line: 0, cel: false }) +
  p.path(`M${-len / 2} 0 Q0 -2.2 ${len / 2} 0 Q0 2.2 ${-len / 2} 0 Z`, {
    fill: core,
    stroke: color,
    line: 0.8,
    cel: false,
  });
const rocket = (p: Pen) =>
  p.rect(-6, -1.6, 11, 3.2, 1.4, { fill: C.olive, angle: "h" }) +
  p.poly(
    [
      [5, -1.6],
      [8, 0],
      [5, 1.6],
    ],
    { fill: "#d84c3a", line: 0.5 },
  ) +
  p.poly(
    [
      [-6, -1.6],
      [-8, -3.4],
      [-4, -1.6],
    ],
    { fill: C.oliveDark, line: 0.5 },
  ) +
  p.poly(
    [
      [-6, 1.6],
      [-8, 3.4],
      [-4, 1.6],
    ],
    { fill: C.oliveDark, line: 0.5 },
  ) +
  p.circle(-9, 0, 2, { fill: "#ffcf5a", opacity: 0.8, line: 0, cel: false });
const meteor = (p: Pen) =>
  p.path("M-16 -5 Q-6 -4 2 -6 Q-2 0 2 6 Q-6 4 -16 5 Q-10 0 -16 -5 Z", {
    fill: "#ff8a3d",
    opacity: 0.75,
    line: 0,
    cel: false,
  }) +
  p.path("M-10 -3 Q-4 -2.4 1 -4 Q-1 0 1 4 Q-4 2.4 -10 3 Z", {
    fill: "#ffd76a",
    line: 0,
    cel: false,
  }) +
  p.circle(2, 0, 5, { fill: C.stoneDark }) +
  p.circle(3.4, -1.4, 1.2, { fill: shade(C.stoneDark, 0.3), line: 0 }) +
  flame(p, 0, 0);
const bomb = (p: Pen) =>
  p.ellipse(0, 0, 6, 2.8, { fill: C.gunmetal, angle: "h" }) +
  p.poly(
    [
      [-5, -1],
      [-9, -3.4],
      [-9, 3.4],
      [-5, 1],
    ],
    { fill: C.oliveDark, line: 0.6 },
  ) +
  p.line(-1, -2.6, -1, 2.6, 0.8, "#e3c04a");

/** Taille de boîte et dessin de chaque projectile (unités de monde, centré). */
const PROJECTILES: Record<string, { w: number; h: number; draw: Draw }> = {
  slinger: { w: 7, h: 7, draw: (p) => stone(p, 2.2) },
  archer: { w: 22, h: 6, draw: (p) => arrow(p, 16, C.steel) },
  musketeer: { w: 14, h: 4, draw: (p) => tracer(p, 9) },
  cannon: { w: 10, h: 10, draw: (p) => ball(p, 3.6) },
  rifleman: { w: 14, h: 4, draw: (p) => tracer(p, 11) },
  tank: { w: 20, h: 8, draw: (p) => shell(p, 12, C.brass) },
  plasmaTrooper: { w: 20, h: 9, draw: (p) => energy(p, 12, C.glow) },
  mech: { w: 26, h: 11, draw: (p) => energy(p, 16, C.glow) },
  slingTower: { w: 8, h: 8, draw: (p) => stone(p, 2.6) },
  rockCatapult: { w: 12, h: 12, draw: (p) => stone(p, 4.2) },
  boneBallista: { w: 26, h: 7, draw: (p) => arrow(p, 20, C.bone, C.bone) },
  crossbowTower: { w: 20, h: 6, draw: (p) => arrow(p, 14, C.steel) },
  mangonel: { w: 12, h: 12, draw: (p) => stone(p, 4.4) },
  trebuchet: { w: 14, h: 14, draw: (p) => stone(p, 5.4) },
  culverin: { w: 9, h: 9, draw: (p) => ball(p, 3) },
  mortar: { w: 12, h: 12, draw: (p) => ball(p, 4.4) + flame(p, -3, -3) },
  bombard: { w: 14, h: 14, draw: (p) => ball(p, 5.4) },
  machineGun: { w: 14, h: 4, draw: (p) => tracer(p, 10) },
  rocketLauncher: { w: 22, h: 10, draw: rocket },
  howitzer: { w: 22, h: 9, draw: (p) => shell(p, 14, C.olive) },
  laserTurret: { w: 24, h: 9, draw: (p) => energy(p, 18, C.glow) },
  ionCannon: { w: 26, h: 12, draw: (p) => energy(p, 18, C.visor) },
  plasmaTower: { w: 20, h: 12, draw: (p) => energy(p, 12, C.glowHot, "#ffe8f8") },
  meteorShower: { w: 34, h: 14, draw: meteor },
  arrowRain: { w: 22, h: 6, draw: (p) => arrow(p, 16, C.steel) },
  cannonBarrage: { w: 12, h: 12, draw: (p) => ball(p, 4.4) + flame(p, -3, -2) },
  airStrike: { w: 22, h: 10, draw: bomb },
};

export function projectileArts(only?: (id: string) => boolean): Map<string, StaticArt> {
  const out = new Map<string, StaticArt>();
  const wanted = new Set([
    ...Object.values(UNITS)
      .filter((u) => u.projectile)
      .map((u) => u.id),
    ...Object.keys(TURRETS),
  ]);
  for (const id of wanted) {
    if (!PROJECTILES[id]) throw new Error(`Pas de projectile dessiné pour ${id}`);
  }
  for (const [id, art] of Object.entries(PROJECTILES)) {
    if (only && !only(id)) continue;
    const defs = new Defs();
    out.set(id, {
      w: art.w,
      h: art.h,
      defs,
      body: g(art.w / 2, art.h / 2, 0, art.draw(new Pen(defs))),
    });
  }
  return out;
}
