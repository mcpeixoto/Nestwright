import { describe, expect, it } from 'vitest'
import { blendWeights, cellHash, cellRotation, hexCells } from '../../src/materials/hexTile'
import { MATERIALS } from '../../src/materials/library'

/** Deterministic points so a failure reproduces. */
function points(n: number): [number, number][] {
  let s = 12345
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648) * 40 - 20
  return Array.from({ length: n }, () => [rnd(), rnd()])
}

describe('hex-grid anti-tiling maths', () => {
  it('gives three weights in [0, 1] that sum to 1', () => {
    for (const [u, v] of points(1000)) {
      const { weights } = hexCells(u, v)
      expect(Math.abs(weights[0] + weights[1] + weights[2] - 1)).toBeLessThan(1e-6)
      for (const w of weights) {
        expect(w).toBeGreaterThanOrEqual(-1e-9)
        expect(w).toBeLessThanOrEqual(1 + 1e-9)
      }
    }
  })

  it('blends continuously: a shared cell keeps nearly the same weight a step away', () => {
    const blended = (u: number, v: number) => {
      const { ids, weights } = hexCells(u, v)
      const b = blendWeights(weights)
      return new Map(ids.map((id, i) => [`${id[0]},${id[1]}`, b[i]!]))
    }
    for (const [u, v] of points(1000)) {
      const a = blended(u, v)
      const b = blended(u + 1e-4, v)
      for (const [id, w] of a) if (b.has(id)) expect(Math.abs(w - b.get(id)!)).toBeLessThan(1e-2)
    }
  })

  it('hashes cells deterministically into [0, 1) and rotations into [0, 2π)', () => {
    for (let x = -20; x < 20; x++) {
      for (let y = -20; y < 20; y++) {
        const h = cellHash(x, y)
        expect(h).toBe(cellHash(x, y))
        expect(h).toBeGreaterThanOrEqual(0)
        expect(h).toBeLessThan(1)
        const r = cellRotation(x, y)
        expect(r).toBeGreaterThanOrEqual(0)
        expect(r).toBeLessThan(2 * Math.PI)
      }
    }
  })

  it('sharpens weights but keeps their order and sum', () => {
    const b = blendWeights([0.6, 0.3, 0.1])
    expect(b[0]).toBeGreaterThan(b[1])
    expect(b[1]).toBeGreaterThan(b[2])
    expect(b[0] + b[1] + b[2]).toBeCloseTo(1, 9)
    expect(blendWeights([1, 0, 0])).toEqual([1, 0, 0])
  })

  it('flags only dielectric plaster, masonry and tile materials', () => {
    const flagged = MATERIALS.filter((m) => m.antiTile)
    expect(flagged.length).toBe(9)
    for (const m of flagged) {
      // Grout grids must stay aligned: a hex-rotated cell would break the joint lines.
      expect(m.pattern?.kind).not.toBe('tiles')
      expect(['Plaster', 'Masonry', 'Tile']).toContain(m.category)
      expect(m.metalness).toBe(0)
    }
  })
})
