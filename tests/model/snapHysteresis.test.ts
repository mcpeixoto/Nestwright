import { describe, expect, it } from 'vitest'
import '../../src/catalog'
import { getEntry } from '../../src/catalog/registry'
import { createLevel, createProject, createWall } from '../../src/model/defaults'
import { dropElevation, ghostOverlaps } from '../../src/model/placementCheck'
import { snapWithHysteresis, type SnapMemory } from '../../src/model/snapHysteresis'
import type { Level } from '../../src/model/types'
import { useStore } from '../../src/store'

const sofa = { w: 2, d: 0.9, h: 0.8 }

function room(): Level {
  const level = createLevel('Ground', 0)
  level.walls.push(createWall({ x: 0, y: 0 }, { x: 6, y: 0 }, { thickness: 0.2 }))
  level.walls.push(createWall({ x: 0, y: 5 }, { x: 6, y: 5 }, { thickness: 0.2 }))
  return level
}

/** Sofa pose whose back edge is `gap` from the inner face of the bottom wall. */
function at(gap: number, rotation = 0) {
  return { position: { x: 3, y: 0.1 + gap + 0.45 }, rotation, size: sofa }
}

describe('snap hysteresis', () => {
  it('snaps at 11 cm and not at 13 cm from a wall face', () => {
    const level = room()
    const near = snapWithHysteresis(level, at(0.11), {}, { wallId: null })
    expect(near.wallId).toBe(level.walls[0]!.id)
    expect(near.position.y).toBeCloseTo(0.1 + 0.45, 6)
    expect(snapWithHysteresis(level, at(0.13), {}, { wallId: null }).wallId).toBeNull()
  })

  it('stays snapped until 20 cm once snapped', () => {
    const level = room()
    const memory: SnapMemory = { wallId: null }
    snapWithHysteresis(level, at(0.11), {}, memory)
    expect(memory.wallId).toBe(level.walls[0]!.id)
    expect(snapWithHysteresis(level, at(0.18), {}, memory).wallId).toBe(level.walls[0]!.id)
    expect(snapWithHysteresis(level, at(0.21), {}, memory).wallId).toBeNull()
    expect(memory.wallId).toBeNull()
  })

  it('a snapped sofa faces away from the wall', () => {
    const level = room()
    expect(snapWithHysteresis(level, at(0.05, 0.1), {}, { wallId: null }).rotation).toBeCloseTo(0, 6)
    const top = { position: { x: 3, y: 5 - 0.1 - 0.05 - 0.45 }, rotation: Math.PI - 0.1, size: sofa }
    const out = snapWithHysteresis(level, top, {}, { wallId: null })
    expect(out.wallId).toBe(level.walls[1]!.id)
    expect(Math.abs(out.rotation)).toBeCloseTo(Math.PI, 6)
  })

  it('ghostOverlaps is true inside a wall and false in free floor, and ignores rugs', () => {
    const level = room()
    const pose = (x: number, y: number, catalogId = 'sofa') => ({ position: { x, y }, rotation: 0, size: sofa, elevation: 0, catalogId })
    expect(ghostOverlaps(level, pose(3, 0))).toBe(true)
    expect(ghostOverlaps(level, pose(3, 2.5))).toBe(false)
    expect(ghostOverlaps(level, pose(3, 0, 'rug'))).toBe(false)
  })

  it('dropElevation lands a table lamp on a coffee table top', () => {
    const level = room()
    level.items.push({
      id: 'table',
      catalogId: 'coffee-table',
      position: { x: 3, y: 2.5 },
      elevation: 0,
      rotation: 0,
      size: { w: 1.2, d: 0.6, h: 0.45 },
      materials: {},
      params: {},
    })
    expect(dropElevation(level, { x: 3, y: 2.5 }, getEntry('table-lamp')!, 2.7)).toBeCloseTo(0.45, 6)
    expect(dropElevation(level, { x: 3, y: 2.5 }, getEntry('wardrobe')!, 2.7)).toBe(0)
  })

  it('apply with coalesce: false makes two undo steps', () => {
    useStore.getState().setProject(createProject('Place', 'house'))
    const before = useStore.getState().past.length
    useStore.getState().apply('Place item', (draft) => void (draft.name = 'One'), { coalesce: false })
    useStore.getState().apply('Place item', (draft) => void (draft.name = 'Two'), { coalesce: false })
    expect(useStore.getState().past.length).toBe(before + 2)
  })
})
