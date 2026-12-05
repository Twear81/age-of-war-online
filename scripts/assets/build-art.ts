/**
 * Génère les graphismes dans client/src/assets/files/ : planches d'unités (PNG + JSON Aseprite),
 * tourelles, bases (une par camp), projectiles, portraits et icônes d'attaques spéciales (PNG) et
 * décors (WebP).
 *
 *   npm run assets:art              # tout
 *   npm run assets:art -- tank      # seulement les assets dont l'id contient « tank »
 *
 * Rendu vectoriel (SVG) rastérisé par Chromium (Playwright) à RES px par unité de monde.
 * Les fichiers produits sont committés. Galerie : test-results/assets/art.html.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { backgroundArts } from "./art/backgrounds";
import { baseArts } from "./art/bases";
import { composeImage, composeSheet, Rasterizer } from "./art/sheet";
import { specialIconArts } from "./art/specials";
import { RES } from "./art/svg";
import { projectileArts, turretArts } from "./art/turrets";
import { unitSheets } from "./art/units";

const root = resolve(import.meta.dirname, "../..");
const filesDir = resolve(root, "client/src/assets/files");
const previewDir = resolve(root, "test-results/assets");
const filter = process.argv[2] ?? "";
const only = (id: string) => !filter || id.includes(filter);
/** Taille des portraits (px) : deux fois la taille d'affichage des boutons, pour les écrans denses. */
const PORTRAIT = { w: 80, h: 76 };
/** Résolution des décors (px par unité de monde). */
const BACKGROUND_RES = 2;

const gallery: string[] = [];

function out(folder: string, name: string, data: Buffer | string): string {
  const dir = resolve(filesDir, folder);
  mkdirSync(dir, { recursive: true });
  const file = resolve(dir, name);
  writeFileSync(file, data);
  if (typeof data !== "string") {
    gallery.push(
      `<figure><img src="${relative(previewDir, file)}"><figcaption>${folder}/${name} (${(data.length / 1024).toFixed(0)} Ko)</figcaption></figure>`,
    );
    console.log(`${folder}/${name}  ${(data.length / 1024).toFixed(0)} Ko`);
  }
  return file;
}

const raster = new Rasterizer();
await raster.start();
try {
  for (const [id, spec] of unitSheets(only)) {
    const sheet = composeSheet(spec);
    out("units", `${id}.png`, await raster.render(sheet.svg, sheet.width, sheet.height));
    out("units", `${id}.json`, `${JSON.stringify(sheet.json(`${id}.png`), null, 1)}\n`);
    const idleFrame = spec.anims.find((a) => a.tag === "idle")?.frames[0] ?? "";
    out(
      "portraits",
      `${id}.png`,
      await raster.portrait(spec.defs.toString(), idleFrame, PORTRAIT.w, PORTRAIT.h),
    );
  }
  for (const [id, art] of turretArts(only)) {
    const img = composeImage(art.w, art.h, art.defs, art.body);
    out("turrets", `${id}.png`, await raster.render(img.svg, img.width, img.height));
    out(
      "portraits",
      `${id}.png`,
      await raster.portrait(art.defs.toString(), art.body, PORTRAIT.w, PORTRAIT.h),
    );
  }
  for (const [id, art] of projectileArts(only)) {
    const img = composeImage(art.w, art.h, art.defs, art.body, true);
    out("projectiles", `${id}.png`, await raster.render(img.svg, img.width, img.height));
  }
  for (const [id, art] of baseArts(only)) {
    const img = composeImage(art.w, art.h, art.defs, art.body);
    out("bases", `${id}.png`, await raster.render(img.svg, img.width, img.height));
  }
  for (const [id, art] of specialIconArts(only)) {
    out(
      "portraits",
      `${id}.png`,
      await raster.portrait(art.defs.toString(), art.body, PORTRAIT.w, PORTRAIT.h),
    );
  }
  for (const [id, art] of backgroundArts(only)) {
    // 2 px par unité : reste net quand le canevas est rendu en haute résolution (écrans 1440p, Retina).
    const img = composeImage(art.w, art.h, art.defs, art.body, true, BACKGROUND_RES);
    out(
      "backgrounds",
      `${id}.webp`,
      await raster.render(img.svg, img.width, img.height, "image/webp", 0.9),
    );
  }
} finally {
  await raster.close();
}

mkdirSync(previewDir, { recursive: true });
writeFileSync(
  resolve(previewDir, "art.html"),
  `<!doctype html><meta charset="utf-8"><title>Assets (RES ${RES})</title><style>body{background:#3a4152;color:#eee;font:13px sans-serif}img{background:repeating-conic-gradient(#555 0 25%,#666 0 50%) 0 0/16px 16px;max-width:100%}</style>${gallery.join("\n")}`,
);
