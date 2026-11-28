import type { Level, Vec2 } from './types'

export interface SurfaceLookup {
  (id: string): { surface?: { height: number }; defaultSize: { h: number } } | undefined
}

/** True when `point` lies inside the rotated footprint centred at `position`. */
export function pointInItem(point: Vec2, position: Vec2, w: number, d: number, rotation: number): boolean {
  const c = Math.cos(rotation)
  const s = Math.sin(rotation)
  const dx = point.x - position.x
  const dy = point.y - position.y
  return Math.abs(dx * c + dy * s) <= w / 2 && Math.abs(-dx * s + dy * c) <= d / 2
}

/**
 * Elevation of the highest surface under `point`, 0 when none. The surface height scales with the
 * item's height; hosts whose top sits above `maxTop` are ignored.
 */
export function surfaceElevationAt(level: Level, point: Vec2, lookup: SurfaceLookup, maxTop = Infinity): number {
  let best = 0
  for (const item of level.items) {
    const entry = lookup(item.catalogId)
    if (!entry?.surface) continue
    if (item.elevation + item.size.h > maxTop) continue
    if (!pointInItem(point, item.position, item.size.w, item.size.d, item.rotation)) continue
    const top = item.elevation + entry.surface.height * (item.size.h / entry.defaultSize.h)
    if (top > best) best = top
  }
  return best
}
