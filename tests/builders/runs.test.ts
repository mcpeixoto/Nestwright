import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildRun } from '../../src/builders/runs'
import { createModule, fitModules } from '../../src/model/builtins'
import { createLevel, createWall } from '../../src/model/defaults'
import type { BuiltinRun, RunModuleType } from '../../src/model/types'

describe('buildRun', () => {
  it('builds a 3 m kitchen run with the worktop overhang', () => {
    const level = createLevel('G', 0)
    const wall = createWall({ x: 0, y: 0 }, { x: 6, y: 0 })
    level.walls.push(wall)
    const types: RunModuleType[] = ['base-door', 'sink', 'base-drawers', 'hob', 'dishwasher']
    const modules = fitModules(types.map((t) => createModule(t)), 3).modules
    const run: BuiltinRun = {
      id: 'run-1', kind: 'kitchen', wallId: wall.id, start: 1, end: 4, side: 'left', modules,
      front: { id: 'oak-planks' }, worktop: { id: 'stone-slate' }, plinth: 0.1, handle: 'bar',
    }
    const g = buildRun(run, wall, level)
    expect(g.userData.kind).toBe('run')
    g.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(g)
    const size = box.getSize(new THREE.Vector3())
    // Wall runs along x, so the run's width is world x and its depth world z.
    expect(Math.abs(size.x - 3.02)).toBeLessThan(0.03)
    expect(Math.abs(size.y - 0.9)).toBeLessThan(0.03)
    expect(Math.abs(size.z - 0.62)).toBeLessThan(0.03)
    g.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (mesh.isMesh) expect(mesh.geometry.attributes.uv).toBeDefined()
    })
  })
})
