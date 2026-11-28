import { describe, expect, it } from 'vitest'
import '../../src/catalog'
import { getEntry, listEntries } from '../../src/catalog/registry'

const IDS = [
  'dishwasher', 'oven-single', 'hob-4', 'range-cooker-90', 'island-hood', 'sink-unit-60',
  'sink-unit-80', 'fridge-freezer', 'fridge-under-counter', 'wine-fridge', 'washer-dryer', 'chest-freezer',
]

describe('appliances', () => {
  it('offers the procedural appliances with prices and mounts', () => {
    expect(listEntries('appliances').length).toBeGreaterThanOrEqual(17)
    for (const id of IDS) {
      const entry = getEntry(id)
      expect(entry, id).toBeDefined()
      expect(entry?.category, id).toBe('appliances')
      expect(entry?.price ?? 0, id).toBeGreaterThan(0)
      expect(entry?.mount ?? 'floor', id).toBe(id === 'island-hood' ? 'ceiling' : 'floor')
    }
    const hob = getEntry('hob-4')
    expect(hob?.surface).toBeUndefined()
    expect(hob?.defaultSize.h).toBeLessThanOrEqual(0.06)
  })
})
