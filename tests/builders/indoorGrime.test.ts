import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildWall } from '../../src/builders/walls'
import { varyTint } from '../../src/builders/items'
import { FACADE_ATTRIBUTE } from '../../src/materials/facadeWeathering'
import { GRIME_ATTRIBUTE } from '../../src/materials/indoorGrime'
import { getMaterial, isOutdoorMaterial, materialCacheKey } from '../../src/materials/materialCache'
import { createLevel, createOpening, createWall } from '../../src/model/defaults'
import { wallLength } from '../../src/model/walls'
import type { Level } from '../../src/model/types'
import { hasRoomReflection } from '../../src/view3d/lighting/reflectionProbe'

type WithNodes = THREE.MeshStandardMaterial & { colorNode?: unknown }

/** Closed 6×4 m room at elevation 0.4, window (sill 0.9 m) on the east wall. */
function house(): Level {
  const level = createLevel('Ground', 0.4)
  const south = createWall({ x: 0, y: 0 }, { x: 6, y: 0 })
  const east = createWall({ x: 6, y: 0 }, { x: 6, y: 4 })
  const north = createWall({ x: 6, y: 4 }, { x: 0, y: 4 })
  const west = createWall({ x: 0, y: 4 }, { x: 0, y: 0 })
  level.walls.push(south, east, north, west)
  level.openings.push(createOpening('window', east.id, 2, { sill: 0.9 }))
  return level
}

function faces(group: THREE.Object3D): THREE.Mesh[] {
  return group.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh && typeof c.userData.face === 'string')
}

describe('interior material twin', () => {
  it('keys and builds a grimy indoor twin', () => {
    const ref = { id: 'plaster-white' }
    expect(materialCacheKey(ref, { interior: true })).toBe('plaster-white||1|interior')
    const twin = getMaterial(ref, { interior: true }) as WithNodes
    expect(twin).not.toBe(getMaterial(ref))
    expect(twin).not.toBe(getMaterial(ref, { facade: true }))
    expect(isOutdoorMaterial(twin)).toBe(false)
    expect(hasRoomReflection(twin)).toBe(true)
    expect(twin.colorNode).toBeTruthy()
    expect(twin.userData.interior).toBe(true)
    expect(getMaterial(ref, { interior: true })).toBe(twin)
  })
})

describe('buildWall grime attribute', () => {
  it('lays grime on room faces, weather on facades, neither on ends', () => {
    const level = house()
    let indoor = 0
    for (const wall of level.walls) {
      const length = wallLength(wall)
      for (const mesh of faces(buildWall(wall, level, level.walls, { ground: true }))) {
        const geo = mesh.geometry
        const face = mesh.userData.face as string
        if (mesh.userData.outdoor) {
          expect(geo.getAttribute(FACADE_ATTRIBUTE)).toBeTruthy()
          expect(geo.getAttribute(GRIME_ATTRIBUTE)).toBeUndefined()
          continue
        }
        if (face === 'end') {
          expect(geo.getAttribute(FACADE_ATTRIBUTE)).toBeUndefined()
          expect(geo.getAttribute(GRIME_ATTRIBUTE)).toBeUndefined()
          continue
        }
        const ref = face === 'left' ? wall.left : wall.right
        if (mesh.material !== getMaterial(ref, { interior: true })) continue
        indoor++
        const grime = geo.getAttribute(GRIME_ATTRIBUTE) as THREE.BufferAttribute
        expect(grime.itemSize).toBe(2)
        expect(grime.count).toBe(geo.getAttribute('position').count)
        for (let i = 0; i < grime.count; i++) {
          expect(grime.getX(i)).toBeCloseTo(0.4, 6)
          expect(grime.getY(i)).toBeGreaterThanOrEqual(0)
          expect(grime.getY(i)).toBeLessThanOrEqual(length / 2 + 1e-6)
        }
      }
    }
    expect(indoor).toBeGreaterThan(0)
  })
})

describe('varyTint', () => {
  it('quantises a deterministic, never brighter tint per seed', () => {
    const steps = new Set(['#f7f7f7', '#fbfbfb', '#ffffff'])
    expect(steps.has(varyTint(undefined, 'a'))).toBe(true)
    expect(varyTint(undefined, 'a')).toBe(varyTint(undefined, 'a'))
    const seen = new Set<string>()
    for (let i = 0; i < 100; i++) {
      seen.add(varyTint(undefined, String(i)))
      const grey = parseInt(varyTint('#808080', String(i)).slice(1, 3), 16)
      expect(grey).toBeLessThanOrEqual(0x80)
    }
    expect(seen).toEqual(steps)
  })
})
