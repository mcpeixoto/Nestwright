import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildRoof } from '../../src/builders/roofs'
import { getMaterial } from '../../src/materials/materialCache'
import { createLevel, createWall } from '../../src/model/defaults'
import { buildRoofModel, exteriorWallMaterial, roofHeightAt } from '../../src/model/roofs'
import type { Level, MaterialRef, Roof, RoofShape, Vec2 } from '../../src/model/types'

const R: Vec2[] = [
  { x: 0, y: 0 },
  { x: 8, y: 0 },
  { x: 8, y: 6 },
  { x: 0, y: 6 },
]
const L: Vec2[] = [
  { x: 0, y: 0 },
  { x: 8, y: 0 },
  { x: 8, y: 6 },
  { x: 4, y: 6 },
  { x: 4, y: 10 },
  { x: 0, y: 10 },
]

function roof(shape: RoofShape, outline: Vec2[], overhang = 0): Roof {
  return { id: `roof_${shape}`, shape, outline, pitch: Math.PI / 6, overhang, ridgeAngle: 0, thickness: 0.08, material: { id: 'roof-tiles' }, cutouts: [] }
}

/** A closed ring of walls; `sides(i)` gives wall i's left/right finishes. */
function walled(ring: Vec2[], sides: (i: number) => { left?: MaterialRef; right?: MaterialRef }): Level {
  const level = createLevel('Ground', 0)
  level.walls = ring.map((a, i) => createWall(a, ring[(i + 1) % ring.length]!, sides(i)))
  return level
}

const meshes = (group: THREE.Group, trim?: string) =>
  group.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh && c.userData.trim === trim)

describe('roof valleys and gables', () => {
  it('an L-shaped hip roof gets one valley flashing and no cap on the valley', () => {
    const level = createLevel('Ground', 0)
    const r = roof('hip', L)
    const valleys = meshes(buildRoof(r, level), 'valley')
    expect(valleys).toHaveLength(1)
    const box = new THREE.Box3().setFromObject(valleys[0]!)
    // The valley runs from the reflex corner inwards: one end of its box sits on (4, 6).
    const nearest = new THREE.Vector3(4, 0, 6).clamp(box.min, box.max)
    expect(Math.hypot(nearest.x - 4, nearest.z - 6)).toBeLessThan(0.3)
    // Every vertex lies under the tile top (base plane + thickness / cos pitch).
    const model = buildRoofModel(r)
    const y0 = level.elevation + level.height
    const pos = valleys[0]!.geometry.getAttribute('position')
    let checked = 0
    for (let i = 0; i < pos.count; i++) {
      // Wing tips at the eave corner reach just past the outline; skip those.
      const h = roofHeightAt(model, { x: pos.getX(i), y: pos.getZ(i) })
      if (h == null) continue
      checked++
      expect(pos.getY(i)).toBeLessThan(y0 + h + r.thickness / Math.cos(r.pitch) - 0.001)
    }
    expect(checked).toBeGreaterThan(pos.count / 2)
  })

  it('a hip rectangle has caps and no valley', () => {
    const group = buildRoof(roof('hip', R), createLevel('Ground', 0))
    expect(meshes(group, 'valley')).toHaveLength(0)
    expect(meshes(group, 'ridge')).toHaveLength(1)
  })

  it('gable infill uses the exterior wall material', () => {
    // Clockwise ring: the left side of each wall faces out.
    const level = walled([...R].reverse(), () => ({ left: { id: 'brick-red' } }))
    const group = buildRoof(roof('gable', R), level)
    const gable = meshes(group).find((m) => m.material === getMaterial({ id: 'brick-red' }))
    expect(gable).toBeDefined()
  })

  it('gable infill faces out of the house, so it is not culled from outside', () => {
    const level = walled([...R].reverse(), () => ({ left: { id: 'brick-red' } }))
    const group = buildRoof(roof('gable', R), level)
    const gables = meshes(group).filter((m) => m.material === getMaterial({ id: 'brick-red' }))
    expect(gables.length).toBeGreaterThan(0)
    for (const mesh of gables) {
      mesh.geometry.computeBoundingBox()
      const centre = mesh.geometry.boundingBox!.getCenter(new THREE.Vector3())
      const pos = mesh.geometry.getAttribute('position')
      const index = mesh.geometry.getIndex()!
      // The first triangle is on the outer (top) face: its winding normal must point away from the roof centre (4, 3).
      const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, index.getX(k)))
      const n = v[1]!.clone().sub(v[0]!).cross(v[2]!.clone().sub(v[0]!))
      expect(n.x * (centre.x - 4) + n.z * (centre.z - 3)).toBeGreaterThan(0)
    }
  })

  it('exteriorWallMaterial picks the most frequent outside finish', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 4 },
      { x: 0, y: 4 },
    ]
    const level = walled(square, (i) => ({ right: { id: i === 2 ? 'brick-red' : 'render-stucco' } }))
    expect(exteriorWallMaterial(level).id).toBe('render-stucco')
    expect(exteriorWallMaterial(createLevel('Empty', 0)).id).toBe('plaster-white')
  })

  it('UVs run up the slope', () => {
    const r: Roof = { ...roof('shed', R, 0.3), pitch: Math.PI / 6 }
    const [tile] = meshes(buildRoof(r, createLevel('Ground', 0))).filter((m) => m.material === getMaterial(r.material))
    const pos = tile!.geometry.getAttribute('position')
    const nrm = tile!.geometry.getAttribute('normal')
    const uv = tile!.geometry.getAttribute('uv')
    const top: { y: number; v: number }[] = []
    for (let i = 0; i < pos.count; i++) if (nrm.getY(i) > 0.8) top.push({ y: pos.getY(i), v: uv.getY(i) })
    expect(top.length).toBeGreaterThanOrEqual(3)
    const high = top.reduce((a, b) => (b.y > a.y ? b : a))
    for (const p of top) expect(p.v).toBeLessThanOrEqual(high.v + 1e-6)
    for (const p of top) for (const q of top) if (Math.abs(p.y - q.y) < 1e-6) expect(Math.abs(p.v - q.v)).toBeLessThan(1e-6)
  })
})
