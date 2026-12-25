/**
 * Lets a text through once per `windowMs`. Mail is fetched every 90 seconds in the background, so an
 * unreachable server would otherwise report the same failure over and over.
 */
export const createRepeatGuard = (windowMs: number, now: () => number = Date.now) => {
  const shownAt = new Map<string, number>();
  return (text: string): boolean => {
    const last = shownAt.get(text);
    if (last !== undefined && now() - last < windowMs) return false;
    shownAt.set(text, now());
    return true;
  };
};
