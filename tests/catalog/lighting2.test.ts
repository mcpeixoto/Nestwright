import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import '../../src/catalog'
import { getEntry } from '../../src/catalog/registry'
import { getMaterial } from '../../src/materials/materialCache'

const IDS = ['desk-lamp', 'tripod-floor-lamp', 'picture-light', 'linear-pendant', 'under-cabinet-light', 'ceiling-fan-light']

describe('procedural lamps', () => {
  it('are real lamps in the lighting category', () => {
    for (const id of IDS) {
      const entry = getEntry(id)
      expect(entry?.category, id).toBe('lighting')
      expect(entry?.light?.lumens ?? 0, id).toBeGreaterThan(0)
      expect(entry?.light?.kelvin ?? 0, id).toBeGreaterThanOrEqual(2200)
      expect(entry?.light?.kelvin ?? 0, id).toBeLessThanOrEqual(4500)
      expect(entry?.price ?? 0, id).toBeGreaterThan(0)
    }
    expect(getEntry('picture-light')?.mount).toBe('wall')
    expect(getEntry('under-cabinet-light')?.mount).toBe('wall')
    expect(getEntry('linear-pendant')?.mount).toBe('ceiling')
    expect(getEntry('ceiling-fan-light')?.mount).toBe('ceiling')
    for (const id of ['linear-pendant', 'under-cabinet-light']) {
      expect(getEntry(id)?.params?.find((p) => p.key === 'length')?.kind, id).toBe('number')
    }
  })

  it('desk lamp has an emissive shade', () => {
    const entry = getEntry('desk-lamp')!
    const materials = Object.fromEntries(Object.entries(entry.materialSlots).map(([slot, ref]) => [slot, getMaterial(ref)]))
    const built = entry.build({ size: entry.defaultSize, materials, params: {} })
    let shades = 0
    built.traverse((node) => {
      if ((node as THREE.Mesh).isMesh && node.userData.shade === true) shades++
    })
    expect(shades).toBeGreaterThanOrEqual(1)
  })
})
