import { describe, expect, it } from 'vitest'
import { suggestBathroom, type BathroomPlan } from '../../src/model/bathroomLayout'
import { layoutRun, runLength } from '../../src/model/builtins'
import { convexPenetration, doorSwings, itemFootprint, OVERLAP_EPS } from '../../src/model/clearance'
import { createLevel, createOpening, createWall } from '../../src/model/defaults'
import { detectRooms } from '../../src/model/rooms'
import type { Level, Room, RoomType, Vec2 } from '../../src/model/types'

const sizes = { toilet: { w: 0.4, d: 0.6, h: 0.8 }, shower: { w: 0.9, d: 0.9, h: 2.1 }, vanityDepth: 0.5 }
const ids = { toilet: 'wc-wall-hung', shower: 'walk-in-shower' }

/** Rectangle room; returns the level, the room and its walls bottom, right, top, left. */
function setup(w: number, d: number, type: RoomType, door?: { wall: number; offset: number; width?: number; flipSide?: boolean }) {
  const level = createLevel('Ground', 0)
  const pts: Vec2[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: d },
    { x: 0, y: d },
  ]
  for (let i = 0; i < 4; i++) level.walls.push(createWall(pts[i]!, pts[(i + 1) % 4]!))
  if (door) {
    level.openings.push(
      createOpening('door', level.walls[door.wall]!.id, door.offset, { width: door.width ?? 0.9, flipSide: door.flipSide }),
    )
  }
  const room: Room = { ...detectRooms(level)[0]!, type }
  return { level, room }
}

function shapes(level: Level, plan: BathroomPlan): Vec2[][] {
  const out = plan.items.map(itemFootprint)
  if (plan.run) {
    const wall = level.walls.find((w) => w.id === plan.run!.wallId)!
    out.push(...layoutRun(plan.run, wall).rects.map((r) => r.corners))
  }
  return out
}

function noOverlaps(level: Level, plan: BathroomPlan): boolean {
  const all = shapes(level, plan)
  const swings = doorSwings(level).map((s) => s.polygon)
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) if (convexPenetration(all[i]!, all[j]!) > OVERLAP_EPS) return false
    for (const swing of swings) if (convexPenetration(all[i]!, swing) > OVERLAP_EPS) return false
  }
  return true
}

/** The toilet footprint extended 0.6 m towards its front. */
function toiletReach(plan: BathroomPlan): Vec2[] {
  const t = plan.items.find((i) => i.catalogId === ids.toilet)!
  const front = { x: -Math.sin(t.rotation), y: Math.cos(t.rotation) }
  return itemFootprint({
    position: { x: t.position.x + front.x * 0.3, y: t.position.y + front.y * 0.3 },
    rotation: t.rotation,
    size: { ...t.size, d: t.size.d + 0.6 },
  })
}

function stripIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripIds)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([k]) => k !== 'id').map(([k, v]) => [k, stripIds(v)]))
  }
  return value
}

describe('suggestBathroom', () => {
  it('places toilet, shower and vanity in a 2.4 × 2.0 bathroom with the door on the short wall', () => {
    const { level, room } = setup(2.4, 2, 'bathroom', { wall: 0, offset: 0.6 })
    const plan = suggestBathroom(level, room, sizes, ids)
    expect(plan.items.length).toBe(2)
    expect(plan.run).not.toBeNull()
    expect(plan.notes).toEqual([])
    const t = plan.items.find((i) => i.catalogId === ids.toilet)!
    // Inner faces: x 0.1..2.3, y 0.1..1.9.
    const front = { x: -Math.sin(t.rotation), y: Math.cos(t.rotation) }
    // Side walls run parallel to the toilet's front.
    const across = Math.abs(front.x) > 0.5
    const side = across ? Math.min(t.position.y - 0.1, 1.9 - t.position.y) : Math.min(t.position.x - 0.1, 2.3 - t.position.x)
    expect(Math.abs(side - 0.4)).toBeLessThan(0.02)
    const ahead = front.x > 0.5 ? 2.3 - t.position.x : front.x < -0.5 ? t.position.x - 0.1 : front.y > 0.5 ? 1.9 - t.position.y : t.position.y - 0.1
    expect(ahead).toBeGreaterThanOrEqual(0.6 + sizes.toilet.d / 2)
    expect(noOverlaps(level, plan)).toBe(true)
    expect(plan.run!.wallId).not.toBe(level.walls[0]!.id)
  })

  it('skips the shower in a wc', () => {
    const { level, room } = setup(1.0, 1.6, 'wc', { wall: 0, offset: 0.5, width: 0.7, flipSide: true })
    const plan = suggestBathroom(level, room, sizes, ids)
    expect(plan.items.map((i) => i.catalogId)).toEqual([ids.toilet])
    if (plan.run) expect(runLength(plan.run, level.walls.find((w) => w.id === plan.run!.wallId)!)).toBeGreaterThanOrEqual(0.6)
    else expect(plan.notes).toContain('vanity')
  })

  it('never puts the toilet in front of the door', () => {
    const { level, room } = setup(2.4, 2, 'bathroom', { wall: 0, offset: 1.2 })
    const plan = suggestBathroom(level, room, sizes, ids)
    expect(plan.items.some((i) => i.catalogId === ids.toilet)).toBe(true)
    for (const swing of doorSwings(level)) expect(convexPenetration(toiletReach(plan), swing.polygon)).toBeLessThanOrEqual(OVERLAP_EPS)
  })

  it('returns notes instead of overlapping when the room is too small', () => {
    const { level, room } = setup(0.9, 1.2, 'bathroom', { wall: 0, offset: 0.45, width: 0.6 })
    const plan = suggestBathroom(level, room, sizes, ids)
    expect(noOverlaps(level, plan)).toBe(true)
    expect(plan.items.length < 1 || plan.notes.length > 0 || noOverlaps(level, plan)).toBe(true)
    expect(plan.notes).toContain('shower')
  })

  it('is deterministic', () => {
    const { level, room } = setup(2.4, 2, 'bathroom', { wall: 0, offset: 0.6 })
    expect(stripIds(suggestBathroom(level, room, sizes, ids))).toEqual(stripIds(suggestBathroom(level, room, sizes, ids)))
  })
})
