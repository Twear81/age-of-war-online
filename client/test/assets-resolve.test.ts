import { describe, expect, it } from "vitest";
import { resolveAssets } from "../src/assets/resolve";

describe("résolution des assets par convention", () => {
  it("aucun fichier : rien à charger", () => {
    expect(resolveAssets({})).toEqual({ images: [], audio: [] });
  });

  it("associe dossiers et clés, préfère webp, attache le JSON Aseprite", () => {
    const { images } = resolveAssets({
      "units/clubman.png": "/a.png",
      "units/clubman.webp": "/a.webp",
      "units/clubman.json": "/a.json",
      "bases/prehistory.png": "/b.png",
      "portraits/tank.png": "/p.png",
    });
    expect(images).toEqual([
      { key: "base:prehistory", url: "/b.png" },
      { key: "portrait:tank", url: "/p.png" },
      { key: "unit:clubman", url: "/a.webp", atlasUrl: "/a.json" },
    ]);
  });

  it("ordonne les formats audio et ignore les chemins non conformes", () => {
    const { audio, images } = resolveAssets({
      "music/battle.mp3": "/m.mp3",
      "music/battle.ogg": "/m.ogg",
      "sfx/spawn.wav": "/s.wav",
      "README.md": "/r",
      "units/sub/x.png": "/x",
      "misc/foo.png": "/f",
    });
    expect(audio).toEqual([
      { key: "music:battle", urls: ["/m.ogg", "/m.mp3"] },
      { key: "sfx:spawn", urls: ["/s.wav"] },
    ]);
    expect(images).toEqual([]);
  });
});
