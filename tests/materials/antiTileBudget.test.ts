import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { detailNormalTexture } from '../../src/materials/detailNormal'
import { getMaterialDef } from '../../src/materials/library'
import { baseSlotsOf } from '../../src/materials/antiTile'
import { applyPbrMaps, facadeVariant, getMaterial, interiorVariant } from '../../src/materials/materialCache'
import { packedNormalNode, type PbrMaps } from '../../src/materials/pbrTextures'

type Slots = THREE.MeshStandardMaterial & { colorNode?: THREE.Node; normalNode?: THREE.Node; roughnessNode?: THREE.Node }

/** Distinct textures a material binds (node graphs plus classic map slots); each takes a sampler. */
function boundTextures(mat: Slots): Set<THREE.Texture> {
  const found = new Set<THREE.Texture>()
  for (const root of [mat.colorNode, mat.normalNode, mat.roughnessNode]) {
    root?.traverse((node) => {
      const tex = (node as { isTextureNode?: boolean; value?: THREE.Texture }).isTextureNode
        ? (node as { value?: THREE.Texture }).value
        : undefined
      if (tex) found.add(tex)
    })
  }
  for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.aoMap, mat.bumpMap]) if (t) found.add(t)
  return found
}

function fakeMaps(): PbrMaps {
  const normal = new THREE.Texture()
  return {
    info: { key: 'plaster', tileMeters: 1.5, meanAlbedoSrgb: [213, 210, 203], meanOrm: [0.9, 0.9, 0], normalScale: 0.5, maps: { albedo: 'a', normal: 'n', orm: 'o' } },
    albedo: new THREE.Texture(),
    normal,
    orm: new THREE.Texture(),
    normalNode: packedNormalNode(normal, 0.5, { detail: true }),
  }
}

describe('anti-tiled scan material', () => {
  it('binds at most four textures (albedo, normal, ORM, shared detail) under the 16-sampler limit', () => {
    const def = getMaterialDef('plaster-white')!
    const mat = getMaterial({ id: 'plaster-white' }) as Slots
    const facade = facadeVariant(mat) as Slots
    const maps = fakeMaps()
    const source = { def, scale: 1, tint: '', roughness: def.roughness, metalness: def.metalness }
    expect(applyPbrMaps(mat, source, maps)).toBe(true)
    expect(applyPbrMaps(facade, source, maps)).toBe(true)
    expect(mat.map).toBeNull()
    expect(mat.roughnessMap).toBeNull()
    for (const m of [mat, facade]) {
      const textures = boundTextures(m)
      expect(textures.size).toBeLessThanOrEqual(4)
      expect(textures.has(maps.albedo)).toBe(true)
      expect(textures.has(detailNormalTexture())).toBe(true)
    }
    // The facade keeps its weathering wrapped around the tiled colour.
    expect(facade.colorNode).not.toBe(mat.colorNode)
  })

  it('keeps indoor grime on an interior wall twin when its anti-tiled scan arrives', () => {
    const def = getMaterialDef('plaster-white')!
    const twin = interiorVariant(getMaterial({ id: 'plaster-white' })) as Slots
    const grime = twin.colorNode
    expect(grime).toBeTruthy()
    const source = { def, scale: 1, tint: '', roughness: def.roughness, metalness: def.metalness }
    expect(applyPbrMaps(twin, source, fakeMaps())).toBe(true)
    // The scan fills the slot underneath; the grime wrapper stays the colour the shader reads.
    expect(twin.colorNode).toBe(grime)
    expect(baseSlotsOf(twin)?.color).not.toBe(twin.colorNode)
  })
})
