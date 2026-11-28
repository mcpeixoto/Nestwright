import * as THREE from 'three'
import type { CatalogEntry } from '../types'
import { cylinder, ellipsoid, emissiveBox, fourLegs, group, lathe, matOf, occupy, roundedBox, torusRing } from '../parts'
import { registerEntries } from '../registry'

const ref = (id: string) => ({ id })

type P3 = readonly [number, number, number]
const UP = new THREE.Vector3(0, 1, 0)

/** Round bar from a to b. */
function strut(parent: THREE.Object3D, material: THREE.Material, slot: string, radius: number, a: P3, b: P3): THREE.Mesh {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const length = Math.max(dir.length(), 0.004)
  const mesh = cylinder(parent, material, slot, radius, length, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 'y', 8)
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize())
  return mesh
}

/** Flat board from a to b; `thick` across x, `wide` across the remaining axis. */
function board(parent: THREE.Object3D, material: THREE.Material, slot: string, thick: number, wide: number, a: P3, b: P3): THREE.Mesh {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const length = Math.max(dir.length(), 0.004)
  const mesh = roundedBox(parent, material, slot, thick, length, wide, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0.004)
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize())
  return mesh
}

const entries: CatalogEntry[] = [
  {
    id: 'garden-sofa',
    name: 'Garden sofa',
    category: 'outdoor',
    tags: ['seat'],
    defaultSize: { w: 1.8, d: 0.8, h: 0.75 },
    price: 640,
    materialSlots: { frame: ref('metal-black'), cushion: ref('fabric-linen') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const frame = matOf(ctx, 'frame')
      roundedBox(g, frame, 'frame', w, h * 0.08, d, 0, h * 0.2, 0, 0.006)
      roundedBox(g, frame, 'frame', 0.04, h, 0.04, -w / 2 + 0.02, h / 2, -d / 2 + 0.02, 0)
      roundedBox(g, frame, 'frame', 0.04, h, 0.04, w / 2 - 0.02, h / 2, -d / 2 + 0.02, 0)
      roundedBox(g, frame, 'frame', w, h * 0.5, 0.04, 0, h * 0.6, -d / 2 + 0.02, 0)
      roundedBox(g, matOf(ctx, 'cushion'), 'cushion', w * 0.9, h * 0.16, d * 0.7, 0, h * 0.32, d * 0.05, 0.02)
      return g
    },
  },
  {
    id: 'lounger',
    name: 'Lounger',
    category: 'outdoor',
    tags: ['seat'],
    defaultSize: { w: 0.7, d: 1.9, h: 0.85 },
    price: 320,
    materialSlots: { frame: ref('metal-black'), fabric: ref('fabric-linen') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      fourLegs(g, matOf(ctx, 'frame'), 'frame', w, d, h * 0.28, 0.02)
      roundedBox(g, matOf(ctx, 'fabric'), 'fabric', w * 0.9, h * 0.1, d * 0.72, 0, h * 0.34, d * 0.08, 0.012)
      roundedBox(g, matOf(ctx, 'fabric'), 'fabric', w * 0.9, h * 0.55, d * 0.12, 0, h * 0.62, -d / 2 + d * 0.1, 0.012)
      return g
    },
  },
  {
    id: 'parasol',
    name: 'Parasol',
    category: 'outdoor',
    tags: ['shade'],
    defaultSize: { w: 2.2, d: 2.2, h: 2.4 },
    price: 180,
    materialSlots: { fabric: ref('paint-ochre'), pole: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      cylinder(g, matOf(ctx, 'pole'), 'pole', 0.03, h * 0.85, 0, h * 0.42, 0, 'y', 8)
      const canopy = cylinder(g, matOf(ctx, 'fabric'), 'fabric', 0.5, h * 0.08, 0, h * 0.9, 0, 'y', 20)
      canopy.scale.set(w, 1, d)
      const base = cylinder(g, matOf(ctx, 'pole'), 'pole', 0.5, h * 0.06, 0, h * 0.03, 0, 'y', 12)
      base.scale.set(w * 0.2, 1, d * 0.2)
      return g
    },
  },
  {
    id: 'outdoor-dining-set',
    name: 'Outdoor dining set',
    category: 'outdoor',
    tags: ['table', 'seat'],
    defaultSize: { w: 1.8, d: 1.1, h: 0.75 },
    price: 780,
    materialSlots: { top: ref('wood-cladding'), frame: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const topT = 0.04
      fourLegs(g, matOf(ctx, 'frame'), 'frame', w * 0.7, d * 0.55, h - topT, 0.025)
      roundedBox(g, matOf(ctx, 'top'), 'top', w, topT, d, 0, h - topT / 2, 0, 0.006)
      roundedBox(g, matOf(ctx, 'frame'), 'frame', w * 0.9, 0.04, 0.04, 0, h * 0.45, -d / 2 + 0.04, 0)
      roundedBox(g, matOf(ctx, 'frame'), 'frame', w * 0.9, 0.04, 0.04, 0, h * 0.45, d / 2 - 0.04, 0)
      return g
    },
  },
  {
    id: 'bbq',
    name: 'Barbecue',
    category: 'outdoor',
    tags: ['cook'],
    defaultSize: { w: 1.2, d: 0.6, h: 1.15 },
    price: 420,
    materialSlots: { body: ref('metal-black'), metal: ref('chrome') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const body = matOf(ctx, 'body')
      roundedBox(g, body, 'body', w, h * 0.55, d, 0, h * 0.4, 0, 0.01)
      roundedBox(g, matOf(ctx, 'metal'), 'metal', w * 0.85, h * 0.08, d * 0.7, 0, h * 0.72, 0, 0.004)
      roundedBox(g, body, 'body', w * 0.5, h * 0.22, d * 0.25, -w * 0.15, h * 0.86, -d * 0.1, 0.006)
      cylinder(g, body, 'body', 0.04, h * 0.2, -w / 2 + 0.06, h * 0.1, d / 2 - 0.08, 'y', 8)
      cylinder(g, body, 'body', 0.04, h * 0.2, w / 2 - 0.06, h * 0.1, -d / 2 + 0.08, 'y', 8)
      return g
    },
  },
  {
    id: 'hot-tub',
    name: 'Hot tub',
    category: 'outdoor',
    tags: ['water'],
    defaultSize: { w: 1.9, d: 1.9, h: 0.85 },
    price: 3200,
    materialSlots: { shell: ref('wood-cladding'), water: ref('paint-navy') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const shell = cylinder(g, matOf(ctx, 'shell'), 'shell', 0.5, h, 0, h / 2, 0, 'y', 24)
      shell.scale.set(w, 1, d)
      const water = cylinder(g, matOf(ctx, 'water'), 'water', 0.42, h * 0.12, 0, h * 0.82, 0, 'y', 20)
      water.scale.set(w, 1, d)
      return g
    },
  },
  {
    id: 'firepit',
    name: 'Fire pit',
    category: 'outdoor',
    tags: ['light'],
    defaultSize: { w: 0.8, d: 0.8, h: 0.4 },
    price: 240,
    materialSlots: { body: ref('metal-black'), fire: ref('paint-terracotta') },
    light: { color: '#ff8a3d', intensity: 16, lumens: 600, kelvin: 1800, distance: 5, offsetY: 0.25 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const bowl = cylinder(g, matOf(ctx, 'body'), 'body', 0.5, h * 0.55, 0, h * 0.28, 0, 'y', 20)
      bowl.scale.set(w, 1, d)
      emissiveBox(g, '#ff7a2a', 'fire', w * 0.45, h * 0.28, d * 0.45, 0, h * 0.55, 0)
      return g
    },
  },
  {
    id: 'bench-garden',
    name: 'Garden bench',
    category: 'outdoor',
    tags: ['seat'],
    defaultSize: { w: 1.4, d: 0.55, h: 0.85 },
    price: 280,
    materialSlots: { wood: ref('wood-cladding'), metal: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      fourLegs(g, matOf(ctx, 'metal'), 'metal', w, d, h * 0.45, 0.025)
      roundedBox(g, matOf(ctx, 'wood'), 'wood', w, h * 0.08, d, 0, h * 0.5, 0, 0.006)
      roundedBox(g, matOf(ctx, 'wood'), 'wood', w, h * 0.42, 0.04, 0, h * 0.75, -d / 2 + 0.03, 0.004)
      return g
    },
  },
  {
    id: 'swing',
    name: 'Garden swing',
    category: 'outdoor',
    tags: ['seat'],
    defaultSize: { w: 1.5, d: 1.2, h: 1.9 },
    price: 540,
    materialSlots: { frame: ref('metal-black'), fabric: ref('fabric-linen') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const frame = matOf(ctx, 'frame')
      roundedBox(g, frame, 'frame', 0.05, h, 0.05, -w / 2 + 0.04, h / 2, -d / 2 + 0.04, 0)
      roundedBox(g, frame, 'frame', 0.05, h, 0.05, w / 2 - 0.04, h / 2, -d / 2 + 0.04, 0)
      roundedBox(g, frame, 'frame', 0.05, h, 0.05, -w / 2 + 0.04, h / 2, d / 2 - 0.04, 0)
      roundedBox(g, frame, 'frame', 0.05, h, 0.05, w / 2 - 0.04, h / 2, d / 2 - 0.04, 0)
      roundedBox(g, frame, 'frame', w, 0.05, 0.05, 0, h - 0.04, -d / 2 + 0.04, 0)
      roundedBox(g, frame, 'frame', w, 0.05, 0.05, 0, h - 0.04, d / 2 - 0.04, 0)
      roundedBox(g, matOf(ctx, 'fabric'), 'fabric', w * 0.7, h * 0.08, d * 0.4, 0, h * 0.4, 0, 0.012)
      roundedBox(g, matOf(ctx, 'fabric'), 'fabric', w * 0.7, h * 0.28, 0.04, 0, h * 0.55, -d * 0.12, 0.008)
      return g
    },
  },
  {
    id: 'trampoline',
    name: 'Trampoline',
    category: 'outdoor',
    tags: ['play'],
    defaultSize: { w: 2.4, d: 2.4, h: 0.85 },
    price: 260,
    materialSlots: { frame: ref('metal-black'), mat: ref('paint-charcoal') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const mat = cylinder(g, matOf(ctx, 'mat'), 'mat', 0.5, 0.04, 0, h - 0.02, 0, 'y', 24)
      mat.scale.set(w, 1, d)
      const tube = 0.02
      const radius = Math.min(w, d) / 2 - tube
      torusRing(g, matOf(ctx, 'frame'), 'frame', radius, tube, 0, h - tube, 0)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const legH = Math.max(0.05, h - tube * 2)
        cylinder(g, matOf(ctx, 'frame'), 'frame', 0.02, legH, Math.cos(a) * (w / 2 - 0.08), legH / 2, Math.sin(a) * (d / 2 - 0.08), 'y', 6)
      }
      return g
    },
  },
  {
    id: 'bicycle',
    name: 'Bicycle',
    category: 'outdoor',
    tags: ['cycle'],
    defaultSize: { w: 0.5, d: 1.7, h: 1.05 },
    price: 420,
    materialSlots: { frame: ref('paint-navy'), metal: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const frame = matOf(ctx, 'frame')
      const metal = matOf(ctx, 'metal')
      const tube = Math.min(0.015, w * 0.04)
      const r = Math.min(h * 0.32, d * 0.22, 0.34)
      for (const z of [-d / 2 + r, d / 2 - r]) {
        const wheel = torusRing(g, metal, 'metal', Math.max(0.04, r - tube), tube, 0, r, z, false)
        wheel.rotation.y = Math.PI / 2
      }
      cylinder(g, frame, 'frame', 0.015, Math.max(0.05, d - r * 2), 0, r + 0.05, 0, 'z', 6)
      roundedBox(g, frame, 'frame', w, 0.03, 0.03, 0, h - 0.015, -d * 0.15, 0)
      roundedBox(g, metal, 'metal', w * 0.35, 0.04, d * 0.12, 0, r * 0.9, d * 0.05, 0.004)
      return g
    },
  },
  {
    id: 'car',
    name: 'Hatchback',
    category: 'outdoor',
    tags: ['vehicle'],
    defaultSize: { w: 1.75, d: 4.1, h: 1.5 },
    price: 18000,
    materialSlots: { body: ref('paint-navy'), glass: ref('glass'), metal: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const body = matOf(ctx, 'body')
      const wheelR = Math.min(0.32, h * 0.22, w * 0.16)
      roundedBox(g, body, 'body', w * 0.92, h * 0.38, d * 0.96, 0, wheelR + h * 0.12, 0, 0.08)
      roundedBox(g, body, 'body', w * 0.82, h * 0.32, d * 0.48, 0, wheelR + h * 0.42, -d * 0.06, 0.06)
      roundedBox(g, matOf(ctx, 'glass'), 'glass', w * 0.7, h * 0.16, d * 0.28, 0, wheelR + h * 0.48, d * 0.02, 0.02)
      for (const x of [-w / 2 + wheelR, w / 2 - wheelR]) {
        for (const z of [-d * 0.3, d * 0.3]) {
          torusRing(g, matOf(ctx, 'metal'), 'metal', wheelR * 0.72, wheelR * 0.22, x, wheelR, z, false)
        }
      }
      return g
    },
  },
  {
    id: 'dog-house',
    name: 'Dog house',
    category: 'outdoor',
    tags: ['pet'],
    defaultSize: { w: 0.8, d: 1.0, h: 0.85 },
    price: 150,
    materialSlots: { wood: ref('wood-cladding') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const wood = matOf(ctx, 'wood')
      roundedBox(g, wood, 'wood', w, h * 0.62, d, 0, h * 0.31, 0, 0.008)
      roundedBox(g, wood, 'wood', w * 1, h * 0.08, d * 0.7, 0, h * 0.7, -d * 0.05, 0.004)
      roundedBox(g, wood, 'wood', w, h * 0.28, 0.04, 0, h * 0.82, -d / 2 + 0.04, 0.004)
      return g
    },
  },
  {
    id: 'cat-tree',
    name: 'Cat tree',
    category: 'outdoor',
    tags: ['pet'],
    defaultSize: { w: 0.6, d: 0.5, h: 1.3 },
    price: 120,
    materialSlots: { post: ref('carpet-grey'), plush: ref('plaster-warm') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'post'), 'post', w, 0.06, d, 0, 0.03, 0, 0.004)
      cylinder(g, matOf(ctx, 'post'), 'post', 0.05, h * 0.75, -w * 0.1, h * 0.4, 0, 'y', 8)
      roundedBox(g, matOf(ctx, 'plush'), 'plush', w * 0.55, 0.06, d * 0.7, w * 0.1, h * 0.55, 0, 0.008)
      ellipsoid(g, matOf(ctx, 'plush'), 'plush', w * 0.45, h * 0.22, d * 0.45, 0, h * 0.85, 0)
      return g
    },
  },
  {
    id: 'garden-chair',
    name: 'Garden chair',
    category: 'outdoor',
    tags: ['seat'],
    defaultSize: { w: 0.55, d: 0.58, h: 0.85 },
    price: 45,
    materialSlots: { frame: ref('metal-black'), seat: ref('fabric-linen') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const frame = matOf(ctx, 'frame')
      const seat = matOf(ctx, 'seat')
      const seatY = h * 0.5
      const armY = h * 0.68
      const r = Math.min(0.014, w * 0.03, d * 0.03)
      const lx = w / 2 - 0.05
      for (const x of [-lx, lx]) {
        // Front leg to the seat, back post the full height, arm on top.
        cylinder(g, frame, 'frame', r, seatY, x, seatY / 2, d / 2 - 0.05, 'y', 8)
        cylinder(g, frame, 'frame', r, h - 0.03, x, (h - 0.03) / 2, -d / 2 + 0.03, 'y', 8)
        cylinder(g, frame, 'frame', r, armY - seatY, x, (armY + seatY) / 2, d / 2 - 0.08, 'y', 8)
        roundedBox(g, frame, 'frame', 0.045, 0.022, d * 0.92, Math.sign(x) * (w / 2 - 0.0225), armY, 0.02 * d, 0.006)
      }
      roundedBox(g, frame, 'frame', w - 0.08, 0.025, d - 0.06, 0, seatY - 0.0125, 0, 0.004)
      roundedBox(g, seat, 'seat', w - 0.13, 0.06, d * 0.78, 0, seatY + 0.03, 0.03 * d, 0.025)
      const back = roundedBox(g, seat, 'seat', w - 0.13, (h - seatY) * 0.62, 0.04, 0, seatY + (h - seatY) * 0.5, -d / 2 + 0.06, 0.018)
      back.rotation.x = -0.1
      roundedBox(g, frame, 'frame', w - 0.08, 0.03, 0.03, 0, h - 0.015, -d / 2 + 0.03, 0.006)
      occupy(g, ctx.size)
      return g
    },
  },
  {
    id: 'picnic-table',
    name: 'Picnic table',
    category: 'outdoor',
    tags: ['table'],
    defaultSize: { w: 1.8, d: 1.5, h: 0.75 },
    price: 260,
    materialSlots: { wood: ref('decking') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const wood = matOf(ctx, 'wood')
      const plank = 0.035
      const topD = d * 0.48
      const planks = 5
      for (let i = 0; i < planks; i++) {
        const z = -topD / 2 + ((i + 0.5) / planks) * topD
        roundedBox(g, wood, 'wood', w, plank, topD / planks - 0.008, 0, h - plank / 2, z, 0.006)
      }
      const benchY = h * 0.6
      const benchD = d * 0.17
      for (const s of [-1, 1]) {
        const z = s * (d / 2 - benchD / 2)
        roundedBox(g, wood, 'wood', w * 0.96, plank, benchD / 2 - 0.005, 0, benchY, z - benchD / 4, 0.006)
        roundedBox(g, wood, 'wood', w * 0.96, plank, benchD / 2 - 0.005, 0, benchY, z + benchD / 4, 0.006)
      }
      const lx = w / 2 - Math.min(0.22, w * 0.14)
      for (const x of [-lx, lx]) {
        // A-frame: two splayed legs, a bearer under the top and one under both benches.
        for (const s of [-1, 1]) {
          board(g, wood, 'wood', 0.045, 0.09, [x, 0.03, s * (d / 2 - benchD - 0.02)], [x, h - plank - 0.03, s * topD * 0.18])
        }
        roundedBox(g, wood, 'wood', 0.05, 0.06, topD * 0.96, x, h - plank - 0.03, 0, 0.004)
        roundedBox(g, wood, 'wood', 0.05, 0.06, d, x, benchY - plank / 2 - 0.03, 0, 0.004)
      }
      occupy(g, ctx.size)
      return g
    },
  },
  {
    id: 'planter',
    name: 'Planter',
    category: 'outdoor',
    tags: ['plant'],
    defaultSize: { w: 0.5, d: 0.5, h: 0.45 },
    price: 60,
    materialSlots: { pot: ref('terracotta-floor-tile'), soil: ref('bark-mulch'), leaf: ref('grass') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const potH = h * 0.55
      const profile = [
        [0.36, 0],
        [0.38, 0.04],
        [0.46, 0.86],
        [0.5, 0.88],
        [0.5, 1],
        [0.45, 1],
        [0.44, 0.9],
      ] as const
      lathe(g, matOf(ctx, 'pot'), 'pot', profile, w, potH, d, 0, 0, 0)
      const soil = cylinder(g, matOf(ctx, 'soil'), 'soil', 0.5, 0.02, 0, potH * 0.93, 0, 'y', 18)
      soil.scale.set(w * 0.86, 1, d * 0.86)
      const leaf = matOf(ctx, 'leaf')
      const foliage = h - potH + 0.04
      ellipsoid(g, leaf, 'leaf', w * 0.7, foliage, d * 0.7, 0, h - foliage / 2, 0)
      for (const [x, z] of [[0.2, 0.12], [-0.18, 0.16], [0.12, -0.2], [-0.16, -0.14]] as const) {
        ellipsoid(g, leaf, 'leaf', w * 0.42, foliage * 0.7, d * 0.42, x * w, potH + foliage * 0.3, z * d)
      }
      occupy(g, ctx.size)
      return g
    },
  },
  {
    id: 'hose-reel',
    name: 'Hose reel',
    category: 'outdoor',
    tags: ['tool'],
    defaultSize: { w: 0.45, d: 0.3, h: 0.5 },
    price: 40,
    materialSlots: { body: ref('metal-black'), hose: ref('paint-sage') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const body = matOf(ctx, 'body')
      const hose = matOf(ctx, 'hose')
      const sx = w / 2 - 0.02
      for (const x of [-sx, sx]) {
        roundedBox(g, body, 'body', 0.035, 0.03, d, x, 0.015, 0, 0.006)
        board(g, body, 'body', 0.025, 0.035, [x, 0.03, -d * 0.32], [x, h - 0.02, 0])
        board(g, body, 'body', 0.025, 0.035, [x, 0.03, d * 0.32], [x, h - 0.02, 0])
      }
      cylinder(g, body, 'body', 0.016, w, 0, h - 0.016, 0, 'x', 10)
      const cy = h * 0.42
      const r = Math.min(d / 2 - 0.01, h * 0.34)
      for (const x of [-(sx - 0.04), sx - 0.04]) cylinder(g, body, 'body', r, 0.012, x, cy, 0, 'x', 20)
      const drumW = (sx - 0.05) * 2
      cylinder(g, hose, 'hose', r * 0.72, drumW, 0, cy, 0, 'x', 18)
      const coils = 5
      for (let i = 0; i < coils; i++) {
        const ring = torusRing(g, hose, 'hose', r * 0.7, Math.min(r * 0.1, drumW / coils / 2), -drumW / 2 + ((i + 0.5) / coils) * drumW, cy, 0, false)
        ring.rotation.y = Math.PI / 2
      }
      strut(g, hose, 'hose', 0.012, [w * 0.15, cy - r * 0.75, d * 0.05], [w * 0.22, 0.015, d / 2 - 0.015])
      occupy(g, ctx.size)
      return g
    },
  },
  {
    id: 'wheelie-bin',
    name: 'Wheelie bin',
    category: 'outdoor',
    tags: ['bin'],
    defaultSize: { w: 0.58, d: 0.72, h: 1.07 },
    price: 35,
    materialSlots: { body: ref('paint-charcoal'), lid: ref('paint-charcoal') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const body = matOf(ctx, 'body')
      const lid = matOf(ctx, 'lid')
      const wheelR = Math.min(0.1, h * 0.1, d * 0.15)
      // Narrower at the foot, as the real ones nest.
      roundedBox(g, body, 'body', w * 0.84, h * 0.4, d * 0.74, 0, 0.03 + h * 0.2, d * 0.07, 0.025)
      roundedBox(g, body, 'body', w * 0.92, h - 0.07 - h * 0.4, d * 0.82, 0, 0.03 + h * 0.4 + (h - 0.07 - h * 0.4) / 2, d * 0.07, 0.025)
      roundedBox(g, body, 'body', w * 0.96, 0.03, d * 0.86, 0, h - 0.055, d * 0.07, 0.01)
      roundedBox(g, lid, 'lid', w, 0.035, d * 0.96, 0, h - 0.0175, d * 0.02, 0.012)
      roundedBox(g, lid, 'lid', w * 0.98, 0.06, 0.02, 0, h - 0.04, d / 2 - 0.01, 0.006)
      cylinder(g, body, 'body', 0.016, w * 0.8, 0, h - 0.1, -d / 2 + 0.016, 'x', 10)
      cylinder(g, body, 'body', 0.012, w * 0.86, 0, wheelR, -d / 2 + wheelR, 'x', 8)
      for (const x of [-(w / 2 - 0.045), w / 2 - 0.045]) {
        cylinder(g, body, 'body', wheelR, 0.05, x, wheelR, -d / 2 + wheelR, 'x', 16)
      }
      occupy(g, ctx.size)
      return g
    },
  },
  {
    id: 'washing-line',
    name: 'Washing line',
    category: 'outdoor',
    tags: ['laundry'],
    defaultSize: { w: 2.2, d: 2.2, h: 1.9 },
    price: 55,
    materialSlots: { pole: ref('aluminium-brushed'), line: ref('plaster-white') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const pole = matOf(ctx, 'pole')
      const line = matOf(ctx, 'line')
      const armY = h - 0.05
      cylinder(g, pole, 'pole', 0.05, 0.08, 0, 0.04, 0, 'y', 12)
      cylinder(g, pole, 'pole', 0.022, h, 0, h / 2, 0, 'y', 10)
      cylinder(g, pole, 'pole', 0.012, w, 0, armY, 0, 'x', 8)
      cylinder(g, pole, 'pole', 0.012, d, 0, armY, 0, 'z', 8)
      const hub = h * 0.7
      strut(g, pole, 'pole', 0.01, [0, hub, 0], [w * 0.3, armY, 0])
      strut(g, pole, 'pole', 0.01, [0, hub, 0], [-w * 0.3, armY, 0])
      strut(g, pole, 'pole', 0.01, [0, hub, 0], [0, armY, d * 0.3])
      strut(g, pole, 'pole', 0.01, [0, hub, 0], [0, armY, -d * 0.3])
      const rings = 4
      const t = 0.006
      for (let k = 1; k <= rings; k++) {
        const sw = (w - t) * (k / rings)
        const sd = (d - t) * (k / rings)
        roundedBox(g, line, 'line', sw, t, t, 0, armY, sd / 2, 0)
        roundedBox(g, line, 'line', sw, t, t, 0, armY, -sd / 2, 0)
        roundedBox(g, line, 'line', t, t, sd, sw / 2, armY, 0, 0)
        roundedBox(g, line, 'line', t, t, sd, -sw / 2, armY, 0, 0)
      }
      occupy(g, ctx.size)
      return g
    },
  },
  {
    id: 'watering-can',
    name: 'Watering can',
    category: 'outdoor',
    tags: ['tool'],
    defaultSize: { w: 0.35, d: 0.18, h: 0.3 },
    price: 14,
    materialSlots: { body: ref('metal-brass') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const body = matOf(ctx, 'body')
      const bw = w * 0.55
      const bh = h * 0.62
      const bx = -w / 2 + bw / 2
      const tank = cylinder(g, body, 'body', 0.5, bh, bx, bh / 2, 0, 'y', 20)
      tank.scale.set(bw, 1, d)
      const R = Math.min(h * 0.17, bw * 0.4)
      const tube = Math.min(0.012, d * 0.08)
      torusRing(g, body, 'body', R, tube, bx, h - R - tube, 0, false)
      const tipX = w / 2 - 0.02
      const tipY = h * 0.8
      strut(g, body, 'body', Math.min(0.011, d * 0.07), [bx + bw * 0.35, bh * 0.25, 0], [tipX, tipY, 0])
      cylinder(g, body, 'body', Math.min(0.026, d * 0.16), 0.035, w / 2 - 0.0175, tipY, 0, 'x', 14)
      occupy(g, ctx.size)
      return g
    },
  },
  {
    id: 'wheelbarrow',
    name: 'Wheelbarrow',
    category: 'outdoor',
    tags: ['tool'],
    defaultSize: { w: 1.4, d: 0.6, h: 0.6 },
    price: 90,
    materialSlots: { tray: ref('metal-black'), frame: ref('steel-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const tray = matOf(ctx, 'tray')
      const frame = matOf(ctx, 'frame')
      // Long axis is x: wheel at +x, handles at -x.
      roundedBox(g, tray, 'tray', w * 0.38, h * 0.2, d * 0.7, w * 0.04, h * 0.66, 0, 0.03)
      roundedBox(g, tray, 'tray', w * 0.56, h * 0.24, d, w * 0.02, h * 0.88, 0, 0.03)
      roundedBox(g, frame, 'frame', w * 0.58, 0.02, d * 0.98, w * 0.02, h - 0.01, 0, 0.008)
      const R = Math.min(h * 0.2, d * 0.35)
      const tyre = R * 0.3
      const wx = w / 2 - R - tyre
      const wy = R + tyre
      torusRing(g, frame, 'frame', R, tyre, wx, wy, 0, false)
      cylinder(g, frame, 'frame', R * 0.35, 0.07, wx, wy, 0, 'z', 12)
      const zr = d * 0.3
      const gripY = h * 0.55
      for (const s of [-1, 1]) {
        strut(g, frame, 'frame', 0.016, [-w / 2 + 0.12, gripY, s * zr], [wx, wy, s * 0.045])
        cylinder(g, frame, 'frame', 0.02, 0.14, -w / 2 + 0.07, gripY, s * zr, 'x', 10)
        strut(g, frame, 'frame', 0.014, [-w * 0.12, 0.015, s * zr * 0.9], [-w * 0.12, h * 0.52, s * zr * 0.9])
        roundedBox(g, frame, 'frame', 0.06, 0.02, 0.04, -w * 0.12, 0.01, s * zr * 0.9, 0.004)
      }
      occupy(g, ctx.size)
      return g
    },
  },
]

registerEntries(entries)
