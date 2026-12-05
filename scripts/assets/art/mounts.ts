/**
 * Unités non humanoïdes ou montées : raptor et cavalier, chevalier, canon et servant, char, mécha.
 * Chaque générateur reçoit la largeur au sol de l'unité (unités de monde) et rend une planche
 * avec les mêmes tags que les humanoïdes (walk 8, idle 4, attack 6, death 6).
 */
import { FRAME_MS, attack as humanAttack, idle as humanIdle, walk as humanWalk } from "./anim";
import { BASE_POSE, drawHumanoid, type Look, type Pose } from "./humanoid";
import { C } from "./palette";
import type { SheetSpec } from "./sheet";
import { at, Defs, g, lerp, mixColor, Pen, shade } from "./svg";

const rad = (d: number) => (d * Math.PI) / 180;
const dirv = (a: number) => ({ x: Math.sin(rad(a)), y: Math.cos(rad(a)) });

interface FrameSet {
  walk: string[];
  idle: string[];
  attack: string[];
  death: string[];
}

function sheet(w: number, h: number, defs: Defs, f: FrameSet): SheetSpec {
  return {
    w: Math.ceil(w),
    h: Math.ceil(h),
    defs,
    anims: (["walk", "idle", "attack", "death"] as const).map((tag) => ({
      tag,
      ms: FRAME_MS[tag],
      frames: f[tag],
    })),
  };
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Cavalier assis : hanches au point (x, y) de la monture, échelle rig k. */
function rider(pen: Pen, look: Look, pose: Pose, x: number, y: number, k: number): string {
  const seated: Pose = { ...pose, thighF: 78, kneeF: 92, thighB: 70, kneeB: 88, seated: true };
  return at(x, y + 15 * k, k, drawHumanoid(pen, look, seated));
}

/** Segment de membre : capsule de `a` vers `b`. */
function bone(
  pen: Pen,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  w: number,
  color: string,
): string {
  const len = Math.hypot(bx - ax, by - ay);
  const ang = (Math.atan2(bx - ax, by - ay) * 180) / Math.PI;
  return g(ax, ay, -ang, pen.limb(len, w, color));
}

// ------------------------------------------------------------------ raptor

const RAPTOR_RIDER: Look = {
  skin: C.skin,
  hair: C.hairDark,
  head: "boneBand",
  gear: C.bone,
  torso: "fur",
  top: C.fur,
  legs: C.furDark,
  boots: C.leather,
  weapon: "spear",
  faceDetail: "paint",
};

interface RaptorPose {
  phase: number;
  moving: number;
  bob: number;
  jaw: number;
  neck: number;
  tail: number;
  fold: number;
  tilt: number;
}

function raptorLeg(
  pen: Pen,
  hx: number,
  hy: number,
  a: number,
  lift: number,
  fold: number,
  color: string,
) {
  const t = dirv(a);
  const kx = hx + 9 * t.x;
  const ky = hy + 9 * t.y;
  const s = dirv(a - 95 - 25 * lift - 40 * fold);
  const ax = kx + 9 * s.x;
  const ay = ky + 9 * s.y;
  const m = dirv(a - 10 - 20 * lift + 30 * fold);
  const fx = ax + 6.5 * m.x;
  const fy = ay + 6.5 * m.y;
  const svg =
    bone(pen, hx, hy, kx, ky, 6.4, color) +
    bone(pen, kx, ky, ax, ay, 3.6, color) +
    bone(pen, ax, ay, fx, fy, 2.8, color) +
    pen.path(
      `M${fx - 1.6} ${fy - 1} L${fx + 4.4} ${fy - 0.6} L${fx + 5.6} ${fy + 1.2} L${fx - 2} ${fy + 1.4} Z`,
      {
        fill: color,
      },
    ) +
    pen.path(`M${fx - 1.8} ${fy - 0.6} Q${fx - 3.6} ${fy - 2.6} ${fx - 3} ${fy - 4}`, {
      fill: "none",
      stroke: C.bone,
      line: 1.1,
    });
  return { svg, footY: fy + 1.4 };
}

function drawRaptor(
  pen: Pen,
  p: RaptorPose,
  riderSvg: (seatX: number, seatY: number) => string,
): string {
  const s = Math.sin(p.phase);
  const cs = Math.cos(p.phase);
  const hipX = -4;
  const hipY = -21 + p.fold * 11;
  const aF = 28 + 30 * s * p.moving - 20 * p.fold;
  const aB = 28 - 30 * s * p.moving - 30 * p.fold;
  const liftF = Math.max(0, cs) * p.moving;
  const liftB = Math.max(0, -cs) * p.moving;
  const near = raptorLeg(pen, hipX, hipY, aF, liftF, p.fold, C.raptor);
  const far = raptorLeg(pen, hipX - 1.5, hipY, aB, liftB, p.fold, shade(C.raptor, 0.25));
  const ground = p.fold > 0 ? 0 : Math.max(near.footY, far.footY);
  const dy = -ground + p.bob;

  const body: string[] = [];
  // queue
  const tw = p.tail;
  body.push(
    pen.path(`M-9 -27 Q-20 ${-31 + tw} -33 ${-30 + tw * 2} Q-21 ${-25 + tw} -8 -18 Z`, {
      fill: C.raptor,
    }),
    pen.path(
      `M-14 ${-28.4 + tw * 0.5} l1.6 2.6 M-19 ${-29.2 + tw} l1.4 2.6 M-24 ${-29.6 + tw * 1.4} l1.2 2.2`,
      {
        fill: "none",
        stroke: C.raptorStripe,
        line: 1.2,
      },
    ),
  );
  // corps
  body.push(
    pen.path(`M-11 -24 Q-10 -31 0 -30.6 Q8 -30 10 -25 Q10 -18 2 -16.6 Q-8 -15.6 -11 -24 Z`, {
      fill: C.raptor,
    }),
    pen.path(`M-6 -16.6 Q2 -15.8 9 -21 Q6 -17.4 2 -16.8 Z`, { fill: C.raptorBelly, line: 0 }),
    pen.path(`M-4 -30.4 l1.4 3 M0 -30.6 l1.2 3 M4 -30 l1 2.8`, {
      fill: "none",
      stroke: C.raptorStripe,
      line: 1.3,
    }),
  );
  // cou + tête
  const n = p.neck;
  const hx = 18 + n * 6;
  const hy = -35 + n * 6;
  const neck = pen.path(
    `M5 -29 Q${10 + n * 2} ${-34 + n * 2} ${hx - 3} ${hy - 1.6} L${hx - 1} ${hy + 3.6} Q${11 + n * 3} ${-27 + n * 3} 9 -21 Z`,
    { fill: C.raptor },
  );
  const jaw = g(
    hx - 1,
    hy + 1.6,
    -p.jaw,
    pen.path(`M0 0 L9.6 0.6 Q10 2.6 7.6 2.8 L0 3.2 Z`, { fill: C.raptorBelly }),
    p.jaw > 2
      ? pen.path(`M2.6 0.2 l0.6 -1.2 l0.6 1.2 M5 0.3 l0.6 -1.2 l0.6 1.2 M7.2 0.4 l0.5 -1 l0.5 1`, {
          fill: "#ffffff",
          line: 0.5,
        })
      : "",
  );
  const skull = pen.path(
    `M${hx - 3.4} ${hy - 2.4} Q${hx} ${hy - 5.6} ${hx + 6} ${hy - 3.4} Q${hx + 10.6} ${hy - 2} ${hx + 10.6} ${hy + 0.6} L${hx + 1} ${hy + 2.6} Q${hx - 3} ${hy + 2.6} ${hx - 3.4} ${hy - 2.4} Z`,
    { fill: C.raptor },
  );
  const eye =
    pen.circle(hx + 3, hy - 1.8, 1.25, { fill: "#f7d348", line: 0.6 }) +
    pen.circle(hx + 3.4, hy - 1.8, 0.5, { fill: C.eye, cel: false, line: 0 }) +
    pen.path(`M${hx + 1.4} ${hy - 3.6} L${hx + 4.8} ${hy - 3.2}`, {
      fill: "none",
      stroke: C.raptorStripe,
      line: 1,
    });
  // petit bras
  const armSvg =
    bone(pen, 6, -22, 9, -18.6, 2.2, C.raptor) +
    pen.path(`M9 -18.6 l2 0.4 M9 -18.6 l1.6 1.4`, { fill: "none", stroke: C.bone, line: 0.8 });

  const all =
    far.svg + body.join("") + riderSvg(-3, -29.2) + neck + jaw + skull + eye + armSvg + near.svg;
  return g(0, dy, p.tilt, all);
}

function dinoRider(size: number): SheetSpec {
  const m = size / 36;
  const defs = new Defs();
  const pen = new Pen(defs, m);
  const rk = 0.82;
  const rpen = new Pen(defs, m * rk);
  const thrustWalk = humanWalk("thrust");
  const thrustIdle = humanIdle("thrust");
  const thrustAtk = humanAttack("thrust");
  const R = (pose: Pose) => (x: number, y: number) => rider(rpen, RAPTOR_RIDER, pose, x, y, rk);
  const base: RaptorPose = {
    phase: 0,
    moving: 0,
    bob: 0,
    jaw: 0,
    neck: 0,
    tail: 0,
    fold: 0,
    tilt: 0,
  };

  const walk = range(8).map((i) => {
    const ph = (i / 8) * Math.PI * 2;
    const pose = thrustWalk[i] ?? BASE_POSE;
    const bob = -1 * Math.abs(Math.cos(ph));
    return at(
      0,
      0,
      m,
      drawRaptor(
        pen,
        {
          ...base,
          phase: ph,
          moving: 1,
          bob,
          tail: Math.sin(ph) * 1.6,
          neck: Math.sin(ph * 2) * 0.08,
        },
        R({ ...pose, bob: bob * 0.4 }),
      ),
    );
  });
  const idle = range(4).map((i) => {
    const b = Math.sin((i / 4) * Math.PI * 2);
    return at(
      0,
      0,
      m,
      drawRaptor(
        pen,
        { ...base, bob: -0.3 - 0.3 * b, tail: b * 0.8, neck: b * 0.05, jaw: i === 2 ? 4 : 0 },
        R(thrustIdle[i] ?? BASE_POSE),
      ),
    );
  });
  const jaws = [6, 18, 30, 8, 2, 0];
  const necks = [-0.2, 0.15, 0.55, 0.45, 0.2, 0];
  const attack = range(6).map((i) =>
    at(
      0,
      0,
      m,
      drawRaptor(
        pen,
        {
          ...base,
          jaw: jaws[i] ?? 0,
          neck: necks[i] ?? 0,
          tilt: (necks[i] ?? 0) * 6,
          tail: -(necks[i] ?? 0) * 2,
        },
        R(thrustAtk[i] ?? BASE_POSE),
      ),
    ),
  );
  const death = range(6).map((i) => {
    const t = i / 5;
    const riderPose: Pose = {
      ...BASE_POSE,
      armF: 130,
      armB: 110,
      elbowF: 20,
      elbowB: 20,
      wpn: 200,
      lean: -20 - 60 * t,
      head: -20,
    };
    return at(
      0,
      0,
      m,
      drawRaptor(
        pen,
        {
          ...base,
          fold: Math.min(1, t * 1.3),
          neck: 0.4 + 0.5 * t,
          jaw: 10 - 8 * t,
          tail: 3 * t,
          tilt: 6 * t,
        },
        (x, y) => rider(rpen, RAPTOR_RIDER, riderPose, x - 12 * t, y + 12 * t, rk),
      ),
    );
  });
  return sheet(84 * m, 72 * m, defs, { walk, idle, attack, death });
}

// ------------------------------------------------------------------ cheval

const KNIGHT: Look = {
  skin: C.skin,
  head: "greatHelm",
  gear: C.steel,
  gearAccent: C.clothBlue,
  torso: "plate",
  top: C.steel,
  topAccent: C.gold,
  sleeves: C.steelDark,
  legs: C.steelDark,
  boots: C.steel,
  shoulderPad: C.steel,
  weapon: "lance",
  shield: C.clothBlue,
};

interface HorsePose {
  phase: number;
  moving: number;
  bob: number;
  rear: number;
  head: number;
  fold: number;
}

function horseLeg(
  pen: Pen,
  x: number,
  y: number,
  a: number,
  knee: number,
  fold: number,
  color: string,
  front: boolean,
) {
  const u = dirv(a + (front ? 0 : 8) - fold * 60);
  const kx = x + 9.5 * u.x;
  const ky = y + 9.5 * u.y;
  const l = dirv(a + (front ? -knee : knee) - fold * (front ? 100 : -60));
  const hx = kx + 10.5 * l.x;
  const hy = ky + 10.5 * l.y;
  const svg =
    bone(pen, x, y, kx, ky, 5.6, color) +
    bone(pen, kx, ky, hx, hy, 3.3, color) +
    pen.rect(hx - 2.3, hy - 0.6, 4.8, 2.6, 0.8, { fill: C.hairDark });
  return { svg, footY: hy + 2 };
}

function drawHorse(pen: Pen, p: HorsePose, riderSvg: (x: number, y: number) => string): string {
  const s = Math.sin(p.phase) * p.moving;
  const cs = Math.cos(p.phase) * p.moving;
  const body = shade(C.horse, 0.25);
  const top = -34 + p.fold * 14;
  const fy = top + 8;
  const legs = [
    horseLeg(pen, 10, fy, 22 * s, 20 * Math.max(0, cs), p.fold, body, true),
    horseLeg(pen, -11, fy, -22 * s, 25 * Math.max(0, -cs), p.fold, body, false),
  ];
  const near = [
    horseLeg(pen, 11, fy, -22 * s, 20 * Math.max(0, -cs), p.fold, C.horse, true),
    horseLeg(pen, -10, fy, 22 * s, 25 * Math.max(0, cs), p.fold, C.horse, false),
  ];
  const ground =
    p.fold > 0 ? 0 : Math.max(...legs.map((l) => l.footY), ...near.map((l) => l.footY));
  const dy = -ground + p.bob;
  const hd = p.head;
  const parts = [
    ...legs.map((l) => l.svg),
    pen.path(`M-15 ${top + 3} Q-24 ${top + 6} -22 ${top + 16} Q-19 ${top + 10} -15 ${top + 8} Z`, {
      fill: C.horseDark,
    }),
    pen.path(
      `M-16 ${top + 6} Q-16 ${top - 1} -6 ${top} L8 ${top} Q16 ${top} 16 ${top + 7} Q16 ${top + 14} 8 ${top + 14} L-8 ${top + 14} Q-16 ${top + 14} -16 ${top + 6} Z`,
      { fill: C.horse },
    ),
    // caparaçon
    pen.path(
      `M-13 ${top + 2} L11 ${top + 2} L12 ${top + 15} L4 ${top + 12.4} L-4 ${top + 15} L-13 ${top + 12} Z`,
      { fill: C.clothBlue },
    ),
    pen.path(`M-13 ${top + 12} L-4 ${top + 15} L4 ${top + 12.4} L12 ${top + 15}`, {
      fill: "none",
      stroke: C.gold,
      line: 1.1,
    }),
    pen.circle(-1, top + 7.6, 2.2, { fill: C.gold }),
    // encolure et tête
    g(
      12,
      top + 4,
      hd,
      pen.path(`M-3 3 Q0 -9 6 -13 L10 -11 Q8 -4 6 6 Z`, { fill: C.horse }),
      pen.path(`M-2.4 0 Q0 -9 5 -13.6 L3.6 -9 L1 -4 Z`, { fill: C.horseDark }),
      pen.path(`M4.4 -14.6 Q8 -16 15.4 -9.6 Q16.6 -7.6 14.6 -6.6 Q10 -7 6.4 -8.6 Z`, {
        fill: C.horse,
      }),
      pen.path(`M5 -15 l-0.6 -3.4 l2.6 2.4 Z`, { fill: C.horse }),
      pen.circle(8.4, -12, 0.75, { fill: C.eye, cel: false, line: 0 }),
      pen.path(`M5.6 -10 L14 -7.6`, { fill: "none", stroke: C.leather, line: 0.9 }),
      pen.path(`M4 -15.6 Q7.6 -17.8 9.4 -12.6 L7.8 -11 Z`, { fill: C.steel }),
    ),
    riderSvg(-1, top - 0.6),
    ...near.map((l) => l.svg),
  ];
  return g(0, dy, -p.rear, parts.join(""));
}

function knight(size: number): SheetSpec {
  const m = size / 42;
  const defs = new Defs();
  const pen = new Pen(defs, m);
  const rk = 0.8;
  const rpen = new Pen(defs, m * rk);
  const couched = (o: Partial<Pose>): Pose => ({
    ...BASE_POSE,
    armF: 34,
    elbowF: 58,
    wpn: 93,
    armB: 40,
    elbowB: 50,
    lean: 6,
    ...o,
  });
  const R = (pose: Pose) => (x: number, y: number) => rider(rpen, KNIGHT, pose, x, y, rk);
  const base: HorsePose = { phase: 0, moving: 0, bob: 0, rear: 0, head: 0, fold: 0 };
  const walk = range(8).map((i) => {
    const ph = (i / 8) * Math.PI * 2;
    const bob = -1.2 * Math.abs(Math.sin(ph));
    return at(
      0,
      0,
      m,
      drawHorse(
        pen,
        { ...base, phase: ph, moving: 1, bob, head: Math.sin(ph) * 3 },
        R(couched({ bob: bob * 0.3, lean: 6 + Math.sin(ph) })),
      ),
    );
  });
  const idle = range(4).map((i) => {
    const b = Math.sin((i / 4) * Math.PI * 2);
    return at(
      0,
      0,
      m,
      drawHorse(
        pen,
        { ...base, bob: -0.3 * b, head: 2 + b * 2 },
        R(couched({ wpn: 120, armF: 20, elbowF: 70 })),
      ),
    );
  });
  const rears = [2, 6, 3, -2, -1, 0];
  const arms: [number, number][] = [
    [30, 70],
    [22, 90],
    [80, 8],
    [86, 2],
    [60, 30],
    [34, 58],
  ];
  const attack = range(6).map((i) => {
    const [a, e] = arms[i] ?? [34, 58];
    return at(
      0,
      0,
      m,
      drawHorse(
        pen,
        { ...base, rear: rears[i] ?? 0, head: -(rears[i] ?? 0) },
        R(couched({ armF: a, elbowF: e, wpn: 92, lean: i >= 2 && i <= 3 ? 14 : 4 })),
      ),
    );
  });
  const death = range(6).map((i) => {
    const t = i / 5;
    return at(
      0,
      0,
      m,
      drawHorse(pen, { ...base, fold: Math.min(1, t * 1.25), head: 30 * t, rear: -4 * t }, (x, y) =>
        rider(
          rpen,
          KNIGHT,
          couched({ armF: 120, armB: 100, wpn: 160, lean: -15 - 70 * t, head: -20 }),
          x - 14 * t,
          y + 10 * t,
          rk,
        ),
      ),
    );
  });
  return sheet(96 * m, 82 * m, defs, { walk, idle, attack, death });
}

// ------------------------------------------------------------------ canon

const GUNNER: Look = {
  skin: C.skin,
  beard: C.hairBrown,
  head: "morion",
  gear: C.ironLight,
  torso: "coat",
  top: C.coatRed,
  topAccent: C.linen,
  legs: C.linen,
  boots: C.black,
  belt: C.leather,
  weapon: "none",
};

function wheel(
  pen: Pen,
  x: number,
  y: number,
  r: number,
  spin: number,
  rim: string,
  hub: string,
  spokes = 8,
): string {
  const parts = [pen.circle(x, y, r, { fill: rim })];
  parts.push(
    pen.circle(x, y, r * 0.72, { fill: shade(rim, 0.45), line: pen.lw * 0.6, cel: false }),
  );
  for (let i = 0; i < spokes / 2; i++) {
    const a = rad(spin + (i * 360) / spokes);
    parts.push(
      pen.line(
        x - Math.cos(a) * r * 0.72,
        y - Math.sin(a) * r * 0.72,
        x + Math.cos(a) * r * 0.72,
        y + Math.sin(a) * r * 0.72,
        r * 0.16,
        rim,
      ),
    );
  }
  parts.push(pen.circle(x, y, r * 0.24, { fill: hub }));
  return parts.join("");
}

function smoke(pen: Pen, x: number, y: number, t: number, color = "#e9e4da"): string {
  if (t <= 0) return "";
  const puffs: [number, number, number][] = [
    [0, 0, 4],
    [4, -2, 3.4],
    [7, 1, 3],
    [2, -5, 3],
  ];
  return puffs
    .map(([dx, dy, r]) =>
      pen.circle(x + dx * (0.6 + t), y + dy * (0.6 + t), r * (0.5 + t * 0.8), {
        fill: color,
        opacity: Math.max(0, 1 - t * 0.7),
        line: pen.lw * 0.6,
      }),
    )
    .join("");
}

function drawCannon(
  pen: Pen,
  o: {
    spin: number;
    recoil: number;
    flash: number;
    puff: number;
    tilt: number;
    broken: number;
    dx?: number;
  },
): string {
  const rx = -o.recoil;
  const brokenWheel = o.broken > 0;
  const barrel = g(
    4 + rx,
    -15,
    -8 - o.tilt + o.broken * 22,
    pen.path(`M-12 -3.6 Q-15 -3.6 -15 0 Q-15 3.6 -12 3.6 L14 2.6 L14 -2.6 Z`, {
      fill: C.iron,
      angle: "h",
    }),
    pen.rect(13, -3.4, 3.4, 6.8, 1, { fill: C.ironLight }),
    pen.rect(-6, -4.2, 2, 8.4, 0.8, { fill: C.brass }),
    pen.rect(6, -3.6, 1.8, 7.2, 0.8, { fill: C.brass }),
    o.flash > 0
      ? pen.circle(22, 0, 6 * o.flash, { fill: "#ffd76a", opacity: 0.5, line: 0, cel: false }) +
          pen.poly(
            [
              [16, -3],
              [26 * o.flash + 4, -1.4],
              [30 * o.flash, 0],
              [26 * o.flash + 4, 1.4],
              [16, 3],
            ],
            { fill: "#ffe9a0", stroke: "#ff9a2e", line: 0.6, cel: false },
          )
      : "",
  );
  const carriage = pen.path(`M${-22 + rx} -6 L${8 + rx} -15 L${10 + rx} -10 L${-20 + rx} -2 Z`, {
    fill: C.wood,
  });
  const w = brokenWheel
    ? g(
        lerp(0, 9, o.broken),
        lerp(0, 4, o.broken),
        o.broken * 70,
        wheel(pen, rx, -8.5, 8.5, o.spin, C.woodLight, C.iron),
      )
    : wheel(pen, rx, -8.5, 8.5, o.spin, C.woodLight, C.iron);
  return carriage + barrel + w + smoke(pen, 24 + rx, -18, o.puff);
}

function cannon(size: number): SheetSpec {
  const m = size / 48;
  const defs = new Defs();
  const pen = new Pen(defs, m);
  const gk = 0.78;
  const gpen = new Pen(defs, m * gk);
  const gx = -27;
  const push = (o: Partial<Pose>): Pose => ({
    ...BASE_POSE,
    armF: 72,
    elbowF: 18,
    armB: 66,
    elbowB: 22,
    lean: 14,
    wpn: 90,
    ...o,
  });
  const gw = humanWalk("gun");
  const walk = range(8).map((i) => {
    const pose = gw[i] ?? BASE_POSE;
    return at(
      0,
      0,
      m,
      at(
        gx,
        0,
        gk,
        drawHumanoid(
          gpen,
          GUNNER,
          push({
            thighF: pose.thighF,
            kneeF: pose.kneeF,
            thighB: pose.thighB,
            kneeB: pose.kneeB,
            bob: pose.bob,
          }),
        ),
      ) + drawCannon(pen, { spin: i * 12, recoil: 0, flash: 0, puff: 0, tilt: 0, broken: 0 }),
    );
  });
  const idle = range(4).map((i) => {
    const b = Math.sin((i / 4) * Math.PI * 2);
    return at(
      0,
      0,
      m,
      at(
        gx,
        0,
        gk,
        drawHumanoid(gpen, GUNNER, {
          ...BASE_POSE,
          armF: 10,
          elbowF: 30,
          lean: 2 + b,
          bob: -0.3 - 0.3 * b,
        }),
      ) + drawCannon(pen, { spin: 0, recoil: 0, flash: 0, puff: 0, tilt: 0, broken: 0 }),
    );
  });
  const rec = [0, 3.2, 2.4, 1.4, 0.6, 0];
  const fl = [0, 1, 0.5, 0, 0, 0];
  const pf = [0, 0.15, 0.45, 0.75, 1, 1.25];
  const attack = range(6).map((i) =>
    at(
      0,
      0,
      m,
      at(
        gx,
        0,
        gk,
        drawHumanoid(gpen, GUNNER, {
          ...BASE_POSE,
          armF: i === 0 ? 70 : 150,
          elbowF: i === 0 ? 20 : 60,
          armB: 140,
          elbowB: 70,
          lean: i === 0 ? 10 : -6,
          head: i === 0 ? 0 : -8,
        }),
      ) +
        drawCannon(pen, {
          spin: -(rec[i] ?? 0) * 10,
          recoil: rec[i] ?? 0,
          flash: fl[i] ?? 0,
          puff: pf[i] ?? 0,
          tilt: (rec[i] ?? 0) * 1.2,
          broken: 0,
        }),
    ),
  );
  const dDeath = humanDeathPoses();
  const death = range(6).map((i) => {
    const t = i / 5;
    return at(
      0,
      0,
      m,
      at(gx, 0, gk, drawHumanoid(gpen, GUNNER, dDeath[i] ?? BASE_POSE)) +
        drawCannon(pen, {
          spin: 0,
          recoil: 0,
          flash: 0,
          puff: i < 4 ? 0.3 + t : 0,
          tilt: 0,
          broken: Math.min(1, t * 1.4),
        }),
    );
  });
  return sheet(100 * m, 52 * m, defs, { walk, idle, attack, death });
}

// ------------------------------------------------------------------ char

function drawTank(
  pen: Pen,
  o: {
    spin: number;
    recoil: number;
    flash: number;
    tread: number;
    turret: number;
    burnt: number;
    pop: number;
    bob: number;
    puff: number;
  },
): string {
  const col = (c: string) => (o.burnt > 0 ? mixColor(c, "#2b2420", o.burnt * 0.75) : c);
  const green = col(C.tankGreen);
  const dark = col(C.oliveDark);
  const parts: string[] = [];
  // chenilles
  parts.push(pen.rect(-27, -12, 54, 12, 6, { fill: col(C.black) }));
  for (let i = 0; i < 13; i++) {
    const x = -25 + ((i * 4.2 + o.tread) % 54.6);
    if (x < 25) parts.push(pen.line(x, -11.4, x + 1.2, -11.4, 1.1, col(C.gunmetal)));
  }
  for (let i = 0; i < 5; i++)
    parts.push(wheel(pen, -19 + i * 9.5, -5.6, 4.1, o.spin, col(C.gunmetal), dark, 6));
  parts.push(
    wheel(pen, -24, -7.4, 3, o.spin, col(C.gunmetal), dark, 6),
    wheel(pen, 24, -7.4, 3, o.spin, col(C.gunmetal), dark, 6),
  );
  // caisse
  parts.push(pen.path(`M-29 -12 L-26 -21 L22 -21 L30 -14 L28 -12 Z`, { fill: green }));
  parts.push(pen.path(`M-25 -15 L26 -15`, { fill: "none", stroke: dark, line: 0.9 }));
  parts.push(pen.rect(-24, -20, 8, 3.6, 1, { fill: dark }));
  // tourelle
  const tur = g(
    -2,
    -21 - o.pop * 14,
    -o.turret - o.pop * 35,
    pen.rect(10 - o.recoil, -6.6, 24, 3, 1, { fill: col(C.gunmetal), angle: "h" }),
    pen.rect(31 - o.recoil, -7.4, 4, 4.6, 1, { fill: dark }),
    pen.path(`M-12 0 L-10 -9 Q-2 -12.4 8 -10 L13 -4 L12 0 Z`, { fill: green }),
    pen.rect(-6, -12.6, 7, 2.6, 1.2, { fill: dark }),
    pen.line(-9, -9, -12, -24, 0.5, col(C.black)),
    pen.circle(2, -5, 1.6, { fill: dark, line: pen.lw * 0.6 }),
    pen.path(`M-3 -6 l3 -1.4 l3 1.4 l-3 1.4 Z`, { fill: col(C.white), line: 0, opacity: 0.85 }),
    o.flash > 0
      ? pen.circle(40 - o.recoil, -5, 7 * o.flash, {
          fill: "#ffd76a",
          opacity: 0.5,
          line: 0,
          cel: false,
        }) +
          pen.poly(
            [
              [35, -8],
              [44, -9 - 3 * o.flash],
              [48 + 6 * o.flash, -5],
              [44, -1 + 3 * o.flash],
              [35, -2],
            ],
            { fill: "#ffe9a0", stroke: "#ff9a2e", line: 0.6, cel: false },
          )
      : "",
  );
  parts.push(tur);
  parts.push(smoke(pen, -4, -30, o.puff, o.burnt > 0 ? "#5a524c" : "#e9e4da"));
  return g(0, o.bob, 0, parts.join(""));
}

function tank(size: number): SheetSpec {
  const m = size / 56;
  const defs = new Defs();
  const pen = new Pen(defs, m);
  const base = {
    spin: 0,
    recoil: 0,
    flash: 0,
    tread: 0,
    turret: 0,
    burnt: 0,
    pop: 0,
    bob: 0,
    puff: 0,
  };
  const walk = range(8).map((i) =>
    at(
      0,
      0,
      m,
      drawTank(pen, { ...base, spin: i * 22, tread: i * 0.55 * 4.2 * 0.5, bob: i % 2 ? -0.4 : 0 }),
    ),
  );
  const idle = range(4).map((i) => at(0, 0, m, drawTank(pen, { ...base, bob: i % 2 ? -0.25 : 0 })));
  const rec = [0, 5, 3.4, 1.8, 0.6, 0];
  const attack = range(6).map((i) =>
    at(
      0,
      0,
      m,
      drawTank(pen, {
        ...base,
        recoil: rec[i] ?? 0,
        flash: i === 1 ? 1 : i === 2 ? 0.45 : 0,
        turret: i === 1 || i === 2 ? -2 : 0,
        puff: i >= 2 ? (i - 1) * 0.3 : 0,
      }),
    ),
  );
  const pops = [0, 0.6, 1, 0.85, 0.35, 0.2];
  const death = range(6).map((i) =>
    at(
      0,
      0,
      m,
      drawTank(pen, {
        ...base,
        flash: 0,
        burnt: Math.min(1, i * 0.3),
        pop: pops[i] ?? 0,
        puff: 0.3 + i * 0.25,
      }) +
        (i === 1
          ? pen.circle(0, -24, 16, { fill: "#ffb347", opacity: 0.55, line: 0, cel: false }) +
            pen.circle(0, -24, 9, { fill: "#fff1b8", opacity: 0.9, line: 0, cel: false })
          : ""),
    ),
  );
  return sheet(104 * m, 70 * m, defs, { walk, idle, attack, death });
}

// ------------------------------------------------------------------ mécha

function mechLeg(
  pen: Pen,
  hx: number,
  hy: number,
  a: number,
  lift: number,
  fold: number,
  color: string,
) {
  const t = dirv(a + 30 * fold);
  const kx = hx + 15 * t.x;
  const ky = hy + 15 * t.y;
  const s = dirv(a - 78 - 25 * lift - 50 * fold);
  const ax = kx + 15 * s.x;
  const ay = ky + 15 * s.y;
  const svg =
    bone(pen, hx, hy, kx, ky, 7, color) +
    pen.circle(kx, ky, 3.6, { fill: C.armorMid }) +
    bone(pen, kx, ky, ax, ay, 5, color) +
    pen.path(
      `M${ax - 5} ${ay + 3} L${ax - 3} ${ay - 1.5} L${ax + 4} ${ay - 1.5} L${ax + 7} ${ay + 3} Z`,
      { fill: C.armorMid },
    );
  return { svg, footY: ay + 3 };
}

function drawMech(
  pen: Pen,
  o: {
    phase: number;
    moving: number;
    bob: number;
    recoil: number;
    flash: number;
    aim: number;
    fold: number;
    sparks: number;
  },
): string {
  const s = Math.sin(o.phase) * o.moving;
  const cs = Math.cos(o.phase) * o.moving;
  const hy = -30 + o.fold * 18;
  const near = mechLeg(pen, -2, hy, 34 + 22 * s - 20 * o.fold, Math.max(0, cs), o.fold, C.armor);
  const far = mechLeg(
    pen,
    -4,
    hy,
    34 - 22 * s - 26 * o.fold,
    Math.max(0, -cs),
    o.fold,
    shade(C.armor, 0.25),
  );
  const ground = o.fold > 0 ? 0 : Math.max(near.footY, far.footY);
  const dy = -ground + o.bob;
  const glow = C.glow;
  const gun = g(
    12 - o.recoil,
    hy - 8,
    -o.aim,
    pen.rect(-2, -3.4, 22, 6.8, 2, { fill: C.armorMid, angle: "h" }),
    pen.rect(18, -2.4, 6, 4.8, 1, { fill: C.armorDark }),
    pen.rect(2, -1, 12, 2, 1, { fill: glow, cel: false, line: pen.lw * 0.6 }),
    o.flash > 0
      ? pen.circle(28, 0, 8 * o.flash, { fill: glow, opacity: 0.4, line: 0, cel: false }) +
          pen.circle(28, 0, 3.6 * o.flash, { fill: "#f2ffff", stroke: glow, line: 0.7, cel: false })
      : "",
  );
  const hull = [
    pen.path(
      `M-16 ${hy - 2} L-12 ${hy - 20} L10 ${hy - 20} L16 ${hy - 10} L12 ${hy + 2} L-12 ${hy + 2} Z`,
      { fill: C.armor },
    ),
    pen.path(`M2 ${hy - 18} L10 ${hy - 18} L14 ${hy - 10} L4 ${hy - 10} Z`, {
      fill: C.visor,
      cel: false,
    }),
    pen.path(`M5 ${hy - 16} L9 ${hy - 16}`, {
      fill: "none",
      stroke: "#ffffff",
      line: 0.8,
      opacity: 0.8,
    }),
    pen.rect(-12, hy - 14, 9, 8, 1.4, { fill: C.armorMid }),
    pen.circle(-7.5, hy - 10, 1.4, { fill: C.glowHot, cel: false, line: pen.lw * 0.6 }),
    pen.rect(-18, hy - 18, 5, 12, 1.4, { fill: C.armorDark }),
    pen.line(-15, hy - 18, -15, hy - 26, 0.6, C.armorDark),
    pen.circle(-15, hy - 26.6, 1, { fill: C.glowHot, cel: false, line: 0 }),
  ];
  const sparks =
    o.sparks > 0
      ? [0, 1, 2, 3, 4]
          .map((i) =>
            pen.line(
              -4 + i * 3,
              hy - 8,
              -4 + i * 3 + Math.sin(i * 2.3) * 6 * o.sparks,
              hy - 8 - 7 * o.sparks,
              0.6,
              i % 2 ? "#ffe9a0" : glow,
            ),
          )
          .join("") + smoke(pen, -2, hy - 22, o.sparks, "#5a524c")
      : "";
  return g(0, dy, o.fold * 8, far.svg + hull.join("") + gun + near.svg + sparks);
}

function mech(size: number): SheetSpec {
  const m = size / 60;
  const defs = new Defs();
  const pen = new Pen(defs, m);
  const base = { phase: 0, moving: 0, bob: 0, recoil: 0, flash: 0, aim: 0, fold: 0, sparks: 0 };
  const walk = range(8).map((i) => {
    const ph = (i / 8) * Math.PI * 2;
    return at(
      0,
      0,
      m,
      drawMech(pen, {
        ...base,
        phase: ph,
        moving: 1,
        bob: -1.2 * Math.abs(Math.cos(ph)),
        aim: Math.sin(ph) * 2,
      }),
    );
  });
  const idle = range(4).map((i) =>
    at(0, 0, m, drawMech(pen, { ...base, bob: -0.4 * Math.sin((i / 4) * Math.PI * 2) })),
  );
  const rec = [0, 3, 2, 1, 0.4, 0];
  const attack = range(6).map((i) =>
    at(
      0,
      0,
      m,
      drawMech(pen, {
        ...base,
        recoil: rec[i] ?? 0,
        flash: i === 1 ? 1 : i === 2 ? 0.5 : 0,
        aim: i > 0 && i < 4 ? -3 : 0,
      }),
    ),
  );
  const death = range(6).map((i) =>
    at(
      0,
      0,
      m,
      drawMech(pen, {
        ...base,
        fold: Math.min(1, (i / 5) * 1.3),
        sparks: i === 0 ? 0 : 0.4 + i * 0.15,
      }),
    ),
  );
  return sheet(100 * m, 86 * m, defs, { walk, idle, attack, death });
}

/** Poses de chute réutilisées pour les servants (même chute que les humanoïdes). */
function humanDeathPoses(): Pose[] {
  const rots = [-6, -22, -46, -70, -88, -90];
  return rots.map((rot, i) => {
    const s = Math.sin((-rot * Math.PI) / 180);
    const t = i / 5;
    return {
      ...BASE_POSE,
      rot,
      x: 13 * s,
      bob: -4.4 * s,
      seated: true,
      armF: 90 + 40 * t,
      armB: 80 + 30 * t,
      lean: -10,
      head: -12,
      thighF: 20,
      kneeF: 20,
      thighB: 4,
      kneeB: 18,
    };
  });
}

export const MOUNTED: Record<string, (size: number) => SheetSpec> = {
  dinoRider,
  knight,
  cannon,
  tank,
  mech,
};
