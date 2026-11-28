import { describe, expect, it } from 'vitest'
import type { Falloff } from '../../src/model/terrain'
import { getBrush, setBrush } from '../../src/tools/brushState'

describe('brush state', () => {
  it('validates falloff, clamps radius and round-trips invert', () => {
    setBrush({ falloff: 'bogus' as Falloff })
    expect(getBrush().falloff).toBe('smooth')
    setBrush({ radius: 0 })
    expect(getBrush().radius).toBe(1)
    setBrush({ invert: true })
    expect(getBrush().invert).toBe(true)
    setBrush({ invert: false })
    expect(getBrush().invert).toBe(false)
  })
})
