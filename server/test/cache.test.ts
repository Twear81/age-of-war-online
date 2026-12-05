import { describe, expect, it } from "vitest";
import { cacheControlFor } from "../src/app";

describe("cache du client", () => {
  it("garde un an les fichiers hashés par Vite", () => {
    for (const file of [
      "/app/client/dist/assets/index-DQVHzD0W.js",
      "/app/client/dist/assets/index-B9x_k2Lq.css",
      "/app/client/dist/assets/battle-DQVHzD0W.ogg",
      "C:\\app\\dist\\assets\\prehistory-0-CM8515M2.png",
    ]) {
      expect(cacheControlFor(file)).toBe("public, max-age=31536000, immutable");
    }
  });

  it("fait revalider index.html et les fichiers non hashés", () => {
    expect(cacheControlFor("/app/client/dist/index.html")).toBe("no-cache");
    expect(cacheControlFor("/app/client/dist/favicon.svg")).toBe("no-cache");
    expect(cacheControlFor("/app/client/dist/assets/logo.png")).toBe("no-cache");
  });
});
