/**
 * Icônes des attaques spéciales (une par âge), affichées dans le panneau du HUD. Médaillon rond
 * dont le fond rappelle l'âge, avec une petite scène qui montre l'attaque. Sortie : portraits/<id>.png.
 */
import { SPECIALS } from "@aow/shared";
import { C } from "./palette";
import { Defs, g, Pen } from "./svg";

interface Icon {
  sky: [string, string];
  draw: (p: Pen) => string;
}

const flame = (p: Pen, len: number) =>
  p.path(`M0 -4 Q${-len * 0.6} -6 ${-len} 0 Q${-len * 0.6} 6 0 4 Z`, {
    fill: "#ffb347",
    stroke: "#e2662c",
    line: 0.8,
    cel: false,
  }) +
  p.path(`M0 -2 Q${-len * 0.4} -3 ${-len * 0.6} 0 Q${-len * 0.4} 3 0 2 Z`, {
    fill: "#fff1a8",
    line: 0,
    cel: false,
  });

const arrow = (p: Pen) =>
  p.stroke(-9, 0, 7, 0, 1.2, C.wood) +
  p.path("M7 -2.6 L12 0 L7 2.6 Z", { fill: C.steel, line: 0.7 }) +
  p.path("M-9 0 L-12 -3 L-7 0 L-12 3 Z", { fill: C.feather, line: 0.6 });

const ICONS: Record<string, Icon> = {
  meteorShower: {
    sky: ["#f08a4b", "#7a2e22"],
    draw: (p) =>
      g(6, -4, 35, flame(p, 18), p.circle(0, 0, 5.4, { fill: "#6b5f55" })) +
      g(-8, 6, 35, flame(p, 12), p.circle(0, 0, 3.6, { fill: "#6b5f55" })) +
      p.path("M-16 14 L16 14", { fill: "none", stroke: "#4a2a20", line: 2 }),
  },
  arrowRain: {
    sky: ["#7cb4e6", "#2e4a7a"],
    draw: (p) =>
      g(-6, -6, 55, arrow(p)) +
      g(5, -2, 55, arrow(p)) +
      g(-2, 8, 55, arrow(p)) +
      p.path("M-16 15 L16 15", { fill: "none", stroke: "#3a5a2a", line: 2 }),
  },
  cannonBarrage: {
    sky: ["#e7a35a", "#6a3a22"],
    draw: (p) =>
      p.path("M2 4 L6 -6 L9 3 L16 -2 L12 7 L18 10 L9 11 L4 17 L1 10 Z", {
        fill: "#ffcf5a",
        stroke: "#e2662c",
        line: 0.9,
      }) +
      p.circle(-12, -8, 4, { fill: "#e8e2d8", line: 0, cel: false, opacity: 0.8 }) +
      p.circle(-7, -4, 3, { fill: "#e8e2d8", line: 0, cel: false, opacity: 0.8 }) +
      p.circle(-2, 0, 5.4, { fill: C.iron }),
  },
  airStrike: {
    sky: ["#9aa8b6", "#3a4452"],
    draw: (p) =>
      g(
        -2,
        -8,
        0,
        p.path("M-16 0 L-10 -3 L10 -3 L16 0 L10 3 L-10 3 Z", { fill: "#5a6470" }),
        p.path("M-2 0 L4 0 L-6 8 L-9 8 Z", { fill: "#3d4652", line: 0.8 }),
        p.path("M-15 0 L-11 0 L-14 -6 L-16 -6 Z", { fill: "#3d4652", line: 0.8 }),
        p.ellipse(9, -1.4, 3, 1.4, { fill: "#9fd8ff", line: 0.5, cel: false }),
      ) +
      g(
        4,
        8,
        20,
        p.ellipse(0, 0, 2.6, 5, { fill: C.gunmetal }),
        p.path("M-2.6 -4 L2.6 -4 L0 -8 Z", { fill: C.black, line: 0.6 }),
      ),
  },
  orbitalLaser: {
    sky: ["#3a2a6a", "#120e2a"],
    draw: (p) =>
      p.rect(-3, -9, 6, 24, 1, { fill: "#5ef0ff", cel: false, line: 0, opacity: 0.55 }) +
      p.rect(-1.2, -9, 2.4, 24, 1, { fill: "#ffffff", cel: false, line: 0 }) +
      p.ellipse(0, 15, 9, 3, { fill: "#5ef0ff", cel: false, line: 0, opacity: 0.7 }) +
      g(
        0,
        -12,
        0,
        p.rect(-14, -2.4, 9, 4.8, 0.8, { fill: "#3f62a3" }),
        p.rect(5, -2.4, 9, 4.8, 0.8, { fill: "#3f62a3" }),
        p.rect(-4.4, -4, 8.8, 8, 2, { fill: C.armor }),
        p.circle(0, 3.4, 1.8, { fill: C.glowHot, cel: false }),
      ),
  },
};

export function specialIconArts(
  only?: (id: string) => boolean,
): Map<string, { defs: Defs; body: string }> {
  const out = new Map<string, { defs: Defs; body: string }>();
  for (const special of Object.values(SPECIALS)) {
    if (only && !only(special.id)) continue;
    const icon = ICONS[special.id];
    if (!icon) throw new Error(`Pas d'icône pour l'attaque spéciale ${special.id}`);
    const defs = new Defs();
    const p = new Pen(defs);
    const fill = defs.gradient(`sp${special.id}`, [
      [0, icon.sky[0]],
      [1, icon.sky[1]],
    ]);
    out.set(special.id, {
      defs,
      body:
        p.circle(0, 0, 20, { fill, cel: false, line: 1.6 }) +
        `<clipPath id="clip${special.id}"><circle r="19.2"/></clipPath>` +
        `<g clip-path="url(#clip${special.id})">${icon.draw(p)}</g>` +
        p.circle(0, 0, 20, { fill: "none", stroke: C.gold, line: 1.4, cel: false }),
    });
  }
  return out;
}
