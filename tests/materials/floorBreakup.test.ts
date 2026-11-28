import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { baseSlotsOf } from '../../src/materials/antiTile'
import { isBreakupNode, needsBreakup } from '../../src/materials/floorBreakup'
import { getMaterialDef, MATERIALS } from '../../src/materials/library'
import { applyPbrMaps, facadeVariant, getMaterial, interiorVariant } from '../../src/materials/materialCache'
import { packedNormalNode, type PbrMaps } from '../../src/materials/pbrTextures'
import { smudgeTexture } from '../../src/materials/smudge'

type Slots = THREE.MeshStandardMaterial & { colorNode?: THREE.Node; normalNode?: THREE.Node; roughnessNode?: THREE.Node }

function nodesIn(root: THREE.Node | undefined): THREE.Node[] {
  const out: THREE.Node[] = []
  root?.traverse((n) => out.push(n))
  // Base slots hide their target from traverse; follow it.
  for (const n of [...out]) {
    const target = (n as { target?: THREE.Node }).target
    if (target) out.push(...nodesIn(target))
  }
  return out
}

const hasBreakup = (m: Slots) => nodesIn(m.roughnessNode).some((n) => isBreakupNode(n))

function textures(m: Slots): Set<THREE.Texture> {
  const found = new Set<THREE.Texture>()
  for (const root of [m.colorNode, m.normalNode, m.roughnessNode]) {
    for (const n of nodesIn(root)) {
      const t = (n as { isTextureNode?: boolean; value?: THREE.Texture }).isTextureNode ? (n as { value?: THREE.Texture }).value : undefined
      if (t) found.add(t)
    }
  }
  for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap, m.bumpMap]) if (t) found.add(t)
  return found
}

function fakeMaps(key: string, albedo: [number, number, number]): PbrMaps {
  const normal = new THREE.Texture()
  return {
    info: { key, tileMeters: 1.4, meanAlbedoSrgb: albedo, meanOrm: [0.9, 0.3, 0], normalScale: 0.5, maps: { albedo: 'a', normal: 'n', orm: 'o' } },
    albedo: new THREE.Texture(),
    normal,
    orm: new THREE.Texture(),
    normalNode: packedNormalNode(normal, 0.5, { detail: true }),
  }
}

const srgb = (hex: string): [number, number, number] => {
  const c = new THREE.Color(hex)
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)]
}

describe('floor roughness breakup', () => {
  it('picks glossy non-metal, non-glass materials', () => {
    const def = (id: string) => getMaterialDef(id)!
    for (const id of ['marble', 'quartz-worktop', 'tile-subway-white', 'polished-concrete']) expect(needsBreakup(def(id))).toBe(true)
    for (const id of ['metal-brass', 'chrome', 'oak-planks', 'glass', 'mirror', 'tile-terrazzo']) expect(needsBreakup(def(id))).toBe(false)
    expect(new Set(MATERIALS.filter(needsBreakup).map((m) => m.id))).toEqual(
      new Set(['marble', 'polished-concrete', 'zellige-white', 'tile-subway-white', 'tile-subway-blue', 'quartz-worktop', 'marble-calacatta', 'marble-nero', 'granite-worktop']),
    )
  })

  it('wraps the roughness of marble and its twins, not oak', () => {
    const marble = getMaterial({ id: 'marble' }) as Slots
    expect(marble.roughnessNode).toBeTruthy()
    expect(marble.userData.breakup).toBe(true)
    expect((getMaterial({ id: 'oak-planks' }) as Slots).roughnessNode).toBeFalsy()
    const outdoor = getMaterial({ id: 'marble' }, { outdoor: true }) as Slots
    expect(outdoor.userData.breakup).toBe(true)
    expect(hasBreakup(outdoor)).toBe(true)
  })

  it.each(['marble', 'polished-concrete'])('%s keeps the breakup through scan swap on base, facade and interior twins', (id) => {
    const def = getMaterialDef(id)!
    const base = getMaterial({ id }) as Slots
    const twins = [base, facadeVariant(base) as Slots, interiorVariant(base) as Slots]
    const maps = fakeMaps(id, srgb(def.color))
    const source = { def, scale: 1, tint: '', roughness: def.roughness, metalness: def.metalness }
    for (const m of twins) {
      expect(applyPbrMaps(m, source, maps)).toBe(true)
      expect(m.roughnessNode).toBeTruthy()
      expect(hasBreakup(m)).toBe(true)
      const bound = textures(m)
      expect(bound.has(smudgeTexture())).toBe(true)
      // Glossy floors stay well under Apple's 16 samplers per stage.
      expect(bound.size).toBeLessThanOrEqual(5)
    }
    if (def.antiTile) expect(baseSlotsOf(base)?.roughness).toBe(base.roughnessNode)
  })
})
