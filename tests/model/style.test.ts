import { describe, expect, it } from 'vitest'
import { createLevel } from '../../src/model/defaults'
import { copyStyleFromItem, copyStyleFromWall, pasteStyle } from '../../src/model/style'
import type { Item, MaterialRef, Wall } from '../../src/model/types'

function item(id: string, catalogId: string, materials: Record<string, MaterialRef>, extra: Partial<Item> = {}): Item {
  return { id, catalogId, position: { x: 0, y: 0 }, elevation: 0, rotation: 0, size: { w: 1, d: 1, h: 1 }, materials, params: {}, ...extra }
}

function wall(id: string, left: string, right: string): Wall {
  return { id, a: { x: 0, y: 0 }, b: { x: 4, y: 0 }, thickness: 0.2, height: 2.6, bulge: 0, left: { id: left }, right: { id: right } }
}

const sofa = () => item('a', 'sofa-3', { fabric: { id: 'velvet-rust', tint: '#aabbcc' }, legs: { id: 'metal-black' } })

describe('copy / paste style', () => {
  it('copies an item style deeply', () => {
    const source = sofa()
    const style = copyStyleFromItem(source)
    source.materials.fabric!.tint = '#000000'
    expect(style).toEqual({ kind: 'item', catalogId: 'sofa-3', materials: { fabric: { id: 'velvet-rust', tint: '#aabbcc' }, legs: { id: 'metal-black' } } })
  })

  it('copies a wall style deeply', () => {
    const source = wall('w', 'plaster-white', 'brick-red')
    const style = copyStyleFromWall(source)
    source.left.id = 'oak'
    expect(style).toEqual({ kind: 'wall', left: { id: 'plaster-white' }, right: { id: 'brick-red' } })
  })

  it('pastes only shared slot names onto items', () => {
    const level = createLevel('Ground', 0)
    level.items.push(
      item('b', 'sofa-3', { fabric: { id: 'linen-grey' }, legs: { id: 'oak' } }),
      item('c', 'dining-chair', { seat: { id: 'oak' }, frame: { id: 'oak' } }),
      item('d', 'bed-double', { linen: { id: 'linen-grey' }, frame: { id: 'oak' } }),
    )
    expect(pasteStyle(level, ['b'], copyStyleFromItem(sofa()))).toBe(1)
    expect(level.items[0]!.materials).toEqual({ fabric: { id: 'velvet-rust', tint: '#aabbcc' }, legs: { id: 'metal-black' } })
    expect(pasteStyle(level, ['c'], copyStyleFromItem(sofa()))).toBe(0)
    const chair = item('x', 'dining-chair', { seat: { id: 'velvet-rust' }, frame: { id: 'walnut' } })
    expect(pasteStyle(level, ['d'], copyStyleFromItem(chair))).toBe(1)
    expect(level.items[2]!.materials).toEqual({ linen: { id: 'linen-grey' }, frame: { id: 'walnut' } })
  })

  it('pastes wall styles onto walls only, and item styles onto items only', () => {
    const level = createLevel('Ground', 0)
    level.walls.push(wall('w1', 'plaster-white', 'plaster-white'))
    level.items.push(item('b', 'sofa-3', { fabric: { id: 'oak' } }))
    const wallStyle = copyStyleFromWall(wall('src', 'brick-red', 'oak'))
    expect(pasteStyle(level, ['w1'], wallStyle)).toBe(1)
    expect(level.walls[0]!.left).toEqual({ id: 'brick-red' })
    expect(level.walls[0]!.right).toEqual({ id: 'oak' })
    expect(pasteStyle(level, ['b'], wallStyle)).toBe(0)
    expect(pasteStyle(level, ['w1'], copyStyleFromItem(sofa()))).toBe(0)
    expect(level.items[0]!.materials).toEqual({ fabric: { id: 'oak' } })
  })

  it('skips locked items and makes a pasted prop an edit', () => {
    const level = createLevel('Ground', 0)
    level.items.push(
      item('b', 'sofa-3', { fabric: { id: 'oak' } }, { locked: true }),
      item('c', 'sofa-3', { fabric: { id: 'oak' } }, { prop: true }),
    )
    expect(pasteStyle(level, ['b', 'c'], copyStyleFromItem(sofa()))).toBe(1)
    expect(level.items[0]!.materials.fabric).toEqual({ id: 'oak' })
    expect(level.items[1]!.prop).toBeUndefined()
  })
})
