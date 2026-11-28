// "Arrange bathroom": a toilet, a shower and a vanity run placed against the walls of one
// room with real clearances and out of the door swings. Pure: catalog sizes and ids come in
// as parameters so the model stays catalog-free.
import { defaultModules, layoutRun } from './builtins'
import { convexPenetration, doorSwings, itemFootprint, OVERLAP_EPS, solidItem, wallPieces } from './clearance'
import { isPassableOpening } from './collision'
import { add, dot, pointInPolygon, scale, sub } from './geometry'
import { newId } from './ids'
import type { BuiltinRun, Item, Level, Room, Vec2, Wall } from './types'
import { pointAlongWall, wallDirection, wallLength } from './walls'

interface Size {
  w: number
  d: number
  h: number
}

export interface FixtureSizes {
  toilet: Size
  shower: Size
  vanityDepth: number
}

export interface BathroomPlan {
  items: Omit<Item, 'materials' | 'price'>[]
  run: BuiltinRun | null
  /** What did not fit: 'toilet', 'shower', 'vanity'. */
  notes: string[]
}

/** Gap between a fixture's back and the wall face. */
const BACK_GAP = 0.02
const TOILET_SIDE = 0.4
const TOILET_FRONT = 0.6
const SHOWER_MIN = 0.9
const SHOWER_MIN_AREA = 3.5
const VANITY_MAX = 1.2
const VANITY_MIN = 0.6
const VANITY_FRONT = 0.7
const JOIN = 1e-3

interface Side {
  wall: Wall
  index: number
  dir: Vec2
  /** Unit normal into the room. */
  normal: Vec2
  half: number
  length: number
  /** Interior span along the wall from wall.a, between the neighbours' faces. */
  s0: number
  s1: number
  door: boolean
}

type Poly = Vec2[]

function near(a: Vec2, b: Vec2): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < JOIN
}

function roomSides(level: Level, room: Room): Side[] {
  const ids = new Set(room.key.split(','))
  const walls = level.walls.filter((w) => ids.has(w.id) && Math.abs(w.bulge) < 1e-6)
  return walls.map((wall, index) => {
    const dir = wallDirection(wall)
    const length = wallLength(wall)
    const left = { x: -dir.y, y: dir.x }
    const mid = add(wall.a, scale(dir, length / 2))
    const normal = dot(sub(room.centroid, mid), left) >= 0 ? left : scale(left, -1)
    const halfOf = (end: Vec2): number => {
      const other = walls.find((w) => w !== wall && (near(w.a, end) || near(w.b, end)))
      return (other ?? wall).thickness / 2
    }
    return {
      wall,
      index,
      dir,
      normal,
      half: wall.thickness / 2,
      length,
      s0: halfOf(wall.a),
      s1: length - halfOf(wall.b),
      door: level.openings.some((o) => o.wallId === wall.id && isPassableOpening(o.type)),
    }
  })
}

/** Point `s` along the wall and `o` out from its inner face. */
function at(side: Side, s: number, o: number): Vec2 {
  return add(add(side.wall.a, scale(side.dir, s)), scale(side.normal, side.half + o))
}

function rect(side: Side, s0: number, s1: number, o0: number, o1: number): Poly {
  return [at(side, s0, o0), at(side, s1, o0), at(side, s1, o1), at(side, s0, o1)]
}

/** Plan rotation whose front (local +y) points along `n`. */
function facing(n: Vec2): number {
  return Math.atan2(-n.x, n.y)
}

function clear(poly: Poly, blockers: readonly Poly[]): boolean {
  return blockers.every((b) => convexPenetration(poly, b) <= OVERLAP_EPS)
}

function inside(poly: Poly, room: Room): boolean {
  return poly.every((p) => pointInPolygon(p, room.polygon))
}

/** Interval along the side that `poly` covers. */
function project(side: Side, poly: Poly): [number, number] {
  let lo = Infinity
  let hi = -Infinity
  for (const p of poly) {
    const v = dot(sub(p, side.wall.a), side.dir)
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  return [lo, hi]
}

/** Longest stretch of [s0, s1] left after removing `blocked` intervals. */
function longestFree(s0: number, s1: number, blocked: [number, number][]): [number, number] | null {
  const sorted = [...blocked].sort((a, b) => a[0] - b[0])
  let best: [number, number] | null = null
  let cursor = s0
  const offer = (a: number, b: number) => {
    if (b - a > 1e-6 && (!best || b - a > best[1] - best[0] + 1e-9)) best = [a, b]
  }
  for (const [lo, hi] of sorted) {
    if (hi <= cursor) continue
    if (lo >= s1) break
    offer(cursor, Math.min(lo, s1))
    cursor = Math.max(cursor, hi)
  }
  offer(cursor, s1)
  return best
}

/** Inner corner where the faces of two sides meet, or null when they are near parallel. */
function innerCorner(a: Side, b: Side): Vec2 | null {
  const det = a.normal.x * b.normal.y - a.normal.y * b.normal.x
  if (Math.abs(det) < 0.1) return null
  const ca = a.half + dot(a.normal, a.wall.a)
  const cb = b.half + dot(b.normal, b.wall.a)
  return { x: (ca * b.normal.y - cb * a.normal.y) / det, y: (a.normal.x * cb - b.normal.x * ca) / det }
}

export function suggestBathroom(
  level: Level,
  room: Room,
  sizes: FixtureSizes,
  ids: { toilet: string; shower: string },
): BathroomPlan {
  const plan: BathroomPlan = { items: [], run: null, notes: [] }
  const sides = roomSides(level, room)
  const swings: Poly[] = doorSwings(level).map((s) => s.polygon)
  const solids: Poly[] = [
    ...wallPieces(level).map((p) => p.polygon),
    ...level.items.filter(solidItem).map((item) => itemFootprint(item)),
  ]
  for (const run of level.runs ?? []) {
    const wall = level.walls.find((w) => w.id === run.wallId)
    if (wall) solids.push(...layoutRun(run, wall).rects.map((r) => r.corners))
  }
  /** Floor kept free in front of placed fixtures. */
  const zones: Poly[] = []
  const bodyFree = (poly: Poly) => inside(poly, room) && clear(poly, solids) && clear(poly, swings) && clear(poly, zones)
  const zoneFree = (poly: Poly) => inside(poly, room) && clear(poly, solids) && clear(poly, swings)
  const doorFree = sides.filter((s) => !s.door)
  const fixture = (catalogId: string, position: Vec2, rotation: number, size: Size): Omit<Item, 'materials' | 'price'> => ({
    id: newId('item'),
    catalogId,
    position,
    elevation: 0,
    rotation,
    size: { ...size },
    params: {},
  })

  // Toilet: back to the shortest door-free wall, near one end.
  const toilet = sizes.toilet
  const inset = Math.max(TOILET_SIDE, toilet.w / 2 + 0.05)
  let placedToilet = false
  for (const side of [...doorFree].sort((a, b) => a.length - b.length || a.index - b.index)) {
    for (const s of [side.s0 + inset, side.s1 - inset]) {
      const lo = s - toilet.w / 2
      const hi = s + toilet.w / 2
      if (lo < side.s0 - 1e-9 || hi > side.s1 + 1e-9) continue
      const body = rect(side, lo, hi, BACK_GAP, BACK_GAP + toilet.d)
      const zone = rect(side, lo, hi, BACK_GAP + toilet.d, BACK_GAP + toilet.d + TOILET_FRONT)
      if (!bodyFree(body) || !zoneFree(zone)) continue
      plan.items.push(fixture(ids.toilet, at(side, s, BACK_GAP + toilet.d / 2), facing(side.normal), toilet))
      solids.push(body)
      zones.push(zone)
      placedToilet = true
      break
    }
    if (placedToilet) break
  }
  if (!placedToilet) plan.notes.push('toilet')

  // Shower: bathrooms only, in the corner farthest from the doors (door-free corners first).
  if (room.type === 'bathroom') {
    const sw = Math.max(SHOWER_MIN, sizes.shower.w)
    const sd = Math.max(SHOWER_MIN, sizes.shower.d)
    const doors = level.openings
      .filter((o) => isPassableOpening(o.type))
      .flatMap((o) => {
        const side = sides.find((s) => s.wall.id === o.wallId)
        return side ? [pointAlongWall(side.wall, o.offset)] : []
      })
    const corners: { a: Side; b: Side; c: Vec2; far: number; doorWall: boolean; order: number }[] = []
    if (room.area >= SHOWER_MIN_AREA) {
      for (let i = 0; i < sides.length; i++) {
        for (let j = i + 1; j < sides.length; j++) {
          const a = sides[i]!
          const b = sides[j]!
          const shared = [a.wall.a, a.wall.b].some((p) => near(p, b.wall.a) || near(p, b.wall.b))
          const c = shared ? innerCorner(a, b) : null
          if (!c) continue
          const far = doors.length ? Math.min(...doors.map((d) => Math.hypot(d.x - c.x, d.y - c.y))) : 0
          corners.push({ a, b, c, far, doorWall: a.door || b.door, order: corners.length })
        }
      }
    }
    corners.sort((x, y) => Number(x.doorWall) - Number(y.doorWall) || y.far - x.far || x.order - y.order)
    let placedShower = false
    for (const { a, b, c } of corners) {
      const position = add(c, add(scale(a.normal, BACK_GAP + sd / 2), scale(b.normal, BACK_GAP + sw / 2)))
      const rotation = facing(a.normal)
      const body = itemFootprint({ position, rotation, size: { w: sw, d: sd, h: sizes.shower.h } })
      if (!bodyFree(body)) continue
      plan.items.push(fixture(ids.shower, position, rotation, { w: sw, d: sd, h: sizes.shower.h }))
      solids.push(body)
      placedShower = true
      break
    }
    if (!placedShower) plan.notes.push('shower')
  }

  // Vanity run: centred on the longest free stretch of a door-free wall.
  const depth = sizes.vanityDepth
  let best: { side: Side; span: [number, number] } | null = null
  for (const side of doorFree) {
    if (side.s1 - side.s0 < VANITY_MIN) continue
    const body = rect(side, side.s0, side.s1, 0, depth)
    const front = rect(side, side.s0, side.s1, depth, depth + VANITY_FRONT)
    const blocked: [number, number][] = []
    for (const poly of [...solids, ...swings, ...zones]) {
      if (convexPenetration(body, poly) > OVERLAP_EPS) blocked.push(project(side, poly))
    }
    // Standing room at a basin may be swept by a door; it only has to be clear of solid things.
    for (const poly of solids) {
      if (convexPenetration(front, poly) > OVERLAP_EPS) blocked.push(project(side, poly))
    }
    const span = longestFree(side.s0, side.s1, blocked)
    if (span && (!best || span[1] - span[0] > best.span[1] - best.span[0] + 1e-9)) best = { side, span }
  }
  const free = best ? best.span[1] - best.span[0] : 0
  if (best && free >= VANITY_MIN - 1e-9) {
    const len = Math.min(VANITY_MAX, free)
    const mid = (best.span[0] + best.span[1]) / 2
    const left = { x: -best.side.dir.y, y: best.side.dir.x }
    plan.run = {
      id: newId('run'),
      kind: 'vanity',
      wallId: best.side.wall.id,
      start: mid - len / 2,
      end: mid + len / 2,
      side: dot(left, best.side.normal) > 0 ? 'left' : 'right',
      modules: defaultModules('vanity', len).modules,
      front: { id: 'oak-veneer' },
      worktop: { id: 'marble' },
      plinth: 0,
      handle: 'bar',
    }
  } else {
    plan.notes.push('vanity')
  }
  return plan
}
