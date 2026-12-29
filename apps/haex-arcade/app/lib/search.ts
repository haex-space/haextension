/** Finding a game in the list (specs/029-haex-arcade, FR-006, FR-007). */
import type { Game } from "./library";

const RECENT = 5;

/** Without case and accents, so "Päng" is found by "pang". */
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function searchGames(games: Game[], query: string): Game[] {
  const wanted = fold(query.trim());
  return wanted ? games.filter((game) => fold(game.title).includes(wanted)) : games;
}

/** A game can stand in both sections, so a row has its own key. */
export type Row = { key: string; heading: "recent" | "all"; game?: never } | { key: string; game: Game; heading?: never };

const rowsOf = (section: "recent" | "all", games: Game[]): Row[] => games.map((game) => ({ key: `${section}:${game.name}`, game }));

/** `recent`: names of the games played, the last one first. */
export function listRows(games: Game[], recent: string[], query: string): Row[] {
  if (query.trim()) return rowsOf("all", searchGames(games, query));
  const known = new Map(games.map((game) => [game.name, game]));
  const last = recent.flatMap((name) => known.get(name) ?? []).slice(0, RECENT);
  if (!last.length) return rowsOf("all", games);
  return [{ key: "heading:recent", heading: "recent" }, ...rowsOf("recent", last), { key: "heading:all", heading: "all" }, ...rowsOf("all", games)];
}
