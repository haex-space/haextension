import { shallowRef } from "vue"

/** The one on-screen keyboard of a page: which field it fills, and its keys. */
export type TextField = HTMLInputElement | HTMLTextAreaElement
export type KeyboardLanguage = "de" | "en"

const TEXT_TYPES = new Set(["text", "search", "password", "url", "tel", "email", "number"])

/** The field being filled; null while the keyboard is closed. Setting it opens the keyboard (`useController`). */
export const keyboardField = shallowRef<TextField | null>(null)

export function isTextField(target: unknown): target is TextField {
  if (!(target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && TEXT_TYPES.has(target.type)))) return false
  return !target.disabled && !target.readOnly
}

/** Sets the text as typing does, so `v-model` and every listener of the field see it. */
export function fillField(field: TextField, text: string) {
  if (field.maxLength >= 0 && text.length > field.maxLength && text.length > field.value.length) return
  // Through the prototype: a framework may have put its own property on the element.
  const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(field, text)
  field.dispatchEvent(new InputEvent("input", { bubbles: true }))
}

/** What the field is called on the page. */
export const fieldName = (field: TextField) =>
  (field.getAttribute("aria-label") || field.labels?.[0]?.textContent || field.placeholder).trim()

const DIGITS = "1234567890"
const LETTERS: Record<KeyboardLanguage, string[]> = {
  de: [DIGITS, "qwertzuiop", "asdfghjklö", "yxcvbnmäüß"],
  en: [DIGITS, "qwertyuiop", "asdfghjkl'", "zxcvbnm,_@"],
}
/** Every printable character of ASCII that is no letter or digit, as passwords need them. */
const SYMBOLS = ["!\"#$%&'()*", "+,-./:;<=>", "?@[\\]^_{|}", "`~€§°£´²³µ"]

export function characterRows(language: KeyboardLanguage, layer: "letters" | "capitals" | "symbols"): string[][] {
  if (layer === "symbols") return SYMBOLS.map((row) => [...row])
  // The capital of ß would be two characters.
  const capital = (character: string) => (character === "ß" ? "ẞ" : character.toUpperCase())
  return LETTERS[language].map((row) => [...row].map((character) => (layer === "capitals" ? capital(character) : character)))
}
