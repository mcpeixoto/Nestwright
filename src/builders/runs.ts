import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildCabinet, type CabinetOptions } from '../catalog/families'
import { cylinder, group, roundedBox } from '../catalog/parts'
import type { BuildContext } from '../catalog/types'
import { getMaterial } from '../materials/materialCache'
import { layoutRun, runHeight, runLength, RUN_DEPTH, RUN_HEIGHT } from '../model/builtins'
import { add, scale } from '../model/geometry'
import type { BuiltinRun, Level, RunModule, Wall } from '../model/types'
import { sampleFrame, wallFrame, wallLength } from '../model/walls'
import { metricUVs } from './uv'
import { buildWardrobe } from './wardrobe'

const WORKTOP_T = 0.04
/** Vanity worktop: thinner stone, its top at RUN_HEIGHT.vanity. */
const VANITY_TOP_T = 0.03
/** Worktop reach past the fronts, and past each open end of a span. */
const OVERHANG = 0.02
const END_OVERHANG = 0.01
const PLINTH_RECESS = 0.05
const TALL_H = 2.1

const TALL = new Set<RunModule['type']>(['oven-tower', 'fridge-tall'])

interface RunMaterials {
  body: THREE.MeshStandardMaterial
  front: THREE.MeshStandardMaterial
  handle: THREE.MeshStandardMaterial
  worktop: THREE.MeshStandardMaterial
  plinth: THREE.MeshStandardMaterial
  steel: THREE.MeshStandardMaterial
  black: THREE.MeshStandardMaterial
  chrome: THREE.MeshStandardMaterial
  ceramic: THREE.MeshStandardMaterial
}

function cabinetOptions(module: RunModule, run: BuiltinRun): CabinetOptions {
  const pair = module.width > 0.6 + 1e-6 ? 2 : 1
  const base = { handle: run.handle, plinth: 0 } as const
  switch (module.type) {
    case 'base-drawers':
      return { ...base, doors: 0, drawers: 3 }
    case 'hob':
      return { ...base, doors: 0, drawers: 2 }
    case 'dishwasher':
      return { ...base, doors: 1, drawers: 0 }
    case 'oven-tower':
      return { ...base, doors: 1, drawers: 1 }
    case 'vanity-drawers':
      return { ...base, doors: 0, drawers: 2 }
    default:
      return { ...base, doors: pair, drawers: 0 }
  }
}

/** One carcass (body + fronts + handles) standing on the plinth, local origin at the floor. */
function carcass(parent: THREE.Group, mats: RunMaterials, opts: CabinetOptions, w: number, d: number, h: number, plinth: number, x = 0, z = 0): THREE.Group {
  const ctx: BuildContext = {
    size: { w, d, h: Math.max(h - plinth, 0.1) },
    materials: { body: mats.body, front: mats.front, handle: mats.handle },
    params: {},
  }
  const g = buildCabinet(ctx, opts)
  g.position.set(x, plinth, z)
  parent.add(g)
  return g
}

function buildModule(module: RunModule, run: BuiltinRun, mats: RunMaterials, depth: number, baseH: number, legSide: 1 | -1): THREE.Group {
  const g = group()
  const w = module.width
  const plinth = run.plinth
  const opts = cabinetOptions(module, run)
  if (module.type === 'corner') {
    // L of two carcasses: one along the run, one reaching out from its far end.
    const reach = w - depth
    carcass(g, mats, opts, w, depth, baseH, plinth, 0, -reach / 2)
    carcass(g, mats, { ...opts, doors: 1 }, depth, reach, baseH, plinth, (legSide * (w - depth)) / 2, depth / 2)
    if (run.kind === 'kitchen') {
      // Leg worktop from the main worktop's front edge to the leg's front.
      const z0 = depth + OVERHANG - w / 2
      const z1 = w / 2
      roundedBox(g, mats.worktop, 'worktop', depth + OVERHANG, WORKTOP_T, z1 - z0, (legSide * (w - depth)) / 2, baseH + WORKTOP_T / 2, (z0 + z1) / 2, 0.004)
    }
    return g
  }
  const tall = TALL.has(module.type)
  carcass(g, mats, opts, w, depth, tall ? TALL_H : baseH, plinth)
  if (module.type === 'basin-60' || module.type === 'basin-90') {
    // Basin recessed into the worktop, its rim flush with the top; a tap behind it.
    const top = baseH + VANITY_TOP_T
    const basin = cylinder(g, mats.ceramic, 'basin', 0.5, 1, 0, top - 0.06 + 0.001, 0.02, 'y', 24)
    basin.scale.set(0.45, 0.12, 0.35)
    const back = -depth / 2 + 0.06
    cylinder(g, mats.chrome, 'tap', 0.015, 0.16, 0, top + 0.08, back, 'y', 12)
    cylinder(g, mats.chrome, 'tap', 0.01, 0.1, 0, top + 0.15, back + 0.05, 'z', 10)
    return g
  }
  const top = baseH + WORKTOP_T
  if (module.type === 'sink') {
    // Inset steel basin, flush with the worktop.
    roundedBox(g, mats.steel, 'basin', w * 0.7, 0.004, depth * 0.55, 0, top + 0.001, 0.02, 0.002)
  } else if (module.type === 'hob') {
    roundedBox(g, mats.black, 'hob', Math.min(w * 0.9, 0.58), 0.004, depth * 0.85, 0, top + 0.001, 0.01, 0.002)
  } else if (module.type === 'oven-tower') {
    roundedBox(g, mats.black, 'oven', w * 0.8, 0.45, 0.006, 0, 0.9 + 0.25, depth / 2 + 0.002, 0.003)
  } else if (module.type === 'dishwasher') {
    roundedBox(g, mats.steel, 'panel', w * 0.9, 0.06, 0.006, 0, baseH - 0.06, depth / 2 + 0.002, 0.002)
  }
  return g
}

/** Merge every mesh under `root` by material so a run draws in a handful of calls. */
function mergeByMaterial(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true)
  const inverse = root.matrixWorld.clone().invert()
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>()
  root.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh || Array.isArray(mesh.material)) return
    let geo = mesh.geometry.clone()
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld))
    if (geo.index) {
      const flat = geo.toNonIndexed()
      geo.dispose()
      geo = flat
    }
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name)
    }
    if (!geo.attributes.uv) metricUVs(geo)
    const list = buckets.get(mesh.material) ?? []
    list.push(geo)
    buckets.set(mesh.material, list)
  })
  root.traverse((child) => (child as THREE.Mesh).geometry?.dispose())
  const out = new THREE.Group()
  for (const [material, geos] of buckets) {
    const merged = mergeGeometries(geos)
    for (const geo of geos) geo.dispose()
    if (!merged) continue
    const mesh = new THREE.Mesh(merged, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    out.add(mesh)
  }
  return out
}

/**
 * The 3D run: cabinets from the c08 family placed along `layoutRun`, a worktop per
 * contiguous span of base units, a recessed plinth and a filler panel at the end.
 */
export function buildRun(run: BuiltinRun, wall: Wall, level: Level): THREE.Group {
  const layout = layoutRun(run, wall)
  const depth = RUN_DEPTH[run.kind]
  const height = RUN_HEIGHT[run.kind]
  const kitchen = run.kind === 'kitchen'
  const vanity = run.kind === 'vanity'
  const topT = vanity ? VANITY_TOP_T : WORKTOP_T
  const baseH = kitchen || vanity ? height - topT : height
  const mats: RunMaterials = {
    body: getMaterial({ id: 'plaster-white' }),
    front: getMaterial(run.front),
    handle: getMaterial({ id: 'steel-brushed' }),
    worktop: getMaterial(run.worktop ?? { id: vanity ? 'marble' : 'stone-slate' }),
    plinth: getMaterial({ id: 'plaster-white', tint: '#2B2620' }),
    steel: getMaterial({ id: 'steel-brushed' }),
    black: getMaterial({ id: 'steel-black' }),
    chrome: getMaterial({ id: 'chrome' }),
    ceramic: getMaterial({ id: 'plaster-white' }),
  }

  // Run space: x along the run, z out from the wall face. Plan distances ("along", from
  // wall.a) map to x so that +x follows the item-style rotation layoutRun reports: towards
  // wall.b on the left side, towards wall.a on the right.
  const left = run.side === 'left'
  const total = wallLength(wall)
  const S = Math.min(Math.max(run.start, 0), total)
  const E = S + runLength(run, wall)
  const toX = (along: number): number => (left ? along - S : E - along)
  const interval = (a: number, b: number): [number, number] => {
    const x0 = toX(a)
    const x1 = toX(b)
    return [Math.min(x0, x1), Math.max(x0, x1)]
  }

  const local = group()
  if (run.kind === 'wardrobe') {
    const bays = layout.rects.map((rect) => {
      const [x0, x1] = interval(rect.along - rect.width / 2, rect.along + rect.width / 2)
      return { module: rect.module, x0, x1 }
    })
    const last = layout.rects[layout.rects.length - 1]
    const end = last ? last.along + last.width / 2 : S
    const filler = layout.filler > 1e-3 ? interval(end, end + layout.filler) : null
    buildWardrobe(local, run, bays, filler, runHeight(run, level), depth)
    return place(local)
  }
  const spans: [number, number][] = []
  let spanFrom: number | null = null
  let spanTo = S
  const closeSpan = () => {
    if (spanFrom !== null) spans.push([spanFrom, spanTo])
    spanFrom = null
  }
  for (const rect of layout.rects) {
    const lo = rect.along - rect.width / 2
    const hi = rect.along + rect.width / 2
    // The corner's return leg sits at the far end of the module in plan, whichever side.
    const g = buildModule(rect.module, run, mats, depth, baseH, left ? 1 : -1)
    const [x0, x1] = interval(lo, hi)
    const corner = rect.module.type === 'corner'
    g.position.set((x0 + x1) / 2, 0, corner ? rect.width / 2 : depth / 2)
    local.add(g)
    if (TALL.has(rect.module.type)) {
      closeSpan()
    } else {
      if (spanFrom === null) spanFrom = lo
      spanTo = hi
    }
  }
  const modulesEnd = layout.rects.length ? layout.rects[layout.rects.length - 1]!.along + layout.rects[layout.rects.length - 1]!.width / 2 : S
  if (layout.filler > 1e-3) {
    const [x0, x1] = interval(modulesEnd, modulesEnd + layout.filler)
    roundedBox(local, mats.front, 'filler', x1 - x0, baseH, 0.018, (x0 + x1) / 2, baseH / 2, depth - 0.009, 0.002)
    if (spanFrom !== null) spanTo = modulesEnd + layout.filler
  }
  closeSpan()

  for (const [from, to] of spans) {
    const [x0, x1] = interval(from, to)
    const len = x1 - x0
    if (run.plinth > 0) {
      roundedBox(local, mats.plinth, 'plinth', len, run.plinth, depth - PLINTH_RECESS, x0 + len / 2, run.plinth / 2, (depth - PLINTH_RECESS) / 2, 0.002)
    }
    if (!kitchen && !vanity) continue
    // Open ends of the run overhang a little; ends that meet a tall unit stop flush.
    const atStart = from <= S + 1e-6 ? END_OVERHANG : 0
    const atEnd = to >= E - 1e-6 ? END_OVERHANG : 0
    const a = x0 - (left ? atStart : atEnd)
    const b = x1 + (left ? atEnd : atStart)
    roundedBox(local, mats.worktop, 'worktop', b - a, topT, depth + OVERHANG, (a + b) / 2, baseH + topT / 2, (depth + OVERHANG) / 2, 0.004)
  }

  return place(local)

  function place(content: THREE.Group): THREE.Group {
    return placeRun(content, run, wall, level, layout.rotation, left ? S : E)
  }
}

/** Merge `content` (run space) and stand it on the wall face, rotated like an item. */
function placeRun(content: THREE.Group, run: BuiltinRun, wall: Wall, level: Level, rotation: number, along0: number): THREE.Group {
  const left = run.side === 'left'
  const merged = mergeByMaterial(content)

  // Origin on the wall face at x = 0 of run space, rotated like an item.
  const sample = sampleFrame(wallFrame(wall), along0)
  const out = scale(sample.normal, left ? 1 : -1)
  const origin = add(sample.point, scale(out, wall.thickness / 2))
  const root = new THREE.Group()
  root.position.set(origin.x, level.elevation, origin.y)
  root.rotation.y = -rotation
  root.add(merged)
  root.traverse((child) => {
    child.userData.entityId = run.id
    child.userData.kind = 'run'
  })
  return root
}
