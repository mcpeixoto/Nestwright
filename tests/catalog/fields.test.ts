import { describe, expect, it } from 'vitest'
import '../../src/catalog'
import { getEntry } from '../../src/catalog/registry'

const SURFACES = [
  'coffee-table', 'dining-table', 'nightstand', 'desk', 'bookshelf', 'side-table', 'sideboard', 'tv-unit',
  'round-table', 'extendable-table', 'buffet', 'dresser', 'vanity', 'desk-l', 'standing-desk',
  'filing-cabinet', 'shelving-unit', 'shelf-wall', 'bathroom-cabinet', 'kitchen-island',
]

describe('catalog entry fields', () => {
  it('hangs the pendant lamp from the ceiling', () => {
    expect(getEntry('pendant-lamp')!.mount).toBe('ceiling')
  })

  it('gives each surface entry a top at its default height', () => {
    for (const id of SURFACES) {
      const entry = getEntry(id)!
      expect(Math.abs(entry.surface!.height - entry.defaultSize.h), id).toBeLessThan(1e-6)
    }
  })

  it('tags the coffee table for living rooms and leaves presets unset', () => {
    expect(getEntry('coffee-table')!.roomTags).toEqual(['living'])
    expect(getEntry('sofa-3')!.presets).toBeUndefined()
  })
})
