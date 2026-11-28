import { describe, expect, it } from 'vitest'
import '../../src/catalog'
import { getEntry } from '../../src/catalog/registry'
import { DRESSING_SIZES } from '../../src/model/garden'

describe('garden dressing sizes', () => {
  it('match the catalog default sizes', () => {
    expect(Object.keys(DRESSING_SIZES)).toHaveLength(8)
    for (const [id, size] of Object.entries(DRESSING_SIZES)) {
      const entry = getEntry(id)
      expect(entry, id).toBeTruthy()
      expect(entry?.category, id).toBe('outdoor')
      expect(entry?.defaultSize, id).toEqual(size)
    }
  })
})
