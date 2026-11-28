import * as THREE from 'three'
import {
  attribute,
  cameraPosition,
  cos,
  fract,
  length,
  min,
  mix,
  mx_noise_float,
  positionGeometry,
  sin,
  smoothstep,
  step,
  uniform,
  vec3,
  vec4,
} from 'three/tsl'
import { sampleHeight } from '../../model/terrain'
import type { Project } from '../../model/types'
import { srgbByteToLinear } from '../colorLinear'
import { windTime } from './foliageMaterials'
import { buildGrassMask, grassIndoorAt, type GrassMask } from './grassMask'
import { LAWN_ALBEDO } from './textures'

/** Blade field settings for one graphics tier; null turns grass off. */
export interface GrassTier {
  /** Blades grow out to this distance from the camera, shrinking into the lawn texture. */
  radius: number
  /** World grid step: one clump per cell at most. */
  cell: number
}

const GRASS_A = 'grassA'
const GRASS_B = 'grassB'
const GRASS_T = 'grassT'

/** Clump shapes instanced side by side so the lawn is not one clump repeated. */
export type ClumpKind = 'short' | 'tufted' | 'seeded'
export const CLUMP_KINDS: ClumpKind[] = ['short', 'tufted', 'seeded']
/** Share of clumps that carry a dandelion or clover head. */
export const SPRINKLE_SHARE = 0.05
/** `grassT` of the flower head's vertices; blades run 0–1. */
export const HEAD_T = 2

function hash2(x: number, z: number, salt: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(salt, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Kind for a clump from its 0–1 hash: a 5 % sprinkle of heads, more tufts on meadow. */
export function clumpKindFor(h: number, meadow: number): ClumpKind {
  if (h < SPRINKLE_SHARE) return 'seeded'
  if (h < 0.55 + meadow * 0.2) return 'tufted'
  return 'short'
}

interface BladeShape {
  h: number
  w: number
  lean: number
}

/** Blade shapes per kind, in unit clump space (the shader scales by the clump size). */
function bladeShapes(kind: ClumpKind): BladeShape[] {
  const count = kind === 'short' ? 8 : kind === 'seeded' ? 9 : 10
  const shapes: BladeShape[] = []
  for (let b = 0; b < count; b++) {
    const h = kind === 'short' ? 0.45 + hash2(b, 7, 3) * 0.25 : 0.6 + hash2(b, 7, 3) * 0.4
    const w = (0.06 + hash2(b, 9, 4) * 0.03) * (kind === 'short' ? 1.2 : 1)
    const lean = (0.12 + hash2(b, 11, 5) * 0.2) * (kind === 'short' ? 0.6 : 1)
    shapes.push({ h, w, lean })
  }
  return shapes
}

/**
 * One clump, unit height, base at y = 0. `tufted` (the default) is ten tapered blades leaning
 * out of a small circle; `short` is eight lower, wider, straighter blades; `seeded` is nine
 * blades and a stalk ending in a small flower head (`grassT` = HEAD_T).
 */
export function clumpGeometry(kind: ClumpKind = 'tufted'): THREE.BufferGeometry {
  const pos: number[] = []
  const nrm: number[] = []
  const tt: number[] = []
  const idx: number[] = []
  const shapes = bladeShapes(kind)
  const blade = (a: number, r: number, f: number, { h, w, lean }: BladeShape) => {
    const ox = Math.cos(a) * r
    const oz = Math.sin(a) * r
    const sx = Math.cos(f) * w * 0.5
    const sz = Math.sin(f) * w * 0.5
    const lx = Math.cos(a) * lean
    const lz = Math.sin(a) * lean
    const base = pos.length / 3
    const rows: [number, number][] = [
      [0, 1],
      [0.55, 0.72],
    ]
    for (const [t, width] of rows) {
      const bend = t * t
      const cx = ox + lx * bend
      const cz = oz + lz * bend
      pos.push(cx - sx * width, t * h, cz - sz * width, cx + sx * width, t * h, cz + sz * width)
      tt.push(t, t)
    }
    pos.push(ox + lx, h, oz + lz)
    tt.push(1)
    for (let v = 0; v < 5; v++) {
      // Mostly up, so the lawn and its blades light alike; a hint of the blade's facing.
      const n = new THREE.Vector3(Math.cos(f + Math.PI / 2) * 0.35, 1, Math.sin(f + Math.PI / 2) * 0.35).normalize()
      nrm.push(n.x, n.y, n.z)
    }
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 4)
    return { x: ox + lx, y: h, z: oz + lz }
  }
  shapes.forEach((shape, b) => {
    const a = (b / shapes.length) * Math.PI * 2 + hash2(b, 3, 1) * 0.9
    const r = 0.15 + hash2(b, 5, 2) * 0.85
    // The blade faces a random way; its width runs across that facing.
    const f = a + Math.PI / 2 + (hash2(b, 13, 6) - 0.5) * 1.2
    blade(a, r, f, shape)
  })
  if (kind === 'seeded') {
    const tip = blade(0.4, 0.1, 1.9, { h: 1.15, w: 0.03, lean: 0.05 })
    // A small tilted triangle facing up, so the head reads from above as well as the side.
    // Unit space: about 0.12 wide, ~2.5 cm at a typical clump scale.
    const base = pos.length / 3
    pos.push(tip.x - 0.06, tip.y, tip.z - 0.035, tip.x + 0.06, tip.y, tip.z - 0.035, tip.x, tip.y + 0.04, tip.z + 0.07)
    tt.push(HEAD_T, HEAD_T, HEAD_T)
    for (let v = 0; v < 3; v++) nrm.push(0, 1, 0)
    idx.push(base, base + 1, base + 2)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  geo.setAttribute(GRASS_T, new THREE.Float32BufferAttribute(tt, 1))
  geo.setIndex(idx)
  return geo
}

/** Mowed stripes on the blades (0/1); `setLawnStripes` keeps it in step with the lawn splat. */
export const grassStripes = uniform(0)

export function setGrassStripes(on: boolean): void {
  grassStripes.value = on ? 1 : 0
}

function grassMaterial(radius: THREE.UniformNode<'float', number>): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide })
  mat.name = 'grass-blades'
  const a = attribute<'vec4'>(GRASS_A, 'vec4')
  const b = attribute<'vec3'>(GRASS_B, 'vec3')
  const tRaw = attribute<'float'>(GRASS_T, 'float')
  // The head rides the stalk tip: wind and the colour ramp see it as t = 1.
  const t = min(tRaw, 1)
  const c = cos(b.x)
  const s = sin(b.x)
  const g = positionGeometry
  const rx = g.x.mul(c).add(g.z.mul(s))
  const rz = g.z.mul(c).sub(g.x.mul(s))
  // World-space macro wear (0–1): worn patches are shorter and yellower.
  const wear = mx_noise_float(a.xz.mul(0.09)).mul(0.5).add(0.5)
  const tall = a.w.mul(mix(1, 1.8, b.y)).mul(mix(0.75, 1.15, wear))
  // Shrink into the ground towards the edge of the field, where the lawn texture takes over.
  const fade = smoothstep(radius, radius.mul(0.6), length(cameraPosition.sub(a.xyz)))
  const h = g.y.mul(tall).mul(fade)
  const gust = sin(windTime.mul(1.7).add(a.x.mul(0.35)).add(a.z.mul(0.21))).add(
    sin(windTime.mul(3.1).add(a.x.mul(0.9)).sub(a.z.mul(0.7))).mul(0.45),
  )
  const push = t.mul(t).mul(tall).mul(fade).mul(gust.mul(0.16).add(0.2))
  // Far clumps are fewer and wider (b.z), so the field keeps its coverage on screen.
  const spread = a.w.mul(0.75).mul(b.z)
  mat.positionNode = a.xyz.add(vec3(rx.mul(spread).add(push.mul(0.9)), h.sub(push.mul(push).mul(0.8)), rz.mul(spread).add(push.mul(0.4))))
  const lawn = vec3(srgbByteToLinear(LAWN_ALBEDO.r), srgbByteToLinear(LAWN_ALBEDO.g), srgbByteToLinear(LAWN_ALBEDO.b))
  const dry = vec3(srgbByteToLinear(150), srgbByteToLinear(150), srgbByteToLinear(70))
  const vary = sin(a.x.mul(3.7).add(a.z.mul(5.1))).mul(0.5).add(0.5)
  const tip = mix(lawn.mul(1.3), dry, min(b.y.mul(0.5).add(vary.mul(0.05)).add(wear.mul(0.35)), 1))
  const blades = mix(lawn.mul(0.5), tip, t).mul(mix(0.88, 1.08, vary))
  const dandelion = vec3(srgbByteToLinear(232), srgbByteToLinear(194), srgbByteToLinear(58))
  const clover = vec3(srgbByteToLinear(239), srgbByteToLinear(231), srgbByteToLinear(216))
  const pick = fract(sin(a.x.mul(12.9898).add(a.z.mul(78.233))).mul(43758.5))
  const head = mix(dandelion, clover, step(0.5, pick))
  const stripeMul = mix(1, mix(0.94, 1.06, step(0, sin(a.x.mul(Math.PI / 0.9)))), grassStripes)
  const rgb = mix(blades, head, step(1.5, tRaw)).mul(stripeMul)
  mat.colorNode = vec4(rgb, 1)
  return mat
}

interface ClumpSlot {
  mesh: THREE.InstancedMesh
  a: THREE.InstancedBufferAttribute
  b: THREE.InstancedBufferAttribute
  capacity: number
}

/** Starting buffer sizes; a slot doubles when a rebuild needs more. */
const START_CAPACITY: Record<ClumpKind, number> = { short: 2048, tufted: 2048, seeded: 256 }

/**
 * Instanced blade clumps around the camera on lawn and meadow. Positions sit on a fixed
 * world grid with hashed jitter, so moving the camera adds and drops clumps at the edge but
 * never shuffles the ones in view. The field is rebuilt when the camera has moved a few
 * metres or the project changed; the shader handles the edge fade and wind.
 */
export class GrassField {
  /** One instanced mesh per clump kind, in CLUMP_KINDS order. */
  readonly meshes: THREE.InstancedMesh[]
  private slots: Record<ClumpKind, ClumpSlot>
  private material: THREE.MeshStandardNodeMaterial
  private radius = uniform(30)
  private mask: GrassMask | null = null
  private project: Project | null = null
  private tier: GrassTier | null = null
  private built = { x: Number.NaN, y: Number.NaN, z: Number.NaN }
  private eye = new THREE.Vector3()
  private stale = true

  constructor() {
    this.material = grassMaterial(this.radius)
    this.slots = {
      short: this.allocate('short', START_CAPACITY.short),
      tufted: this.allocate('tufted', START_CAPACITY.tufted),
      seeded: this.allocate('seeded', START_CAPACITY.seeded),
    }
    this.meshes = CLUMP_KINDS.map((kind) => this.slots[kind].mesh)
  }

  private allocate(kind: ClumpKind, capacity: number, existing?: THREE.InstancedMesh): ClumpSlot {
    const base = clumpGeometry(kind)
    const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
    const b = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
    a.setUsage(THREE.DynamicDrawUsage)
    b.setUsage(THREE.DynamicDrawUsage)
    base.setAttribute(GRASS_A, a)
    base.setAttribute(GRASS_B, b)
    const mesh = existing ?? new THREE.InstancedMesh(base, this.material, capacity)
    if (existing) {
      // Same mesh, bigger buffers: identity matrices, the clump is placed by the shader.
      existing.geometry.dispose()
      existing.geometry = base
      ;(existing as { instanceMatrix: THREE.InstancedBufferAttribute }).instanceMatrix = new THREE.InstancedBufferAttribute(
        new Float32Array(capacity * 16),
        16,
      )
    }
    const identity = new THREE.Matrix4()
    for (let i = 0; i < capacity; i++) identity.toArray(mesh.instanceMatrix.array, i * 16)
    mesh.instanceMatrix.needsUpdate = true
    mesh.name = 'grass-' + kind
    mesh.frustumCulled = false
    mesh.castShadow = false
    mesh.receiveShadow = true
    mesh.count = 0
    mesh.visible = false
    mesh.raycast = () => {}
    return { mesh, a, b, capacity }
  }

  /** New project or ground mode: re-rasterise where grass may grow. */
  sync(project: Project, mode: 'meadow' | 'asphalt', tier: GrassTier | null): void {
    const tierChanged = (tier?.radius ?? 0) !== (this.tier?.radius ?? 0) || (tier?.cell ?? 0) !== (this.tier?.cell ?? 0)
    if (project === this.project && !tierChanged) return
    this.project = project
    this.tier = tier
    this.mask = tier ? buildGrassMask(project, mode) : null
    this.stale = true
  }

  update(camera: THREE.Camera): void {
    const tier = this.tier
    if (!tier || !this.mask || !this.project) {
      for (const mesh of this.meshes) mesh.visible = false
      return
    }
    camera.getWorldPosition(this.eye)
    const moved = Math.hypot(this.eye.x - this.built.x, this.eye.z - this.built.z)
    if (!this.stale && moved < tier.cell * 8 && Math.abs(this.eye.y - this.built.y) < 2) return
    this.stale = false
    this.built = { x: this.eye.x, y: this.eye.y, z: this.eye.z }
    this.rebuild(tier, this.mask)
  }

  private rebuild(tier: GrassTier, mask: GrassMask): void {
    const terrain = this.project?.terrain
    const useHeights = !!terrain && terrain.enabled !== false && terrain.resolution >= 1
    const R = tier.radius
    const eye = this.eye
    const flatR2 = R * R - Math.min(R * R, eye.y * eye.y)
    const reach = Math.sqrt(Math.max(0, flatR2))
    const c0x = Math.floor((eye.x - reach) / tier.cell)
    const c1x = Math.floor((eye.x + reach) / tier.cell)
    const c0z = Math.floor((eye.z - reach) / tier.cell)
    const c1z = Math.floor((eye.z + reach) / tier.cell)
    const n: Record<ClumpKind, number> = { short: 0, tufted: 0, seeded: 0 }
    // Inside the house only what the windows frame needs grass; the field is halved.
    const inside = grassIndoorAt(mask, eye.x, eye.z) && eye.y < 8
    const near = R * (inside ? 0.14 : 0.28)
    const far = inside ? R * 0.5 : R
    this.radius.value = far
    for (let cz = c0z; cz <= c1z; cz++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const x = (cx + hash2(cx, cz, 11)) * tier.cell
        const z = (cz + hash2(cx, cz, 17)) * tier.cell
        const ix = Math.floor((x - mask.minX) / mask.cell)
        const iz = Math.floor((z - mask.minZ) / mask.cell)
        if (ix < 0 || iz < 0 || ix >= mask.cols || iz >= mask.rows) continue
        const cover = (mask.cover[iz * mask.cols + ix] ?? 0) / 255
        if (cover <= 0) continue
        const ground = useHeights && terrain ? sampleHeight(terrain, x, z) : (mask.height[iz * mask.cols + ix] ?? 0)
        const d = Math.hypot(x - eye.x, ground - eye.y, z - eye.z)
        if (d > far) continue
        // Full density close in, then falling a little slower than distance squared (which
        // would keep blades per screen area even); the survivors grow wider to keep the cover.
        const density = d < near ? 1 : (near / d) ** 1.4
        if (hash2(cx, cz, 23) > cover * density) continue
        const meadow = (mask.meadow[iz * mask.cols + ix] ?? 0) / 255
        const kind = clumpKindFor(hash2(cx, cz, 37), meadow)
        const i = n[kind]
        if (i >= this.slots[kind].capacity) this.grow(kind, i * 2)
        const slot = this.slots[kind]
        const scale = 0.17 + hash2(cx, cz, 29) * 0.1
        slot.a.setXYZW(i, x, ground - 0.01, z, scale)
        slot.b.setXYZ(i, hash2(cx, cz, 31) * Math.PI * 2, meadow, Math.min(3, 1 / Math.sqrt(density)))
        n[kind] = i + 1
      }
    }
    for (const kind of CLUMP_KINDS) {
      const slot = this.slots[kind]
      slot.mesh.count = n[kind]
      slot.mesh.visible = n[kind] > 0
      slot.a.needsUpdate = true
      slot.b.needsUpdate = true
    }
  }

  private grow(kind: ClumpKind, capacity: number): void {
    const old = this.slots[kind]
    const next = this.allocate(kind, capacity, old.mesh)
    ;(next.a.array as Float32Array).set(old.a.array as Float32Array)
    ;(next.b.array as Float32Array).set(old.b.array as Float32Array)
    this.slots[kind] = next
  }

  /** Clumps and triangles drawn now, summed over the kinds, for perf reports. */
  stats(): { clumps: number; triangles: number } {
    let clumps = 0
    let triangles = 0
    for (const mesh of this.meshes) {
      if (!mesh.visible) continue
      const index = mesh.geometry.getIndex()
      clumps += mesh.count
      triangles += mesh.count * ((index ? index.count : 0) / 3)
    }
    return { clumps, triangles }
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
    this.material.dispose()
  }
}
