import { describe, expect, it } from 'vitest'
import '../../src/catalog'
import { getEntry } from '../../src/catalog/registry'
import { createLevel } from '../../src/model/defaults'
import { surfaceElevationAt } from '../../src/model/surfaces'
import type { Item } from '../../src/model/types'

const lookup = (id: string) => getEntry(id)

function item(id: string, catalogId: string, h: number, elevation = 0): Item {
  return {
    id,
    catalogId,
    position: { x: 2, y: 2 },
    elevation,
    rotation: 0,
    size: { w: 1.2, d: 0.6, h },
    materials: {},
    params: {},
  } as Item
}

describe('surfaceElevationAt', () => {
  it('lands on the table top, scaled with the table, and ignores non-surfaces', () => {
    const level = createLevel('L', 0)
    level.items.push(item('tbl', 'coffee-table', 0.45))
    expect(surfaceElevationAt(level, { x: 2.1, y: 2.05 }, lookup)).toBeCloseTo(0.45, 9)
    expect(surfaceElevationAt(level, { x: 5, y: 5 }, lookup)).toBe(0)
    level.items.push(item('books', 'books', 0.2, 0.45))
    expect(surfaceElevationAt(level, { x: 2.1, y: 2.05 }, lookup)).toBeCloseTo(0.45, 9)
    level.items[0]!.size.h = 0.9
    expect(surfaceElevationAt(level, { x: 2.1, y: 2.05 }, lookup)).toBeCloseTo(0.9, 9)
  })

  it('gives 0 over an item with no surface', () => {
    const level = createLevel('L', 0)
    level.items.push(item('rug', 'rug', 0.01))
    expect(surfaceElevationAt(level, { x: 2.1, y: 2.05 }, lookup)).toBe(0)
  })
})
