import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "vue-sonner";
import de from "../locales/de.json";
import en from "../locales/en.json";
import { useFailureToast } from "./useFailureToast";

vi.mock("vue-sonner", () => ({ toast: { error: vi.fn() } }));

describe("useFailureToast", () => {
  beforeEach(() => {
    vi.mocked(toast.error).mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("useNuxtApp", () => ({
      $i18n: { t: (key: string, params: object) => `${key} ${JSON.stringify(params)}` },
    }));
    vi.stubGlobal("useAccountsStore", () => ({ accounts: [{ id: "a", displayName: "Work" }] }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows what failed, for which account and why, and only once", () => {
    const report = useFailureToast();
    report("rules", new Error("move refused"), { accountId: "a" });
    report("rules", new Error("move refused"), { accountId: "a" });
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      'mail.failed.rules {"account":"Work","reason":"move refused"}',
    );
  });

  it("has the same texts in both languages", () => {
    expect(Object.keys(de.mail.failed)).toEqual(Object.keys(en.mail.failed));
  });
});
