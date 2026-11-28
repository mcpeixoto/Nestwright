import { describe, expect, it } from 'vitest'
import { CLUMP_KINDS, clumpGeometry, clumpKindFor, GrassField, grassStripes, HEAD_T } from '../../src/view3d/terrain/grass'
import { lawnStripes, setLawnStripes } from '../../src/view3d/terrain/textures'

const tris = (kind?: (typeof CLUMP_KINDS)[number]) => clumpGeometry(kind).getIndex()!.count / 3

describe('grass clump kinds', () => {
  it('builds three clump geometries within the unit height', () => {
    expect(tris()).toBe(30)
    expect(tris('short')).toBe(24)
    expect(tris('seeded')).toBe(9 * 3 + 3 + 1)
    for (const kind of CLUMP_KINDS) {
      const geo = clumpGeometry(kind)
      geo.computeBoundingBox()
      expect(geo.boundingBox!.max.y).toBeLessThanOrEqual(1.2)
      expect(geo.boundingBox!.min.y).toBeGreaterThanOrEqual(0)
      const t = geo.getAttribute('grassT')
      let heads = 0
      for (let i = 0; i < t.count; i++) if (t.getX(i) === HEAD_T) heads++
      if (kind === 'seeded') expect(heads).toBeGreaterThanOrEqual(3)
      else for (let i = 0; i < t.count; i++) expect(t.getX(i)).toBeLessThanOrEqual(1)
    }
  })

  it('picks kinds by hash with a 5 % sprinkle and more tufts on meadow', () => {
    const share = (meadow: number) => {
      const n = { short: 0, tufted: 0, seeded: 0 }
      for (let i = 0; i < 10000; i++) n[clumpKindFor(i / 10000, meadow)]++
      return { short: n.short / 1e4, tufted: n.tufted / 1e4, seeded: n.seeded / 1e4 }
    }
    const lawn = share(0)
    expect(lawn.seeded).toBeGreaterThanOrEqual(0.045)
    expect(lawn.seeded).toBeLessThanOrEqual(0.055)
    expect(Math.abs(lawn.tufted - 0.5)).toBeLessThanOrEqual(0.01)
    expect(share(1).tufted).toBeGreaterThan(lawn.tufted)
  })

  it('keeps one named mesh per kind', () => {
    const grass = new GrassField()
    expect(grass.meshes.map((m) => m.name)).toEqual(['grass-short', 'grass-tufted', 'grass-seeded'])
    expect(grass.stats()).toEqual({ clumps: 0, triangles: 0 })
    expect(() => grass.dispose()).not.toThrow()
  })

  it('switches mowed stripes on lawn and blades together', () => {
    setLawnStripes(true)
    expect(lawnStripes.value).toBe(1)
    expect(grassStripes.value).toBe(1)
    setLawnStripes(false)
    expect(lawnStripes.value).toBe(0)
    expect(grassStripes.value).toBe(0)
  })
})
