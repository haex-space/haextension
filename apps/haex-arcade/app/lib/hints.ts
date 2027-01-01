/** What the hints call a key or a gamepad's button: what is printed on it, as the menus do. */
import { buttonName, connectedPadId } from "#haex-ui/lib/controller/names";
import type { Binding } from "./layout";
import { controlId } from "./pad";

const SYMBOLS: Record<string, string> = {
  b12: "✚ ↑", b13: "✚ ↓", b14: "✚ ←", b15: "✚ →",
  "a2-": "R ←", "a2+": "R →", "a3-": "R ↑", "a3+": "R ↓",
};

export function bindingSymbol(binding: Binding): string {
  if ("code" in binding) return binding.label;
  const id = controlId(binding);
  return SYMBOLS[id] ?? ("button" in binding ? buttonName(binding.button, connectedPadId()) : id);
}

export const withSelect = (button: number) => `Select + ${buttonName(button, connectedPadId())}`;
