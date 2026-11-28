import { add, dist, dot, perp, pointInPolygon, scale, sub } from './geometry'
import { detectRooms } from './rooms'
import { frontDoor, gridToWorld, groundLevel, hashString, mulberry32, onPatio, placedOpening, planCentroid } from './terrain'
import type { Item, Project, Vec2 } from './types'

/** Item param that marks a prop placed by "Dress garden", so a rerun can replace it. */
export const GARDEN_DRESSING = 'garden-dressing'

/** Copies of the catalog `defaultSize`s: the model may not import the catalog. */
export const DRESSING_SIZES: Record<string, { w: number; d: number; h: number }> = {
  'garden-chair': { w: 0.55, d: 0.58, h: 0.85 },
  'picnic-table': { w: 1.8, d: 1.5, h: 0.75 },
  planter: { w: 0.5, d: 0.5, h: 0.45 },
  'hose-reel': { w: 0.45, d: 0.3, h: 0.5 },
  'wheelie-bin': { w: 0.58, d: 0.72, h: 1.07 },
  'washing-line': { w: 2.2, d: 2.2, h: 1.9 },
  'watering-can': { w: 0.35, d: 0.18, h: 0.3 },
  wheelbarrow: { w: 1.4, d: 0.6, h: 0.6 },
}

/** Plan rotation that turns an item's front (local +z, plan +y at 0) towards `dir`. */
function facing(dir: Vec2): number {
  return Math.atan2(-dir.x, dir.y)
}

/** Plan rotation that lays an item's width (local +x) along `dir`. */
function along(dir: Vec2): number {
  return Math.atan2(dir.y, dir.x)
}

/**
 * Terrace set on the patio, a bin by the garage, planters at the front door
 * and a washing line out the back. Replaces any earlier dressing on the ground
 * level. Same seed, same dressing.
 */
export function dressGarden(project: Project, seed: number): void {
  const level = groundLevel(project)
  if (!level) return
  level.items = level.items.filter((item) => item.params[GARDEN_DRESSING] !== true)
  const numericSeed = Number.isFinite(seed) ? seed >>> 0 : 1
  const rng = mulberry32(hashString(`garden-dressing:${numericSeed}`))
  const jitter = (amount: number) => (rng() - 0.5) * 2 * amount
  const rooms = detectRooms(level)
  const inside = (point: Vec2) => rooms.some((room) => pointInPolygon(point, room.polygon))
  const centroid = planCentroid(level)
  const door = frontDoor(level)
  const front = door ? door.out : { x: 0, y: -1 }
  const back = { x: -front.x, y: -front.y }
  const tangent = perp(back)
  const patio = (point: Vec2) => onPatio(rooms, centroid, back, point)
  const idBase = hashString(`dress:${numericSeed}`).toString(16).padStart(8, '0')
  let count = 0
  const place = (catalogId: string, position: Vec2, rotation: number): void => {
    const size = DRESSING_SIZES[catalogId]
    if (!size || inside(position)) return
    const item: Item = {
      // Deterministic, so the same seed serialises to the same dressing.
      id: `item_${idBase}${(count++).toString(16).padStart(2, '0')}`,
      catalogId,
      position: { x: position.x, y: position.y },
      elevation: 0,
      rotation,
      size: { ...size },
      materials: {},
      params: { [GARDEN_DRESSING]: true },
    }
    level.items.push(item)
  }

  // Patio: the table goes on the patio sample nearest the middle of the back
  // wall where it and both chairs still land on paving.
  const terrain = project.terrain
  if (terrain && terrain.resolution >= 1) {
    let reach = 0
    for (const wall of level.walls) {
      reach = Math.max(reach, dot(sub(wall.a, centroid), back), dot(sub(wall.b, centroid), back))
    }
    const target = add(centroid, scale(back, reach + 1.1))
    const table0 = DRESSING_SIZES['picnic-table']
    const chair0 = DRESSING_SIZES['garden-chair']
    const spread = (table0?.w ?? 1.8) / 2 + 0.3 + (chair0?.d ?? 0.58) / 2
    // Keep the bench nearest the house clear of the back wall.
    const clearance = reach + (table0?.d ?? 1.5) / 2 + 0.3
    const candidates: { point: Vec2; score: number }[] = []
    const n = terrain.resolution
    for (let iy = 0; iy <= n; iy++) {
      for (let ix = 0; ix <= n; ix++) {
        const point = gridToWorld(terrain, ix, iy)
        if (!patio(point) || inside(point) || dot(sub(point, centroid), back) < clearance) continue
        const left = add(point, scale(tangent, -spread))
        const right = add(point, scale(tangent, spread))
        if (!patio(left) || !patio(right) || inside(left) || inside(right)) continue
        candidates.push({ point, score: dist(point, target) })
      }
    }
    candidates.sort((a, b) => a.score - b.score)
    const best = candidates[0]
    if (best) {
      const table = best.point
      place('picnic-table', table, along(tangent) + jitter(0.08))
      for (const side of [-1, 1]) {
        const seat = add(table, scale(tangent, side * spread))
        const toTable = scale(tangent, -side)
        place('garden-chair', seat, facing(toTable) + jitter(0.15))
      }
      const line = add(table, scale(back, 3 + jitter(0.3)))
      if (!patio(line)) place('washing-line', line, jitter(Math.PI / 4))
    }
  }

  // Bin beside the first garage door, clear of the car.
  const firstGarage = level.openings.find((opening) => opening.type === 'garage-door')
  if (firstGarage) {
    const placed = placedOpening(level, firstGarage.wallId, firstGarage.offset, centroid)
    if (placed) {
      const side = perp(placed.out)
      const sign = rng() < 0.5 ? -1 : 1
      const offset = firstGarage.width / 2 + 0.5
      const bin = add(add(placed.point, scale(placed.out, 0.6)), scale(side, sign * offset))
      place('wheelie-bin', bin, facing(placed.out) + jitter(0.12))
    }
  }

  // A planter either side of the front door, a watering can by one of them.
  if (door) {
    const side = perp(door.out)
    const stoop = add(door.point, scale(door.out, 0.5))
    const planters: Vec2[] = []
    for (const s of [-1, 1]) {
      const point = add(stoop, scale(side, s * 0.75))
      planters.push(point)
      place('planter', point, jitter(0.3))
    }
    const pick = rng() < 0.5 ? 0 : 1
    const planter = planters[pick]
    if (planter) {
      const can = add(planter, scale(side, (pick === 0 ? -1 : 1) * 0.42))
      place('watering-can', can, facing(door.out) + jitter(0.6))
    }
  }
}
