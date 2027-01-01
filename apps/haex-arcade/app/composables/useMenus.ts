/** Operates the lists, menus and dialogs of a screen by gamepad and arrow keys, as everywhere in haex-vault. */
import { useController } from "#haex-ui/composables/useController";
import { isCapturing } from "~/composables/useControlCapture";
import { readGamepads } from "~/composables/useGamepads";
import { asStandardPad } from "~/lib/pad";

/** `open` tells whether the screen is operated now; not while a game is played. */
export function useMenus(open: () => boolean = () => true) {
  useController({
    root: () => document.body,
    // While a control waits for its key, a press belongs to it.
    open: () => !isCapturing() && open(),
    pads: () => readGamepads().map((pad) => asStandardPad(pad.index, pad.controls)),
    arrowKeys: true,
  });
}
