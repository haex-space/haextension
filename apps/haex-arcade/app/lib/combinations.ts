/**
 * Select with a second control (contracts/controls.md). They mean the physical controls,
 * whatever the layout assigns to them; the one for the menu comes from the person's controller
 * scheme in haex-vault. One instance per gamepad.
 */
import { controllerScheme } from "#haex-ui/lib/controller/scheme";

export type PadCommand = "end" | "menu" | "save" | "load" | "slotPrevious" | "slotNext";

const SELECT = "b8";

const COMMANDS: Record<string, PadCommand> = {
  b9: "end",
  b5: "save",
  b4: "load",
  b14: "slotPrevious",
  "a0-": "slotPrevious",
  b15: "slotNext",
  "a0+": "slotNext",
};

const commandOf = (control: string) => (control === `b${controllerScheme.value.menu}` ? "menu" : COMMANDS[control]);

export function createCombinations() {
  let before: ReadonlySet<string> = new Set();
  /** Halves of a combination; the game does not see them until they are released. */
  const taken = new Set<string>();
  let used = false;

  return {
    /** `seen` is what the game gets of the active controls. */
    read(controls: ReadonlySet<string>) {
      const held = controls.has(SELECT);
      const commands: PadCommand[] = [];
      for (const control of taken) if (!controls.has(control)) taken.delete(control);
      if (held) {
        for (const control of controls) {
          const command = commandOf(control);
          if (!command || before.has(control)) continue;
          taken.add(control);
          commands.push(command);
          used = true;
        }
      }
      const seen = new Set([...controls].filter((control) => control !== SELECT && !taken.has(control)));
      if (!held) {
        if (before.has(SELECT) && !used) seen.add(SELECT);
        used = false;
      }
      before = new Set(controls);
      return { seen, commands };
    },
  };
}
