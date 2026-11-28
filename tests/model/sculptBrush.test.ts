import { describe, expect, it } from 'vitest'
import { createTerrain } from '../../src/model/defaults'
import {
  HEIGHT_LIMIT,
  brushFalloff,
  dabStrength,
  flatten,
  lower,
  raise,
  sampleHeight,
  type Falloff,
} from '../../src/model/terrain'

const FALLOFFS: Falloff[] = ['smooth', 'linear', 'sharp']
const total = (values: ArrayLike<number>) => Array.from(values).reduce((a, b) => a + b, 0)

describe('sculpt brush', () => {
  it('falloff shapes', () => {
    for (const f of FALLOFFS) {
      expect(brushFalloff(0, 2, f)).toBe(1)
      expect(brushFalloff(2, 2, f)).toBe(0)
    }
    expect(brushFalloff(1, 2, 'smooth')).toBeCloseTo(0.5, 9)
    expect(brushFalloff(1, 2, 'linear')).toBeCloseTo(0.5, 9)
    expect(brushFalloff(1, 2, 'sharp')).toBeCloseTo(0.25, 9)
    expect(brushFalloff(1.5, 2, 'sharp')).toBeLessThan(brushFalloff(1.5, 2, 'smooth'))
  })

  it('raise never exceeds the height limit', () => {
    const terrain = createTerrain(20, 20, 20)
    for (let i = 0; i < 400; i++) raise(terrain, { x: 0, y: 0 }, 3, 1)
    expect(Math.max(...terrain.heights)).toBe(HEIGHT_LIMIT)
    for (let i = 0; i < 800; i++) lower(terrain, { x: 0, y: 0 }, 3, 1)
    expect(Math.min(...terrain.heights)).toBe(-HEIGHT_LIMIT)
  })

  it('dabStrength is proportional to the gap and clamped', () => {
    expect(dabStrength(1, 36)).toBeCloseTo(0.65)
    expect(dabStrength(1, 72)).toBeCloseTo(1.3)
    expect(dabStrength(1, 1000)).toBeCloseTo(1.95)
    expect(dabStrength(1, 0)).toBeCloseTo(0.1625)
  })

  it('sharp falloff moves less volume than smooth, which moves less than linear', () => {
    const moved = (f: Falloff) => {
      const terrain = createTerrain(20, 20, 40)
      raise(terrain, { x: 0, y: 0 }, 4, 1, f)
      return total(terrain.heights)
    }
    expect(moved('sharp')).toBeLessThan(moved('smooth'))
    expect(moved('smooth')).toBeLessThan(moved('linear'))
  })

  it('flatten and smooth accept a falloff without changing their converged result', () => {
    for (const f of ['smooth', 'sharp'] as const) {
      const terrain = createTerrain(12, 12, 6)
      terrain.heights.fill(4)
      for (let i = 0; i < 40; i++) flatten(terrain, { x: 0, y: 0 }, 3, 1, 0.5, f)
      expect(Math.abs(sampleHeight(terrain, 0, 0) - 1)).toBeLessThan(1e-3)
    }
  })
})
