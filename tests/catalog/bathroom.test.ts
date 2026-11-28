import { describe, expect, it } from 'vitest'
import type * as THREE from 'three'
import '../../src/catalog'
import { getEntry } from '../../src/catalog/registry'
import { getMaterial } from '../../src/materials/materialCache'

const IDS = [
  'bidet',
  'mirror-cabinet',
  'towel-rail',
  'bathroom-shelf',
  'vanity-unit',
  'corner-shower',
  'shower-screen',
  'corner-bath',
  'toilet-roll-holder',
  'laundry-basket',
]

const WALL: Record<string, number> = {
  'mirror-cabinet': 1.2,
  'towel-rail': 1.1,
  'bathroom-shelf': 1.0,
  'toilet-roll-holder': 0.7,
}

function basins(width: string): number {
  const entry = getEntry('vanity-unit')!
  const materials: Record<string, THREE.MeshStandardMaterial> = {}
  for (const [slot, ref] of Object.entries(entry.materialSlots)) materials[slot] = getMaterial(ref)
  const g = entry.build({ size: entry.defaultSize, materials, params: { width } })
  let n = 0
  g.traverse((node) => {
    if ((node as THREE.Mesh).isMesh && node.userData.part === 'basin') n++
  })
  return n
}

describe('bathroom entries', () => {
  it('registers the ten new items', () => {
    for (const id of IDS) {
      const entry = getEntry(id)
      expect(entry?.category, id).toBe('bathroom')
      expect(entry!.price, id).toBeGreaterThan(0)
    }
    for (const [id, height] of Object.entries(WALL)) {
      expect(getEntry(id)?.mount, id).toBe('wall')
      expect(getEntry(id)?.mountHeight, id).toBe(height)
    }
  })

  it('vanity width preset sets the basin count', () => {
    const param = getEntry('vanity-unit')?.params?.find((p) => p.key === 'width')
    expect(param?.options).toEqual(['Narrow 60', 'Standard 90', 'Wide 120'])
    expect(basins('Wide 120')).toBe(2)
    expect(basins('Narrow 60')).toBe(1)
  })
})
