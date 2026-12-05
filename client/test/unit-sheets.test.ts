import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = resolve(import.meta.dirname, "../src/assets/files/units");
const sheets = readdirSync(dir).filter((f) => f.endsWith(".json"));

interface AsepriteJson {
  frames: { filename: string }[];
  meta: { frameTags: { name: string; from: number; to: number }[] };
}

describe("planches d'unités (JSON Aseprite)", () => {
  it("existent", () => {
    expect(sheets.length).toBeGreaterThan(0);
  });

  // Phaser crée les animations en cherchant la frame nommée par son index (« 0 », « 1 »…) :
  // tout autre nom donne des animations figées sur la première image.
  it.each(sheets)("%s : frames nommées par leur index et tags complets", (file) => {
    const data = JSON.parse(readFileSync(resolve(dir, file), "utf8")) as AsepriteJson;
    data.frames.forEach((frame, i) => {
      expect(frame.filename).toBe(String(i));
    });
    const tags = data.meta.frameTags.map((t) => t.name);
    expect(tags).toEqual(expect.arrayContaining(["walk", "idle", "attack", "death"]));
    for (const tag of data.meta.frameTags) {
      expect(tag.to).toBeLessThan(data.frames.length);
      expect(tag.to).toBeGreaterThan(tag.from);
    }
  });
});
