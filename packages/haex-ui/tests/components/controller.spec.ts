import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, type EffectScope } from 'vue'

vi.stubGlobal('matchMedia', () => ({ matches: false }))
const { useController, controllerOperating } = await import('../../composables/useController')
const { useInputMode } = await import('../../composables/useInputMode')
const { controllerScheme, DEFAULT_CONTROLLER_SCHEME } = await import('../../lib/controller/scheme')
const { keyboardField } = await import('../../lib/screenKeyboard')
const { default: Hints } = await import('../../components/ui/controller-hints/index.vue')

const [A, B, X, Y, DOWN, RIGHT] = [0, 1, 2, 3, 13, 15]
let now = 0
let frame: FrameRequestCallback | null = null
let down: number[] = []
let scope: EffectScope

/** Lets the page look at the controller `times` times, 20 ms apart. */
function look(times = 1) {
  for (let i = 0; i < times; i++) {
    now += 20
    const run = frame
    frame = null
    run?.(now)
  }
}
function press(button: number) {
  down = [button]
  look()
  down = []
  look()
}
const focused = () => document.activeElement?.id

/** Operates the page; rects come from `data-at="x y"`. */
function operate(html: string, options: Partial<Parameters<typeof useController>[0]> = {}) {
  document.body.innerHTML = html
  scope = effectScope()
  scope.run(() => useController({ root: () => document.body, open: () => true, ...options }))
  look(40)
}

beforeEach(() => {
  now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => ((frame = run), 1))
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const rect = (el: Element) => {
    const [x = 0, y = 0] = (el.getAttribute('data-at') ?? '').split(' ').map(Number)
    return { left: x, top: y, right: x + 50, bottom: y + 20, width: 50, height: 20 } as DOMRect
  }
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(() => [{}] as unknown as DOMRectList)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) { return rect(this) })
  Element.prototype.scrollIntoView = () => {}
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ id: 'Xbox', index: 0, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) }],
  })
  useInputMode().gamepadUsed()
})
afterEach(() => {
  scope?.stop()
  look(3)
  down = []
  keyboardField.value = null
  controllerScheme.value = { ...DEFAULT_CONTROLLER_SCHEME }
  document.body.innerHTML = ''
})

const ROW = '<button id="a" data-at="0 0">a</button><button id="b" data-at="100 0">b</button><input id="field" data-at="0 50">'

describe('useController', () => {
  it('moves, and chooses with the button of the scheme', () => {
    operate(ROW)
    const chosen = vi.fn()
    document.querySelector('#b')!.addEventListener('click', chosen)
    expect(focused()).toBe('a')
    press(RIGHT)
    expect(focused()).toBe('b')
    press(A)
    expect(chosen).toHaveBeenCalledTimes(1)
    controllerScheme.value = { ...DEFAULT_CONTROLLER_SCHEME, confirm: B, back: A }
    press(A)
    expect(chosen).toHaveBeenCalledTimes(1)
    press(B)
    expect(chosen).toHaveBeenCalledTimes(2)
  })

  it('opens the keyboard with Confirm and with nothing else', () => {
    operate(ROW)
    press(DOWN)
    expect(focused()).toBe('field')
    press(X)
    press(Y)
    expect(keyboardField.value).toBeNull()
    press(A)
    expect(keyboardField.value?.id).toBe('field')
  })

  it('goes back with Escape where the app says nothing else', () => {
    const keys: string[] = []
    operate(ROW)
    document.body.addEventListener('keydown', (event) => keys.push(event.key), { once: true })
    press(B)
    expect(keys).toEqual(['Escape'])
    scope.stop()
    const back = vi.fn()
    operate(ROW, { back })
    press(B)
    expect(back).toHaveBeenCalledOnce()
  })

  it('operates the dialog on top, and the page again after it', () => {
    operate(ROW)
    document.body.insertAdjacentHTML('beforeend', '<div role="dialog"><button id="inside" data-at="0 90">x</button></div>')
    look(40)
    expect(focused()).toBe('inside')
    document.querySelector('[role=dialog]')!.remove()
    look(10)
    expect(focused()).toBe('a')
  })

  it('gives a button that was busy the focus back', () => {
    operate(ROW)
    press(RIGHT)
    const button = document.querySelector<HTMLButtonElement>('#b')!
    button.disabled = true
    button.blur()
    look(3)
    expect(focused()).toBe('')
    button.disabled = false
    look()
    expect(focused()).toBe('b')
  })

  it('offers a list its moves and leaves it where the list has no more', () => {
    operate('<div id="list" role="listbox" tabindex="0" autofocus data-controller-virtual data-at="0 0"><button id="row" role="option" data-at="0 0">r</button></div><button id="below" data-at="0 90">b</button>')
    expect(focused()).toBe('list')
    const list = document.querySelector('#list')!
    const moves: string[] = []
    let more = true
    list.addEventListener('controller-move', (event) => {
      moves.push((event as CustomEvent).detail)
      if (more) event.preventDefault()
    })
    press(DOWN)
    expect(focused()).toBe('list')
    more = false
    press(DOWN)
    expect(moves).toEqual(['down', 'down'])
    expect(focused()).toBe('below')
  })

  it('passes from outside only over the selected tab', () => {
    operate('<button id="top" data-at="200 0">t</button><div role="tablist" data-at="0 30"><button id="one" role="tab" aria-selected="true" data-at="0 30">1</button><button id="two" role="tab" aria-selected="false" data-at="200 30">2</button></div>')
    press(DOWN)
    expect(focused()).toBe('one')
    press(RIGHT)
    expect(focused()).toBe('two')
  })

  it('only shows itself with the first press after the mouse', () => {
    operate(ROW)
    window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse' }))
    look()
    expect(document.documentElement.hasAttribute('data-controller-mode')).toBe(false)
    press(RIGHT)
    expect(document.documentElement.hasAttribute('data-controller-mode')).toBe(true)
    expect(focused()).toBe('a')
    press(RIGHT)
    expect(focused()).toBe('b')
  })

  it('reads nothing while nothing is open or another window is in front', () => {
    const open = ref(false)
    operate(ROW, { open: () => open.value })
    expect(controllerOperating.value).toBe(false)
    scope.stop()
    look(3)
    operate(ROW)
    vi.spyOn(document, 'hasFocus').mockReturnValue(false)
    press(RIGHT)
    expect(focused()).toBe('a')
  })
})

describe('UiControllerHints', () => {
  const texts = (props: object) => mount(Hints, { props: { language: 'de', ...props } }).text()

  it('names the buttons of the scheme, and shows nothing without a controller', async () => {
    expect(texts({ page: true })).toMatch(/A\s*Wählen.*B\s*Zurück.*LB RB\s*Blättern/s)
    controllerScheme.value = { ...DEFAULT_CONTROLLER_SCHEME, confirm: B, back: A }
    expect(texts({})).toMatch(/B\s*Wählen.*A\s*Zurück/s)
    useInputMode().gamepadGone()
    await nextTick()
    expect(texts({})).toBe('')
  })
})
