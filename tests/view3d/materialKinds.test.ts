import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { getMaterialDef, materialKind, MATERIALS } from '../../src/materials/library'
import {
  applyPbrMaps,
  getMaterial,
  isCachedMaterial,
  isOutdoorMaterial,
  materialCacheKey,
} from '../../src/materials/materialCache'
import { packedNormalNode, type PbrMaps } from '../../src/materials/pbrTextures'

function fakeMaps(): PbrMaps {
  const normal = new THREE.Texture()
  return {
    info: { key: 'test-tex', tileMeters: 2, meanAlbedoSrgb: [94, 155, 134], meanOrm: [0.9, 0.85, 0], maps: { albedo: 'a', normal: 'n', orm: 'o' } },
    albedo: new THREE.Texture(),
    normal,
    orm: new THREE.Texture(),
    normalNode: packedNormalNode(normal),
  }
}

const physical = (id: string) => getMaterial({ id }) as THREE.MeshPhysicalMaterial

describe('material kinds', () => {
  it('classifies fabrics, leathers and weaves', () => {
    expect(materialKind(getMaterialDef('fabric-linen')!)).toBe('fabric')
    expect(materialKind(getMaterialDef('leather-tan')!)).toBe('leather')
    expect(materialKind(getMaterialDef('rattan')!)).toBe('weave')
    expect(materialKind(getMaterialDef('oak-planks')!)).toBe('standard')
    for (const def of MATERIALS.filter((m) => m.category === 'Fabric')) {
      expect(['fabric', 'leather', 'weave']).toContain(materialKind(def))
    }
  })

  it('gives fabric a sheen lobe lighter than the swatch', () => {
    const mat = physical('fabric-linen')
    expect(mat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect(mat.sheen).toBe(0.6)
    expect(mat.sheenRoughness).toBe(0.7)
    const hsl = { h: 0, s: 0, l: 0 }
    const base = new THREE.Color(getMaterialDef('fabric-linen')!.color).getHSL({ ...hsl }).l
    expect(mat.sheenColor.getHSL(hsl).l).toBeGreaterThan(base)
  })

  it('gives leather a thin clearcoat and no sheen', () => {
    const mat = physical('leather-black')
    expect(mat.clearcoat).toBe(0.15)
    expect(mat.clearcoatRoughness).toBe(0.5)
    expect(mat.sheen).toBe(0)
  })

  it('keeps weaves and other materials standard', () => {
    expect(getMaterial({ id: 'rattan' })).not.toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect(getMaterial({ id: 'plaster-white' })).not.toBeInstanceOf(THREE.MeshPhysicalMaterial)
  })

  it('keeps cache keys and outdoor twins', () => {
    expect(materialCacheKey({ id: 'fabric-linen' })).toBe('fabric-linen||1')
    const twin = getMaterial({ id: 'fabric-linen' }, { outdoor: true }) as THREE.MeshPhysicalMaterial
    expect(twin).toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect(isOutdoorMaterial(twin)).toBe(true)
    expect(twin.sheen).toBe(0.6)
    expect(isCachedMaterial(twin)).toBe(true)
  })

  it('keeps the sheen through the scan swap', () => {
    const mat = physical('fabric-velvet-green')
    const def = getMaterialDef('fabric-velvet-green')!
    applyPbrMaps(mat, { def, scale: 1, tint: '', roughness: def.roughness, metalness: 0 }, fakeMaps())
    expect(mat.sheen).toBe(0.6)
    expect(mat.sheenColor.equals(new THREE.Color(1, 1, 1))).toBe(false)
  })

  it('follows the tint with the sheen colour', () => {
    const plain = physical('fabric-linen').sheenColor
    const tinted = getMaterial({ id: 'fabric-linen', tint: '#4060c0' }) as THREE.MeshPhysicalMaterial
    expect(tinted.sheenColor.b).toBeGreaterThan(tinted.sheenColor.r)
    expect(tinted.sheenColor.equals(plain)).toBe(false)
  })
})
