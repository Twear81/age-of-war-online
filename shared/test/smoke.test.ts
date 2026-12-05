import { describe, expect, it } from "vitest";
import { GAME_NAME } from "../src/index";

describe("shared", () => {
  it("est importable", () => {
    expect(GAME_NAME).toBeTypeOf("string");
  });
});
