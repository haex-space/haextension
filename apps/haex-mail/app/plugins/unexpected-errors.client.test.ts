import { afterEach, describe, expect, it, vi } from "vitest";

describe("unexpected errors", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("does not fail itself when the error cannot be shown", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const hook = vi.fn();
    const addEventListener = vi.fn();
    vi.stubGlobal("window", { addEventListener });
    vi.stubGlobal("defineNuxtPlugin", (setup: unknown) => setup);
    vi.stubGlobal("useFailureToast", () => () => {
      throw new Error("no toast");
    });
    const plugin = (await import("./unexpected-errors.client")).default as unknown as (
      app: object,
    ) => void;
    plugin({ hook, runWithContext: (fn: () => unknown) => fn() });
    expect(addEventListener).toHaveBeenCalledWith("unhandledrejection", expect.any(Function));
    const report = hook.mock.calls[0]![1] as (err: unknown) => Promise<void>;
    await expect(report(new Error("boom"))).resolves.toBeUndefined();
  });
});
