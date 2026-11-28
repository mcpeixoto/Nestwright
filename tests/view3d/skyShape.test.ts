import { describe, expect, it } from 'vitest'
import { GLOW, HAZE, hazeColor, hazeWeight, sunGlow } from '../../src/view3d/atmosphere/skyShape'
import { skyParams } from '../../src/view3d/atmosphere/skyParams'

const luma = (c: readonly number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!

describe('skyShape', () => {
  it('fades the haze band out by HAZE.band, symmetric in y', () => {
    expect(hazeWeight(0)).toBeCloseTo(HAZE.amount, 9)
    expect(hazeWeight(0.12)).toBe(0)
    expect(hazeWeight(0.5)).toBe(0)
    let last = Infinity
    for (let y = 0; y <= 0.12; y += 0.01) {
      expect(hazeWeight(y)).toBeLessThanOrEqual(last)
      expect(hazeWeight(-y)).toBeCloseTo(hazeWeight(y), 12)
      last = hazeWeight(y)
    }
  })

  it('gives the sun a tight core and a skirt that grows low', () => {
    expect(Math.abs(sunGlow(1, 0.8) - (GLOW.coreGain + GLOW.skirtGain))).toBeLessThan(1e-6)
    expect(sunGlow(0.9, 0.8)).toBeLessThan(sunGlow(0.95, 0.8))
    expect(sunGlow(0.9, 0.02)).toBeGreaterThan(sunGlow(0.9, 0.8))
    expect(sunGlow(-0.2, 0.5)).toBe(0)
    for (let c = 0; c <= 1; c += 0.05) for (let a = 0; a <= 1.5; a += 0.1) expect(sunGlow(c, a)).toBeLessThanOrEqual(1.1)
  })

  it('makes a pale haze by day and a warm one at sunset', () => {
    const horizon: [number, number, number] = [196, 208, 220]
    expect(luma(hazeColor(horizon, [84, 134, 204], 0))).toBeGreaterThan(luma(horizon))
    const dusk = hazeColor([238, 140, 84], [74, 92, 152], 1)
    expect(dusk[0]).toBeGreaterThan(dusk[2])
  })

  it('writes haze and cloud-base colours into the sky params', () => {
    const noon = skyParams(1.05, 'clear')
    expect(noon.hazeScene).toHaveLength(3)
    for (const v of noon.hazeScene) expect(Number.isFinite(v) && v > 0).toBe(true)
    for (const v of noon.cloudUnderScene) expect(Number.isFinite(v)).toBe(true)
    const dusk = skyParams(-0.05, 'clear')
    expect(dusk.cloudUnderScene[0]).toBeGreaterThan(dusk.cloudUnderScene[2])
  })
})
