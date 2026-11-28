import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildRun } from '../../src/builders/runs'
import { getMaterial } from '../../src/materials/materialCache'
import { defaultModules, wardrobeDefaults, type WardrobeOptions } from '../../src/model/builtins'
import { createLevel, createWall } from '../../src/model/defaults'
import { ceilingHeight } from '../../src/model/levels'
import type { BuiltinRun } from '../../src/model/types'

const level = createLevel('G', 0)
const wall = createWall({ x: 0, y: 0 }, { x: 6, y: 0 })
level.walls.push(wall)

function wardrobe(options: Partial<WardrobeOptions>): BuiltinRun {
  const opts = { ...wardrobeDefaults(), ...options }
  return {
    id: 'w1', kind: 'wardrobe', wallId: wall.id, start: 1, end: 3.4, side: 'left',
    modules: defaultModules('wardrobe', 2.4, opts.doors).modules,
    front: { id: 'oak-veneer' }, plinth: 0.08, handle: 'bar', wardrobe: opts,
  }
}

function build(options: Partial<WardrobeOptions>) {
  const g = buildRun(wardrobe(options), wall, level)
  g.updateMatrixWorld(true)
  const meshes: THREE.Mesh[] = []
  g.traverse((c) => { if ((c as THREE.Mesh).isMesh) meshes.push(c as THREE.Mesh) })
  return { meshes, box: new THREE.Box3().setFromObject(g) }
}

describe('buildRun wardrobe', () => {
  it('mirror doors use the mirror material', () => {
    const mirror = getMaterial({ id: 'mirror' })
    expect(build({ doors: 'mirror' }).meshes.some((m) => m.material === mirror)).toBe(true)
  })

  it('stands 2.2 m tall, or to the ceiling', () => {
    expect(Math.abs(build({}).box.max.y - build({}).box.min.y - 2.2)).toBeLessThan(0.02)
    const full = build({ fullHeight: true }).box
    expect(full.max.y - full.min.y).toBeCloseTo(ceilingHeight(level), 3)
  })

  it('open adds the interior and swings hinged leaves past the carcass', () => {
    const closed = build({ doors: 'hinged' })
    const open = build({ doors: 'hinged', open: true })
    expect(open.meshes.length).toBeGreaterThan(closed.meshes.length)
    expect(open.box.max.x - open.box.min.x).toBeGreaterThan(closed.box.max.x - closed.box.min.x + 0.05)
  })
})
