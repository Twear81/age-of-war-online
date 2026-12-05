/**
 * Bases (une par âge) : façade tournée vers la droite, ancrage bas-centre. Le flanc droit porte
 * des consoles aux hauteurs des emplacements de tourelle du client (BaseView).
 */
import { AGES } from "@aow/shared";
import { C } from "./palette";
import { Defs, g, Pen, shade } from "./svg";
import type { StaticArt } from "./turrets";

export const BASE_BOX = { w: 160, h: 215 };
/** Hauteurs des emplacements (repris de BaseView : -62 - i × 38) et abscisse de la console. */
const SLOT_Y = [-62, -100, -138, -176];
const SLOT_X = 55;

function brackets(p: Pen, color: string, wallX: number): string {
  return SLOT_Y.map(
    (y) =>
      p.path(
        `M${wallX} ${y + 9} L${SLOT_X + 12} ${y + 9} L${SLOT_X + 12} ${y + 12} L${wallX} ${y + 20} Z`,
        { fill: color },
      ) + p.rect(SLOT_X - 15, y + 8, 30, 3.4, 1, { fill: shade(color, 0.15) }),
  ).join("");
}

function torch(p: Pen, x: number, y: number): string {
  return (
    p.stroke(x, y, x, y - 14, 1.6, C.wood) +
    p.circle(x, y - 17, 5, { fill: "#ffb347", opacity: 0.35, line: 0, cel: false }) +
    p.path(
      `M${x - 2.4} ${y - 14} Q${x - 3} ${y - 19} ${x} ${y - 23} Q${x + 3} ${y - 19} ${x + 2.4} ${y - 14} Z`,
      { fill: "#ffcf5a", stroke: "#e2662c", line: 0.8, cel: false },
    )
  );
}

const DRAW: Record<string, (p: Pen) => string> = {
  prehistory: (p) =>
    // échafaudage de rondins côté ennemi
    [36, 46].map((x) => p.stroke(x, 0, x, -190, 3, C.wood)).join("") +
    // colline rocheuse
    p.path("M-76 0 Q-80 -60 -60 -110 Q-46 -150 -14 -160 Q20 -166 34 -128 Q44 -96 44 -60 L46 0 Z", {
      fill: C.stone,
    }) +
    p.path(
      "M-50 -110 Q-30 -120 -20 -100 M-10 -150 Q6 -140 18 -150 M-60 -50 Q-44 -60 -34 -44 M10 -80 Q24 -88 34 -76",
      { fill: "none", stroke: C.stoneDark, line: 1.2 },
    ) +
    p.path("M-30 0 Q-30 -46 -6 -48 Q18 -46 18 0 Z", { fill: "#2a1d1a" }) +
    p.path("M-26 0 Q-26 -40 -6 -42", { fill: "none", stroke: "#ff9a4a", line: 1, opacity: 0.5 }) +
    // palissade
    [-70, -62, -54, 24, 32]
      .map((x, i) =>
        p.path(
          `M${x - 3.4} 0 L${x - 3.4} ${-30 - (i % 2) * 6} L${x} ${-36 - (i % 2) * 6} L${x + 3.4} ${-30 - (i % 2) * 6} L${x + 3.4} 0 Z`,
          { fill: C.woodLight },
        ),
      )
      .join("") +
    p.path("M-74 -18 L-50 -20 M20 -18 L36 -20", { fill: "none", stroke: C.rope, line: 1.4 }) +
    // crâne totem au sommet
    p.stroke(-14, -160, -14, -196, 2.4, C.wood) +
    p.circle(-14, -200, 6, { fill: C.bone }) +
    p.circle(-12, -201, 1.6, { fill: C.eye, cel: false, line: 0 }) +
    p.circle(-16.6, -201, 1.6, { fill: C.eye, cel: false, line: 0 }) +
    p.path("M-24 -192 Q-14 -186 -4 -192", { fill: "none", stroke: C.bone, line: 2.2 }) +
    torch(p, -40, -2) +
    torch(p, 22, -2) +
    brackets(p, C.wood, 36),
  medieval: (p) =>
    p.rect(-46, -168, 92, 168, 3, { fill: C.stone }) +
    Array.from({ length: 9 }, (_, i) =>
      p.path(`M-46 ${-18 - i * 18} L46 ${-18 - i * 18}`, {
        fill: "none",
        stroke: C.stoneDark,
        line: 0.8,
      }),
    ).join("") +
    Array.from({ length: 5 }, (_, i) =>
      p.rect(-46 + i * 20, -182, 12, 16, 1.4, { fill: C.stone }),
    ).join("") +
    p.path("M-18 0 L-18 -36 Q0 -54 18 -36 L18 0 Z", { fill: "#2a1f1c" }) +
    Array.from({ length: 4 }, (_, i) =>
      p.line(-12 + i * 8, -42, -12 + i * 8, -4, 1.4, C.steelDark),
    ).join("") +
    p.line(-17, -18, 17, -18, 1.4, C.steelDark) +
    [-110, -70]
      .map((y) =>
        p.path(`M-6 ${y} L-6 ${y - 14} Q0 ${y - 20} 6 ${y - 14} L6 ${y} Z`, { fill: "#2a1f1c" }),
      )
      .join("") +
    p.stroke(-30, -182, -30, -212, 1.6, C.wood) +
    p.path("M-29 -212 L-6 -206 L-14 -200 L-6 -194 L-29 -196 Z", { fill: C.clothBlue }) +
    p.path("M-38 -140 L-24 -140 L-24 -120 L-31 -114 L-38 -120 Z", { fill: C.clothRed }) +
    p.circle(-31, -128, 2.4, { fill: C.gold }) +
    torch(p, -28, -4) +
    torch(p, 28, -4) +
    brackets(p, C.stoneDark, 46),
  renaissance: (p) =>
    p.path("M-74 0 L-62 -64 L62 -64 L74 0 Z", { fill: C.stone }) +
    p.path("M-70 -16 L70 -16 M-66 -40 L66 -40", { fill: "none", stroke: C.stoneDark, line: 0.8 }) +
    p.rect(-44, -170, 88, 110, 3, { fill: "#c9b48c" }) +
    Array.from({ length: 5 }, (_, i) =>
      p.path(`M-44 ${-82 - i * 20} L44 ${-82 - i * 20}`, {
        fill: "none",
        stroke: shade("#c9b48c", 0.25),
        line: 0.8,
      }),
    ).join("") +
    p.path("M-50 -168 L50 -168 L46 -176 L-46 -176 Z", { fill: C.stone }) +
    p.path("M-36 -176 Q-36 -214 0 -216 Q36 -214 36 -176 Z", { fill: C.coatRed }) +
    p.path("M-20 -180 Q-18 -206 0 -210", { fill: "none", stroke: shade(C.coatRed, 0.4), line: 1 }) +
    p.stroke(0, -216, 0, -230, 1.4, C.brass) +
    p.circle(0, -231, 2.6, { fill: C.brass }) +
    [-110, -140]
      .map(
        (y) =>
          p.rect(-10, y - 16, 20, 18, 2, { fill: "#2a2024" }) +
          p.path(`M-10 ${y - 7} L10 ${y - 7} M0 ${y - 16} L0 ${y + 2}`, {
            fill: "none",
            stroke: C.wood,
            line: 1.2,
          }),
      )
      .join("") +
    p.path("M-16 -64 L-16 -92 Q0 -104 16 -92 L16 -64 Z", { fill: "#2a2024" }) +
    p.path("M-14 -64 L14 -64", { fill: "none", stroke: C.brass, line: 1.6 }) +
    [-50, 50].map((x) => p.circle(x, -34, 4, { fill: "#2a2024" })).join("") +
    p.path("M-44 -150 L-30 -150 L-30 -128 L-37 -122 L-44 -128 Z", { fill: C.coatBlue }) +
    brackets(p, C.wood, 44),
  modern: (p) =>
    p.rect(-46, -172, 92, 172, 2, { fill: "#9a9a8e" }) +
    p.rect(-46, -40, 92, 8, 0, { fill: "#d8b84a" }) +
    Array.from({ length: 6 }, (_, i) =>
      p.line(-44 + i * 16, -40, -38 + i * 16, -32, 3, C.black),
    ).join("") +
    [-150, -118, -86]
      .map(
        (y) =>
          p.rect(-34, y, 54, 7, 1.4, { fill: "#2a2f36" }) +
          p.rect(-30, y + 1.4, 14, 2, 0.6, { fill: "#ffd76a", cel: false, line: 0, opacity: 0.8 }),
      )
      .join("") +
    p.rect(-18, -30, 36, 30, 2, { fill: C.gunmetal }) +
    p.path("M-18 -15 L18 -15", { fill: "none", stroke: C.black, line: 1 }) +
    [-60, -48, -36, 36, 48, 60, -54, -42, 42, 54]
      .map((x, i) => p.ellipse(x, i < 6 ? -4 : -11, 7, 4.4, { fill: C.khaki }))
      .join("") +
    p.stroke(-30, -172, -30, -200, 1.4, C.gunmetal) +
    g(
      -30,
      -200,
      -20,
      p.path("M-12 -4 Q0 6 12 -4 Q0 0 -12 -4 Z", { fill: C.armorMid }),
      p.line(0, 0, 0, -6, 0.8, C.black),
    ) +
    p.line(20, -172, 20, -212, 0.8, C.black) +
    p.circle(20, -213, 1.6, { fill: "#ff4a3a", cel: false, line: 0.5 }) +
    p.path("M-44 -164 L-28 -164 L-28 -156 L-44 -156 Z", { fill: C.olive }) +
    brackets(p, C.gunmetal, 46),
  future: (p) =>
    p.path("M-50 0 L-40 -178 Q0 -198 40 -178 L48 0 Z", { fill: C.armor }) +
    p.path("M-4 -8 L-2 -170 L4 -170 L6 -8 Z", { fill: C.glow, cel: false, line: p.lw * 0.7 }) +
    p.path("M-4 -8 L-2 -170 L4 -170 L6 -8 Z", {
      fill: "#ffffff",
      opacity: 0.45,
      line: 0,
      cel: false,
    }) +
    p.path("M-46 -60 L46 -60 M-44 -120 L44 -120", { fill: "none", stroke: C.armorMid, line: 1.2 }) +
    p.path("M-22 0 L-20 -30 L20 -30 L22 0 Z", { fill: C.armorDark }) +
    p.rect(-14, -26, 28, 3, 1, { fill: C.glow, cel: false, line: 0 }) +
    p.ellipse(0, -200, 26, 6, { fill: "none", stroke: C.glow, line: 2, cel: false }) +
    p.circle(0, -200, 10, { fill: C.glowHot, opacity: 0.3, line: 0, cel: false }) +
    p.circle(0, -200, 6, { fill: "#ffe8f8", stroke: C.glowHot, line: 1, cel: false }) +
    p.path("M-30 -150 L-18 -150 L-18 -100 L-30 -100 Z", { fill: C.armorDark }) +
    p.rect(-28, -146, 8, 42, 2, { fill: C.visor, cel: false, line: 0, opacity: 0.8 }) +
    brackets(p, C.armorMid, 44),
};

export function baseArts(only?: (id: string) => boolean): Map<string, StaticArt> {
  const out = new Map<string, StaticArt>();
  for (const age of AGES) {
    if (only && !only(age.id)) continue;
    const draw = DRAW[age.id];
    if (!draw) throw new Error(`Pas de direction artistique pour la base ${age.id}`);
    const defs = new Defs();
    out.set(age.id, { ...BASE_BOX, defs, body: draw(new Pen(defs)) });
  }
  return out;
}
