/**
 * Génère les bruitages dans client/src/assets/files/sfx/ (OGG Vorbis + MP3).
 *
 *   npm run assets:sfx              # tout
 *   npm run assets:sfx -- shot      # seulement les sons dont la clé contient « shot »
 *   npm run assets:sfx -- shot-tank,spawn-   # plusieurs filtres séparés par des virgules
 *
 * Nécessite ffmpeg (libvorbis, libmp3lame) dans le PATH. Les fichiers produits sont committés :
 * le build du jeu n'a pas besoin de ffmpeg. Écoute : test-results/assets/sounds.html.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { SR, toWav } from "./audio/dsp";
import { SOUNDS } from "./audio/sounds";

const root = resolve(import.meta.dirname, "../..");
const outDir = resolve(root, "client/src/assets/files/sfx");
const previewDir = resolve(root, "test-results/assets");
/** Filtres : clés exactes ou fragments, séparés par des virgules (vide = tout). */
const filters = (process.argv[2] ?? "").split(",").filter(Boolean);

mkdirSync(outDir, { recursive: true });
mkdirSync(previewDir, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "aow-sfx-"));
const rows: string[] = [];

try {
  for (const [key, make] of Object.entries(SOUNDS)) {
    if (filters.length > 0 && !filters.some((f) => key.includes(f))) continue;
    const buf = make();
    let peak = 0;
    let sum = 0;
    for (const v of buf) {
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
    }
    const rmsDb = 10 * Math.log10(sum / buf.length);
    const wav = join(tmp, `${key}.wav`);
    writeFileSync(wav, toWav(buf));
    const ff = (args: string[]) =>
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", wav, ...args]);
    ff(["-c:a", "libvorbis", "-q:a", "4", join(outDir, `${key}.ogg`)]);
    ff(["-c:a", "libmp3lame", "-q:a", "4", join(outDir, `${key}.mp3`)]);
    const dur = buf.length / SR;
    console.log(
      `${key.padEnd(30)} ${dur.toFixed(2)} s  pic ${peak.toFixed(2)}  RMS ${rmsDb.toFixed(1)} dB`,
    );
    rows.push(
      `<tr><td>${key}</td><td>${dur.toFixed(2)} s</td><td><audio controls preload="none" src="${relative(previewDir, join(outDir, `${key}.ogg`))}"></audio></td></tr>`,
    );
  }
  writeFileSync(
    join(previewDir, "sounds.html"),
    `<!doctype html><meta charset="utf-8"><title>Bruitages</title>
<style>body{font:14px system-ui;background:#151a22;color:#eee;padding:20px}td{padding:4px 12px}</style>
<h1>Bruitages générés</h1><table>${rows.join("\n")}</table>`,
  );
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
