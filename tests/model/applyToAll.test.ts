import { describe, expect, it } from 'vitest'
import { createLevel } from '../../src/model/defaults'
import { applyMaterialsToAll } from '../../src/model/style'
import type { Item } from '../../src/model/types'

function item(id: string, catalogId: string, fabric: string, extra: Partial<Item> = {}): Item {
  return { id, catalogId, position: { x: 0, y: 0 }, elevation: 0, rotation: 0, size: { w: 1, d: 1, h: 1 }, materials: { fabric: { id: fabric } }, params: {}, ...extra }
}

describe('applyMaterialsToAll', () => {
  it('copies materials to every unlocked item of the same kind', () => {
    const level = createLevel('L', 0)
    level.items.push(
      item('a', 'sofa-3', 'velvet-rust'),
      item('b', 'sofa-3', 'fabric-linen', { prop: true }),
      item('c', 'sofa-3', 'fabric-linen', { locked: true }),
      item('d', 'armchair', 'fabric-linen'),
    )
    expect(applyMaterialsToAll(level, 'a')).toBe(1)
    const [a, b, c, d] = level.items
    expect(b!.materials.fabric!.id).toBe('velvet-rust')
    expect(b!.materials.fabric).not.toBe(a!.materials.fabric)
    expect(b!.prop).toBeUndefined()
    expect(c!.materials.fabric!.id).toBe('fabric-linen')
    expect(d!.materials.fabric!.id).toBe('fabric-linen')
  })
})
