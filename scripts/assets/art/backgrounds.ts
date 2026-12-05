/**
 * Décors (un par âge), largeur du terrain × 720 unités : ciel, plans de silhouettes à contraste décroissant
 * (perspective atmosphérique), sol à partir de y = 590. Les plans lointains n'ont pas de contour,
 * le premier plan reprend le contour des personnages pour rester dans la même direction artistique.
 */
import { AGES, BALANCE } from "@aow/shared";
import { C } from "./palette";
import { Defs, light, mixColor, Pen, shade } from "./svg";

export const BG = { w: BALANCE.fieldWidth, h: 720, ground: 590 };

interface Theme {
  skyTop: string;
  skyLow: string;
  sun: string;
  far: string;
  mid: string;
  near: string;
  ground: string;
  groundTop: string;
  props: (p: Pen, r: () => number) => string;
  /** Ciel : oiseaux, ptérosaures, drones… (au-dessus des nuages lointains). */
  sky?: (p: Pen, r: () => number) => string;
  /** Premier plan derrière le sol (buissons, clôtures, ruines) : avec contour. */
  fore?: (p: Pen, r: () => number) => string;
  /** Détails posés sur le sol, sous les unités (os, cratères, rails lumineux). */
  floor?: (p: Pen, r: () => number) => string;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ligne de crête déterministe (somme de sinus) fermée jusqu'au sol. */
function ridge(base: number, amp: number, freq: number, seed: number, jag = 0): string {
  const pts: string[] = [`M0 ${BG.ground}`];
  for (let x = 0; x <= BG.w; x += 16) {
    const y =
      base -
      amp *
        (0.55 + 0.3 * Math.sin(x * freq + seed) + 0.15 * Math.sin(x * freq * 2.7 + seed * 1.7)) -
      jag * Math.abs(Math.sin(x * freq * 6.1 + seed));
    pts.push(`L${x} ${y.toFixed(1)}`);
  }
  pts.push(`L${BG.w} ${BG.ground} Z`);
  return pts.join(" ");
}

const flat = (fill: string, opacity?: number) => ({ fill, cel: false, line: 0, opacity });

function tree(p: Pen, x: number, y: number, s: number, leaf: string, trunk: string): string {
  return (
    p.rect(x - 2 * s, y - 14 * s, 4 * s, 14 * s, s, { fill: trunk }) +
    p.circle(x, y - 22 * s, 10 * s, { fill: leaf }) +
    p.circle(x - 7 * s, y - 16 * s, 7 * s, { fill: leaf }) +
    p.circle(x + 7 * s, y - 17 * s, 7.5 * s, { fill: leaf })
  );
}

function palm(p: Pen, x: number, y: number, s: number, leaf: string, trunk: string): string {
  const fronds = [-150, -110, -70, -30, 10]
    .map((a) => {
      const r = (a * Math.PI) / 180;
      const ex = x + 4 * s + Math.cos(r) * 22 * s;
      const ey = y - 46 * s + Math.sin(r) * 12 * s + 8 * s;
      return p.path(
        `M${x + 4 * s} ${y - 46 * s} Q${(x + ex) / 2} ${y - 56 * s} ${ex} ${ey} Q${(x + ex) / 2} ${y - 48 * s} ${x + 4 * s} ${y - 46 * s} Z`,
        { fill: leaf },
      );
    })
    .join("");
  return (
    p.path(
      `M${x - 2 * s} ${y} Q${x - 4 * s} ${y - 24 * s} ${x + 2 * s} ${y - 46 * s} L${x + 6 * s} ${y - 46 * s} Q${x + 2 * s} ${y - 24 * s} ${x + 3 * s} ${y} Z`,
      { fill: trunk },
    ) + fronds
  );
}

function cloud(p: Pen, x: number, y: number, s: number, color: string): string {
  return (
    p.ellipse(x + 6 * s, y + 5 * s, 58 * s, 11 * s, flat(shade(color, 0.22), 0.6)) +
    p.ellipse(x, y, 60 * s, 14 * s, flat(color, 0.85)) +
    p.circle(x - 20 * s, y - 10 * s, 18 * s, flat(color, 0.85)) +
    p.circle(x + 14 * s, y - 14 * s, 22 * s, flat(color, 0.85))
  );
}

/** Silhouette d'oiseau en « m » (vol plané). */
function bird(p: Pen, x: number, y: number, s: number, color: string): string {
  return p.path(
    `M${x - 8 * s} ${y} Q${x - 4 * s} ${y - 5 * s} ${x} ${y} Q${x + 4 * s} ${y - 5 * s} ${x + 8 * s} ${y}`,
    { fill: "none", stroke: color, line: 1.6 * s, cel: false },
  );
}

/** Buisson cel-shadé en trois boules. */
function bush(p: Pen, x: number, y: number, s: number, color: string): string {
  return (
    p.circle(x - 8 * s, y - 6 * s, 8 * s, { fill: color }) +
    p.circle(x + 8 * s, y - 6 * s, 7 * s, { fill: color }) +
    p.circle(x, y - 10 * s, 10 * s, { fill: color })
  );
}

/** Rocher arrondi avec reflet. */
function rock(p: Pen, x: number, y: number, s: number, color: string): string {
  return (
    p.path(
      `M${x - 12 * s} ${y} Q${x - 13 * s} ${y - 10 * s} ${x - 4 * s} ${y - 13 * s} Q${x + 8 * s} ${y - 15 * s} ${x + 12 * s} ${y - 4 * s} L${x + 13 * s} ${y} Z`,
      { fill: color },
    ) +
    p.path(`M${x - 6 * s} ${y - 9 * s} Q${x} ${y - 12 * s} ${x + 5 * s} ${y - 10 * s}`, {
      fill: "none",
      stroke: light(color, 0.45),
      line: 1.2,
      cel: false,
    })
  );
}

/** Rayons de lumière obliques partant du soleil. */
function rays(p: Pen, cx: number, cy: number, color: string): string {
  return [-0.5, -0.15, 0.25, 0.6]
    .map((a) => {
      const r = 900;
      const x1 = cx + Math.cos(Math.PI / 2 + a) * r;
      const x2 = cx + Math.cos(Math.PI / 2 + a + 0.08) * r;
      const y = cy + r;
      return p.path(`M${cx} ${cy} L${x1} ${y} L${x2} ${y} Z`, flat(color, 0.07));
    })
    .join("");
}

const THEMES: Record<string, Theme> = {
  prehistory: {
    skyTop: "#f08a4b",
    skyLow: "#ffd59a",
    sun: "#fff1c2",
    far: "#c98a6a",
    mid: "#8f6a52",
    near: "#5f6e3a",
    ground: "#6b4f34",
    groundTop: "#7f9a42",
    sky: (p, r) => {
      // ptérosaures
      const out: string[] = [];
      for (let i = 0; i < 4; i++) {
        const x = 200 + r() * (BG.w - 400);
        const y = 90 + r() * 120;
        const s = 0.8 + r() * 0.6;
        out.push(
          p.path(
            `M${x - 18 * s} ${y + 2 * s} L${x - 4 * s} ${y - 6 * s} L${x} ${y} L${x + 4 * s} ${y - 6 * s} L${x + 18 * s} ${y + 2 * s} L${x + 2 * s} ${y + 3 * s} L${x + 9 * s} ${y + 1 * s} L${x} ${y + 4 * s} Z`,
            flat("#5a3a32", 0.75),
          ),
        );
      }
      return out.join("");
    },
    fore: (p, r) => {
      const out: string[] = [];
      for (let i = 0; i < 18; i++) {
        const x = r() * BG.w;
        const s = 0.8 + r() * 0.7;
        // fougères
        out.push(
          ...[-50, -25, 0, 25, 50].map((a) => {
            const rad = ((a - 90) * Math.PI) / 180;
            const ex = x + Math.cos(rad) * 24 * s;
            const ey = 590 + Math.sin(rad) * 24 * s;
            return p.path(
              `M${x} 590 Q${(x + ex) / 2 - 4} ${(590 + ey) / 2} ${ex} ${ey} Q${(x + ex) / 2 + 4} ${(590 + ey) / 2} ${x} 590 Z`,
              { fill: i % 2 ? "#5c8a36" : "#4a7a2e", line: 0.8 },
            );
          }),
        );
      }
      for (let i = 0; i < 6; i++) out.push(rock(p, r() * BG.w, 592, 1 + r() * 0.8, "#8a7e70"));
      return out.join("");
    },
    floor: (p, r) => {
      const out: string[] = [];
      // os et squelette de grand saurien à moitié enterrés
      const sx = BG.w * 0.5 + (r() - 0.5) * 300;
      for (let k = 0; k < 6; k++)
        out.push(
          p.path(`M${sx + k * 12} 640 Q${sx + k * 12 + 8} 618 ${sx + k * 12 + 2} 604`, {
            fill: "none",
            stroke: "#e8dcc0",
            line: 3,
            cel: false,
          }),
        );
      out.push(
        p.path(`M${sx - 10} 640 L${sx + 80} 638`, {
          fill: "none",
          stroke: "#e8dcc0",
          line: 3.4,
          cel: false,
        }),
      );
      for (let i = 0; i < 8; i++) {
        const x = r() * BG.w;
        const y = 620 + r() * 80;
        out.push(p.rect(x, y, 14, 3, 1.5, flat("#d8ccb0", 0.8)));
      }
      // fissures de lave
      for (let i = 0; i < 5; i++) {
        const x = r() * BG.w;
        const y = 640 + r() * 60;
        out.push(
          p.path(`M${x} ${y} l14 4 l10 -6 l16 5 l12 -3`, {
            fill: "none",
            stroke: "#ff8a3a",
            line: 1.6,
            cel: false,
            opacity: 0.55,
          }),
        );
      }
      return out.join("");
    },
    props: (p, r) => {
      const out: string[] = [];
      // volcans fumants au loin
      for (const [x, h] of [
        [380, 260],
        [1300, 300],
      ] as const) {
        out.push(
          p.path(
            `M${x - 260} 470 L${x - 40} ${470 - h} L${x + 40} ${470 - h} L${x + 260} 470 Z`,
            flat(mixColor("#c98a6a", "#6a3e30", 0.35)),
          ),
        );
        out.push(
          p.path(
            `M${x - 40} ${470 - h} L${x} ${490 - h} L${x + 40} ${470 - h} Z`,
            flat("#ff7a3a", 0.8),
          ),
        );
        for (let i = 0; i < 4; i++)
          out.push(p.circle(x + i * 26 - 10, 440 - h - i * 34, 26 + i * 8, flat("#7a5a52", 0.35)));
      }
      for (let i = 0; i < 16; i++) {
        const x = r() * BG.w;
        out.push(palm(p, x, 560 + r() * 20, 0.9 + r() * 0.6, "#4f7a33", C.wood));
      }
      return out.join("");
    },
  },
  medieval: {
    skyTop: "#5a9ad8",
    skyLow: "#cfe8f4",
    sun: "#fffbe6",
    far: "#9cb8c8",
    mid: "#6e9a62",
    near: "#4f7f45",
    ground: "#6a5236",
    groundTop: "#6fa24a",
    sky: (p, r) => {
      const out: string[] = [];
      for (let i = 0; i < 9; i++)
        out.push(bird(p, 150 + r() * (BG.w - 300), 80 + r() * 150, 0.7 + r() * 0.6, "#3a4a5a"));
      return out.join("");
    },
    fore: (p, r) => {
      const out: string[] = [];
      // champs de blé en bandes
      for (let i = 0; i < 4; i++) {
        const x = r() * (BG.w - 200);
        out.push(
          p.path(
            `M${x} 590 L${x + 30} 572 L${x + 210} 572 L${x + 240} 590 Z`,
            flat("#d8b85a", 0.85),
          ),
        );
        for (let k = 0; k < 8; k++)
          out.push(p.line(x + 40 + k * 22, 574, x + 34 + k * 24, 588, 1, "#b8963e"));
      }
      // clôture en bois
      for (let x = 20; x < BG.w; x += 26) {
        if (r() < 0.3) continue;
        out.push(p.rect(x, 572, 4, 18, 1, { fill: C.woodLight, line: 0.7 }));
      }
      for (let i = 0; i < 10; i++) out.push(bush(p, r() * BG.w, 592, 0.8 + r() * 0.6, "#4f8a3e"));
      return out.join("");
    },
    floor: (p, r) => {
      const out: string[] = [];
      // chemin pavé
      for (let i = 0; i < 70; i++) {
        const x = r() * BG.w;
        out.push(p.ellipse(x, 600 + r() * 8, 6 + r() * 4, 2.6, flat("#8a7a62", 0.7)));
      }
      for (let i = 0; i < 12; i++)
        out.push(rock(p, r() * BG.w, 650 + r() * 60, 0.6 + r() * 0.5, "#8c8478"));
      return out.join("");
    },
    props: (p, r) => {
      const out: string[] = [];
      // château lointain
      const cx = 1020;
      out.push(p.rect(cx - 60, 380, 120, 90, 0, flat("#8ea5b2")));
      for (const dx of [-70, 60])
        out.push(
          p.rect(cx + dx, 340, 26, 130, 0, flat("#8ea5b2")),
          p.path(
            `M${cx + dx - 4} 340 L${cx + dx + 13} 306 L${cx + dx + 30} 340 Z`,
            flat("#7a8ea0"),
          ),
        );
      for (let i = 0; i < 6; i++)
        out.push(p.rect(cx - 58 + i * 21, 368, 12, 14, 0, flat("#8ea5b2")));
      for (let i = 0; i < 26; i++)
        out.push(
          tree(p, r() * BG.w, 565 + r() * 20, 1 + r() * 0.8, i % 3 ? "#4f8a3e" : "#3f7a36", C.wood),
        );
      return out.join("");
    },
  },
  renaissance: {
    skyTop: "#e7a35a",
    skyLow: "#fbe2b0",
    sun: "#fff5d6",
    far: "#c9a98a",
    mid: "#9a9a5a",
    near: "#7a8a44",
    ground: "#76583a",
    groundTop: "#9aa24a",
    sky: (p, r) => {
      const out: string[] = [];
      // montgolfière
      const x = BG.w * 0.7;
      out.push(
        p.circle(x, 150, 26, { fill: "#c9553e" }),
        p.path(`M${x - 26} 152 Q${x} 196 ${x + 26} 152`, { fill: "#e8c060", line: 0.8 }),
        p.line(x - 8, 180, x - 5, 194, 0.8, "#4a3a2a"),
        p.line(x + 8, 180, x + 5, 194, 0.8, "#4a3a2a"),
        p.rect(x - 6, 194, 12, 8, 1.5, { fill: C.wood }),
      );
      for (let i = 0; i < 6; i++)
        out.push(bird(p, 100 + r() * (BG.w - 200), 90 + r() * 140, 0.7 + r() * 0.5, "#6a4a3a"));
      return out.join("");
    },
    fore: (p, r) => {
      const out: string[] = [];
      // rangs de vigne
      for (let i = 0; i < 3; i++) {
        const x0 = r() * (BG.w - 260);
        for (let k = 0; k < 12; k++) {
          const x = x0 + k * 20;
          out.push(
            p.line(x, 590, x, 572, 1.4, C.wood),
            p.circle(x, 574, 5.4, { fill: "#6f8a3a", line: 0.7 }),
          );
        }
        out.push(p.line(x0, 576, x0 + 220, 576, 0.8, C.wood));
      }
      // fontaine / statue au loin sur la droite
      const fx = BG.w * 0.22;
      out.push(
        p.rect(fx - 18, 576, 36, 14, 2, { fill: "#cbbd9e" }),
        p.rect(fx - 4, 548, 8, 28, 2, { fill: "#cbbd9e" }),
        p.circle(fx, 544, 6, { fill: "#cbbd9e" }),
      );
      for (let i = 0; i < 8; i++) out.push(bush(p, r() * BG.w, 592, 0.7 + r() * 0.5, "#6f8a3a"));
      return out.join("");
    },
    floor: (p, r) => {
      const out: string[] = [];
      // ornières de chariots et boulets perdus
      out.push(
        p.path(`M0 606 L${BG.w} 606 M0 614 L${BG.w} 614`, {
          fill: "none",
          stroke: "#5e4630",
          line: 1.4,
          cel: false,
          opacity: 0.6,
        }),
      );
      for (let i = 0; i < 6; i++)
        out.push(p.circle(r() * BG.w, 640 + r() * 60, 3.4, { fill: C.iron }));
      for (let i = 0; i < 8; i++)
        out.push(rock(p, r() * BG.w, 650 + r() * 60, 0.6 + r() * 0.4, "#9a8a70"));
      return out.join("");
    },
    props: (p, r) => {
      const out: string[] = [];
      for (const x of [300, 860, 1480]) {
        const y = 470;
        out.push(
          p.path(
            `M${x - 14} ${y} L${x - 9} ${y - 70} L${x + 9} ${y - 70} L${x + 14} ${y} Z`,
            flat("#b08a6a"),
          ),
        );
        out.push(
          p.path(`M${x - 11} ${y - 70} L${x} ${y - 84} L${x + 11} ${y - 70} Z`, flat("#8a5a4a")),
        );
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + 0.4;
          out.push(
            p.path(
              `M${x} ${y - 66} L${x + Math.cos(a) * 46} ${y - 66 + Math.sin(a) * 46} L${x + Math.cos(a + 0.18) * 46} ${y - 66 + Math.sin(a + 0.18) * 46} Z`,
              flat("#e9d8b8"),
            ),
          );
        }
      }
      for (let i = 0; i < 9; i++) {
        const x = 150 + r() * (BG.w - 300);
        out.push(
          p.rect(x, 528, 34, 30, 2, { fill: "#d9c39a" }),
          p.path(`M${x - 4} 530 L${x + 17} 510 L${x + 38} 530 Z`, { fill: "#b5523e" }),
          p.rect(x + 12, 542, 10, 16, 1, { fill: C.wood }),
        );
      }
      for (let i = 0; i < 14; i++)
        out.push(tree(p, r() * BG.w, 570 + r() * 15, 0.9 + r() * 0.6, "#6f8a3a", C.wood));
      return out.join("");
    },
  },
  modern: {
    skyTop: "#6e7c8a",
    skyLow: "#c9c4b4",
    sun: "#f4ecd4",
    far: "#8e939a",
    mid: "#6a6e72",
    near: "#5a5e4a",
    ground: "#5a5048",
    groundTop: "#7a7a52",
    sky: (p, r) => {
      const out: string[] = [];
      // hélicoptère lointain
      const x = BG.w * 0.62;
      const y = 120;
      out.push(
        p.ellipse(x, y, 18, 7, flat("#3a4048", 0.8)),
        p.rect(x + 12, y - 2, 24, 3, 1, flat("#3a4048", 0.8)),
        p.line(x - 22, y - 10, x + 22, y - 10, 1.6, "#3a4048"),
        p.line(x, y - 7, x, y - 10, 1.6, "#3a4048"),
      );
      for (let i = 0; i < 5; i++) out.push(bird(p, r() * BG.w, 80 + r() * 100, 0.6, "#3a3a3a"));
      return out.join("");
    },
    fore: (p, r) => {
      const out: string[] = [];
      // poteaux électriques et câbles
      let prev: [number, number] | null = null;
      for (let x = 60; x < BG.w; x += 260) {
        out.push(
          p.rect(x - 2, 520, 4, 70, 1, { fill: "#4a3a2e", line: 0.7 }),
          p.rect(x - 12, 526, 24, 3, 1, { fill: "#4a3a2e", line: 0.6 }),
        );
        if (prev)
          out.push(
            p.path(`M${prev[0]} 527 Q${(prev[0] + x) / 2} 545 ${x} 527`, {
              fill: "none",
              stroke: "#2c2f35",
              line: 0.8,
              cel: false,
            }),
          );
        prev = [x, 527];
      }
      // barbelés
      for (let x = 0; x < BG.w; x += 90) {
        if (r() < 0.35) continue;
        out.push(
          p.line(x, 590, x + 4, 572, 1.6, C.gunmetal),
          p.line(x + 60, 590, x + 56, 572, 1.6, C.gunmetal),
          p.path(`M${x} 578 Q${x + 15} 572 ${x + 30} 578 Q${x + 45} 584 ${x + 60} 578`, {
            fill: "none",
            stroke: "#3a3e44",
            line: 1,
            cel: false,
          }),
        );
      }
      for (let i = 0; i < 7; i++) out.push(rock(p, r() * BG.w, 592, 0.9 + r() * 0.7, "#7a7468"));
      return out.join("");
    },
    floor: (p, r) => {
      const out: string[] = [];
      // cratères d'obus
      for (let i = 0; i < 6; i++) {
        const x = r() * BG.w;
        const y = 630 + r() * 70;
        const s = 0.8 + r() * 0.8;
        out.push(
          p.ellipse(x, y, 26 * s, 6 * s, flat("#3e3630", 0.8)),
          p.path(`M${x - 26 * s} ${y} Q${x} ${y - 9 * s} ${x + 26 * s} ${y}`, {
            fill: "none",
            stroke: "#7a6e60",
            line: 1.4,
            cel: false,
          }),
        );
      }
      // douilles et débris
      for (let i = 0; i < 20; i++)
        out.push(p.rect(r() * BG.w, 610 + r() * 100, 4, 1.6, 0.6, flat("#c9a03e", 0.7)));
      return out.join("");
    },
    props: (p, r) => {
      const out: string[] = [];
      let x = 0;
      while (x < BG.w) {
        const w = 50 + r() * 90;
        const h = 80 + r() * 170;
        const ruined = r() < 0.4;
        const top = 520 - h;
        out.push(
          ruined
            ? p.path(
                `M${x} 520 L${x} ${top + 20} L${x + w * 0.4} ${top} L${x + w * 0.6} ${top + 30} L${x + w} ${top + 12} L${x + w} 520 Z`,
                flat("#7c8188"),
              )
            : p.rect(x, top, w, h, 0, flat("#7c8188")),
        );
        for (let wy = top + 16; wy < 500; wy += 22)
          for (let wx = x + 10; wx < x + w - 12; wx += 18)
            if (r() < 0.25) out.push(p.rect(wx, wy, 8, 10, 0, flat("#f4d58a", 0.6)));
        x += w + 10 + r() * 40;
      }
      for (let i = 0; i < 5; i++) {
        const sx = r() * BG.w;
        for (let k = 0; k < 5; k++)
          out.push(p.circle(sx + k * 18, 470 - k * 40, 24 + k * 10, flat("#4a4a4a", 0.22)));
      }
      for (let i = 0; i < 10; i++) {
        const sx = r() * BG.w;
        out.push(
          p.path(`M${sx} 580 l20 -24 l4 4 l-18 22 Z M${sx + 24} 580 l-20 -24 l-4 4 l18 22 Z`, {
            fill: C.gunmetal,
          }),
        );
      }
      return out.join("");
    },
  },
  future: {
    skyTop: "#1c1840",
    skyLow: "#6a3f8a",
    sun: "#ffd8f4",
    far: "#3e3466",
    mid: "#2c2850",
    near: "#3a3a5a",
    ground: "#2c2f40",
    groundTop: "#4a5a7a",
    sky: (p, r) => {
      const out: string[] = [];
      // aurore
      const aur = p.defs.gradient("aurora", [
        [0, "#5ef0ff", 0],
        [0.5, "#5ef0ff", 0.18],
        [1, "#ff5ad6", 0],
      ]);
      out.push(
        p.path(
          `M0 220 Q${BG.w * 0.3} 120 ${BG.w * 0.6} 200 T${BG.w} 160 L${BG.w} 260 Q${BG.w * 0.6} 300 ${BG.w * 0.3} 230 T0 300 Z`,
          flat(aur),
        ),
      );
      // véhicules volants (traînées)
      for (let i = 0; i < 8; i++) {
        const x = r() * BG.w;
        const y = 240 + r() * 160;
        const c = r() < 0.5 ? C.glow : C.glowHot;
        out.push(
          p.rect(x, y, 40 + r() * 40, 1.6, 0.8, flat(c, 0.5)),
          p.rect(x + 40, y - 1.4, 8, 4, 2, flat("#e6ebf1", 0.9)),
        );
      }
      return out.join("");
    },
    fore: (p, r) => {
      const out: string[] = [];
      // bornes lumineuses et panneaux holographiques
      for (let x = 40; x < BG.w; x += 140) {
        const c = r() < 0.5 ? C.glow : C.glowHot;
        out.push(
          p.rect(x - 3, 566, 6, 24, 2, { fill: C.armorDark, line: 0.7 }),
          p.circle(x, 564, 4, flat(c)),
          p.circle(x, 564, 9, flat(c, 0.25)),
        );
        if (r() < 0.25)
          out.push(
            p.rect(x + 20, 520, 50, 30, 3, flat(c, 0.22)),
            p.rect(x + 20, 520, 50, 30, 3, { fill: "none", stroke: c, line: 1, cel: false }),
            p.line(x + 45, 550, x + 45, 590, 1.2, C.armorDark),
          );
      }
      return out.join("");
    },
    floor: (p) => {
      const out: string[] = [];
      // grille lumineuse en perspective
      const glowGrid = {
        fill: "none",
        stroke: C.glow,
        line: 0.8,
        cel: false,
        opacity: 0.35,
      } as const;
      for (const y of [604, 624, 652, 690]) out.push(p.path(`M0 ${y} L${BG.w} ${y}`, glowGrid));
      for (let x = -400; x < BG.w + 400; x += 80)
        out.push(p.path(`M${x} 596 L${x + (x - BG.w / 2) * 0.6} 720`, glowGrid));
      return out.join("");
    },
    props: (p, r) => {
      const out: string[] = [];
      for (let i = 0; i < 140; i++)
        out.push(
          p.circle(r() * BG.w, r() * 300, 0.8 + r() * 1.4, flat("#ffffff", 0.4 + r() * 0.5)),
        );
      out.push(
        p.circle(1420, 140, 70, flat("#c9b8f0", 0.9)),
        p.circle(1400, 125, 70, flat("#2a2450", 0.35)),
      );
      let x = 0;
      while (x < BG.w) {
        const w = 40 + r() * 70;
        const h = 120 + r() * 240;
        const top = 530 - h;
        out.push(
          p.path(
            `M${x} 530 L${x + w * 0.12} ${top} L${x + w * 0.88} ${top} L${x + w} 530 Z`,
            flat("#2a2658"),
          ),
        );
        out.push(
          p.rect(x + w * 0.45, top + 10, 3, h - 20, 0, flat(r() < 0.5 ? C.glow : C.glowHot, 0.7)),
        );
        if (r() < 0.4)
          out.push(
            p.line(x + w / 2, top, x + w / 2, top - 30, 2, "#2a2658"),
            p.circle(x + w / 2, top - 32, 3, flat(C.glowHot)),
          );
        x += w + 20 + r() * 50;
      }
      return out.join("");
    },
  },
};

function draw(theme: Theme, seed: number): { defs: Defs; body: string } {
  const defs = new Defs();
  const p = new Pen(defs);
  const r = rng(seed);
  const sky = defs.gradient(`sky${seed}`, [
    [0, theme.skyTop],
    [0.82, theme.skyLow],
  ]);
  const sunGlow = defs.gradient(
    `sun${seed}`,
    [
      [0, theme.sun, 0.9],
      [0.35, theme.sun, 0.35],
      [1, theme.sun, 0],
    ],
    { radial: true },
  );
  const groundFill = defs.gradient(`gnd${seed}`, [
    [0, theme.ground],
    [1, shade(theme.ground, 0.4)],
  ]);
  const parts: string[] = [];
  parts.push(`<rect x="0" y="0" width="${BG.w}" height="${BG.ground + 4}" fill="${sky}"/>`);
  parts.push(
    `<circle cx="${BG.w * 0.32}" cy="170" r="190" fill="${sunGlow}"/>`,
    p.circle(BG.w * 0.32, 170, 46, flat(theme.sun)),
  );
  parts.push(rays(p, BG.w * 0.32, 170, theme.sun));
  for (let i = 0; i < 7; i++)
    parts.push(cloud(p, r() * BG.w, 60 + r() * 150, 0.7 + r() * 0.8, light(theme.skyLow, 0.35)));
  if (theme.sky) parts.push(theme.sky(p, r));
  parts.push(p.path(ridge(470, 170, 0.0026, seed, 18), flat(theme.far)));
  const propsBack = theme.props(p, r);
  parts.push(p.path(ridge(540, 110, 0.0043, seed + 2), flat(mixColor(theme.far, theme.mid, 0.6))));
  parts.push(propsBack);
  // brume au pied des plans lointains (perspective atmosphérique)
  const haze = defs.gradient(`haze${seed}`, [
    [0, theme.skyLow, 0],
    [1, theme.skyLow, 0.45],
  ]);
  parts.push(`<rect x="0" y="430" width="${BG.w}" height="${BG.ground - 430}" fill="${haze}"/>`);
  const nearRidge = ridge(585, 50, 0.007, seed + 4);
  parts.push(p.path(nearRidge, { fill: theme.near, line: 0, cel: false }));
  // liseré de lumière sur la crête du plan proche
  parts.push(
    p.path(nearRidge.replace(/ L\d+ \d+ Z$/, ""), {
      fill: "none",
      stroke: light(theme.near, 0.35),
      line: 2,
      cel: false,
      opacity: 0.7,
    }),
  );
  if (theme.fore) parts.push(theme.fore(p, r));
  // sol
  parts.push(
    p.rect(-2, BG.ground, BG.w + 4, BG.h - BG.ground + 2, 0, {
      fill: groundFill,
      line: 0,
      cel: false,
    }),
  );
  // strate sombre sous la terre de surface, puis bande d'herbe
  parts.push(
    p.rect(-2, BG.ground + 40, BG.w + 4, 6, 0, flat(shade(theme.ground, 0.25), 0.6)),
    p.rect(-2, BG.ground + 4, BG.w + 4, 14, 0, flat(light(theme.ground, 0.1), 0.6)),
  );
  if (theme.floor) parts.push(theme.floor(p, r));
  parts.push(p.rect(-2, BG.ground - 3, BG.w + 4, 9, 0, { fill: theme.groundTop, cel: false }));
  for (let i = 0; i < 160; i++) {
    const x = r() * BG.w;
    const y = BG.ground + 14 + r() * (BG.h - BG.ground - 20);
    const s = 1 + r() * 2.4;
    parts.push(p.ellipse(x, y, 3 * s, 1.6 * s, flat(shade(theme.ground, 0.18 + r() * 0.15))));
  }
  for (let i = 0; i < 220; i++) {
    const x = r() * BG.w;
    parts.push(
      p.path(`M${x} ${BG.ground + 2} l2 -7 l2 7 l2 -5 l1 5 Z`, flat(light(theme.groundTop, 0.15))),
    );
  }
  return { defs, body: parts.join("") };
}

export function backgroundArts(only?: (id: string) => boolean) {
  const out = new Map<string, { w: number; h: number; defs: Defs; body: string }>();
  AGES.forEach((age, i) => {
    if (only && !only(age.id)) return;
    const theme = THEMES[age.id];
    if (!theme) throw new Error(`Pas de décor pour l'âge ${age.id}`);
    out.set(age.id, { w: BG.w, h: BG.h, ...draw(theme, 101 + i * 7) });
  });
  return out;
}
