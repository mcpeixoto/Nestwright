import { describe, expect, it } from 'vitest'
import { buildRoofModel, roofEdges, roofFaceSlope, roofHeightAt, roofSurfaceArea, type RoofModel } from '../../src/model/roofs'
import type { Roof, RoofShape, Vec2 } from '../../src/model/types'

const R: Vec2[] = [
  { x: 0, y: 0 },
  { x: 8, y: 0 },
  { x: 8, y: 6 },
  { x: 0, y: 6 },
]
const L: Vec2[] = [
  { x: 0, y: 0 },
  { x: 8, y: 0 },
  { x: 8, y: 6 },
  { x: 4, y: 6 },
  { x: 4, y: 10 },
  { x: 0, y: 10 },
]

function model(shape: RoofShape, outline: Vec2[], ridgeAngle = 0): RoofModel {
  const roof: Roof = {
    id: 'roof_test',
    shape,
    outline,
    pitch: Math.PI / 6,
    overhang: 0,
    ridgeAngle,
    thickness: 0.08,
    material: { id: 'roof-tiles' },
    cutouts: [],
  }
  return buildRoofModel(roof)
}

function counts(m: RoofModel): Record<string, number> {
  const out: Record<string, number> = { ridge: 0, hip: 0, valley: 0, eave: 0, verge: 0 }
  for (const e of roofEdges(m)) out[e.kind] = (out[e.kind] ?? 0) + 1
  return out
}

const ofKind = (m: RoofModel, kind: string) => roofEdges(m).filter((e) => e.kind === kind)

describe('roofEdges', () => {
  it('classifies a gable rectangle', () => {
    expect(counts(model('gable', R))).toEqual({ ridge: 1, hip: 0, valley: 0, eave: 2, verge: 4 })
  })

  it('classifies a hip rectangle', () => {
    const m = model('hip', R)
    expect(counts(m)).toEqual({ ridge: 1, hip: 4, valley: 0, eave: 4, verge: 0 })
    const [ridge] = ofKind(m, 'ridge')
    expect(Math.hypot(ridge!.b.x - ridge!.a.x, ridge!.b.y - ridge!.a.y)).toBeCloseTo(2, 3)
  })

  it('classifies a hip L', () => {
    const m = model('hip', L)
    const c = counts(m)
    // Five corner hips plus the hip from the main ridge end down to the lower wing ridge.
    expect(c.hip).toBe(6)
    expect(c.valley).toBe(1)
    expect(c.eave).toBe(6)
    expect(c.ridge).toBeGreaterThanOrEqual(2)
    for (const r of ofKind(m, 'ridge')) expect(Math.abs(r.a.h - r.b.h)).toBeLessThan(1e-6)
    const [valley] = ofKind(m, 'valley')
    const corner = [valley!.a, valley!.b].find((v) => Math.hypot(v.x - 4, v.y - 6) < 1e-3)
    expect(corner?.h).toBeCloseTo(0, 6)
  })
})

describe('slopes and areas', () => {
  it('measures pitch and true area', () => {
    const hip = model('hip', R)
    for (const face of hip.faces) expect(roofFaceSlope(face)).toBeCloseTo(Math.PI / 6, 6)
    expect(roofSurfaceArea(hip)).toBeCloseTo(48 / Math.cos(Math.PI / 6), 6)
    const flat = model('flat', R)
    expect(roofFaceSlope(flat.faces[0]!)).toBe(0)
    expect(roofSurfaceArea(flat)).toBeCloseTo(48, 6)
    expect(roofSurfaceArea(model('shed', R))).toBeCloseTo(48 / Math.cos(Math.PI / 6), 6)
  })
})

describe('cross-gable', () => {
  it('equals the single-ridge gable on a rectangle', () => {
    const cross = model('cross-gable', R)
    const gable = model('gable', R)
    const kinds = (m: RoofModel) => m.faces.map((f) => f.kind).sort()
    expect(kinds(cross)).toEqual(['gable', 'gable', 'slope', 'slope'])
    expect(kinds(cross)).toEqual(kinds(gable))
    const ends = (m: RoofModel) => {
      const [r] = ofKind(m, 'ridge')
      return [r!.a, r!.b].map((v) => [v.x, v.y]).sort((p, q) => p[0]! - q[0]!)
    }
    const [c0, c1] = ends(cross)
    const [g0, g1] = ends(gable)
    expect(c0![0]).toBeCloseTo(g0![0]!, 3)
    expect(c0![1]).toBeCloseTo(g0![1]!, 3)
    expect(c1![0]).toBeCloseTo(g1![0]!, 3)
    expect(c1![1]).toBeCloseTo(g1![1]!, 3)
    for (const p of [{ x: 4, y: 3 }, { x: 1, y: 1 }, { x: 7, y: 5 }]) {
      expect(roofHeightAt(cross, p)).toBeCloseTo(roofHeightAt(gable, p)!, 6)
    }
  })

  it('gables the x-ends of an L and hips the wing', () => {
    const m = model('cross-gable', L, 0)
    const gables = m.faces.filter((f) => f.kind === 'gable')
    expect(gables).toHaveLength(2)
    for (const g of gables) expect(g.ring.some((v) => Math.abs(v.x) < 1e-6 || Math.abs(v.x - 8) < 1e-6)).toBe(true)
    const wingHips = ofKind(m, 'hip').filter((e) => e.a.y > 6 - 1e-6 && e.b.y > 6 - 1e-6)
    expect(wingHips.length).toBeGreaterThanOrEqual(2)
    // The wing meets the main roof in two valleys: one from the reflex corner, one where the
    // west gable ends at (0, 6).
    expect(ofKind(m, 'valley')).toHaveLength(2)
    const main = ofKind(m, 'ridge').find((r) => Math.abs(r.a.y - 3) < 1e-6 && Math.abs(r.b.y - 3) < 1e-6)
    const xs = [main!.a.x, main!.b.x].sort((p, q) => p - q)
    expect(xs[0]).toBeCloseTo(0, 6)
    expect(xs[1]).toBeCloseTo(8, 6)
    expect(Number.isFinite(roofHeightAt(m, { x: 2, y: 8 }))).toBe(true)
  })

  it('gables the wing end y = 10 when the ridge runs along y', () => {
    const m = model('cross-gable', L, Math.PI / 2)
    const gables = m.faces.filter((f) => f.kind === 'gable')
    expect(gables).toHaveLength(1)
    expect(gables[0]!.ring.every((v) => Math.abs(v.y - 10) < 1e-6)).toBe(true)
  })

  it('falls back to a single ridge when the skeleton fails', () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 6, y: 0.4 },
      { x: 5, y: 2 },
      { x: 6, y: 4 },
      { x: 0, y: 3.2 },
      { x: 1.2, y: 1.6 },
    ]
    const m = model('cross-gable', outline)
    expect(m.faces.length).toBeGreaterThanOrEqual(1)
    expect(m.usedBoundingRect).toBe(false)
  })
})
