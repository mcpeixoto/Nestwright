import { cross, dist, dot, len, normalize, perp, polygonArea, sub } from './geometry'
import { cleanRing, isConvex, isOrthogonal } from './polygon'
import { gableRoof, type RoofFace, type RoofModel, type RoofVertex } from './roofs'
import { straightSkeleton } from './skeleton'
import type { Vec2 } from './types'

export type RoofEdgeKind = 'ridge' | 'hip' | 'valley' | 'eave' | 'verge'

export interface RoofEdge {
  kind: RoofEdgeKind
  a: RoofVertex
  b: RoofVertex
  /** Indices into `model.faces` of the slope faces that own this edge. */
  faces: number[]
}

const SNAP = 1e-3
const EAVE_H = 1e-3

interface Normal {
  x: number
  y: number
  h: number
}

/** Newell normal of a ring (x, y in plan, h up), oriented so that it points up. Length = 2 × area. */
function faceNormal(ring: readonly RoofVertex[]): Normal {
  let nx = 0
  let ny = 0
  let nh = 0
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!
    const q = ring[(i + 1) % ring.length]!
    nx += (p.y - q.y) * (p.h + q.h)
    ny += (p.h - q.h) * (p.x + q.x)
    nh += (p.x - q.x) * (p.y + q.y)
  }
  if (nh < 0) return { x: -nx, y: -ny, h: -nh }
  return { x: nx, y: ny, h: nh }
}

/** Plane height of a face at a plan point; null for a vertical face. */
function planeAt(ring: readonly RoofVertex[], n: Normal, p: Vec2): number | null {
  const o = ring[0]
  if (!o || Math.abs(n.h) < 1e-12) return null
  return o.h - (n.x * (p.x - o.x) + n.y * (p.y - o.y)) / n.h
}

/** Slope of a face in radians: 0 for flat, π/2 for vertical. */
export function roofFaceSlope(face: RoofFace): number {
  const n = faceNormal(face.ring)
  const l = Math.hypot(n.x, n.y, n.h)
  if (l < 1e-12) return 0
  return Math.acos(Math.min(1, Math.abs(n.h) / l))
}

/** True (sloped) area of a face in m². */
export function roofFaceArea(face: RoofFace): number {
  const n = faceNormal(face.ring)
  return Math.hypot(n.x, n.y, n.h) / 2
}

/** Sum of the true areas of every `slope` face. */
export function roofSurfaceArea(model: RoofModel): number {
  let sum = 0
  for (const face of model.faces) if (face.kind === 'slope') sum += roofFaceArea(face)
  return sum
}

interface EdgeUse {
  face: number
  a: RoofVertex
  b: RoofVertex
}

/** Every edge of every slope face once, classified as ridge, hip, valley, eave or verge. */
export function roofEdges(model: RoofModel): RoofEdge[] {
  const verts: RoofVertex[] = []
  const vertexId = (v: RoofVertex): number => {
    for (let i = 0; i < verts.length; i++) {
      const q = verts[i]!
      if (Math.abs(q.x - v.x) <= SNAP && Math.abs(q.y - v.y) <= SNAP && Math.abs(q.h - v.h) <= SNAP) return i
    }
    verts.push(v)
    return verts.length - 1
  }
  const order: string[] = []
  const uses = new Map<string, EdgeUse[]>()
  const normals: Normal[] = model.faces.map((face) => faceNormal(face.ring))
  model.faces.forEach((face, fi) => {
    if (face.kind !== 'slope') return
    const ring = face.ring
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!
      const b = ring[(i + 1) % ring.length]!
      const ia = vertexId(a)
      const ib = vertexId(b)
      if (ia === ib) continue
      const key = ia < ib ? `${ia}|${ib}` : `${ib}|${ia}`
      let list = uses.get(key)
      if (!list) {
        list = []
        uses.set(key, list)
        order.push(key)
      }
      list.push({ face: fi, a, b })
    }
  })
  const out: RoofEdge[] = []
  for (const key of order) {
    const list = uses.get(key)!
    const first = list[0]!
    const { a, b } = first
    if (list.length === 1) {
      const kind: RoofEdgeKind = a.h < EAVE_H && b.h < EAVE_H ? 'eave' : 'verge'
      out.push({ kind, a, b, faces: [first.face] })
      continue
    }
    const second = list[1]!
    const ni = normals[first.face]!
    const nj = normals[second.face]!
    const hi = normalize({ x: ni.x, y: ni.y })
    const hj = normalize({ x: nj.x, y: nj.y })
    // Same plan direction: a coplanar seam or a mansard pitch break, not a ridge/hip/valley.
    if (len(hi) > 0 && len(hj) > 0 && dot(hi, hj) > 0.999) continue
    const faces = [first.face, second.face]
    if (Math.abs(a.h - b.h) < 1e-4 && a.h > EAVE_H) {
      out.push({ kind: 'ridge', a, b, faces })
      continue
    }
    const ringI = model.faces[first.face]!.ring
    const ringJ = model.faces[second.face]!.ring
    const convexity = sideGap(ringI, ni, second, ringJ, nj) + sideGap(ringJ, nj, first, ringI, ni)
    out.push({ kind: convexity >= 0 ? 'hip' : 'valley', a, b, faces })
  }
  return out
}

/**
 * Height of face i's plane above face j's plane at a point just inside face j next to the edge.
 * Positive when the edge is convex (j falls away below i's extension).
 */
function sideGap(ringI: readonly RoofVertex[], ni: Normal, useJ: EdgeUse, ringJ: readonly RoofVertex[], nj: Normal): number {
  const dir = normalize(sub(useJ.b, useJ.a))
  // The interior of face j is left of its edge when its ring runs counter-clockwise in plan.
  const left = perp(dir)
  const inward = polygonArea(ringJ) >= 0 ? left : { x: -left.x, y: -left.y }
  const m = { x: (useJ.a.x + useJ.b.x) / 2 + inward.x * 0.01, y: (useJ.a.y + useJ.b.y) / 2 + inward.y * 0.01 }
  const hi = planeAt(ringI, ni, m)
  const hj = planeAt([useJ.a], nj, m)
  if (hi == null || hj == null) return 0
  return hi - hj
}

// ---------------------------------------------------------------------------
// Cross-gable: straight skeleton with the ends perpendicular to the ridge turned into gables.

interface Plane {
  /** A point on the eave line, the inward unit normal, and tan(pitch). */
  o: Vec2
  n: Vec2
  tan: number
}

function planeHeight(plane: Plane, p: Vec2): number {
  return dot(sub(p, plane.o), plane.n) * plane.tan
}

interface WorkFace {
  ring: Vec2[]
  /** Footprint edge the face is grown from. */
  edge: number
}

const END_TOL = Math.sin((5 * Math.PI) / 180)
const PARALLEL_TOL = Math.cos((5 * Math.PI) / 180)

export function crossGableRoof(footprint: Vec2[], pitch: number, ridgeAngle: number): RoofModel {
  const ring = cleanRing(footprint)
  const fallback = () => gableRoof(footprint, pitch, ridgeAngle)
  if (ring.length < 3 || (!isConvex(ring) && !isOrthogonal(ring))) return fallback()
  const skel = straightSkeleton(ring)
  if (!skel || skel.length !== ring.length) return fallback()
  const tan = Math.tan(pitch)
  const n = ring.length
  const axis = { x: Math.cos(ridgeAngle), y: Math.sin(ridgeAngle) }
  const dirs: Vec2[] = []
  const planes: Plane[] = []
  for (let k = 0; k < n; k++) {
    const d = normalize(sub(ring[(k + 1) % n]!, ring[k]!))
    dirs.push(d)
    planes.push({ o: ring[k]!, n: perp(d), tan })
  }
  let faces: WorkFace[] = skel.map((face, k) => ({ ring: tidy(face.ring.map((v) => ({ x: v.x, y: v.y }))), edge: k }))
  const gables: RoofVertex[][] = []
  const parallel = (k: number) => Math.abs(dot(dirs[k]!, axis)) >= PARALLEL_TOL

  for (let k = 0; k < n; k++) {
    if (Math.abs(dot(dirs[k]!, axis)) > END_TOL) continue
    const endFace = faces.find((f) => f.edge === k)
    if (!endFace) continue
    const ea = ring[k]!
    const eb = ring[(k + 1) % n]!
    const ed = dirs[k]!
    const elen = dist(ea, eb)
    const along = (p: Vec2) => dot(sub(p, ea), ed)
    const onLine = (p: Vec2) => Math.abs(cross(ed, sub(p, ea))) < 1e-4
    // Ridge ends inside the end face: interior vertices shared by two opposite faces running along the axis.
    const wedges: { a: number; b: number }[] = []
    for (const v of endFace.ring) {
      if (planeHeight(planes[k]!, v) < EAVE_H) continue
      const owners = faces.filter((f) => f !== endFace && f.edge !== k && f.ring.some((p) => dist(p, v) <= SNAP)).map((f) => f.edge)
      const runs = [...new Set(owners)].filter(parallel).sort((p, q) => p - q)
      let pair: { a: number; b: number } | null = null
      for (let i = 0; i < runs.length && !pair; i++) {
        for (let j = i + 1; j < runs.length && !pair; j++) {
          if (dot(planes[runs[i]!]!.n, planes[runs[j]!]!.n) <= -PARALLEL_TOL) pair = { a: runs[i]!, b: runs[j]! }
        }
      }
      if (!pair) continue
      // Slide the ridge end along the axis onto the end edge's line; it must land on the edge.
      const denom = cross(axis, ed)
      if (Math.abs(denom) < 1e-9) continue
      const s = cross(sub(ea, v), ed) / denom
      const slid = { x: v.x + axis.x * s, y: v.y + axis.y * s }
      const t = along(slid)
      if (t < -1e-6 || t > elen + 1e-6) continue
      if (!wedges.some((w) => w.a === pair.a && w.b === pair.b)) wedges.push(pair)
    }
    if (wedges.length === 0) continue

    const hF = (p: Vec2) => planeHeight(planes[k]!, p)
    // Residual of the end face where its own plane still tops every wedge.
    let residual: Vec2[][] = [endFace.ring]
    const extensions: { edge: number; ring: Vec2[] }[] = []
    for (const w of wedges) {
      const hA = (p: Vec2) => planeHeight(planes[w.a]!, p)
      const hB = (p: Vec2) => planeHeight(planes[w.b]!, p)
      const extA = clip(clip(clip(endFace.ring, (p) => hA(p) - hF(p)), (p) => hB(p) - hA(p)), (p) => hA(p))
      const extB = clip(clip(clip(endFace.ring, (p) => hB(p) - hF(p)), (p) => hA(p) - hB(p)), (p) => hB(p))
      extensions.push({ edge: w.a, ring: extA }, { edge: w.b, ring: extB })
      residual = residual.flatMap((piece) => [
        clip(piece, (p) => hF(p) - hA(p)),
        clip(clip(piece, (p) => hA(p) - hF(p)), (p) => hF(p) - hB(p)),
      ])
    }
    const next: WorkFace[] = []
    for (const face of faces) {
      if (face === endFace) {
        for (const piece of residual) {
          const tidied = tidy(piece)
          if (tidied.length >= 3 && Math.abs(polygonArea(tidied)) > 1e-6) next.push({ ring: tidied, edge: k })
        }
      } else next.push(face)
    }
    faces = next
    // Gable infill: the profile of the extensions along the end edge.
    const profile: { t: number; p: RoofVertex }[] = []
    for (const ext of extensions) {
      const tidied = tidy(ext.ring)
      if (tidied.length < 3 || Math.abs(polygonArea(tidied)) <= 1e-6) continue
      for (const p of tidied) {
        if (!onLine(p)) continue
        const t = along(p)
        if (profile.some((q) => Math.abs(q.t - t) <= SNAP)) continue
        profile.push({ t, p: { x: p.x, y: p.y, h: Math.max(0, planeHeight(planes[ext.edge]!, p)) } })
      }
      // Merge the untidied piece: tidying can drop a vertex its neighbour face still uses.
      mergeInto(faces, ext.edge, dedupe(ext.ring))
    }
    profile.sort((p, q) => p.t - q.t)
    if (profile.length >= 3) gables.push(profile.map((q) => q.p))
  }

  const out: RoofFace[] = []
  for (const face of faces) {
    const r = tidy(face.ring)
    if (r.length < 3 || Math.abs(polygonArea(r)) <= 1e-6) continue
    const plane = planes[face.edge]!
    out.push({ kind: 'slope', ring: r.map((p) => ({ x: p.x, y: p.y, h: Math.max(0, planeHeight(plane, p)) })) })
  }
  for (const g of gables) out.push({ kind: 'gable', ring: g })
  const model: RoofModel = { footprint: ring, faces: out, ridges: [], usedBoundingRect: false, cutouts: [] }
  model.ridges = ridgeSegments(model)
  return model
}

/** Plan segments of every ridge, hip and valley, for the 2D overlay. */
export function ridgeSegments(model: RoofModel): [Vec2, Vec2][] {
  return roofEdges(model)
    .filter((e) => e.kind === 'ridge' || e.kind === 'hip' || e.kind === 'valley')
    .map((e) => [
      { x: e.a.x, y: e.a.y },
      { x: e.b.x, y: e.b.y },
    ])
}

/** Sutherland–Hodgman: keep the part of the ring where f >= 0. */
function clip(ring: readonly Vec2[], f: (p: Vec2) => number): Vec2[] {
  const out: Vec2[] = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!
    const b = ring[(i + 1) % ring.length]!
    const fa = f(a)
    const fb = f(b)
    const aIn = fa >= -1e-9
    const bIn = fb >= -1e-9
    if (aIn !== bIn) {
      const u = fa / (fa - fb)
      out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u })
    }
    if (bIn) out.push({ x: b.x, y: b.y })
  }
  return out
}

function dedupe(ring: readonly Vec2[]): Vec2[] {
  const out: Vec2[] = []
  for (const p of ring) if (!out.length || dist(out[out.length - 1]!, p) > 1e-6) out.push({ x: p.x, y: p.y })
  while (out.length > 1 && dist(out[0]!, out[out.length - 1]!) <= 1e-6) out.pop()
  return out
}

/** Drop repeated points, collinear points and spikes until the ring is stable. */
function tidy(ring: readonly Vec2[]): Vec2[] {
  let pts = ring.map((p) => ({ x: p.x, y: p.y }))
  let changed = true
  let guard = pts.length * 2 + 4
  while (changed && guard-- > 0 && pts.length >= 3) {
    changed = false
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i - 1 + pts.length) % pts.length]!
      const b = pts[i]!
      const c = pts[(i + 1) % pts.length]!
      const ab = sub(b, a)
      const bc = sub(c, b)
      const repeated = len(ab) < 1e-6
      const flat = Math.abs(cross(ab, bc)) <= 1e-7 * Math.max(1, len(ab) * len(bc))
      if (repeated || flat) {
        pts = pts.filter((_, j) => j !== i)
        changed = true
        break
      }
    }
  }
  return pts.length >= 3 ? pts : []
}

/** Join an extension piece onto the face grown from `edge` across a shared edge; else keep it apart. */
function mergeInto(faces: WorkFace[], edge: number, piece: Vec2[]): void {
  const same = (p: Vec2, q: Vec2) => dist(p, q) <= SNAP
  for (const face of faces) {
    if (face.edge !== edge) continue
    const P = face.ring
    for (let i = 0; i < P.length; i++) {
      const p0 = P[i]!
      const p1 = P[(i + 1) % P.length]!
      for (let j = 0; j < piece.length; j++) {
        const q0 = piece[j]!
        const q1 = piece[(j + 1) % piece.length]!
        if (!same(q0, p1) || !same(q1, p0)) continue
        const merged: Vec2[] = []
        for (let s = 1; s <= P.length; s++) merged.push(P[(i + s) % P.length]!)
        for (let s = 2; s < piece.length; s++) merged.push(piece[(j + s) % piece.length]!)
        const tidied = tidy(merged)
        if (tidied.length >= 3 && polygonArea(tidied) > 0) {
          face.ring = tidied
          return
        }
      }
    }
  }
  faces.push({ ring: tidy(piece), edge })
}
