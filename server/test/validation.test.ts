import { describe, expect, it } from "vitest";
import {
  isValidRoomCode,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
  randomRoomCode,
} from "../src/roomCode";
import { parseCommand, sanitizeName } from "../src/validation";

describe("parseCommand", () => {
  it("accepte les commandes bien formées", () => {
    expect(parseCommand("spawn", { unitId: "clubman" })).toEqual({
      type: "spawn",
      unitId: "clubman",
    });
    expect(parseCommand("evolve", undefined)).toEqual({ type: "evolve" });
    expect(parseCommand("buyTurret", null)).toEqual({ type: "buyTurret" });
    expect(parseCommand("sellTurret", "ignoré")).toEqual({ type: "sellTurret" });
  });

  it("rejette les charges utiles invalides", () => {
    expect(parseCommand("spawn", null)).toBeNull();
    expect(parseCommand("spawn", "clubman")).toBeNull();
    expect(parseCommand("spawn", { unitId: 3 })).toBeNull();
    expect(parseCommand("spawn", { unitId: "" })).toBeNull();
    expect(parseCommand("spawn", { unitId: "x".repeat(100) })).toBeNull();
  });
});

describe("sanitizeName", () => {
  it("nettoie et tronque le pseudo", () => {
    expect(sanitizeName("  Zoé_42 ", "J")).toBe("Zoé_42");
    expect(sanitizeName("<script>alert(1)</script>", "J")).toBe("scriptalert1scri");
    expect(sanitizeName("a".repeat(40), "J")).toHaveLength(16);
    expect(sanitizeName(12, "Joueur 1")).toBe("Joueur 1");
    expect(sanitizeName("!!!", "Joueur 2")).toBe("Joueur 2");
  });
});

describe("codes de salon", () => {
  it("génère des codes valides et lisibles", () => {
    for (let i = 0; i < 200; i++) {
      const code = randomRoomCode();
      expect(code).toHaveLength(ROOM_CODE_LENGTH);
      expect(isValidRoomCode(code)).toBe(true);
      expect(code).not.toMatch(/[01OIL]/);
    }
  });

  it("normalise la saisie du joueur", () => {
    expect(normalizeRoomCode("  ab3cd ")).toBe("AB3CD");
    expect(isValidRoomCode("AB0CD")).toBe(false);
  });
});
