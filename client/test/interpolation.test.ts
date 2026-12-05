import { describe, expect, it } from "vitest";
import { InterpolationBuffer } from "../src/net/interpolation";

describe("InterpolationBuffer", () => {
  it("interpole linéairement entre deux états avec le retard configuré", () => {
    const b = new InterpolationBuffer(100);
    b.push(1, 1000, 0);
    b.push(1, 1050, 10);
    expect(b.sample(1, 1125)).toBeCloseTo(5); // rendu à t = 1025
    expect(b.sample(1, 1100)).toBeCloseTo(0);
    expect(b.sample(1, 1150)).toBeCloseTo(10);
  });

  it("n'extrapole pas au-delà du dernier état reçu", () => {
    const b = new InterpolationBuffer(100);
    b.push(1, 0, 0);
    b.push(1, 50, 10);
    expect(b.sample(1, 10_000)).toBe(10);
  });

  it("renvoie la première position si l'instant de rendu précède le tampon", () => {
    const b = new InterpolationBuffer(100);
    b.push(1, 500, 42);
    expect(b.sample(1, 0)).toBe(42);
  });

  it("gère plusieurs entités et oublie celles qui disparaissent", () => {
    const b = new InterpolationBuffer(0);
    b.push(1, 0, 1);
    b.push(2, 0, 2);
    b.retain(new Set([2]));
    expect(b.sample(1, 0)).toBeUndefined();
    expect(b.sample(2, 0)).toBe(2);
  });

  it("borne la taille du tampon", () => {
    const b = new InterpolationBuffer(0, 3);
    for (let t = 0; t < 10; t++) b.push(1, t * 50, t);
    expect(b.sample(1, 0)).toBe(7); // les plus anciens ont été retirés
  });

  it("écrase un échantillon reçu au même instant", () => {
    const b = new InterpolationBuffer(0);
    b.push(1, 100, 1);
    b.push(1, 100, 5);
    expect(b.sample(1, 100)).toBe(5);
  });
});
