import { describe, expect, it } from "vitest";
import { CAMERA, centerOn, clampScroll, edgeScrollSpeed, stepCamera } from "../src/game/camera";

const VIEW = 1280;
const WORLD = 2400;

describe("défilement par les bords", () => {
  it("ne bouge pas au centre ni hors du jeu", () => {
    expect(edgeScrollSpeed(VIEW / 2, VIEW)).toBe(0);
    expect(edgeScrollSpeed(null, VIEW)).toBe(0);
    expect(edgeScrollSpeed(-5, VIEW)).toBe(0);
  });

  it("va à gauche près du bord gauche, à droite près du bord droit", () => {
    expect(edgeScrollSpeed(10, VIEW)).toBeLessThan(0);
    expect(edgeScrollSpeed(VIEW - 10, VIEW)).toBeGreaterThan(0);
  });

  it("accélère en s'approchant du bord, jusqu'à la vitesse max", () => {
    const near = Math.abs(edgeScrollSpeed(CAMERA.edge.zone - 5, VIEW));
    const edge = Math.abs(edgeScrollSpeed(0, VIEW));
    expect(edge).toBeGreaterThan(near);
    expect(edge).toBe(CAMERA.edge.maxSpeed);
  });
});

describe("bornes et cible", () => {
  it("garde la vue dans le monde", () => {
    expect(clampScroll(-100, VIEW, WORLD)).toBe(0);
    expect(clampScroll(5000, VIEW, WORLD)).toBe(WORLD - VIEW);
  });

  it("centre sur un point du monde", () => {
    expect(centerOn(1200, VIEW, WORLD)).toBe(560);
    expect(centerOn(0, VIEW, WORLD)).toBe(0);
  });

  it("la vitesse prime sur la cible, la cible est rejointe en douceur", () => {
    expect(stepCamera(100, 1000, 0, 0.1, VIEW, WORLD)).toBeCloseTo(200);
    let x = 0;
    for (let i = 0; i < 120; i++) x = stepCamera(x, 0, 800, 1 / 60, VIEW, WORLD);
    expect(x).toBeCloseTo(800, 0);
  });
});
