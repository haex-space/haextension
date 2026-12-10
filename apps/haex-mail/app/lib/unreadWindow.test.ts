import { describe, expect, it } from "vitest";
import { MAX_UNREAD_BEYOND_WINDOW, unreadUidsToFetch } from "./unreadWindow";

describe("unreadUidsToFetch", () => {
  it("keeps unread UIDs that neither the window nor the cache has", () => {
    expect(unreadUidsToFetch([90, 40, 30, 5], [90, 80], [30])).toEqual([40, 5]);
  });

  it("keeps the newest-first order of the search", () => {
    expect(unreadUidsToFetch([9, 7, 3], [], [])).toEqual([9, 7, 3]);
  });

  it("fetches nothing when everything is known", () => {
    expect(unreadUidsToFetch([3, 2], [3], [2])).toEqual([]);
  });

  it("is capped, keeping the newest", () => {
    const uids = Array.from({ length: MAX_UNREAD_BEYOND_WINDOW + 50 }, (_, i) => 1000 - i);
    const fetched = unreadUidsToFetch(uids, [], []);
    expect(fetched).toHaveLength(MAX_UNREAD_BEYOND_WINDOW);
    expect(fetched[0]).toBe(1000);
  });
});
