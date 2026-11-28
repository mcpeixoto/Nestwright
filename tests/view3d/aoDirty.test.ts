import { describe, expect, it } from 'vitest'
import { shouldWriteAo } from '../../src/view3d/atmosphere/aoDirty'

describe('shouldWriteAo', () => {
  it('writes on first frame and on real changes only', () => {
    expect(shouldWriteAo(NaN, 0.3)).toBe(true)
    expect(shouldWriteAo(0.3, 0.3004)).toBe(false)
    expect(shouldWriteAo(0.3, 0.31)).toBe(true)
  })
})
