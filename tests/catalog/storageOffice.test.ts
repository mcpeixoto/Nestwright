import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { getEntry, listEntries } from '../../src/catalog'

function shelfCount(shelves: number): number {
  const entry = getEntry('bookcase-open')!
  const materials = Object.fromEntries(Object.keys(entry.materialSlots).map((slot) => [slot, new THREE.MeshStandardMaterial()]))
  const g = entry.build({ size: entry.defaultSize, params: { shelves }, materials })
  let n = 0
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.slot === 'shelf') n++
  })
  return n
}

describe('storage and office entries', () => {
  it('counts entries per category', () => {
    expect(listEntries('storage').length).toBe(5)
    expect(listEntries('office').length).toBe(12) // 10 in office.ts + desk and office-chair in basic.ts
  })
  it('bookcase-open follows the shelves param', () => {
    expect(shelfCount(6)).toBe(7)
    expect(shelfCount(2)).toBe(3)
  })
  it('wardrobe-modular has a 3-option width enum', () => {
    const def = getEntry('wardrobe-modular')!.params!.find((p) => p.key === 'width')!
    expect(def.kind).toBe('enum')
    expect(def.options).toHaveLength(3)
  })
})
