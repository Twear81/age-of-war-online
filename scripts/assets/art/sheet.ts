/**
 * Mise en planche et rastérisation. Une planche = grille d'images de même taille, chaque image
 * étant un fragment SVG en unités de monde dont l'origine est le point d'ancrage bas-centre.
 * Le JSON produit suit l'export « Array » d'Aseprite (avec frameTags), lu par Phaser.
 */
import { type Browser, chromium, type Page } from "playwright";
import { type Defs, RES, svgDoc } from "./svg";

export interface Anim {
  tag: string;
  frames: string[];
  ms: number;
}

export interface SheetSpec {
  /** Taille d'une image, en unités de monde. */
  w: number;
  h: number;
  defs: Defs;
  anims: Anim[];
}

const COLS = 8;
/** Largeur maximale d'une planche (px) : limite de texture sûre pour WebGL. */
const MAX_SHEET_PX = 4096;
/** Marge sous les pieds (unités) : le contour des semelles n'est pas rogné. */
const FOOT_PAD = 0.6;

export function composeSheet(spec: SheetSpec) {
  const frames = spec.anims.flatMap((a) =>
    a.frames.map((body) => ({ body, ms: a.ms, tag: a.tag })),
  );
  const cols = Math.max(
    1,
    Math.min(COLS, frames.length, Math.floor(MAX_SHEET_PX / (spec.w * RES))),
  );
  const rows = Math.ceil(frames.length / cols);
  const { w, h } = spec;
  const cells = frames
    .map((f, i) => {
      const x = (i % cols) * w;
      const y = Math.floor(i / cols) * h;
      return (
        `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${-w / 2} ${-h + FOOT_PAD} ${w} ${h}" overflow="hidden">` +
        `${f.body}</svg>`
      );
    })
    .join("");
  const svg = svgDoc(cols * w, rows * h, spec.defs, cells);
  const px = (v: number) => Math.round(v * RES);

  const json = (image: string) => {
    let index = 0;
    const tags = spec.anims.map((a) => {
      const from = index;
      index += a.frames.length;
      return { name: a.tag, from, to: index - 1, direction: "forward", color: "#000000ff" };
    });
    return {
      frames: frames.map((f, i) => ({
        // Phaser (createFromAseprite) cherche les frames par leur index : le nom doit être « 0 », « 1 »…
        filename: String(i),
        frame: { x: px((i % cols) * w), y: px(Math.floor(i / cols) * h), w: px(w), h: px(h) },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: px(w), h: px(h) },
        sourceSize: { w: px(w), h: px(h) },
        duration: f.ms,
      })),
      meta: {
        app: "age-of-war-versus/scripts/assets/art",
        version: "1",
        image,
        format: "RGBA8888",
        size: { w: px(cols * w), h: px(rows * h) },
        scale: "1",
        frameTags: tags,
      },
    };
  };
  return { svg, width: px(cols * w), height: px(rows * h), json };
}

/** Image fixe : un seul fragment, origine bas-centre (ou haut-gauche si `topLeft`). */
export function composeImage(
  w: number,
  h: number,
  defs: Defs,
  body: string,
  topLeft = false,
  res = RES,
) {
  const inner = topLeft
    ? body
    : `<svg x="0" y="0" width="${w}" height="${h}" viewBox="${-w / 2} ${-h + FOOT_PAD} ${w} ${h}">${body}</svg>`;
  return {
    svg: svgDoc(w, h, defs, inner, res),
    width: Math.round(w * res),
    height: Math.round(h * res),
  };
}

/** Rastérise des SVG via Chromium (canvas → PNG ou WebP). */
export class Rasterizer {
  private browser: Browser | null = null;
  private page: Page | null = null;

  async start(): Promise<void> {
    this.browser = await chromium.launch();
    this.page = await this.browser.newPage();
    await this.page.setContent("<html><body></body></html>");
  }

  async render(
    svg: string,
    width: number,
    height: number,
    type: "image/png" | "image/webp" = "image/png",
    quality = 0.92,
  ): Promise<Buffer> {
    if (!this.page) throw new Error("Rasterizer non démarré");
    const b64 = Buffer.from(svg, "utf8").toString("base64");
    const dataUrl = await this.page.evaluate(
      async ([src, w, h, t, q]) => {
        const img = new Image();
        img.src = `data:image/svg+xml;base64,${src}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("canvas 2d indisponible");
        ctx.drawImage(img, 0, 0, w, h);
        return canvas.toDataURL(t, q);
      },
      [b64, width, height, type, quality] as const,
    );
    return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  }

  /**
   * Portrait : le fragment est mesuré (getBBox) puis cadré au plus juste dans `width × height`,
   * centré et posé en bas.
   */
  async portrait(defs: string, body: string, width: number, height: number): Promise<Buffer> {
    if (!this.page) throw new Error("Rasterizer non démarré");
    const svg = await this.page.evaluate(
      ([d, b, w, h]) => {
        const ns = "http://www.w3.org/2000/svg";
        const el = document.createElementNS(ns, "svg");
        el.setAttribute("xmlns", ns);
        el.setAttribute("width", String(w));
        el.setAttribute("height", String(h));
        el.innerHTML = `${d}<g id="c">${b}</g>`;
        document.body.appendChild(el);
        const c = el.querySelector("#c") as SVGGraphicsElement;
        const box = c.getBBox();
        const pad = Math.max(box.width, box.height) * 0.06;
        const bw = box.width + pad * 2;
        const bh = box.height + pad * 2;
        const scale = Math.max(bw / w, bh / h);
        const vw = w * scale;
        const vh = h * scale;
        const vx = box.x + box.width / 2 - vw / 2;
        const vy = box.y + box.height + pad - vh;
        el.setAttribute("viewBox", `${vx} ${vy} ${vw} ${vh}`);
        const out = el.outerHTML;
        el.remove();
        return out;
      },
      [defs, body, width, height] as const,
    );
    return this.render(svg, width, height);
  }

  async close(): Promise<void> {
    await this.browser?.close();
  }
}
