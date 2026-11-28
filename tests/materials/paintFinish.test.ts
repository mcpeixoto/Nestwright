import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { finishOf, getMaterialDef, MATERIALS, PAINT_FINISHES, paintRoughness } from '../../src/materials/library'
import { applyPbrMaps, getMaterial, materialCacheKey } from '../../src/materials/materialCache'
import type { PbrMaps } from '../../src/materials/pbrTextures'

type Slots = THREE.MeshStandardMaterial & { normalNode?: THREE.Node | null; roughnessNode?: THREE.Node | null }

describe('paint finishes', () => {
  it('maps a finish to roughness on paintable ids only', () => {
    expect(paintRoughness(getMaterialDef('paint-navy')!)).toBe(0.35)
    expect(paintRoughness(getMaterialDef('paint-navy')!, { finish: 'matte' })).toBe(0.85)
    const oak = getMaterialDef('oak-planks')!
    expect(paintRoughness(oak, { finish: 'satin' })).toBe(oak.roughness)
    expect(finishOf(getMaterialDef('plaster-white')!)).toBe('matte')
    expect(finishOf(getMaterialDef('marble')!)).toBeNull()
  })

  it('splits the cache key by finish only on paintable ids', () => {
    expect(materialCacheKey({ id: 'paint-sage', finish: 'satin' })).toBe('paint-sage||1|satin')
    expect(materialCacheKey({ id: 'paint-sage' })).toBe('paint-sage||1')
    expect(materialCacheKey({ id: 'oak-planks', finish: 'satin' })).toBe('oak-planks||1')
    const satin = getMaterial({ id: 'paint-sage', finish: 'satin' })
    const plain = getMaterial({ id: 'paint-sage' })
    expect(satin).not.toBe(plain)
    expect(satin.roughness).toBe(0.35)
    expect(plain.roughness).toBe(0.6)
  })

  it('borrows the plaster scan as breakup and keeps the paint map', () => {
    const def = getMaterialDef('paint-ochre')!
    const mat = getMaterial({ id: 'paint-ochre', scale: 2 }) as Slots
    const map = mat.map
    const normal = new THREE.Texture()
    const maps: PbrMaps = {
      info: { key: 'plaster', tileMeters: 1.5, meanAlbedoSrgb: [213, 210, 203], meanOrm: [1, 0.5, 0], maps: { albedo: 'a', normal: 'n', orm: 'o' } },
      albedo: new THREE.Texture(),
      normal,
      orm: new THREE.Texture(),
      normalNode: null,
    }
    const source = { def, scale: 2, tint: '', roughness: 0.6, metalness: 0, breakupFrom: 'plaster-white' }
    expect(applyPbrMaps(mat, source, maps)).toBe(true)
    expect(mat.map).toBe(map)
    expect(mat.normalNode).toBeTruthy()
    expect(mat.roughnessNode).toBeTruthy()
    expect(mat.roughnessMap).toBeNull()
  })

  it('gives every paint and plaster a library finish', () => {
    for (const def of MATERIALS.filter((m) => m.category === 'Paint' || m.category === 'Plaster')) {
      expect(PAINT_FINISHES).toContain(def.finish)
    }
  })
})
