/**
 * Décors (un par âge), largeur du terrain × 720 unités : ciel, plans de silhouettes à contraste décroissant
 * (perspective atmosphérique), sol à partir de y = 590. Les plans lointains n'ont pas de contour,
 * le premier plan reprend le contour des personnages pour rester dans la même direction artistique.
 *
 * Tout ce qui bouge (nuages, oiseaux, fumées, ailes de moulin, bannières, engins volants) n'est PAS
 * dessiné ici : le client l'anime par-dessus (`client/src/render/views/Ambience.ts`), aux points
 * d'ancrage de `client/src/render/sceneryAnchors.ts`. Ce fichier dessine la partie fixe à ces points.
 */
import { AGES, BALANCE } from "@aow/shared";
import { SCENERY_ANCHORS } from "../../../client/src/render/sceneryAnchors";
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
  /** Ciel fixe (aurore…), au-dessus du soleil. */
  sky?: (p: Pen, r: () => number) => string;
  /** Arrière-plan lointain (volcans, chaînes de montagnes), derrière la crête lointaine. */
  backdrop?: (p: Pen, r: () => number) => string;
  /** Amplitude de la crête lointaine (170 par défaut) : plus basse pour dégager l'arrière-plan. */
  farAmp?: number;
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

/** Position du soleil (les faces éclairées des reliefs sont tournées vers lui). */
const SUN = { x: BG.w * 0.32, y: 170 };

/** Bruit déterministe doux (somme de sinus), dans [-1, 1] environ. */
const wobble = (x: number, seed: number) =>
  0.6 * Math.sin(x * 0.043 + seed) +
  0.3 * Math.sin(x * 0.117 + seed * 2.3) +
  0.1 * Math.sin(x * 0.31 + seed * 4.1);

const pathOf = (pts: readonly (readonly [number, number])[]) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

/**
 * Volcan : flancs concaves au profil irrégulier, épaulements, cratère en creux. Face tournée vers
 * le soleil éclaircie, ravines sombres, coulées de lave lumineuses et lueur au fond du cratère.
 */
function volcano(
  p: Pen,
  cx: number,
  base: number,
  h: number,
  halfW: number,
  body: string,
  seed: number,
): string {
  const top = base - h;
  const cw = halfW * 0.14;
  const profile = (dx: number) => {
    const a = Math.abs(dx);
    if (a < cw) return top + 12 * (1 - (dx / cw) ** 2) - 3; // creux du cratère
    const v = (a - cw) / (halfW - cw);
    const shoulder = 10 * Math.sin(v * Math.PI) * (dx < 0 ? 1 : -0.6); // épaulement asymétrique
    return base - h * (1 - v) ** 2.4 + wobble(dx, seed) * 7 * (1 - v * 0.6) + shoulder;
  };
  const outline: [number, number][] = [];
  for (let dx = -halfW; dx <= halfW; dx += 5) outline.push([cx + dx, Math.min(base, profile(dx))]);
  const silhouette = `${pathOf(outline)} L${cx + halfW} ${base + 40} L${cx - halfW} ${base + 40} Z`;
  const out: string[] = [p.path(silhouette, flat(body))];

  // Face éclairée : du bord du cratère côté soleil jusqu'au pied, bord intérieur ondulé.
  const side = SUN.x < cx ? -1 : 1;
  const lit: [number, number][] = outline.filter(([x]) => (x - cx) * side >= cw * 0.6);
  if (side < 0) lit.reverse();
  const inner: [number, number][] = [];
  for (let k = 0; k <= 10; k++) {
    const t = k / 10;
    const y = base + 30 - t * (base + 30 - top - 4);
    const x = cx + side * (cw * 0.6 + (1 - t) * halfW * 0.22 + Math.sin(t * 9 + seed) * 8);
    inner.push([x, y]);
  }
  out.push(
    p.path(
      `${pathOf([...lit, [cx + side * halfW, base + 40], ...inner])} Z`,
      flat(light(body, 0.22), 0.8),
    ),
  );
  // Bande de cendre sombre sous le cratère.
  const ash = outline.filter(([x]) => Math.abs(x - cx) <= cw * 2.2);
  out.push(
    p.path(
      `${pathOf(ash)} ${pathOf(
        [...ash]
          .reverse()
          .map(([x, y]) => [x, y + 26 + Math.abs(x - cx) * 0.25] as [number, number]),
      ).replace("M", "L")} Z`,
      flat(shade(body, 0.35), 0.55),
    ),
  );
  // Ravines : traits sombres qui descendent en éventail depuis le sommet.
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    const x0 = cx + k * cw * 0.45;
    const x1 = cx + k * halfW * 0.17 + wobble(k * 50, seed) * 10;
    const y0 = profile(x0 - cx) + 10;
    const y1 = Math.max(profile(x1 - cx) + 26, base - h * 0.2 + Math.abs(k) * 8);
    const mx = (x0 + x1) / 2 + wobble(k * 90, seed) * 14;
    out.push(
      p.path(
        `M${x0.toFixed(1)} ${y0.toFixed(1)} Q${mx.toFixed(1)} ${((y0 + y1) / 2).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`,
        {
          fill: "none",
          stroke: shade(body, 0.4),
          line: 2.4 - Math.abs(k) * 0.4,
          cel: false,
          opacity: 0.45,
        },
      ),
    );
  }
  // Coulées de lave : un trait large orangé et un cœur clair, sinueux, depuis le cratère.
  for (const [dir, len] of [
    [-1, 0.42],
    [1, 0.3],
  ] as const) {
    const pts: [number, number][] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const dx = dir * (cw * 0.3 + t * halfW * len * 0.45) + Math.sin(t * 7 + seed + dir) * 6;
      pts.push([cx + dx, Math.max(profile(dx) + 8, top + 4 + t * h * len * 1.2)]);
    }
    const d = pathOf(pts);
    out.push(
      p.path(d, { fill: "none", stroke: "#ff5a1f", line: 7, cel: false, opacity: 0.35 }),
      p.path(d, { fill: "none", stroke: "#ff7a2a", line: 3.6, cel: false, opacity: 0.9 }),
      p.path(d, { fill: "none", stroke: "#ffd27a", line: 1.4, cel: false }),
    );
  }
  // Lèvre du cratère et lueur.
  const glow = p.defs.gradient(
    `crater${seed}`,
    [
      [0, "#ffe08a", 0.95],
      [0.4, "#ff7a2a", 0.55],
      [1, "#ff5a1f", 0],
    ],
    { radial: true },
  );
  out.push(
    `<ellipse cx="${cx}" cy="${top + 4}" rx="${cw * 1.6}" ry="${cw * 0.7}" fill="${glow}"/>`,
    p.ellipse(cx, top + 3, cw * 0.82, 4.5, flat("#ffb347", 0.95)),
    p.ellipse(cx, top + 2, cw * 0.5, 2.2, flat("#fff1a8")),
  );
  return out.join("");
}

/**
 * Montagne : pic principal et sommets secondaires dentelés, face au soleil plus claire,
 * calotte de neige optionnelle au bord déchiqueté.
 */
function mountain(
  p: Pen,
  cx: number,
  base: number,
  h: number,
  halfW: number,
  body: string,
  seed: number,
  snow?: string,
): string {
  const height = (dx: number) => {
    const u = Math.abs(dx) / halfW;
    if (u >= 1) return 0;
    const jag =
      Math.abs(Math.sin(dx * 0.06 + seed)) * 10 + Math.abs(Math.sin(dx * 0.17 + seed * 3)) * 5;
    return Math.max(0, h * (1 - u) ** 1.25 - jag * u + wobble(dx, seed) * 6 * u);
  };
  const outline: [number, number][] = [];
  for (let dx = -halfW; dx <= halfW; dx += 6) outline.push([cx + dx, base - height(dx)]);
  const out: string[] = [
    p.path(
      `${pathOf(outline)} L${cx + halfW} ${base + 40} L${cx - halfW} ${base + 40} Z`,
      flat(body),
    ),
  ];
  // Face éclairée : du sommet vers le pied, côté soleil, arête intérieure en zigzag.
  const side = SUN.x < cx ? -1 : 1;
  const lit = outline.filter(([x]) => (x - cx) * side >= 0);
  if (side < 0) lit.reverse();
  const ridgeLine: [number, number][] = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    ridgeLine.push([cx + side * (t * halfW * 0.35 + (k % 2) * 9), base - h + t * (h + 40)]);
  }
  out.push(
    p.path(
      `${pathOf([...lit, [cx + side * halfW, base + 40], ...ridgeLine.reverse()])} Z`,
      flat(light(body, 0.2), 0.85),
    ),
  );
  if (snow) {
    const line = h * 0.68;
    const cap = outline.filter(([x]) => height(x - cx) > line);
    if (cap.length > 2) {
      const lower = [...cap].reverse().map(([x], i) => {
        const y = base - line + (i % 2 ? 10 : 0) + Math.abs(Math.sin(x * 0.2 + seed)) * 6;
        return [x, y] as [number, number];
      });
      out.push(p.path(`${pathOf([...cap, ...lower])} Z`, flat(snow, 0.95)));
    }
  }
  return out.join("");
}

/** Graine locale dérivée d'une position : chaque élément a sa propre variation, stable d'un rendu à l'autre. */
const seedAt = (x: number, y: number) => rng(Math.floor(x * 131 + y * 17));

const f1 = (v: number) => v.toFixed(1);

/**
 * Amas de boules (feuillage, buisson) contouré d'un seul trait extérieur : on trace d'abord les boules
 * avec un contour épais, puis on les repeint sans contour pour effacer les traits intérieurs. Ombre
 * en bas à droite de chaque boule, reflet en haut à gauche, quelques touches de feuilles.
 */
function foliage(
  p: Pen,
  blobs: readonly (readonly [number, number, number])[],
  color: string,
  r: () => number,
): string {
  const out: string[] = [];
  for (const [x, y, rad] of blobs)
    out.push(p.circle(x, y, rad, { fill: color, cel: false, line: p.lw * 2.2 }));
  for (const [x, y, rad] of blobs) out.push(p.circle(x, y, rad, flat(color)));
  const dark = shade(color, 0.3);
  const bright = light(color, 0.3);
  for (const [x, y, rad] of blobs)
    out.push(p.circle(x + rad * 0.22, y + rad * 0.3, rad * 0.68, flat(dark, 0.55)));
  for (const [x, y, rad] of blobs)
    out.push(p.circle(x - rad * 0.25, y - rad * 0.3, rad * 0.42, flat(bright, 0.6)));
  // touches de feuilles : petites écailles sombres le long du bas de chaque boule
  for (const [bx, by, rad] of blobs) {
    const a = (0.15 + r() * 0.7) * Math.PI;
    const tx = bx + Math.cos(a) * rad * 0.62;
    const ty = by + Math.sin(a) * rad * 0.62;
    out.push(p.circle(tx, ty, rad * 0.16, flat(dark, 0.6)));
  }
  return out.join("");
}

/** Feuillu : tronc effilé qui s'évase aux racines, deux branches, couronne d'amas de feuilles. */
function tree(p: Pen, x: number, y: number, s: number, leaf: string, trunk: string): string {
  const r = seedAt(x, y);
  const lean = (r() - 0.5) * 5 * s;
  const top = y - 20 * s;
  const cx = x + lean;
  const out: string[] = [
    p.path(
      `M${f1(x - 4.5 * s)} ${y} Q${f1(x - 2 * s)} ${f1(y - 3 * s)} ${f1(x - 2.2 * s)} ${f1(y - 9 * s)} L${f1(cx - 1.6 * s)} ${f1(top)} L${f1(cx + 1.6 * s)} ${f1(top)} L${f1(x + 2.2 * s)} ${f1(y - 9 * s)} Q${f1(x + 2 * s)} ${f1(y - 3 * s)} ${f1(x + 4.5 * s)} ${y} Z`,
      { fill: trunk },
    ),
    p.stroke(cx - 0.5 * s, top + 6 * s, cx - 6 * s, top - 1 * s, 1.4 * s, trunk),
    p.stroke(cx + 0.5 * s, top + 4 * s, cx + 6.5 * s, top - 3 * s, 1.3 * s, trunk),
  ];
  const cy = top - 8 * s;
  const j = () => (r() - 0.5) * 2.4 * s;
  const blobs: [number, number, number][] = [
    [cx - 9 * s + j(), cy + 3 * s + j(), 7.5 * s],
    [cx + 9 * s + j(), cy + 2 * s + j(), 8 * s],
    [cx + j(), cy + 5 * s, 8 * s],
    [cx - 5 * s + j(), cy - 6 * s + j(), 8 * s],
    [cx + 6 * s + j(), cy - 7 * s + j(), 8.5 * s],
    [cx + j(), cy - 13 * s + j(), 7 * s],
  ];
  out.push(foliage(p, blobs, leaf, r));
  return out.join("");
}

/** Conifère : étages dentelés, moitié éclairée, tronc court. */
function pine(p: Pen, x: number, y: number, s: number, leaf: string, trunk: string): string {
  const out: string[] = [p.rect(x - 2 * s, y - 10 * s, 4 * s, 10 * s, s, { fill: trunk })];
  const tiers = 4;
  for (let k = 0; k < tiers; k++) {
    const w = (15 - k * 3) * s;
    const base = y - 6 * s - k * 11 * s;
    const tip = base - 20 * s;
    // bord inférieur en dents de scie
    const teeth: string[] = [];
    for (let i = 0; i <= 6; i++) {
      const tx = x + w - (i * 2 * w) / 6;
      teeth.push(`L${f1(tx)} ${f1(base + (i % 2 ? -3 * s : 0))}`);
    }
    out.push(
      p.path(`M${f1(x)} ${f1(tip)} L${f1(x + w)} ${f1(base)} ${teeth.join(" ")} Z`, {
        fill: leaf,
        cel: false,
      }),
      p.path(
        `M${f1(x)} ${f1(tip)} L${f1(x - w)} ${f1(base)} L${f1(x - w * 0.15)} ${f1(base - 2 * s)} Z`,
        flat(light(leaf, 0.22), 0.85),
      ),
    );
  }
  return out.join("");
}

/** Cyprès : flamme sombre élancée, liseré clair côté soleil. */
function cypress(p: Pen, x: number, y: number, s: number, leaf: string): string {
  const h = 58 * s;
  return (
    p.rect(x - 1.5 * s, y - 6 * s, 3 * s, 6 * s, 1, { fill: C.wood }) +
    p.path(
      `M${f1(x)} ${f1(y - 4 * s)} Q${f1(x - 9 * s)} ${f1(y - h * 0.45)} ${f1(x)} ${f1(y - h)} Q${f1(x + 9 * s)} ${f1(y - h * 0.45)} ${f1(x)} ${f1(y - 4 * s)} Z`,
      { fill: leaf, cel: false },
    ) +
    p.path(
      `M${f1(x - 1 * s)} ${f1(y - 8 * s)} Q${f1(x - 7 * s)} ${f1(y - h * 0.45)} ${f1(x - 0.5 * s)} ${f1(y - h + 4 * s)} Q${f1(x - 3 * s)} ${f1(y - h * 0.45)} ${f1(x - 1 * s)} ${f1(y - 8 * s)} Z`,
      flat(light(leaf, 0.28), 0.9),
    )
  );
}

/**
 * Fronde (palme, fougère) : nervure courbe de (x0, y0) à (x1, y1) passant près de (qx, qy),
 * folioles en dents de scie de largeur maximale `w` au milieu.
 */
function frond(
  p: Pen,
  x0: number,
  y0: number,
  qx: number,
  qy: number,
  x1: number,
  y1: number,
  w: number,
  color: string,
): string {
  const at = (t: number): [number, number] => [
    (1 - t) ** 2 * x0 + 2 * (1 - t) * t * qx + t * t * x1,
    (1 - t) ** 2 * y0 + 2 * (1 - t) * t * qy + t * t * y1,
  ];
  const upper: string[] = [];
  const lower: string[] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [px, py] = at(t);
    const [ax, ay] = at(Math.min(1, t + 0.01));
    const len = Math.hypot(ax - px, ay - py) || 1;
    const nx = -(ay - py) / len;
    const ny = (ax - px) / len;
    const width = w * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (i % 2 ? 1 : 0.45);
    upper.push(`${f1(px + nx * width)} ${f1(py + ny * width)}`);
    lower.push(`${f1(px - nx * width * 0.8)} ${f1(py - ny * width * 0.8)}`);
  }
  const d = `M${upper.join(" L")} L${lower.reverse().join(" L")} Z`;
  return (
    p.path(d, { fill: color, cel: false, line: p.lw * 0.9 }) +
    p.path(`M${f1(x0)} ${f1(y0)} Q${f1(qx)} ${f1(qy)} ${f1(x1)} ${f1(y1)}`, {
      fill: "none",
      stroke: shade(color, 0.35),
      line: 0.9,
      cel: false,
    })
  );
}

/** Palmier : tronc courbe en anneaux, noix de coco, palmes retombantes à folioles. */
function palm(p: Pen, x: number, y: number, s: number, leaf: string, trunk: string): string {
  const r = seedAt(x, y);
  const lean = (r() - 0.5) * 18 * s;
  const h = 48 * s;
  const crown: [number, number] = [x + lean, y - h];
  const out: string[] = [];
  const seg = 8;
  for (let k = 0; k < seg; k++) {
    const t0 = k / seg;
    const t1 = (k + 1) / seg;
    const bx = (t: number) => x + lean * t * t;
    const w0 = (3.6 - t0 * 1.4) * s;
    const w1 = (3.6 - t1 * 1.4) * s;
    out.push(
      p.path(
        `M${f1(bx(t0) - w0)} ${f1(y - h * t0)} L${f1(bx(t1) - w1 - 0.6 * s)} ${f1(y - h * t1)} L${f1(bx(t1) + w1 + 0.6 * s)} ${f1(y - h * t1)} L${f1(bx(t0) + w0)} ${f1(y - h * t0)} Z`,
        { fill: k % 2 ? trunk : light(trunk, 0.12), line: p.lw * 0.8 },
      ),
    );
  }
  const angles = [-168, -140, -112, -80, -52, -22, 4];
  const backs = angles.filter((_, i) => i % 2 === 0);
  const fronts = angles.filter((_, i) => i % 2 === 1);
  const drawFronds = (list: number[], color: string) =>
    list
      .map((a) => {
        const rad = (a * Math.PI) / 180;
        const len = (24 + r() * 8) * s;
        const ex = crown[0] + Math.cos(rad) * len;
        const ey = crown[1] + Math.sin(rad) * len * 0.45 + 14 * s;
        const qx = crown[0] + Math.cos(rad) * len * 0.55;
        const qy = crown[1] + Math.sin(rad) * len * 0.5 - 6 * s;
        return frond(p, crown[0], crown[1], qx, qy, ex, ey, 4.2 * s, color);
      })
      .join("");
  out.push(drawFronds(backs, shade(leaf, 0.18)));
  out.push(
    p.circle(crown[0] - 2 * s, crown[1] + 3 * s, 2.4 * s, { fill: "#6a4a2a" }),
    p.circle(crown[0] + 2.2 * s, crown[1] + 3.4 * s, 2.4 * s, { fill: "#5a3e22" }),
  );
  out.push(drawFronds(fronts, leaf));
  return out.join("");
}

/** Buisson : amas de feuilles contouré, parfois fleuri. */
function bush(p: Pen, x: number, y: number, s: number, color: string, flowers?: string): string {
  const r = seedAt(x, y);
  const blobs: [number, number, number][] = [
    [x - 9 * s, y - 6 * s, 7 * s],
    [x + 9 * s, y - 6 * s, 6.5 * s],
    [x - 2 * s, y - 11 * s, 8.5 * s],
    [x + 4 * s, y - 5 * s, 7 * s],
  ];
  let out = foliage(p, blobs, color, r);
  if (flowers)
    for (let i = 0; i < 5; i++)
      out += p.circle(x + (r() - 0.5) * 18 * s, y - 4 * s - r() * 12 * s, 1.3 * s, flat(flowers));
  return out;
}

/** Rocher facetté : face supérieure éclairée, flanc ombré, fissure, parfois de la mousse. */
function rock(p: Pen, x: number, y: number, s: number, color: string, moss?: string): string {
  const r = seedAt(x, y);
  const w = (11 + r() * 5) * s;
  const h = (9 + r() * 6) * s;
  const peak = x + (r() - 0.5) * w * 0.6;
  const body = `M${f1(x - w)} ${f1(y)} L${f1(x - w * 0.8)} ${f1(y - h * 0.6)} L${f1(peak - w * 0.25)} ${f1(y - h)} L${f1(peak + w * 0.35)} ${f1(y - h * 0.9)} L${f1(x + w * 0.85)} ${f1(y - h * 0.45)} L${f1(x + w)} ${f1(y)} Z`;
  let out =
    p.path(body, { fill: color }) +
    p.path(
      `M${f1(x - w * 0.8)} ${f1(y - h * 0.6)} L${f1(peak - w * 0.25)} ${f1(y - h)} L${f1(peak + w * 0.35)} ${f1(y - h * 0.9)} L${f1(peak + w * 0.1)} ${f1(y - h * 0.55)} Z`,
      flat(light(color, 0.35), 0.9),
    ) +
    p.path(
      `M${f1(peak + w * 0.35)} ${f1(y - h * 0.9)} L${f1(x + w * 0.85)} ${f1(y - h * 0.45)} L${f1(x + w)} ${f1(y)} L${f1(peak + w * 0.2)} ${f1(y)} Z`,
      flat(shade(color, 0.35), 0.7),
    ) +
    p.path(
      `M${f1(peak - w * 0.05)} ${f1(y - h * 0.6)} l${f1(2 * s)} ${f1(3 * s)} l${f1(-1.5 * s)} ${f1(3 * s)}`,
      {
        fill: "none",
        stroke: shade(color, 0.5),
        line: 0.9,
        cel: false,
      },
    );
  if (moss)
    out += p.path(
      `M${f1(x - w * 0.8)} ${f1(y - h * 0.6)} Q${f1(peak - w * 0.3)} ${f1(y - h * 1.08)} ${f1(peak + w * 0.2)} ${f1(y - h * 0.95)} Q${f1(peak - w * 0.2)} ${f1(y - h * 0.7)} ${f1(x - w * 0.8)} ${f1(y - h * 0.6)} Z`,
      flat(moss, 0.9),
    );
  return out;
}

/** Fougère : touffe de frondes arquées. */
function fern(p: Pen, x: number, y: number, s: number, color: string): string {
  return [-62, -38, -14, 12, 36, 60]
    .map((a, i) => {
      const rad = ((a - 90) * Math.PI) / 180;
      const len = (22 + (i % 3) * 5) * s;
      const ex = x + Math.cos(rad) * len * 1.2;
      const ey = y + Math.sin(rad) * len * 0.75;
      const qx = x + Math.cos(rad) * len * 0.5;
      const qy = y + Math.sin(rad) * len * 1.05;
      return frond(p, x, y, qx, qy, ex, ey, 3.4 * s, i % 2 ? color : light(color, 0.12));
    })
    .join("");
}

/** Maison à colombages / crépie : mur ombré d'un côté, toit de tuiles débordant, fenêtres, cheminée. */
function house(
  p: Pen,
  x: number,
  y: number,
  s: number,
  wall: string,
  roof: string,
  r: () => number,
): string {
  const w = (30 + r() * 12) * s;
  const h = (22 + r() * 6) * s;
  const out: string[] = [
    p.rect(x, y - h, w, h, 0, { fill: wall }),
    p.rect(x + w * 0.62, y - h, w * 0.38, h, 0, flat(shade(wall, 0.18), 0.8)),
  ];
  if (r() < 0.6)
    out.push(p.rect(x + w * 0.7, y - h - 14 * s, 5 * s, 12 * s, 0, { fill: shade(wall, 0.2) }));
  const ov = 4 * s;
  const apex = y - h - 16 * s;
  out.push(
    p.path(
      `M${f1(x - ov)} ${f1(y - h + 2)} L${f1(x + w / 2)} ${f1(apex)} L${f1(x + w + ov)} ${f1(y - h + 2)} Z`,
      { fill: roof },
    ),
  );
  for (let k = 1; k < 4; k++) {
    const t = k / 4;
    out.push(
      p.path(
        `M${f1(x - ov + (w / 2 + ov) * t)} ${f1(y - h + 2 - (y - h + 2 - apex) * t)} L${f1(x + w + ov - (w / 2 + ov) * t)} ${f1(y - h + 2 - (y - h + 2 - apex) * t)}`,
        { fill: "none", stroke: shade(roof, 0.3), line: 0.8, cel: false },
      ),
    );
  }
  out.push(
    p.rect(x + w * 0.15, y - h * 0.62, 6 * s, 6 * s, 0.5, { fill: "#3e3a44", line: p.lw * 0.8 }),
    p.rect(x + w * 0.15 - 2 * s, y - h * 0.62, 2 * s, 6 * s, 0, flat("#6a8a5a")),
    p.rect(x + w * 0.42, y - 11 * s, 7 * s, 11 * s, 1, { fill: C.wood }),
  );
  return out.join("");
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
    farAmp: 80,
    backdrop: (p) => {
      const [left, right] = SCENERY_ANCHORS.prehistory?.craters ?? [];
      const body = mixColor("#c98a6a", "#6a3e30", 0.45);
      return (
        (left
          ? volcano(p, left.x, 520, 520 - left.y, 300, mixColor(body, "#c98a6a", 0.35), 3)
          : "") + (right ? volcano(p, right.x, 520, 520 - right.y, 360, body, 7) : "")
      );
    },
    fore: (p, r) => {
      const out: string[] = [];
      for (let i = 0; i < 7; i++)
        out.push(rock(p, r() * BG.w, 592, 1 + r() * 0.9, "#8a7e70", "#6a8a3a"));
      // prêles : tiges segmentées
      for (let i = 0; i < 10; i++) {
        const x = r() * BG.w;
        for (let k = 0; k < 4; k++) {
          const sx = x + k * 4;
          const h = 16 + r() * 14;
          out.push(p.line(sx, 591, sx + (k - 1.5) * 2, 591 - h, 1.6, "#6e9a3e"));
          for (let n = 1; n < 4; n++)
            out.push(p.line(sx - 2, 591 - (h * n) / 4, sx + 2, 591 - (h * n) / 4, 1, "#3e5a24"));
        }
      }
      for (let i = 0; i < 16; i++) {
        const x = r() * BG.w;
        out.push(fern(p, x, 591, 0.75 + r() * 0.6, i % 2 ? "#5c8a36" : "#4a7a2e"));
      }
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
      const trees: [number, number, number][] = [];
      for (let i = 0; i < 16; i++) trees.push([r() * BG.w, 560 + r() * 20, 0.9 + r() * 0.6]);
      trees.sort((a, b) => a[1] - b[1]);
      for (const [x, y, s] of trees)
        out.push(palm(p, x, y, s, x % 3 < 1.5 ? "#4f7a33" : "#5a8a3a", "#8a6a42"));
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
    farAmp: 110,
    backdrop: (p) =>
      (
        [
          [140, 200, 220],
          [430, 280, 260],
          [720, 190, 200],
          [1240, 250, 250],
          [1590, 215, 230],
        ] as const
      )
        .map(([x, h, w], k) =>
          mountain(p, x, 500, h, w, k % 2 ? "#a9bfcf" : "#9db4c6", 11 + k, "#f4f8fb"),
        )
        .join(""),
    fore: (p, r) => {
      const out: string[] = [];
      // carrés de blé : touffes d'épis
      for (let i = 0; i < 4; i++) {
        const x0 = r() * (BG.w - 200);
        out.push(
          p.path(
            `M${x0} 591 L${x0 + 14} 580 L${x0 + 166} 580 L${x0 + 180} 591 Z`,
            flat("#c9a24a", 0.8),
          ),
        );
        for (let k = 0; k < 16; k++) {
          const x = x0 + 8 + k * 10.5 + (r() - 0.5) * 4;
          const h = 14 + r() * 6;
          const tip = x + (r() - 0.3) * 4;
          out.push(
            p.line(x, 591, tip, 591 - h, 1, "#b8903a"),
            p.ellipse(tip, 591 - h - 3, 1.8, 4.2, { fill: "#e8c860", line: 0.6 }),
          );
        }
      }
      // clôture : poteaux et deux lisses, par tronçons
      for (let x = 30; x < BG.w - 120; x += 180 + r() * 120) {
        const n = 3 + Math.floor(r() * 3);
        const end = x + (n - 1) * 30;
        for (let k = 0; k < n; k++)
          out.push(p.rect(x + k * 30 - 2.5, 568, 5, 23, 1, { fill: C.woodLight, line: 0.8 }));
        out.push(
          p.rect(x - 4, 573, end - x + 8, 3, 1, { fill: C.wood, line: 0.7 }),
          p.rect(x - 4, 582, end - x + 8, 3, 1, { fill: C.wood, line: 0.7 }),
        );
        x = end;
      }
      // bottes de foin
      for (let i = 0; i < 4; i++) {
        const x = r() * BG.w;
        out.push(
          p.ellipse(x, 584, 13, 8, { fill: "#d9b45a" }),
          p.line(x - 9, 580, x + 9, 580, 0.8, "#a8843a"),
          p.line(x - 10, 586, x + 10, 586, 0.8, "#a8843a"),
        );
      }
      for (let i = 0; i < 10; i++)
        out.push(
          bush(p, r() * BG.w, 592, 0.8 + r() * 0.5, "#4f8a3e", i % 3 ? undefined : "#f4e27a"),
        );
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
      const anchors = SCENERY_ANCHORS.medieval;
      // château lointain : enceinte crénelée, donjon, deux tours à poivrière et bannières
      const cx = 1020;
      const wall = "#8ea5b2";
      const roof = "#6f7f9a";
      out.push(p.rect(cx - 60, 390, 120, 80, 0, flat(wall)));
      for (let i = 0; i < 7; i++) out.push(p.rect(cx - 60 + i * 18, 380, 11, 12, 0, flat(wall)));
      // donjon (sa cheminée fume côté client)
      out.push(
        p.rect(cx - 26, 350, 44, 50, 0, flat(light(wall, 0.08))),
        p.rect(cx - 14, 342, 6, 12, 0, flat(shade(wall, 0.15))),
      );
      for (let i = 0; i < 4; i++)
        out.push(p.rect(cx - 26 + i * 12, 343, 8, 9, 0, flat(light(wall, 0.08))));
      for (const dx of [-70, 60]) {
        out.push(
          p.rect(cx + dx, 340, 26, 130, 0, flat(wall)),
          p.rect(cx + dx, 340, 9, 130, 0, flat(light(wall, 0.15))),
          p.path(`M${cx + dx - 5} 340 L${cx + dx + 13} 304 L${cx + dx + 31} 340 Z`, flat(roof)),
          p.path(
            `M${cx + dx - 5} 340 L${cx + dx + 13} 304 L${cx + dx + 10} 340 Z`,
            flat(light(roof, 0.18)),
          ),
          p.rect(cx + dx + 10, 370, 6, 12, 3, flat("#3e4a5c")),
          p.rect(cx + dx + 10, 410, 6, 12, 3, flat("#3e4a5c")),
        );
      }
      // mâts des bannières (le tissu flotte côté client)
      for (const b of anchors?.banners ?? [])
        out.push(p.line(b.x, 306, b.x, b.y - 2, 1.6, "#4a3a2e"));
      // porte et fenêtres de l'enceinte
      out.push(
        p.path(
          `M${cx - 12} 470 L${cx - 12} 446 Q${cx} 434 ${cx + 12} 446 L${cx + 12} 470 Z`,
          flat("#3e4a5c"),
        ),
      );
      // moulin sur la colline (ses ailes tournent côté client)
      for (const m of anchors?.windmills ?? []) {
        out.push(
          p.path(
            `M${m.x - 16} ${m.y + 66} L${m.x - 10} ${m.y + 4} L${m.x + 10} ${m.y + 4} L${m.x + 16} ${m.y + 66} Z`,
            flat("#c9b79a"),
          ),
          p.path(
            `M${m.x - 16} ${m.y + 66} L${m.x - 10} ${m.y + 4} L${m.x - 2} ${m.y + 4} L${m.x - 4} ${m.y + 66} Z`,
            flat(light("#c9b79a", 0.2)),
          ),
          p.path(
            `M${m.x - 13} ${m.y + 6} L${m.x} ${m.y - 12} L${m.x + 13} ${m.y + 6} Z`,
            flat("#8a5a4a"),
          ),
          p.rect(m.x - 4, m.y + 46, 8, 20, 3, flat("#5a4030")),
        );
      }
      // chaumière et sa cheminée (fumée côté client)
      const hut = anchors?.smokes?.[1];
      if (hut) {
        out.push(
          p.rect(hut.x - 30, hut.y + 26, 44, 34, 0, flat("#cdbb98")),
          p.path(
            `M${hut.x - 36} ${hut.y + 28} L${hut.x - 8} ${hut.y + 6} L${hut.x + 20} ${hut.y + 28} Z`,
            flat("#b08a4a"),
          ),
          p.rect(hut.x - 3, hut.y, 7, 16, 0, flat("#7a6a5a")),
        );
      }
      const woods: [number, number, number, number][] = [];
      for (let i = 0; i < 24; i++) woods.push([r() * BG.w, 565 + r() * 20, 0.9 + r() * 0.6, i]);
      woods.sort((a, b) => a[1] - b[1]);
      for (const [x, y, s, i] of woods)
        out.push(
          i % 4 === 0
            ? pine(p, x, y, s * 0.9, "#2f6a3a", C.wood)
            : tree(p, x, y, s, i % 3 ? "#4f8a3e" : "#3f7a36", C.wood),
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
    farAmp: 120,
    backdrop: (p) =>
      (
        [
          [260, 170, 300],
          [760, 220, 320],
          [1320, 190, 300],
        ] as const
      )
        .map(([x, h, w], k) => mountain(p, x, 500, h, w, k % 2 ? "#d2b496" : "#c7a88a", 21 + k))
        .join(""),
    fore: (p, r) => {
      const out: string[] = [];
      // rangs de vigne : piquets, fil, ceps feuillus et grappes
      for (let i = 0; i < 3; i++) {
        const x0 = r() * (BG.w - 260);
        out.push(p.line(x0, 575, x0 + 220, 575, 0.8, "#5a4030"));
        for (let k = 0; k <= 11; k++) {
          const x = x0 + k * 20;
          out.push(p.rect(x - 1.2, 572, 2.4, 19, 0.6, { fill: C.wood, line: 0.6 }));
          if (k === 11) break;
          const vr = rng(Math.floor(x * 7));
          out.push(
            foliage(
              p,
              [
                [x + 6, 577, 5],
                [x + 13, 576, 5.5],
                [x + 10, 581, 4.6],
              ],
              "#6f8a3a",
              vr,
            ),
          );
          if (vr() < 0.6)
            for (const [gx, gy] of [
              [0, 0],
              [2.2, 0],
              [1.1, 2],
              [1.1, 4],
            ] as const)
              out.push(p.circle(x + 9 + gx, 584 + gy, 1.4, { fill: "#6a3a7a", line: 0.5 }));
        }
      }
      // fontaine : vasque à deux étages, jets d'eau
      const fx = BG.w * 0.22;
      const stone = "#d6c8a8";
      out.push(
        p.path(`M${fx - 26} 591 L${fx - 22} 578 L${fx + 22} 578 L${fx + 26} 591 Z`, {
          fill: stone,
        }),
        p.ellipse(fx, 578, 24, 4, { fill: "#7ab4c8" }),
        p.rect(fx - 3, 556, 6, 22, 1, { fill: stone }),
        p.path(`M${fx - 12} 556 Q${fx} 564 ${fx + 12} 556 Z`, { fill: stone }),
        p.ellipse(fx, 556, 12, 2.4, { fill: "#7ab4c8" }),
        p.circle(fx, 550, 3.4, { fill: stone }),
      );
      for (const d of [-1, 1])
        out.push(
          p.path(`M${fx} 548 Q${fx + d * 10} 540 ${fx + d * 14} 556`, {
            fill: "none",
            stroke: "#bfe4f0",
            line: 1.2,
            cel: false,
            opacity: 0.85,
          }),
          p.path(`M${fx + d * 12} 557 Q${fx + d * 20} 562 ${fx + d * 21} 577`, {
            fill: "none",
            stroke: "#bfe4f0",
            line: 1,
            cel: false,
            opacity: 0.8,
          }),
        );
      for (let i = 0; i < 8; i++)
        out.push(
          bush(p, r() * BG.w, 592, 0.7 + r() * 0.5, "#6f8a3a", i % 2 ? "#e88a9a" : undefined),
        );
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
      // moulins à vent : tour et toit (les ailes tournent côté client)
      for (const m of SCENERY_ANCHORS.renaissance?.windmills ?? []) {
        const x = m.x;
        const y = m.y + 66;
        out.push(
          p.path(
            `M${x - 15} ${y} L${x - 9} ${y - 70} L${x + 9} ${y - 70} L${x + 15} ${y} Z`,
            flat("#b08a6a"),
          ),
          p.path(
            `M${x - 15} ${y} L${x - 9} ${y - 70} L${x - 2} ${y - 70} L${x - 4} ${y} Z`,
            flat(light("#b08a6a", 0.2)),
          ),
          p.path(`M${x - 12} ${y - 70} L${x} ${y - 86} L${x + 12} ${y - 70} Z`, flat("#8a5a4a")),
          p.rect(x - 3.5, y - 18, 7, 18, 3, flat("#5a4030")),
        );
      }
      const walls = ["#e3cfa4", "#d9b98a", "#ead8b4"];
      for (let i = 0; i < 9; i++) {
        const x = 150 + r() * (BG.w - 300);
        out.push(
          house(p, x, 558, 0.9, walls[i % 3] ?? "#e3cfa4", i % 2 ? "#b5523e" : "#a8462f", r),
        );
      }
      const grove: [number, number, number, number][] = [];
      for (let i = 0; i < 18; i++) grove.push([r() * BG.w, 568 + r() * 18, 0.85 + r() * 0.5, i]);
      grove.sort((a, b) => a[1] - b[1]);
      for (const [x, y, s, i] of grove)
        out.push(
          i % 3 === 0 ? cypress(p, x, y, s, "#3e5a2a") : tree(p, x, y, s, "#6f8a3a", C.wood),
        );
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
      // arbres calcinés
      for (let i = 0; i < 5; i++) {
        const x = r() * BG.w;
        const h = 30 + r() * 20;
        out.push(
          p.path(`M${x - 4} 591 L${x - 1.5} ${591 - h} L${x + 1.5} ${591 - h} L${x + 4} 591 Z`, {
            fill: "#3a322c",
          }),
          p.stroke(x, 591 - h * 0.6, x - 10, 591 - h * 0.85, 1.6, "#3a322c"),
          p.stroke(x, 591 - h * 0.75, x + 9, 591 - h, 1.4, "#3a322c"),
        );
      }
      // sacs de sable
      for (let i = 0; i < 4; i++) {
        const x = r() * BG.w;
        for (const [dx, dy] of [
          [0, 0],
          [14, 0],
          [28, 0],
          [7, -7],
          [21, -7],
        ] as const)
          out.push(p.ellipse(x + dx, 587 + dy, 8, 4.2, { fill: "#a8986a" }));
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
      // foyers d'incendie au pied des colonnes de fumée (la fumée est animée côté client)
      for (const f of SCENERY_ANCHORS.modern?.smokes ?? []) {
        out.push(
          p.ellipse(f.x, f.y + 6, 22, 7, flat("#ff7a2a", 0.35)),
          p.ellipse(f.x, f.y + 4, 10, 4, flat("#ffd27a", 0.6)),
        );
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
    sky: (p) => {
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
      // grandes antennes : leur balise clignote côté client
      for (const b of SCENERY_ANCHORS.future?.beacons ?? []) {
        out.push(
          p.path(
            `M${b.x - 10} 530 L${b.x - 2} ${b.y + 6} L${b.x + 2} ${b.y + 6} L${b.x + 10} 530 Z`,
            flat("#241f4c"),
          ),
          p.line(b.x, b.y + 6, b.x, b.y, 1.6, "#241f4c"),
        );
        for (let y = b.y + 60; y < 520; y += 70)
          out.push(p.rect(b.x - 6, y, 12, 2, 1, flat(C.glow, 0.5)));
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
  if (theme.sky) parts.push(theme.sky(p, r));
  if (theme.backdrop) {
    parts.push(theme.backdrop(p, r));
    // voile de brume sur l'arrière-plan : il recule derrière la crête lointaine
    const veil = defs.gradient(`veil${seed}`, [
      [0, theme.skyLow, 0],
      [1, theme.skyLow, 0.35],
    ]);
    parts.push(`<rect x="0" y="150" width="${BG.w}" height="${BG.ground - 150}" fill="${veil}"/>`);
  }
  parts.push(p.path(ridge(470, theme.farAmp ?? 170, 0.0026, seed, 18), flat(theme.far)));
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
