/** What is pressed, per player and action; handed to the core before each frame (research R-5). */
import { ACTIONS, LIBRETRO_ID, type Action, type Player } from "./layout";

export interface Press {
  player: Player;
  id: number;
  down: boolean;
}

export interface KeyPress {
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

/** Keys with these modifiers belong to haex-vault, not to the game. */
export const hasModifier = (event: KeyPress) => event.ctrlKey || event.altKey || event.metaKey;

const STARTS_IN_A_STATE = 3;

export function createInput() {
  /** Which sources hold each action, so the stick does not release what the direction pad holds. */
  const sources = new Map<string, Set<string>>();
  /** Pressed since the last frame, so a short press is not lost between two frames. */
  const pressed = new Set<string>();
  let coin = false;
  /** How often Start was pressed without a coin, and from when on that looks like a question. */
  let starts = 0;
  let enough = 1;
  const slot = (player: Player, action: Action) => `${player}:${action}`;

  return {
    press(player: Player, action: Action, source: string) {
      const held = sources.get(slot(player, action)) ?? new Set();
      if (action === "coin") coin = true;
      else if (action === "start" && !held.size && !coin) starts++;
      sources.set(slot(player, action), held.add(source));
      pressed.add(slot(player, action));
    },
    release(player: Player, action: Action, source: string) {
      sources.get(slot(player, action))?.delete(source);
    },
    releaseAll() {
      sources.clear();
      pressed.clear();
    },
    /** Whether Start was pressed with no coin before it, which most games ignore. True once per question. */
    askedForCoin() {
      const asked = starts >= enough;
      if (asked) starts = 0;
      return asked;
    },
    /** The game begins, and no coin is in it yet. */
    forgetCoin() {
      coin = false;
      starts = 0;
      enough = 1;
    },
    /** The game goes on from a state, which may hold coins: only Start pressed again and again asks. */
    mayHoldCoins() {
      coin = false;
      starts = 0;
      enough = STARTS_IN_A_STATE;
    },
    /** The state of every button for the next frame. */
    nextFrame(): Press[] {
      const presses = ([0, 1] as const).flatMap((player) =>
        ACTIONS.map((action) => ({
          player,
          id: LIBRETRO_ID[action],
          down: pressed.has(slot(player, action)) || Boolean(sources.get(slot(player, action))?.size),
        })),
      );
      pressed.clear();
      return presses;
    },
  };
}
