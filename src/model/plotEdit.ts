import { closestPointOnSegment, dist, polygonArea } from './geometry'
import { offsetPolygon } from './polygon'
import type { Vec2 } from './types'

export const MIN_PLOT_CORNERS = 3

/** Closest boundary edge to `point` within `tolerance` metres; edge i runs from corner i to i+1. */
export function nearestEdge(
  boundary: readonly Vec2[],
  point: Vec2,
  tolerance: number,
): { index: number; point: Vec2 } | null {
  const n = boundary.length
  if (n < 2) return null
  let best: { index: number; point: Vec2 } | null = null
  let bestD = tolerance
  const edges = n >= 3 ? n : n - 1
  for (let i = 0; i < edges; i++) {
    const a = boundary[i]
    const b = boundary[(i + 1) % n]
    if (!a || !b) continue
    const hit = closestPointOnSegment(point, a, b).point
    const d = dist(point, hit)
    if (d <= bestD) {
      bestD = d
      best = { index: i, point: { x: hit.x, y: hit.y } }
    }
  }
  return best
}

/** A new corner placed after `edgeIndex`. */
export function insertCorner(boundary: readonly Vec2[], edgeIndex: number, point: Vec2): Vec2[] {
  const next = boundary.map((p) => ({ x: p.x, y: p.y }))
  next.splice(edgeIndex + 1, 0, { x: point.x, y: point.y })
  return next
}

/** The boundary without corner `index`; the same array when that would leave too few corners. */
export function removeCorner(boundary: readonly Vec2[], index: number): Vec2[] {
  if (boundary.length <= MIN_PLOT_CORNERS || index < 0 || index >= boundary.length) return boundary as Vec2[]
  return boundary.filter((_, i) => i !== index).map((p) => ({ x: p.x, y: p.y }))
}

/** The ring `setback` metres inside the boundary, either winding; [] when it collapses. */
export function setbackRing(boundary: readonly Vec2[], setback: number): Vec2[] {
  if (boundary.length < 3) return []
  const area = polygonArea(boundary)
  if (Math.abs(area) < 1e-9) return []
  const ccw = area > 0 ? boundary : [...boundary].reverse()
  const ring = offsetPolygon(ccw, setback)
  if (ring.length < 3) return []
  const inner = polygonArea(ring)
  if (inner <= 1e-9 || (setback > 0 && inner > Math.abs(area) + 1e-6)) return []
  // Past the collapse point the offset edges flip and point against the boundary's own edges.
  if (ring.length === ccw.length) {
    for (let i = 0; i < ring.length; i++) {
      const a = ccw[i]!
      const b = ccw[(i + 1) % ccw.length]!
      const c = ring[i]!
      const d = ring[(i + 1) % ring.length]!
      if ((b.x - a.x) * (d.x - c.x) + (b.y - a.y) * (d.y - c.y) <= 0) return []
    }
  }
  return ring
}

export function plotArea(boundary: readonly Vec2[]): number {
  return Math.abs(polygonArea(boundary))
}

/** Snaps the dragged corner to the x or y of either neighbour within `tolerance`. */
export function cornerDragSnap(point: Vec2, boundary: readonly Vec2[], index: number, tolerance = 0.1): Vec2 {
  const out = { x: point.x, y: point.y }
  const n = boundary.length
  if (tolerance <= 0 || n < 2) return out
  const neighbours = [boundary[(index - 1 + n) % n], boundary[(index + 1) % n]]
  let bestX = tolerance
  let bestY = tolerance
  for (const nb of neighbours) {
    if (!nb) continue
    const dx = Math.abs(point.x - nb.x)
    const dy = Math.abs(point.y - nb.y)
    if (dx <= bestX) {
      bestX = dx
      out.x = nb.x
    }
    if (dy <= bestY) {
      bestY = dy
      out.y = nb.y
    }
  }
  return out
}
