/**
 * Boîte à outils SVG de la direction artistique « cartoon cel-shadé » :
 * - contour sombre unique (même couleur, même épaisseur partout) ;
 * - ombrage à deux tons nets (dégradé à arrêt dur), lumière venant d'en haut à gauche ;
 * - formes arrondies, pas de détail sous l'épaisseur du trait.
 * Les coordonnées sont en unités de monde ; le rendu se fait à RES pixels par unité.
 */

/** Pixels par unité de monde dans les images produites (le client affiche à 1/RES). */
export const RES = 3;
export const OUTLINE = "#1d1724";
/** Épaisseur du contour, en unités de monde. */
export const LINE = 1.05;

// ------------------------------------------------------------------ couleurs

function parse(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex([r, g, b]: [number, number, number]): string {
  const c = (v: number) =>
    Math.round(Math.max(0, Math.min(255, v)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}
export function mixColor(a: string, b: string, t: number): string {
  const x = parse(a);
  const y = parse(b);
  return toHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}
/** Ombre : vers un violet sombre plutôt que le noir (ombres colorées, plus vivantes). */
export const shade = (c: string, t = 0.32) => mixColor(c, "#2a1d3d", t);
export const light = (c: string, t = 0.28) => mixColor(c, "#fff6e0", t);

// ------------------------------------------------------------------ document

/** Accumule les définitions (dégradés) d'un document SVG. */
export class Defs {
  private readonly items = new Map<string, string>();

  /** Remplissage cel-shadé d'une couleur : liseré clair, aplat, ombre franche en bas à droite. */
  cel(color: string, angle: "v" | "h" = "v"): string {
    const id = `c${color.slice(1)}${angle}`;
    if (!this.items.has(id)) {
      const [x2, y2] = angle === "v" ? [0.35, 1] : [1, 0.25];
      this.items.set(
        id,
        `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">` +
          `<stop offset="0" stop-color="${light(color)}"/><stop offset="0.16" stop-color="${light(color)}"/>` +
          `<stop offset="0.16" stop-color="${color}"/><stop offset="0.6" stop-color="${color}"/>` +
          `<stop offset="0.6" stop-color="${shade(color)}"/><stop offset="1" stop-color="${shade(color)}"/>` +
          `</linearGradient>`,
      );
    }
    return `url(#${id})`;
  }

  /** Dégradé libre (ciels, lueurs). `stops` : [offset, couleur, opacité?]. */
  gradient(
    id: string,
    stops: readonly (readonly [number, string, number?])[],
    dir: { x2?: number; y2?: number; radial?: boolean } = {},
  ): string {
    if (!this.items.has(id)) {
      const s = stops
        .map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a ?? 1}"/>`)
        .join("");
      this.items.set(
        id,
        dir.radial
          ? `<radialGradient id="${id}">${s}</radialGradient>`
          : `<linearGradient id="${id}" x1="0" y1="0" x2="${dir.x2 ?? 0}" y2="${dir.y2 ?? 1}">${s}</linearGradient>`,
      );
    }
    return `url(#${id})`;
  }

  raw(id: string, svg: string): void {
    if (!this.items.has(id)) this.items.set(id, svg);
  }

  toString(): string {
    return `<defs>${[...this.items.values()].join("")}</defs>`;
  }
}

// ------------------------------------------------------------------ primitives

const n = (v: number) => (Math.round(v * 100) / 100).toString();

export interface Paint {
  /** Couleur de base (cel-shadée) ou remplissage SVG brut (`url(#…)`, `none`). */
  fill: string;
  /** false : aplat sans ombrage. */
  cel?: boolean;
  line?: number;
  stroke?: string;
  opacity?: number;
  angle?: "v" | "h";
}

/** Contexte de dessin : un document = un Defs partagé. */
export class Pen {
  /**
   * @param scale échelle du groupe dans lequel on dessine : le contour est compensé pour garder
   * la même épaisseur à l'écran quelle que soit la taille du personnage.
   */
  constructor(
    readonly defs: Defs,
    readonly scale = 1,
  ) {}

  /** Épaisseur de contour standard dans le repère courant. */
  get lw(): number {
    return LINE / this.scale;
  }

  private attrs(p: Paint): string {
    const fill =
      p.fill.startsWith("#") && p.cel !== false ? this.defs.cel(p.fill, p.angle) : p.fill;
    const line = p.line ?? this.lw;
    const stroke = line > 0 ? ` stroke="${p.stroke ?? OUTLINE}" stroke-width="${n(line)}"` : "";
    const op = p.opacity !== undefined ? ` opacity="${n(p.opacity)}"` : "";
    return `fill="${fill}"${stroke} stroke-linejoin="round" stroke-linecap="round"${op}`;
  }

  path(d: string, p: Paint): string {
    return `<path d="${d}" ${this.attrs(p)}/>`;
  }
  rect(x: number, y: number, w: number, h: number, r: number, p: Paint): string {
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" ${this.attrs(p)}/>`;
  }
  circle(cx: number, cy: number, r: number, p: Paint): string {
    return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" ${this.attrs(p)}/>`;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, p: Paint): string {
    return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" ${this.attrs(p)}/>`;
  }
  poly(points: readonly (readonly [number, number])[], p: Paint): string {
    return `<polygon points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" ${this.attrs(p)}/>`;
  }
  /** Trait épais contouré (corde, manche fin) : contour sombre puis couleur. */
  stroke(x1: number, y1: number, x2: number, y2: number, width: number, color: string): string {
    const d = `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`;
    return (
      `<path d="${d}" stroke="${OUTLINE}" stroke-width="${n(width + this.lw * 1.6)}" stroke-linecap="round" fill="none"/>` +
      `<path d="${d}" stroke="${color}" stroke-width="${n(width)}" stroke-linecap="round" fill="none"/>`
    );
  }
  /** Trait fin sans contour (cordes d'arc, détails). */
  line(x1: number, y1: number, x2: number, y2: number, width: number, color: string): string {
    return `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${color}" stroke-width="${n(width)}" stroke-linecap="round" fill="none"/>`;
  }
  /** Membre : capsule qui part du pivot (0,0) vers le bas sur `len`. */
  limb(len: number, w: number, color: string): string {
    return this.rect(-w / 2, -w / 2, w, len + w, w / 2, { fill: color });
  }
}

/** Groupe transformé : translation puis rotation (degrés, sens horaire SVG). */
export function g(x: number, y: number, deg: number, ...children: string[]): string {
  const t = deg ? `translate(${n(x)} ${n(y)}) rotate(${n(deg)})` : `translate(${n(x)} ${n(y)})`;
  return `<g transform="${t}">${children.join("")}</g>`;
}
export function group(attrs: string, ...children: string[]): string {
  return `<g ${attrs}>${children.join("")}</g>`;
}
export function scaleX(sx: number, ...children: string[]): string {
  return `<g transform="scale(${sx} 1)">${children.join("")}</g>`;
}
/** Groupe translaté puis mis à l'échelle (personnage de taille k). */
export function at(x: number, y: number, k: number, ...children: string[]): string {
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${Math.round(k * 1000) / 1000})">${children.join("")}</g>`;
}

/** Document SVG complet, en pixels = unités × RES. */
export function svgDoc(width: number, height: number, defs: Defs, body: string, res = RES): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * res}" height="${height * res}" ` +
    `viewBox="0 0 ${width} ${height}">${defs.toString()}${body}</svg>`
  );
}

/** Interpolations utiles aux poses. */
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => t * t * (3 - 2 * t);
export const deg = (r: number) => (r * 180) / Math.PI;
