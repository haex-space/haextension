import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CORE_COMMIT } from "./core";

describe("CORE_COMMIT", () => {
  it("is the commit the engine is built from", () => {
    const build = readFileSync(new URL("../../../engine/build.sh", import.meta.url), "utf8");
    expect(build).toContain(`UPSTREAM_SHA="${CORE_COMMIT}"`);
  });
});
