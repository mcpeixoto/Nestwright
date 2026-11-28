import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildWall } from '../../src/builders/walls'
import { createLevel, createTerrain, createWall } from '../../src/model/defaults'
import { gridIndex, gridToWorld } from '../../src/model/terrain'

function plinthBox(group: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3()
  group.updateWorldMatrix(true, true)
  for (const child of group.children) if (child.userData.trim === 'plinth') box.expandByObject(child)
  return box
}

describe('plinth on a slope', () => {
  const level = createLevel('Ground', 0)
  const wall = createWall({ x: 0, y: 0 }, { x: 6, y: 0 })
  level.walls.push(wall)

  it('reaches 5 cm below the lowest ground under the wall', () => {
    const terrain = createTerrain(40, 30, 40)
    for (let iy = 0; iy <= 40; iy++) {
      for (let ix = 0; ix <= 40; ix++) terrain.heights[gridIndex(ix, iy, 40)] = 0.1 * gridToWorld(terrain, ix, iy).x - 0.9
    }
    const box = plinthBox(buildWall(wall, level, level.walls, { ground: true, terrain }))
    expect(Math.abs(box.min.y + 0.95)).toBeLessThan(0.01)
    expect(Math.abs(box.max.y - (level.elevation + 0.35))).toBeLessThan(0.01)
  })

  it('stays 0.35 m tall without terrain', () => {
    const box = plinthBox(buildWall(wall, level, level.walls, { ground: true }))
    expect(box.max.y - box.min.y).toBeCloseTo(0.35, 3)
  })
})
