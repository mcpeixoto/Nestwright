import { describe, expect, it } from 'vitest'
import { cornerDragSnap, insertCorner, nearestEdge, plotArea, removeCorner, setbackRing } from '../../src/model/plotEdit'
import type { Vec2 } from '../../src/model/types'

const sq: Vec2[] = [
  { x: -10, y: -10 },
  { x: 10, y: -10 },
  { x: 10, y: 10 },
  { x: -10, y: 10 },
]

describe('plotEdit', () => {
  it('finds the nearest edge within tolerance', () => {
    const hit = nearestEdge(sq, { x: 0, y: -9.8 }, 0.5)
    expect(hit?.index).toBe(0)
    expect(hit?.point.x).toBeCloseTo(0)
    expect(hit?.point.y).toBeCloseTo(-10)
    expect(nearestEdge(sq, { x: 0, y: 0 }, 0.5)).toBeNull()
  })

  it('inserts a corner after the edge start', () => {
    const next = insertCorner(sq, 0, { x: 0, y: -10 })
    expect(next).toHaveLength(5)
    expect(next[1]).toEqual({ x: 0, y: -10 })
    expect(plotArea(next)).toBeCloseTo(400)
  })

  it('removes a corner but never below three', () => {
    expect(removeCorner(sq, 1)).toHaveLength(3)
    const tri = sq.slice(0, 3)
    expect(removeCorner(tri, 0)).toBe(tri)
  })

  it('offsets the setback ring inward and collapses', () => {
    const ring = setbackRing(sq, 3)
    expect(ring).toHaveLength(4)
    for (const p of ring) {
      expect(Math.abs(p.x)).toBeCloseTo(7)
      expect(Math.abs(p.y)).toBeCloseTo(7)
    }
    expect(setbackRing(sq, 11)).toEqual([])
  })

  it('measures area regardless of winding', () => {
    expect(plotArea(sq)).toBeCloseTo(400)
    expect(plotArea([...sq].reverse())).toBeCloseTo(400)
  })

  it('snaps a dragged corner to a neighbour axis', () => {
    expect(cornerDragSnap({ x: 10.06, y: 3 }, sq, 2).x).toBe(10)
    expect(cornerDragSnap({ x: 10.06, y: 3 }, sq, 2, 0)).toEqual({ x: 10.06, y: 3 })
  })
})
