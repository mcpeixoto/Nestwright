import { describe, expect, it } from 'vitest'
import { createProject, createTerrain } from '../../src/model/defaults'
import { pointInPolygon } from '../../src/model/geometry'
import { addWallChain } from '../../src/model/ops'
import { applySlope, groundUnderWall, platformUnderHouse, slopeHeightAt, SLOPE_GRADE } from '../../src/model/slope'
import { generateGarden, gridIndex, gridToWorld, raise, sampleHeight } from '../../src/model/terrain'
import type { Project } from '../../src/model/types'

const ROOM = [
  { x: -3, y: -2.5 },
  { x: 3, y: -2.5 },
  { x: 3, y: 2.5 },
  { x: -3, y: 2.5 },
]

function house(): Project {
  const project = createProject('Slope', 'house')
  project.terrain = createTerrain(40, 30, 40)
  const level = project.levels[0]
  if (level) addWallChain(level, [...ROOM, ROOM[0]!])
  return project
}

describe('sloped plots', () => {
  it('gentle preset writes a 5 % plane rising toward +x', () => {
    const t = createTerrain(40, 30, 40)
    applySlope(t, 'gentle', 0)
    expect(sampleHeight(t, 10, 0) - sampleHeight(t, 0, 0)).toBeCloseTo(0.5, 3)
    expect(sampleHeight(t, 0, 7)).toBeCloseTo(sampleHeight(t, 0, -7), 6)
  })

  it('direction rotates the plane', () => {
    const t = createTerrain(40, 30, 40)
    applySlope(t, 'gentle', Math.PI / 2)
    expect(sampleHeight(t, 0, 10) - sampleHeight(t, 0, 0)).toBeCloseTo(0.5, 3)
    expect(sampleHeight(t, 10, 0)).toBeCloseTo(sampleHeight(t, -10, 0), 6)
  })

  it('flat resets a sculpted terrain to 0', () => {
    const t = createTerrain(40, 30, 40)
    raise(t, { x: 0, y: 0 }, 4, 1)
    expect(Math.max(...t.heights)).toBeGreaterThan(0)
    applySlope(t, 'flat', 0)
    expect(t.heights.every((h) => h === 0)).toBe(true)
  })

  it('platformUnderHouse levels the footprint and reports cut on the uphill side', () => {
    const project = house()
    const t = project.terrain
    applySlope(t, 'hill', 0)
    const { cut, fill } = platformUnderHouse(project)
    const n = t.resolution
    let inside = 0
    for (let iy = 0; iy <= n; iy++) {
      for (let ix = 0; ix <= n; ix++) {
        const p = gridToWorld(t, ix, iy)
        const h = t.heights[gridIndex(ix, iy, n)] ?? 0
        if (pointInPolygon(p, ROOM)) {
          inside++
          expect(Math.abs(h + 0.02)).toBeLessThan(1e-6)
        } else if (Math.abs(p.x) > 3 + 1.15 + 3 || Math.abs(p.y) > 2.5 + 1.15 + 3) {
          expect(Math.abs(h - slopeHeightAt(p.x, p.y, SLOPE_GRADE.hill, 0))).toBeLessThan(1e-6)
        }
      }
    }
    expect(inside).toBeGreaterThan(0)
    expect(cut).toBeGreaterThan(0)
    expect(fill).toBeGreaterThan(0)
    // The default floor sits 2 cm under the plane's centre height, which tips it toward cut;
    // a floor at the centre height balances the symmetric plane.
    expect(cut).toBeGreaterThan(fill)
    const level = house()
    applySlope(level.terrain, 'hill', 0)
    const even = platformUnderHouse(level, 0)
    expect(Math.abs(even.cut - even.fill) / Math.max(even.cut, even.fill)).toBeLessThan(0.15)
  })

  it('groundUnderWall spans the slope under a wall', () => {
    const project = house()
    applySlope(project.terrain, 'hill', 0)
    const a = { x: -3, y: 2.5 }
    const b = { x: 3, y: 2.5 }
    const before = groundUnderWall(project.terrain, a, b)
    expect(before.max - before.min).toBeCloseTo(0.72, 1)
    expect(Math.abs(before.max - before.min - 0.72)).toBeLessThan(0.02)
    platformUnderHouse(project)
    const after = groundUnderWall(project.terrain, a, b)
    // The wall line sits between a levelled grid row and a blended one, so a sliver remains.
    expect(after.max - after.min).toBeLessThan(0.15)
  })

  it('a sloped garden grows the same plants as a flat one', () => {
    const flat = house()
    generateGarden(flat, 7)
    const hill = house()
    applySlope(hill.terrain, 'hill', 0)
    platformUnderHouse(hill)
    generateGarden(hill, 7)
    expect(hill.terrain.plants.length).toBe(flat.terrain.plants.length)
    expect(hill.terrain.plants.map((p) => p.species)).toEqual(flat.terrain.plants.map((p) => p.species))
  })
})
