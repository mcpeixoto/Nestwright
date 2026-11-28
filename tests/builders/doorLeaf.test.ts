import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildOpening, DOOR_LEAF_PAINT, DOOR_PANEL_WOOD, leafMaterials } from '../../src/builders/openings'
import { rotateUvs, Sheet } from '../../src/builders/trim'
import { getMaterial } from '../../src/materials/materialCache'
import { createOpening, createWall } from '../../src/model/defaults'
import type { Opening, OpeningType } from '../../src/model/types'

function door(type: OpeningType = 'door', props: Partial<Opening> = {}) {
  const wall = createWall({ x: 0, y: 0 }, { x: 6, y: 0 })
  const opening = { ...createOpening(type, wall.id, 3), ...props }
  return { wall, opening }
}

function pivots(group: THREE.Object3D): THREE.Object3D[] {
  return group.children.filter((c) => c.userData.doorLeaf !== undefined)
}

function meshes(pivot: THREE.Object3D): THREE.Mesh[] {
  return pivot.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh)
}

function depth(mesh: THREE.Mesh): number {
  mesh.geometry.computeBoundingBox()
  const box = mesh.geometry.boundingBox!
  return box.max.z - box.min.z
}

describe('door leaf materials', () => {
  it('picks leaf and panel refs', () => {
    const { opening } = door('door', { frame: { id: 'plaster-white' } })
    expect(leafMaterials(opening)).toEqual({ leaf: DOOR_LEAF_PAINT, panel: DOOR_LEAF_PAINT })
    expect(leafMaterials({ ...opening, leaf: 'wood' })).toEqual({ leaf: { id: 'oak-planks' }, panel: DOOR_PANEL_WOOD })
    expect(leafMaterials({ ...opening, leaf: 'wood', frame: { id: 'metal-black' } })).toEqual({
      leaf: { id: 'metal-black' },
      panel: DOOR_PANEL_WOOD,
    })
  })

  it('builds slab, panels and handles as three meshes', () => {
    const { wall, opening } = door()
    const [pivot] = pivots(buildOpening(opening, wall, 0))
    const parts = meshes(pivot!)
    expect(parts).toHaveLength(3)
    const panel = parts.find((m) => m.userData.doorPanels)!
    expect(panel).toBeDefined()
    expect(Math.abs(depth(panel) - (0.04 + 2 * 0.012))).toBeLessThan(1e-4)
    expect(Math.abs(depth(parts[0]!) - 0.04)).toBeLessThan(1e-4)
    expect(panel.material).toBe(getMaterial(DOOR_LEAF_PAINT))
  })

  it('wood leaf panels are oak', () => {
    const { wall, opening } = door('door', { leaf: 'wood' })
    const [pivot] = pivots(buildOpening(opening, wall, 0))
    const panel = meshes(pivot!).find((m) => m.userData.doorPanels)!
    expect(panel.material).toBe(getMaterial({ id: 'oak-planks' }))
  })

  it('rotateUvs turns uv a quarter turn', () => {
    const sheet = new Sheet()
    sheet.uv.push(0.2, 0.5)
    rotateUvs(sheet)
    expect(sheet.uv).toEqual([0.5, -0.2])
  })

  it('double door has a panel mesh per leaf', () => {
    const { wall, opening } = door('double-door')
    const leaves = pivots(buildOpening(opening, wall, 0))
    expect(leaves).toHaveLength(2)
    for (const pivot of leaves) expect(meshes(pivot).some((m) => m.userData.doorPanels)).toBe(true)
  })
})
