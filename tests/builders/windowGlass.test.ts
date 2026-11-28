import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildOpening, setWindowGlassQuality, windowGlass } from '../../src/builders/openings'
import { smudgeTexture } from '../../src/materials/smudge'
import { createLevel, createOpening, createWall } from '../../src/model/defaults'
import type { Level } from '../../src/model/types'
import { hasRoomReflection } from '../../src/view3d/lighting/reflectionProbe'
import { qualityProfile } from '../../src/view3d/render/quality'

type Glass = THREE.MeshPhysicalMaterial & { roughnessNode?: THREE.Node | null }

/** Closed 6×4 m room, window (sill 0.9 m) on the east wall. */
function house(): Level {
  const level = createLevel('Ground', 0)
  const south = createWall({ x: 0, y: 0 }, { x: 6, y: 0 })
  const east = createWall({ x: 6, y: 0 }, { x: 6, y: 4 })
  const north = createWall({ x: 6, y: 4 }, { x: 0, y: 4 })
  const west = createWall({ x: 0, y: 4 }, { x: 0, y: 0 })
  level.walls.push(south, east, north, west)
  level.openings.push(createOpening('window', east.id, 2, { sill: 0.9 }))
  return level
}

function glassMeshes(): THREE.Mesh[] {
  const level = house()
  const opening = level.openings[0]
  const wall = level.walls.find((w) => w.id === opening.wallId)!
  const found: THREE.Mesh[] = []
  buildOpening(opening, wall, 0, { level }).traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh && (mesh.material as THREE.Material).userData.windowGlass) found.push(mesh)
  })
  return found
}

/** Distinct textures a node graph samples; three binds a sampler per texture. */
function sampled(node: THREE.Node | null | undefined): Set<THREE.Texture> {
  const found = new Set<THREE.Texture>()
  node?.traverse((n) => {
    const tex = (n as { isTextureNode?: boolean; value?: THREE.Texture }).isTextureNode ? (n as { value?: THREE.Texture }).value : undefined
    if (tex) found.add(tex)
  })
  return found
}

describe('window glass v2', () => {
  it('builds two physical, transmissive layers that cast no shadow', () => {
    const meshes = glassMeshes()
    expect(meshes).toHaveLength(2)
    expect(meshes[0].material).not.toBe(meshes[1].material)
    for (const mesh of meshes) {
      const mat = mesh.material as Glass
      expect(mat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
      expect(mat.transmission).toBe(0.92)
      expect(mat.ior).toBe(1.52)
      expect(mat.thickness).toBe(0.008)
      expect(mesh.castShadow).toBe(false)
      expect(mat.roughnessNode).toBeTruthy()
    }
  })

  it('reflects the room inside and the sky outside, with one texture each', () => {
    const { inside, outside } = windowGlass()
    expect(hasRoomReflection(inside)).toBe(true)
    expect(hasRoomReflection(outside)).toBe(false)
    expect(inside.userData.glassFace).toBe('inside')
    expect(outside.userData.glassFace).toBe('outside')
    // Transmission adds a backdrop sampler; the pane itself samples only the smudge mask.
    for (const mat of [inside, outside] as Glass[]) {
      expect([...sampled(mat.roughnessNode)]).toEqual([smudgeTexture()])
      expect([mat.map, mat.roughnessMap, mat.normalMap, mat.transmissionMap, mat.thicknessMap, mat.envMap]).toEqual([null, null, null, null, null, null])
    }
  })

  it('falls back to alpha glass and back', () => {
    const { inside, outside } = windowGlass()
    setWindowGlassQuality(false)
    for (const mat of [inside, outside]) {
      expect(mat.transmission).toBe(0)
      expect(mat.transparent).toBe(true)
      expect(mat.opacity).toBe(0.28)
    }
    setWindowGlassQuality(true)
    for (const mat of [inside, outside]) {
      expect(mat.transmission).toBe(0.92)
      expect(mat.transparent).toBe(false)
    }
  })

  it('turns transmission on from High', () => {
    expect(qualityProfile('low').glassTransmission).toBe(false)
    expect(qualityProfile('high').glassTransmission).toBe(true)
  })

  it('shares one 256² linear smudge texture', () => {
    const tex = smudgeTexture()
    expect(smudgeTexture()).toBe(tex)
    expect(tex.image.width).toBe(256)
    expect(tex.image.height).toBe(256)
    expect(tex.colorSpace).toBe(THREE.NoColorSpace)
  })
})
