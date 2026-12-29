import { describe, expect, it } from "vitest";
import type { Game } from "./library";
import { listRows, searchGames } from "./search";

const game = (name: string, title: string): Game => ({ name, title, year: "", maker: "", working: true, needs: [], disks: [], samples: [] });
const games = [game("galaga", "Galaga"), game("pang", "Päng!"), game("pacman", "Pac-Man")];
const names = (found: Game[]) => found.map((entry) => entry.name);

describe("searchGames", () => {
  it("matches parts of a title without regard to case and accents", () => {
    expect(names(searchGames(games, "ALAG"))).toEqual(["galaga"]);
    expect(names(searchGames(games, "pang"))).toEqual(["pang"]);
    expect(names(searchGames(games, "pän"))).toEqual(["pang"]);
    expect(names(searchGames(games, "  "))).toEqual(["galaga", "pang", "pacman"]);
  });

  it("searches 1,000 games in far less than 200 ms", () => {
    const many = Array.from({ length: 1000 }, (_, i) => game(`g${i}`, `Spiel Nümber ${i}`));
    const before = performance.now();
    expect(searchGames(many, "number 99")).toHaveLength(11);
    expect(performance.now() - before).toBeLessThan(200);
  });
});

describe("listRows", () => {
  const keys = (recent: string[], query = "") => listRows(games, recent, query).map((row) => row.key);

  it("puts the games played last first, only those in the folder", () => {
    expect(keys(["pacman", "gone", "galaga"])).toEqual([
      "heading:recent", "recent:pacman", "recent:galaga", "heading:all", "all:galaga", "all:pang", "all:pacman",
    ]);
  });

  it("has no sections without such a game or while searching", () => {
    expect(keys(["gone"])).toEqual(["all:galaga", "all:pang", "all:pacman"]);
    expect(keys(["pacman"], "pa")).toEqual(["all:pang", "all:pacman"]);
  });

  it("shows at most five games played last", () => {
    const many = Array.from({ length: 8 }, (_, i) => game(`g${i}`, `G${i}`));
    const rows = listRows(many, many.map((entry) => entry.name), "");
    expect(rows.filter((row) => row.key.startsWith("recent:"))).toHaveLength(5);
  });
});
