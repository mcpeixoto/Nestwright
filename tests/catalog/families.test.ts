import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildBed, buildCabinet, buildShelfUnit, buildSofa } from '../../src/catalog/families'
import type { BuildContext } from '../../src/catalog/types'

const m = new THREE.MeshStandardMaterial()
const materials = { body: m, front: m, handle: m, frame: m, shelf: m, fabric: m, legs: m, linen: m }
const SIZES = [
  { w: 0.6, d: 0.4, h: 0.8 },
  { w: 1.8, d: 0.6, h: 2.2 },
  { w: 3.2, d: 1.1, h: 0.45 },
]
const ctxOf = (size: BuildContext['size']): BuildContext => ({ size, materials, params: {} })

function expectSize(id: string, group: THREE.Object3D, size: { w: number; d: number; h: number }) {
  group.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(group)
  const eps = 0.02
  const check = (axis: string, got: number, want: number) => {
    if (!Number.isFinite(got) || Math.abs(got - want) > eps) {
      throw new Error(`${id} ${axis}: got ${got.toFixed(4)} want ${want.toFixed(4)} (size ${size.w.toFixed(2)}×${size.d.toFixed(2)}×${size.h.toFixed(2)})`)
    }
  }
  check('min.x', box.min.x, -size.w / 2)
  check('max.x', box.max.x, size.w / 2)
  check('min.y', box.min.y, 0)
  check('max.y', box.max.y, size.h)
  check('min.z', box.min.z, -size.d / 2)
  check('max.z', box.max.z, size.d / 2)
}

function meshes(g: THREE.Object3D, test: (mesh: THREE.Mesh) => boolean): number {
  let n = 0
  g.traverse((node) => {
    const mesh = node as THREE.Mesh
    if (mesh.isMesh && test(mesh)) n++
  })
  return n
}

const families: Array<[string, (ctx: BuildContext) => THREE.Group]> = [
  ['cabinet', (ctx) => buildCabinet(ctx, { doors: 2, drawers: 1, handle: 'bar' })],
  ['shelfUnit', (ctx) => buildShelfUnit(ctx, { shelves: 4, backPanel: true })],
  ['bed', (ctx) => buildBed(ctx, { headboard: 'upholstered' })],
  ['sofa', (ctx) => buildSofa(ctx, { seats: 3, arms: 'rolled' })],
]

describe('catalog families', () => {
  for (const [name, build] of families) {
    for (const size of SIZES) {
      it(`${name} fills ${size.w}×${size.d}×${size.h}`, () => {
        expectSize(name, build(ctxOf(size)), size)
      })
    }
  }

  const ctx = ctxOf(SIZES[1])
  it('cabinet makes one front per door and drawer', () => {
    const g = buildCabinet(ctx, { doors: 3, drawers: 2, handle: 'knob' })
    expect(meshes(g, (x) => x.userData.slot === 'front')).toBeGreaterThanOrEqual(5)
  })
  it('shelf unit has its shelves plus a top', () => {
    const g = buildShelfUnit(ctx, { shelves: 4, backPanel: false })
    expect(meshes(g, (x) => x.userData.slot === 'shelf')).toBe(5)
  })
  it('bed without a headboard has no headboard mesh', () => {
    const g = buildBed(ctx, { headboard: 'none' })
    expect(meshes(g, (x) => x.userData.slot === 'headboard')).toBe(0)
  })
  it('sofa has one seat cushion per seat', () => {
    const g = buildSofa(ctx, { seats: 3, arms: 'square' })
    expect(meshes(g, (x) => x.userData.slot === 'fabric' && x.userData.part === 'seat')).toBe(3)
  })
})
