import { describe, expect, it } from 'vitest'
import { createOpening, createProject, createWall } from '../../src/model/defaults'
import { DRESSING_SIZES, dressGarden, GARDEN_DRESSING } from '../../src/model/garden'
import { detectRooms } from '../../src/model/rooms'
import { frontDoor, generateGarden, onPatio, placedOpening, planCentroid } from '../../src/model/terrain'
import type { Item, Project, Vec2 } from '../../src/model/types'

/** 8×6 m house, front door centred on the south wall. Plot is the project default. */
function house(opts: { garage?: boolean } = {}): Project {
  const project = createProject('Garden', 'house')
  const level = project.levels[0]
  expect(level).toBeTruthy()
  if (!level) return project
  const south = createWall({ x: -4, y: -3 }, { x: 4, y: -3 })
  const east = createWall({ x: 4, y: -3 }, { x: 4, y: 3 })
  level.walls.push(
    south,
    east,
    createWall({ x: 4, y: 3 }, { x: -4, y: 3 }),
    createWall({ x: -4, y: 3 }, { x: -4, y: -3 }),
  )
  level.openings.push(createOpening('door', south.id, 4))
  if (opts.garage) level.openings.push(createOpening('garage-door', east.id, 3))
  return project
}

function dressed(project: Project): Item[] {
  return (project.levels[0]?.items ?? []).filter((item) => item.params[GARDEN_DRESSING] === true)
}

function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function dress(project: Project, seed: number): Item[] {
  generateGarden(project, seed)
  dressGarden(project, seed)
  return dressed(project)
}

describe('dressGarden', () => {
  it('sets a table and two chairs on the patio', () => {
    const project = house()
    const items = dress(project, 3)
    expect(items.length).toBeGreaterThanOrEqual(5)
    const level = project.levels[0]
    if (!level) throw new Error('no level')
    const rooms = detectRooms(level)
    const centroid = planCentroid(level)
    const door = frontDoor(level)
    expect(door).toBeTruthy()
    const back = { x: -(door?.out.x ?? 0), y: -(door?.out.y ?? -1) }
    const chairs = items.filter((item) => item.catalogId === 'garden-chair')
    const tables = items.filter((item) => item.catalogId === 'picnic-table')
    expect(chairs).toHaveLength(2)
    expect(tables).toHaveLength(1)
    for (const item of [...chairs, ...tables]) {
      expect(onPatio(rooms, centroid, back, item.position), item.catalogId).toBe(true)
    }
  })

  it('gives every item a catalog size, no elevation and the dressing flag', () => {
    for (const item of dress(house({ garage: true }), 3)) {
      expect(item.size).toEqual(DRESSING_SIZES[item.catalogId])
      expect(item.elevation).toBe(0)
      expect(item.materials).toEqual({})
      expect(item.params).toEqual({ [GARDEN_DRESSING]: true })
    }
  })

  it('puts a bin beside the garage door', () => {
    const project = house({ garage: true })
    const items = dress(project, 3)
    const level = project.levels[0]
    const garage = level?.openings.find((opening) => opening.type === 'garage-door')
    if (!level || !garage) throw new Error('no garage')
    const placed = placedOpening(level, garage.wallId, garage.offset, planCentroid(level))
    if (!placed) throw new Error('garage not placed')
    const bins = items.filter((item) => item.catalogId === 'wheelie-bin')
    expect(bins).toHaveLength(1)
    expect(distance(bins[0]?.position ?? { x: 99, y: 99 }, placed.point)).toBeLessThanOrEqual(2.5)
  })

  it('leaves the bin out without a garage', () => {
    expect(dress(house(), 3).filter((item) => item.catalogId === 'wheelie-bin')).toHaveLength(0)
  })

  it('flanks the front door with two planters', () => {
    const project = house()
    const items = dress(project, 3)
    const level = project.levels[0]
    const door = level ? frontDoor(level) : null
    if (!door) throw new Error('no door')
    const planters = items.filter((item) => item.catalogId === 'planter')
    expect(planters).toHaveLength(2)
    for (const planter of planters) expect(distance(planter.position, door.point)).toBeLessThanOrEqual(1.5)
    expect(items.filter((item) => item.catalogId === 'watering-can')).toHaveLength(1)
  })

  it('keeps every item outside the house', () => {
    for (const item of dress(house({ garage: true }), 3)) {
      const { x, y } = item.position
      expect(x > -4 && x < 4 && y > -3 && y < 3, `${item.catalogId} at ${x},${y}`).toBe(false)
    }
  })

  it('replaces the previous dressing when run again', () => {
    const project = house({ garage: true })
    const first = dress(project, 3).length
    dressGarden(project, 3)
    expect(dressed(project)).toHaveLength(first)
    dressGarden(project, 9)
    expect(dressed(project)).toHaveLength(first)
  })

  it('leaves items the player placed', () => {
    const project = house()
    const level = project.levels[0]
    if (!level) throw new Error('no level')
    level.items.push({
      id: 'item_mine',
      catalogId: 'bbq',
      position: { x: 0, y: 6 },
      elevation: 0,
      rotation: 0,
      size: { w: 1.2, d: 0.6, h: 1.15 },
      materials: {},
      params: {},
    })
    dress(project, 3)
    dressGarden(project, 3)
    expect(level.items.filter((item) => item.id === 'item_mine')).toHaveLength(1)
  })

  it('is the same for the same seed and differs for another', () => {
    const a = JSON.stringify(dress(house({ garage: true }), 3))
    const b = JSON.stringify(dress(house({ garage: true }), 3))
    const c = JSON.stringify(dress(house({ garage: true }), 4))
    expect(a).toBe(b)
    expect(c).not.toBe(a)
  })
})
