import { describe, expect, it } from "vitest";
import { sfxCandidates, spatialize, turretSfx, unitSfx } from "../src/audio/sfxKeys";

describe("variantes de bruitages", () => {
  it("de la plus précise à la plus générale", () => {
    expect(sfxCandidates("shot", "tank", "modern")).toEqual(["shot-tank", "shot-modern", "shot"]);
    expect(sfxCandidates("shot", undefined)).toEqual(["shot"]);
  });

  it("unité et tourelle : identifiant puis âge", () => {
    expect(unitSfx("hit-melee", "clubman")).toEqual([
      "hit-melee-clubman",
      "hit-melee-prehistory",
      "hit-melee",
    ]);
    expect(turretSfx("turret-shot", "laserTurret")).toEqual([
      "turret-shot-laserTurret",
      "turret-shot-future",
      "turret-shot",
    ]);
    expect(unitSfx("death", "inconnu")).toEqual(["death"]);
  });

  it("son plein à l'écran, atténué et latéralisé hors champ", () => {
    expect(spatialize(640, 640, 640)).toEqual({ volume: 1, pan: 0 });
    const far = spatialize(2400, 640, 640);
    expect(far.volume).toBeLessThan(1);
    expect(far.volume).toBeGreaterThanOrEqual(0.3);
    expect(far.pan).toBe(0.5);
  });
});
