import { describe, expect, it } from 'vitest'
import '../../src/ui/builtinShortcuts'
import { duplicateShortcutChords, listShortcuts, matchesShortcut } from '../../src/ui/shortcuts'

describe('style shortcuts', () => {
  it('registers alt+C and alt+V without clashing', () => {
    expect(listShortcuts().some((s) => s.id === 'copy-style' && s.keys === 'alt+c')).toBe(true)
    expect(listShortcuts().some((s) => s.id === 'paste-style' && s.keys === 'alt+v')).toBe(true)
    expect(duplicateShortcutChords()).toEqual([])
  })

  it('matches Option+C on macOS, where the key reads "ç"', () => {
    const event = { key: 'ç', code: 'KeyC', altKey: true, metaKey: false, ctrlKey: false, shiftKey: false } as KeyboardEvent
    expect(matchesShortcut(event, 'alt+c')).toBe(true)
  })
})
