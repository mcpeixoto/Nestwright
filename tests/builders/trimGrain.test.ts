import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { chamferBox, extrude, Sheet, sweep, type PathFrame } from '../../src/builders/trim'

// Plank textures run their boards along v (procedural planks are columns, and so are the
// scans), so a long trim piece must map its length to v or the boards cross it as stripes.

/** u and v extents of the faces whose normal is close to `n`. */
function span(sheet: Sheet, n: THREE.Vector3): { u: number; v: number } {
  const u: number[] = []
  const v: number[] = []
  for (let i = 0; i < sheet.pos.length / 3; i++) {
    const normal = new THREE.Vector3(sheet.norm[i * 3], sheet.norm[i * 3 + 1], sheet.norm[i * 3 + 2])
    if (normal.dot(n) < 0.99) continue
    u.push(sheet.uv[i * 2]!)
    v.push(sheet.uv[i * 2 + 1]!)
  }
  expect(u.length).toBeGreaterThan(0)
  return { u: Math.max(...u) - Math.min(...u), v: Math.max(...v) - Math.min(...v) }
}

describe('trim grain runs along the piece', () => {
  it('sweep maps the path length to v and the profile to u', () => {
    const sheet = new Sheet()
    const frame = (x: number): PathFrame => ({ p: new THREE.Vector3(x, 0, 0), s: new THREE.Vector3(0, 0, 1), o: new THREE.Vector3(0, 1, 0) })
    // A 2 m skirting, 0.12 m tall and 0.015 m thick: the front face points along +z.
    sweep(sheet, [frame(0), frame(2)], [[0, 0], [0.015, 0], [0.015, 0.12], [0, 0.12]])
    const front = span(sheet, new THREE.Vector3(0, 0, 1))
    expect(front.v).toBeCloseTo(2, 6)
    expect(front.u).toBeCloseTo(0.12, 6)
  })

  it('a chamfered box runs v along the longer side of every face', () => {
    // A door jamb: 6 cm wide, 2.1 m tall, 24 cm deep (the reveal faces are 2.1 × 0.24).
    const sheet = new Sheet()
    chamferBox(sheet, 0.06, 2.1, 0.24, 0, 1.05, 0, 0.003)
    for (const n of [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)]) {
      const face = span(sheet, n)
      expect(face.v).toBeCloseTo(2.1 - 0.006, 6)
      expect(face.u).toBeLessThan(0.25)
    }
    // The top face is 6 × 24 cm: v along its 24 cm depth.
    expect(span(sheet, new THREE.Vector3(0, 1, 0)).v).toBeCloseTo(0.24 - 0.006, 6)
    // A head piece lies along x: its front face runs v along the 0.9 m width.
    const head = new Sheet()
    chamferBox(head, 0.9, 0.06, 0.24, 0, 2.1, 0, 0.003)
    expect(span(head, new THREE.Vector3(0, 0, 1)).v).toBeCloseTo(0.9 - 0.006, 6)
  })

  it('extrude maps the length to v and the profile to u', () => {
    const sheet = new Sheet()
    const U = new THREE.Vector3(0, 0, 1)
    const V = new THREE.Vector3(0, 1, 0)
    const X = new THREE.Vector3(1, 0, 0)
    // A 1.2 m window board, 0.2 m deep and 0.025 m thick: its top faces +y.
    extrude(sheet, [[0, 0], [0.2, 0], [0.2, 0.025], [0, 0.025]], new THREE.Vector3(), U, V, X, 1.2)
    const top = span(sheet, new THREE.Vector3(0, 1, 0))
    expect(top.v).toBeCloseTo(1.2, 6)
    expect(top.u).toBeCloseTo(0.2, 6)
  })
})
