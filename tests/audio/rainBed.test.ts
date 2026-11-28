import { describe, expect, it } from 'vitest'
import { ambienceMix, crossfadeMix } from '../../src/audio/ambience'

describe('rain bed mix', () => {
  it('follows the weather, the window and the plan', () => {
    expect(ambienceMix({ daylight: 1, indoor: false, view: '3d', rain: true }).rain).toBe(0.05)
    expect(ambienceMix({ daylight: 1, indoor: true, view: '3d', rain: true }).rain).toBeCloseTo(0.0225, 6)
    expect(ambienceMix({ daylight: 1, indoor: false, view: '2d', rain: true }).rain).toBe(0)
    expect(ambienceMix({ daylight: 1, indoor: false, view: '3d' }).rain).toBe(0)
  })

  it('crossfades the rain level', () => {
    const a = ambienceMix({ daylight: 1, indoor: false, view: '3d' })
    const b = ambienceMix({ daylight: 1, indoor: false, view: '3d', rain: true })
    expect(crossfadeMix(a, b, 0.75, 1.5).rain).toBeCloseTo((a.rain + b.rain) / 2, 9)
  })
})
