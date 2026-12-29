import { describe, expect, it, vi } from 'vitest'

import { useInputMode } from '../../composables/useInputMode'

describe('useInputMode', () => {
  it('does not take a key made up by an app for the keyboard', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const { mode, gamepadUsed, gamepadGone } = useInputMode()
    window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))
    expect(mode.value).toBe('pointer')
    gamepadUsed()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))
    expect(mode.value).toBe('gamepad')
    gamepadGone()
    expect(mode.value).toBe('pointer')
  })
})
