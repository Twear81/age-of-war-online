/**
 * Bases (une par âge et par camp) : façade tournée vers la droite, ancrage bas-centre. Le flanc droit
 * porte des consoles aux hauteurs des emplacements de tourelle du client (BaseView). Les drapeaux,
 * tentures et lumières prennent la couleur du camp (bleu pour le joueur 1, rouge pour le joueur 2).
 */
import { AGES } from "@aow/shared";
import { C } from "./palette";
import { Defs, g, light, Pen, shade } from "./svg";
import type { StaticArt } from "./turrets";

export const BASE_BOX = { w: 160, h: 245 };
/** Hauteurs des emplacements (repris de BaseView : -62 - i × 38) et abscisse de la console. */
const SLOT_Y = [-62, -100, -138, -176];
const SLOT_X = 55;

/** Couleurs d'un camp : tissu, peinture, lumière. */
export interface Team {
  main: string;
  dark: string;
  pale: string;
  glow: string;
}

export const TEAMS: readonly [Team, Team] = [
  { main: "#3a74c9", dark: "#24477e", pale: "#a9cdf5", glow: "#6fc6ff" },
  { main: "#c9453b", dark: "#7e2622", pale: "#f5b3a6", glow: "#ff8a5c" },
];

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
    p.circle(x, y - 17, 7, { fill: "#ffb347", opacity: 0.3, line: 0, cel: false }) +
    p.path(
      `M${x - 2.4} ${y - 14} Q${x - 3} ${y - 19} ${x} ${y - 23} Q${x + 3} ${y - 19} ${x + 2.4} ${y - 14} Z`,
      { fill: "#ffcf5a", stroke: "#e2662c", line: 0.8, cel: false },
    )
  );
}

/** Drapeau ondulant fixé au mât en (x, top) : le bord gauche colle au mât. */
function flag(p: Pen, x: number, top: number, w: number, h: number, color: string): string {
  const q = w / 4;
  return p.path(
    `M${x} ${top} Q${x + q} ${top - 3} ${x + 2 * q} ${top} Q${x + 3 * q} ${top + 3} ${x + w} ${top + 1}` +
      ` L${x + w - 4} ${top + h / 2 + 1} L${x + w} ${top + h + 1}` +
      ` Q${x + 3 * q} ${top + h + 3} ${x + 2 * q} ${top + h} Q${x + q} ${top + h - 3} ${x} ${top + h} Z`,
    { fill: color },
  );
}

/** Mât planté (base posée sur `foot`) avec drapeau et pommeau. */
function pole(
  p: Pen,
  x: number,
  foot: number,
  height: number,
  team: Team,
  metal: string = C.gold,
): string {
  const top = foot - height;
  return (
    p.stroke(x, foot, x, top, 1.6, C.wood) +
    p.circle(x, top - 1.5, 2, { fill: metal }) +
    flag(p, x + 1, top + 1, 26, 15, team.main) +
    p.path(`M${x + 6} ${top + 5} L${x + 18} ${top + 5}`, {
      fill: "none",
      stroke: team.pale,
      line: 1.6,
    })
  );
}

/** Tenture verticale accrochée à une tringle (pointe en bas). */
function banner(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  team: Team,
  emblem: string = C.gold,
) {
  return (
    p.stroke(x - w / 2 - 3, y, x + w / 2 + 3, y, 1.4, C.wood) +
    p.path(
      `M${x - w / 2} ${y} L${x + w / 2} ${y} L${x + w / 2} ${y + h} L${x} ${y + h + 7} L${x - w / 2} ${y + h} Z`,
      { fill: team.main },
    ) +
    p.path(`M${x - w / 2 + 2} ${y + 4} L${x + w / 2 - 2} ${y + 4}`, {
      fill: "none",
      stroke: team.pale,
      line: 1.2,
    }) +
    p.circle(x, y + h / 2 + 1, w * 0.22, { fill: emblem })
  );
}

/** Appareil de pierres : rangées décalées, joints verticaux alternés. */
function masonry(p: Pen, x: number, y: number, w: number, h: number, row: number, color: string) {
  let d = "";
  const rows = Math.floor(h / row);
  for (let r = 1; r < rows; r++) d += `M${x} ${y + r * row} L${x + w} ${y + r * row} `;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? row * 0.9 : 0;
    for (let cx = x + off + row * 1.8; cx < x + w - 2; cx += row * 1.8)
      d += `M${cx} ${y + r * row} L${cx} ${y + (r + 1) * row} `;
  }
  return p.path(d, { fill: "none", stroke: color, line: 0.6, opacity: 0.8 });
}

/** Fenêtre éclairée (arc en plein cintre). */
function litWindow(p: Pen, x: number, y: number, w: number, h: number, frame: string): string {
  const r = w / 2;
  return (
    p.path(
      `M${x - r} ${y} L${x - r} ${y - h + r} Q${x} ${y - h - r * 0.6} ${x + r} ${y - h + r} L${x + r} ${y} Z`,
      {
        fill: "#ffcf6a",
        cel: false,
        stroke: frame,
      },
    ) +
    p.path(`M${x} ${y} L${x} ${y - h} M${x - r} ${y - h * 0.45} L${x + r} ${y - h * 0.45}`, {
      fill: "none",
      stroke: frame,
      line: 1,
    })
  );
}

function grass(p: Pen, x0: number, x1: number): string {
  let d = "";
  for (let x = x0; x < x1; x += 5) d += `M${x} 0 L${x + 1.5} -4 L${x + 3} 0 `;
  return p.path(d, { fill: "#5f8a3a", line: 0.6, cel: false });
}

type Draw = (p: Pen, t: Team) => string;

const DRAW: Record<string, Draw> = {
  prehistory: (p, t) =>
    // échafaudage de rondins côté ennemi, lié par des cordes
    [36, 47].map((x) => p.stroke(x, 0, x, -192, 3.2, C.wood)).join("") +
    [-40, -90, -140, -186]
      .map((y) => p.path(`M34 ${y} L49 ${y - 4}`, { fill: "none", stroke: C.rope, line: 1.6 }))
      .join("") +
    // colline rocheuse en strates
    p.path("M-78 0 Q-82 -58 -64 -104 Q-50 -146 -18 -158 Q18 -166 34 -128 Q44 -96 44 -60 L46 0 Z", {
      fill: C.stone,
    }) +
    p.path("M-70 -60 Q-40 -74 -6 -66 Q22 -60 42 -70 L44 -46 Q14 -40 -10 -48 Q-44 -54 -74 -40 Z", {
      fill: shade(C.stone, 0.18),
      line: 0.8,
    }) +
    p.path(
      "M-56 -118 Q-36 -130 -10 -122 Q14 -116 30 -124 L34 -108 Q8 -102 -14 -108 Q-40 -114 -62 -104 Z",
      {
        fill: light(C.stone, 0.15),
        line: 0.8,
      },
    ) +
    // mousse
    p.path("M-48 -146 Q-34 -160 -18 -158 Q-4 -162 8 -158 Q-6 -150 -22 -150 Q-36 -146 -48 -146 Z", {
      fill: "#6f9a4a",
      line: 0.8,
    }) +
    // peinture rupestre (mains) couleur du clan
    [
      [-52, -88],
      [-40, -94],
      [16, -96],
    ]
      .map(([x = 0, y = 0]) =>
        g(
          x,
          y,
          -8,
          p.ellipse(0, 0, 3.6, 4.4, { fill: t.main, cel: false, line: 0, opacity: 0.85 }),
          ...[-3, -1.2, 0.6, 2.4].map((fx) => p.line(fx, -3, fx * 1.3, -8, 1.5, t.main)),
        ),
      )
      .join("") +
    // entrée de la grotte avec lueur du feu
    p.path("M-32 0 Q-32 -50 -6 -52 Q20 -50 20 0 Z", { fill: "#2a1d1a" }) +
    p.ellipse(-6, -8, 20, 10, { fill: "#ff8a3a", opacity: 0.35, line: 0, cel: false }) +
    p.path("M-12 -2 L-6 -16 L0 -2 Z M-9 -2 L-6 -10 L-3 -2 Z", {
      fill: "#ffcf5a",
      cel: false,
      line: 0.6,
    }) +
    p.path("M-28 0 Q-28 -44 -6 -46", { fill: "none", stroke: "#ff9a4a", line: 1, opacity: 0.5 }) +
    // tente en peau sur le flanc, rayée aux couleurs du clan
    p.path("M-78 -28 L-62 -66 L-46 -28 Z", { fill: C.furLight }) +
    p.path("M-71 -45 L-53 -45 M-74 -36 L-50 -36", { fill: "none", stroke: t.main, line: 2.6 }) +
    p.path("M-62 -66 L-66 -74 M-62 -66 L-58 -75", { fill: "none", stroke: C.wood, line: 1.6 }) +
    // palissade de pieux
    [-70, -63, -56, 22, 29]
      .map((x, i) =>
        p.path(
          `M${x - 3.4} 0 L${x - 3.4} ${-30 - (i % 2) * 6} L${x} ${-36 - (i % 2) * 6} L${x + 3.4} ${-30 - (i % 2) * 6} L${x + 3.4} 0 Z`,
          { fill: C.woodLight },
        ),
      )
      .join("") +
    p.path("M-74 -18 L-52 -20 M18 -18 L33 -20", { fill: "none", stroke: C.rope, line: 1.4 }) +
    // crânes sur la palissade
    [-63, 29].map((x) => p.circle(x, -40, 3.4, { fill: C.bone })).join("") +
    // tas de bois
    p.path("M-52 0 L-46 -8 L-38 -8 L-32 0 Z", { fill: C.wood }) +
    // totem au sommet : mât, crâne, plumes du clan, peau-bannière accrochée
    p.stroke(-14, -158, -14, -206, 2.6, C.wood) +
    p.path("M-14 -198 L4 -196 Q2 -186 6 -176 L-14 -180 Z", { fill: t.main }) +
    p.path("M-12 -192 L2 -191 M-12 -185 L3 -184", { fill: "none", stroke: t.pale, line: 1.2 }) +
    p.circle(-14, -210, 6.4, { fill: C.bone }) +
    p.circle(-11.8, -211, 1.6, { fill: C.eye, cel: false, line: 0 }) +
    p.circle(-16.4, -211, 1.6, { fill: C.eye, cel: false, line: 0 }) +
    [-30, 0, 30]
      .map((a) =>
        g(-14, -214, a, p.path("M0 0 Q-2.4 -6 0 -12 Q2.4 -6 0 0 Z", { fill: t.main, line: 0.7 })),
      )
      .join("") +
    p.path("M-26 -200 Q-14 -194 -2 -200", { fill: "none", stroke: C.bone, line: 2.2 }) +
    torch(p, -42, -2) +
    torch(p, 24, -2) +
    grass(p, -80, 50) +
    brackets(p, C.wood, 36),

  medieval: (p, t) =>
    // socle et donjon en pierre de taille
    p.path("M-52 0 L-50 -16 L50 -16 L52 0 Z", { fill: C.stoneDark }) +
    p.rect(-46, -168, 92, 152, 2, { fill: C.stone }) +
    masonry(p, -46, -168, 92, 152, 11, C.stoneDark) +
    // chemin de ronde en encorbellement + merlons attachés
    p.path("M-50 -168 L50 -168 L48 -160 L-48 -160 Z", { fill: C.stoneDark }) +
    [-50, -26, -2, 22, 38].map((x) => p.rect(x, -184, 12, 16, 1, { fill: C.stone })).join("") +
    // échauguettes en bois du camp entre les merlons
    [-38, 10]
      .map((x) =>
        p.path(`M${x} -168 L${x + 12} -168 L${x + 10} -160 L${x + 2} -160 Z`, {
          fill: t.main,
          line: 0.7,
        }),
      )
      .join("") +
    // mât planté SUR un merlon, drapeau du camp
    pole(p, -44, -184, 34, t) +
    // tenture du camp sous le chemin de ronde
    banner(p, 4, -156, 18, 36, t) +
    // fenêtres éclairées
    litWindow(p, -22, -96, 9, 18, C.wood) +
    litWindow(p, 28, -96, 9, 18, C.wood) +
    litWindow(p, 28, -132, 9, 18, C.wood) +
    // porte : arc de pierre, vantaux de bois, herse relevée
    p.path("M-20 0 L-20 -38 Q0 -58 20 -38 L20 0 Z", { fill: C.stoneDark }) +
    p.path("M-16 0 L-16 -36 Q0 -52 16 -36 L16 0 Z", { fill: C.wood }) +
    p.path("M0 0 L0 -46 M-16 -14 L16 -14 M-16 -28 L16 -28", {
      fill: "none",
      stroke: shade(C.wood, 0.4),
      line: 1,
    }) +
    p.path("M-14 -40 L14 -40", { fill: "none", stroke: C.steelDark, line: 2 }) +
    Array.from({ length: 5 }, (_, i) =>
      p.line(-12 + i * 6, -50, -12 + i * 6, -40, 1.6, C.steelDark),
    ).join("") +
    // écu au-dessus de la porte
    p.path("M-7 -66 L7 -66 L7 -58 Q0 -50 -7 -58 Z", { fill: t.main }) +
    p.path("M-7 -62 L7 -62", { fill: "none", stroke: C.gold, line: 1.4 }) +
    torch(p, -28, -16) +
    torch(p, 28, -16) +
    // lierre au pied
    p.path("M-46 -16 Q-40 -40 -44 -60 Q-36 -44 -34 -16 Z", { fill: "#557f3a", line: 0.7 }) +
    grass(p, -60, 60) +
    brackets(p, C.stoneDark, 46),

  renaissance: (p, t) =>
    // bastion à talus
    p.path("M-76 0 L-62 -64 L62 -64 L76 0 Z", { fill: C.stone }) +
    masonry(p, -70, -64, 140, 64, 10, C.stoneDark) +
    p.path("M-64 -64 L64 -64 L62 -70 L-62 -70 Z", { fill: light(C.stone, 0.1) }) +
    // embrasures à canon
    [-48, 48]
      .map(
        (x) =>
          p.circle(x, -34, 5.4, { fill: "#2a2024" }) +
          p.rect(x - 1, -36, 10 * Math.sign(x), 4, 1.5, { fill: C.iron }),
      )
      .join("") +
    // corps de logis en pierre blonde avec pilastres
    p.rect(-44, -170, 88, 106, 2, { fill: "#d2bd92" }) +
    [-44, -15, 14, 40]
      .map((x) => p.rect(x, -170, 5, 106, 0, { fill: shade("#d2bd92", 0.12), line: 0.7 }))
      .join("") +
    p.path("M-48 -120 L48 -120 L46 -116 L-46 -116 Z", { fill: C.stone }) +
    // fenêtres à petits carreaux, éclairées
    [-30, 0, 28]
      .map((x) =>
        [-128, -92]
          .map(
            (y) =>
              p.rect(x - 6, y - 18, 12, 18, 1.5, { fill: "#ffd27a", cel: false }) +
              p.path(`M${x - 6} ${y - 9} L${x + 6} ${y - 9} M${x} ${y - 18} L${x} ${y}`, {
                fill: "none",
                stroke: C.wood,
                line: 1,
              }) +
              p.rect(x - 8, y, 16, 2.6, 0.8, { fill: C.stone, line: 0.6 }),
          )
          .join(""),
      )
      .join("") +
    // balcon et auvent rayé du camp
    p.rect(-24, -76, 48, 4, 1, { fill: C.wood }) +
    Array.from({ length: 7 }, (_, i) =>
      p.line(-22 + i * 7.3, -76, -22 + i * 7.3, -68, 1.2, C.wood),
    ).join("") +
    // corniche, dôme couleur du camp, lanternon
    p.path("M-50 -168 L50 -168 L46 -178 L-46 -178 Z", { fill: C.stone }) +
    p.path("M-38 -178 Q-38 -212 0 -214 Q38 -212 38 -178 Z", { fill: t.main }) +
    [-22, 0, 22]
      .map((x) =>
        p.path(`M${x * 1.4} -178 Q${x} -200 0 -213`, { fill: "none", stroke: t.dark, line: 1 }),
      )
      .join("") +
    p.rect(-5, -222, 10, 9, 1, { fill: "#d2bd92" }) +
    p.path("M-7 -222 L0 -228 L7 -222 Z", { fill: C.brass }) +
    // drapeau sur le lanternon
    pole(p, 0, -228, 22, t, C.brass) +
    // grande porte cochère
    p.path("M-16 -64 L-16 -94 Q0 -108 16 -94 L16 -64 Z", { fill: C.stoneDark }) +
    p.path("M-12 -64 L-12 -92 Q0 -102 12 -92 L12 -64 Z", { fill: C.wood }) +
    p.path("M0 -64 L0 -100", { fill: "none", stroke: shade(C.wood, 0.4), line: 1 }) +
    // tentures du camp de part et d'autre
    banner(p, -30, -164, 10, 26, t, C.brass) +
    banner(p, 30, -164, 10, 26, t, C.brass) +
    // boulets empilés
    [
      [-60, -4],
      [-53, -4],
      [-56.5, -10],
    ]
      .map(([x = 0, y = 0]) => p.circle(x, y, 3.6, { fill: C.iron }))
      .join("") +
    brackets(p, C.wood, 44),

  modern: (p, t) =>
    // tour de commandement en béton
    p.rect(-46, -172, 92, 172, 2, { fill: "#a3a294" }) +
    Array.from({ length: 7 }, (_, i) =>
      p.path(`M-46 ${-24 - i * 22} L46 ${-24 - i * 22}`, {
        fill: "none",
        stroke: "#7e7d70",
        line: 0.7,
      }),
    ).join("") +
    // bandeau couleur du camp et chevrons
    p.rect(-46, -48, 92, 10, 0, { fill: t.main }) +
    Array.from({ length: 6 }, (_, i) =>
      p.line(-42 + i * 16, -48, -36 + i * 16, -38, 3, t.dark),
    ).join("") +
    // meurtrières éclairées
    [-152, -122, -92]
      .map(
        (y) =>
          p.rect(-36, y, 58, 8, 1.4, { fill: "#2a2f36" }) +
          p.rect(-32, y + 2, 20, 3, 0.8, { fill: "#ffd76a", cel: false, line: 0, opacity: 0.9 }) +
          p.rect(-4, y + 2, 10, 3, 0.8, { fill: "#ffd76a", cel: false, line: 0, opacity: 0.6 }),
      )
      .join("") +
    // insigne peint (étoile dans un cercle) du camp
    p.circle(30, -128, 9, { fill: t.main }) +
    p.path(
      "M30 -135 L32 -130 L37 -130 L33 -127 L34.6 -122 L30 -125 L25.4 -122 L27 -127 L23 -130 L28 -130 Z",
      { fill: "#f3ecdc", line: 0.6, cel: false },
    ) +
    // porte blindée
    p.rect(-18, -32, 36, 32, 2, { fill: C.gunmetal }) +
    p.path("M0 -32 L0 0 M-18 -16 L18 -16", { fill: "none", stroke: C.black, line: 1 }) +
    p.circle(-4, -16, 1.4, { fill: "#d8b84a", cel: false, line: 0 }) +
    // gyrophare au-dessus de la porte
    p.rect(-4, -40, 8, 5, 1.4, { fill: t.glow, cel: false }) +
    p.circle(0, -38, 7, { fill: t.glow, opacity: 0.3, line: 0, cel: false }) +
    // sacs de sable
    [-64, -52, -40, 40, 52, 64, -58, -46, 46, 58]
      .map((x, i) => p.ellipse(x, i < 6 ? -4 : -11, 7, 4.4, { fill: C.khaki }))
      .join("") +
    // toit : parapet, radar, antenne, mât et drapeau
    p.rect(-48, -178, 96, 8, 1, { fill: "#8a897c" }) +
    p.stroke(-26, -178, -26, -196, 1.4, C.gunmetal) +
    g(
      -26,
      -198,
      -20,
      p.path("M-13 -4 Q0 7 13 -4 Q0 0 -13 -4 Z", { fill: C.armorMid }),
      p.line(0, 0, 0, -7, 0.9, C.black),
    ) +
    p.line(24, -178, 24, -214, 0.9, C.black) +
    p.circle(24, -215, 1.8, { fill: "#ff4a3a", cel: false, line: 0.5 }) +
    pole(p, 4, -178, 30, t, C.armorMid) +
    brackets(p, C.gunmetal, 46),

  future: (p, t) =>
    // fût effilé à double coque
    p.path("M-52 0 L-42 -176 Q0 -198 42 -176 L50 0 Z", { fill: C.armor }) +
    p.path("M-38 0 L-30 -160 Q0 -176 30 -160 L36 0 Z", {
      fill: light(C.armorMid, 0.25),
      line: 0.8,
    }) +
    // colonne d'énergie du camp
    p.path("M-5 -8 L-3 -168 L5 -168 L7 -8 Z", { fill: t.glow, cel: false, line: p.lw * 0.7 }) +
    p.path("M-2 -8 L-1 -168 L2 -168 L3 -8 Z", {
      fill: "#ffffff",
      opacity: 0.6,
      line: 0,
      cel: false,
    }) +
    // nervures lumineuses horizontales
    [-60, -100, -140]
      .map(
        (y) =>
          p.path(`M-44 ${y} L44 ${y}`, { fill: "none", stroke: C.armorMid, line: 1.4 }) +
          p.path(`M-30 ${y + 3} L-12 ${y + 3} M14 ${y + 3} L32 ${y + 3}`, {
            fill: "none",
            stroke: t.glow,
            line: 1.6,
          }),
      )
      .join("") +
    // hublots
    [-150, -110]
      .map(
        (y) =>
          p.rect(-28, y, 10, 30, 3, { fill: C.armorDark }) +
          p.rect(-26, y + 3, 6, 24, 2, { fill: C.visor, cel: false, line: 0, opacity: 0.85 }),
      )
      .join("") +
    // sas d'entrée
    p.path("M-22 0 L-20 -32 L20 -32 L22 0 Z", { fill: C.armorDark }) +
    p.rect(-14, -28, 28, 3, 1, { fill: t.glow, cel: false, line: 0 }) +
    p.path("M0 -25 L0 0", { fill: "none", stroke: t.glow, line: 0.8, opacity: 0.7 }) +
    // emblème holographique (losange) du camp
    p.path("M28 -128 L36 -118 L28 -108 L20 -118 Z", {
      fill: t.glow,
      opacity: 0.55,
      cel: false,
      stroke: t.main,
    }) +
    // couronne flottante et noyau
    p.ellipse(0, -204, 30, 7, { fill: "none", stroke: t.glow, line: 2.2, cel: false }) +
    p.ellipse(0, -204, 22, 4.6, { fill: "none", stroke: t.main, line: 1.2, cel: false }) +
    p.circle(0, -204, 12, { fill: t.glow, opacity: 0.3, line: 0, cel: false }) +
    p.circle(0, -204, 6.4, { fill: "#f2fbff", stroke: t.glow, line: 1.2, cel: false }) +
    // socle
    p.path("M-58 0 L-54 -8 L54 -8 L58 0 Z", { fill: C.armorDark }) +
    [-40, -20, 20, 40]
      .map((x) => p.rect(x - 4, -6, 8, 2.4, 1, { fill: t.glow, cel: false, line: 0 }))
      .join("") +
    brackets(p, C.armorMid, 44),
};

/** Nom de fichier d'une base : `<ageId>-<camp>` (0 = bleu, 1 = rouge). */
export const baseName = (ageId: string, seat: 0 | 1) => `${ageId}-${seat}`;

export function baseArts(only?: (id: string) => boolean): Map<string, StaticArt> {
  const out = new Map<string, StaticArt>();
  for (const age of AGES) {
    const draw = DRAW[age.id];
    if (!draw) throw new Error(`Pas de direction artistique pour la base ${age.id}`);
    for (const seat of [0, 1] as const) {
      const name = baseName(age.id, seat);
      if (only && !only(name)) continue;
      const defs = new Defs();
      out.set(name, { ...BASE_BOX, defs, body: draw(new Pen(defs), TEAMS[seat]) });
    }
  }
  return out;
}
