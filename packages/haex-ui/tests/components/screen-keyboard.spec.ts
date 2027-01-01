import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import Keyboard from '../../components/ui/screen-keyboard/index.vue'
import { characterRows, isTextField, keyboardField } from '../../lib/screenKeyboard'

async function setup(attributes: Record<string, string> = {}, tag: 'input' | 'textarea' = 'input') {
  const field = document.body.appendChild(document.createElement(tag))
  for (const [name, value] of Object.entries(attributes)) field.setAttribute(name, value)
  const typed: string[] = []
  field.addEventListener('input', () => typed.push(field.value))
  const wrapper = mount(Keyboard, { props: { language: 'de' }, attachTo: document.body })
  keyboardField.value = field
  await nextTick()
  await nextTick()
  const keys = () => [...document.querySelectorAll<HTMLElement>('[data-slot=screen-keyboard] button')]
  const label = (key: Element) => key.getAttribute('aria-label') ?? key.textContent!.trim()
  const press = async (...names: string[]) => {
    for (const name of names) {
      keys().find((key) => label(key) === name)!.click()
      await nextTick()
    }
  }
  const arrow = async (...directions: string[]) => {
    for (const direction of directions) {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: `Arrow${direction}`, bubbles: true, cancelable: true }))
      await nextTick()
      await nextTick()
    }
  }
  const focused = () => label(document.activeElement!)
  const dialog = () => document.querySelector('[role=dialog]')
  return { wrapper, field, typed, press, arrow, focused, keys, dialog }
}

let current: Awaited<ReturnType<typeof setup>> | null = null
const open = async (...args: Parameters<typeof setup>) => (current = await setup(...args))
afterEach(() => {
  current?.wrapper.unmount()
  keyboardField.value = current = null
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('UiScreenKeyboard', () => {
  it('writes into the field with each key, as typing does', async () => {
    const { field, typed, press } = await open({ value: 'x' })
    await press('a', '1', 'Leerzeichen', '-', 'ß')
    expect(field.value).toBe('xa1 -ß')
    expect(typed).toEqual(['xa', 'xa1', 'xa1 ', 'xa1 -', 'xa1 -ß'])
    await press('Löschen')
    expect(field.value).toBe('xa1 -')
  })

  it('writes one capital, then small letters again', async () => {
    const { field, press } = await open()
    await press('Großbuchstaben', 'Ä', 'b')
    expect(field.value).toBe('Äb')
  })

  it('keeps the symbols until they are switched off', async () => {
    const { field, press } = await open()
    await press('Sonderzeichen', '\\', '@', 'Sonderzeichen', 'a')
    expect(field.value).toBe('\\@a')
  })

  it('fills a text area', async () => {
    const { field, press } = await open({}, 'textarea')
    await press('a')
    expect(field.value).toBe('a')
  })

  it('gets past an unfinished number', async () => {
    const { field, press } = await open({ type: 'number' })
    await press('1', '.', '5')
    expect(field.value).toBe('1.5')
  })

  it('keeps to the length the field allows', async () => {
    const { field, press } = await open({ maxlength: '2' })
    await press('a', 'b', 'c')
    expect(field.value).toBe('ab')
  })

  it('never shows a password', async () => {
    const { press, dialog } = await open({ type: 'password' })
    await press('a', 'b')
    expect(dialog()!.querySelector('[aria-live]')!.textContent).toBe('••')
  })

  it('is named after the field', async () => {
    const { dialog } = await open({ 'aria-label': 'Neuer Ordner' })
    expect(dialog()!.querySelector('h2')!.textContent).toBe('Neuer Ordner')
  })

  it('starts at the first letter and wraps at the edges', async () => {
    const { arrow, focused } = await open()
    expect(focused()).toBe('q')
    await arrow('Left')
    expect(focused()).toBe('p')
    await arrow('Up', 'Up')
    expect(focused()).toBe('Fertig')
    await arrow('Up')
    expect(focused()).toBe('ß')
  })

  it('keeps the column across the wide keys', async () => {
    const { arrow, focused } = await open()
    await arrow('Right', 'Right', 'Right', 'Right', 'Up', 'Up')
    expect(focused()).toBe('Leerzeichen')
    await arrow('Up')
    expect(focused()).toBe('b')
    await arrow('Down', 'Right')
    expect(focused()).toBe('.')
  })

  it('moves the same way when haex-vault offers the move', async () => {
    const { arrow, focused } = await open()
    await arrow('Up', 'Up', 'Left')
    const offer = async (detail: string) => {
      const event = new CustomEvent('controller-move', { detail, bubbles: false, cancelable: true })
      document.querySelector('[data-controller-virtual]')!.dispatchEvent(event)
      await nextTick()
      await nextTick()
      return event.defaultPrevented
    }
    expect(focused()).toBe('Fertig')
    expect(await offer('left')).toBe(true)
    expect(focused()).toBe('Löschen')
    expect(await offer('pageDown')).toBe(false)
  })

  it('has one tab stop, also at a key that got the focus by other means', async () => {
    const { keys, arrow, focused } = await open()
    keys().find((key) => key.textContent!.trim() === 'g')!.focus()
    await nextTick()
    expect(keys().filter((key) => key.tabIndex === 0).map((key) => key.textContent!.trim())).toEqual(['g'])
    await arrow('Right')
    expect(focused()).toBe('h')
  })

  it('closes with its key and tells the field', async () => {
    const { field, press } = await open()
    const changed = vi.fn()
    field.addEventListener('change', changed)
    await press('Fertig')
    expect(keyboardField.value).toBeNull()
    expect(changed).toHaveBeenCalledOnce()
  })

  it('takes the text back when it is left without its key', async () => {
    const { field, press } = await open({ value: 'alt' })
    const changed = vi.fn()
    field.addEventListener('change', changed)
    await press('a')
    expect(field.value).toBe('alta')
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await nextTick()
    expect(field.value).toBe('alt')
    expect(keyboardField.value).toBeNull()
    expect(changed).not.toHaveBeenCalled()
  })
})

describe('what it opens for', () => {
  const input = (html: string) => {
    document.body.innerHTML = html
    return document.body.firstElementChild
  }

  it('is for fields that take text', () => {
    for (const html of ['<input>', '<input type="password">', '<textarea></textarea>']) expect(isTextField(input(html))).toBe(true)
    for (const html of ['<input type="checkbox">', '<input readonly>', '<input disabled>', '<button></button>']) expect(isTextField(input(html))).toBe(false)
  })
})

describe('its characters', () => {
  it('fill ten columns on every layer', () => {
    for (const language of ['de', 'en'] as const) {
      for (const layer of ['letters', 'capitals', 'symbols'] as const) {
        expect(characterRows(language, layer).map((row) => row.length)).toEqual([10, 10, 10, 10])
      }
    }
  })

  it('hold every printable character of ASCII in both languages', () => {
    for (const language of ['de', 'en'] as const) {
      const all = new Set((['letters', 'capitals', 'symbols'] as const).flatMap((layer) => characterRows(language, layer).flat()))
      const missing = Array.from({ length: 94 }, (_, index) => String.fromCharCode(33 + index)).filter((character) => !all.has(character))
      expect(missing).toEqual([])
    }
  })
})
