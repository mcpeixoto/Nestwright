import { describe, expect, it } from 'vitest'
import { clampTint, hexToHsl, hslToHex, isTintable, tintFor } from '../../src/model/tint'
import { getMaterialDef } from '../../src/materials/library'

const lin = (hex: string) =>
  [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
const product = (base: string, tint: string) => lin(base).map((v, i) => v * lin(tint)[i])
const shares = (c: number[]) => c.map((v) => v / lum(c))

describe('tint', () => {
  it('converts hex and hsl', () => {
    expect(hexToHsl('#ff0000')).toEqual({ h: 0, s: 1, l: 0.5 })
    expect(hslToHex({ h: 120, s: 1, l: 0.5 })).toBe('#00ff00')
    const back = hslToHex(hexToHsl('#c8643b'))
    for (const i of [1, 3, 5]) expect(Math.abs(Number.parseInt(back.slice(i, i + 2), 16) - Number.parseInt('#c8643b'.slice(i, i + 2), 16))).toBeLessThanOrEqual(1)
  })

  it('knows which materials take a tint', () => {
    expect(isTintable('paint-sage')).toBe(true)
    expect(isTintable('leather-tan')).toBe(true)
    expect(isTintable('oak-planks')).toBe(false)
    expect(isTintable('glass')).toBe(false)
    expect(isTintable('unknown')).toBe(false)
  })

  it('clamps gain and hue share', () => {
    const base = lum(lin('#808080'))
    expect(lum(product('#808080', clampTint('#808080', '#ffffff')))).toBeLessThanOrEqual(3 * base * 1.01)
    expect(lum(product('#808080', clampTint('#808080', '#000000')))).toBeGreaterThanOrEqual((base / 3) * 0.99)
    const s = shares(product('#808080', clampTint('#808080', '#ff0000')))
    const b = shares(lin('#808080'))
    expect(s[0]).toBeLessThanOrEqual(1.4 * b[0] * 1.01)
    expect(s[1]).toBeGreaterThanOrEqual(0.7 * b[1] * 0.99)
    expect(s[2]).toBeGreaterThanOrEqual(0.7 * b[2] * 0.99)
    // '#8a8a8a' (the brief's example) is linear 0.25, below the ×⅓ gain floor; '#c0c0c0' is inside the box.
    expect(clampTint('#808080', '#c0c0c0')).toBe('#c0c0c0')
  })

  it('builds a clamped tint from hue and lightness', () => {
    const base = getMaterialDef('paint-sage')!.color
    const s = Math.max(0.25, hexToHsl(base).s)
    expect(tintFor('paint-sage', 200, 0.5)).toEqual({ id: 'paint-sage', tint: clampTint(base, hslToHex({ h: 200, s, l: 0.5 })) })
  })
})
