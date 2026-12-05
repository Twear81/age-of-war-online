import { describe, expect, it } from "vitest";
import { cameraDirection, resolveShortcut } from "../src/ui/match/shortcuts";

describe("raccourcis clavier", () => {
  it("les chiffres suivent le sous-menu ouvert", () => {
    expect(resolveShortcut("Digit1", "root")).toEqual({ type: "spawn", index: 0 });
    expect(resolveShortcut("Numpad3", "units")).toEqual({ type: "spawn", index: 2 });
    expect(resolveShortcut("Digit2", "turrets")).toEqual({ type: "buyTurret", index: 1 });
    expect(resolveShortcut("Digit4", "turrets")).toBeNull();
    expect(resolveShortcut("Digit4", "sell")).toEqual({ type: "sellTurret", slot: 3 });
  });

  it("les lettres ouvrent et referment les menus", () => {
    expect(resolveShortcut("KeyT", "root")).toEqual({ type: "menu", menu: "turrets" });
    expect(resolveShortcut("KeyT", "turrets")).toEqual({ type: "menu", menu: "root" });
    expect(resolveShortcut("Escape", "sell")).toEqual({ type: "menu", menu: "root" });
    expect(resolveShortcut("Escape", "root")).toBeNull();
  });

  it("actions directes et caméra", () => {
    expect(resolveShortcut("KeyE", "root")).toEqual({ type: "evolve" });
    expect(resolveShortcut("KeyP", "units")).toEqual({ type: "buySlot" });
    expect(resolveShortcut("Space", "root")).toEqual({ type: "special" });
    expect(cameraDirection("ArrowLeft")).toBe("left");
    expect(cameraDirection("KeyD")).toBe("right");
    expect(cameraDirection("KeyW")).toBeNull();
  });
});
