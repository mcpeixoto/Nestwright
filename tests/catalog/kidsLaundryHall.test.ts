import { describe, expect, it } from 'vitest'
import '../../src/catalog'
import { getEntry, listEntries } from '../../src/catalog'

const NEW_IDS = [
  'toddler-bed', 'changing-table', 'toy-chest', 'kids-desk', 'high-chair', 'play-tent',
  'utility-sink', 'ironing-board', 'drying-rack', 'utility-cupboard',
  'coat-rack', 'shoe-cabinet', 'console-table', 'hall-bench', 'key-shelf', 'wall-mirror',
]

describe('kids, laundry and hall entries', () => {
  it('fills the three tabs', () => {
    expect(listEntries('kids').length).toBe(6)
    expect(getEntry('crib')?.category).toBe('bedroom')
    expect(getEntry('bunk-bed')?.category).toBe('bedroom')
    expect(listEntries('laundry').length).toBe(6)
    expect(getEntry('washing-machine')?.category).toBe('laundry')
    expect(getEntry('dryer')?.category).toBe('laundry')
    expect(listEntries('hall').length).toBe(6)
  })

  it('mounts and prices the new entries', () => {
    expect(getEntry('key-shelf')?.mount).toBe('wall')
    expect(getEntry('wall-mirror')?.mount).toBe('wall')
    expect(getEntry('coat-rack')?.againstWall).toBe(true)
    for (const id of NEW_IDS) expect(getEntry(id)?.price ?? 0, id).toBeGreaterThan(0)
  })
})
