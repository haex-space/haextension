/**
 * The sidebar counts every unread message of a folder (the server's UNSEEN), but a refresh only
 * fetches the newest few envelopes. Unread mail older than that window would be counted yet never
 * listed. These are the UIDs of such mail that the cache has to fetch on top of the window.
 */

/** The most unread messages beyond the newest window fetched per refresh (newest first). */
export const MAX_UNREAD_BEYOND_WINDOW = 200;

/**
 * `unreadUids` come from a server search (newest first). Skipped: UIDs the window fetch already
 * brought, and cached ones — the purge pass re-reads those and takes their current flags.
 */
export const unreadUidsToFetch = (
  unreadUids: number[],
  windowUids: Iterable<number>,
  cachedUids: Iterable<number>,
): number[] => {
  const known = new Set<number>([...windowUids, ...cachedUids]);
  return unreadUids.filter((uid) => !known.has(uid)).slice(0, MAX_UNREAD_BEYOND_WINDOW);
};
