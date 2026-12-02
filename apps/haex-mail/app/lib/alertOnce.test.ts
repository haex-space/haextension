import { describe, expect, it, vi } from "vitest";
import { createAlertOnce } from "./alertOnce";

describe("createAlertOnce", () => {
  it("raises an alert for an account once, however often it is raised", () => {
    const show = vi.fn();
    const alert = createAlertOnce(show);
    alert.raise({ id: "a" });
    alert.raise({ id: "a" });
    expect(show).toHaveBeenCalledOnce();
  });

  it("raises each account on its own", () => {
    const show = vi.fn();
    const alert = createAlertOnce(show);
    alert.raise({ id: "a" });
    alert.raise({ id: "b" });
    expect(show).toHaveBeenCalledTimes(2);
  });

  it("raises an account again after it was cleared", () => {
    const show = vi.fn();
    const alert = createAlertOnce(show);
    alert.raise({ id: "a" });
    alert.clear("a");
    alert.raise({ id: "a" });
    expect(show).toHaveBeenCalledTimes(2);
  });
});
