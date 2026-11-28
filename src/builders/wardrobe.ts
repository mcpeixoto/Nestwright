// Wardrobe run geometry in run space: x along the run, z out from the wall face, y up from
// the floor. Oak-veneer carcass with hinged, sliding or mirror doors; when the inspector
// preview opens the doors, the interior (shelves, hanging rail or both) is drawn.
import * as THREE from 'three'
import { cylinder, group, roundedBox } from '../catalog/parts'
import { getMaterial } from '../materials/materialCache'
import { wardrobeDefaults, type WardrobeOptions } from '../model/builtins'
import type { BuiltinRun, RunModule } from '../model/types'

/** Carcass side, top and shelf thickness. */
const PANEL = 0.018
const BACK = 0.008
const LEAF = 0.02
const GAP = 0.003
/** Sliding leaves overlap by this much; the front leaf stands one leaf proud of the rear. */
const OVERLAP = 0.04
const TRACK_H = 0.03
const FRAME = 0.02
const RAIL_R = 0.0125
const SWING = (100 * Math.PI) / 180
const PLINTH_RECESS = 0.05

export interface WardrobeBay {
  module: RunModule
  x0: number
  x1: number
}

interface Mats {
  body: THREE.MeshStandardMaterial
  front: THREE.MeshStandardMaterial
  handle: THREE.MeshStandardMaterial
  mirror: THREE.MeshStandardMaterial
  chrome: THREE.MeshStandardMaterial
  plinth: THREE.MeshStandardMaterial
}

interface Ctx {
  run: BuiltinRun
  options: WardrobeOptions
  mats: Mats
  height: number
  depth: number
}

/** A handle on a leaf's front face, `x` in the leaf's own space. */
function handle(parent: THREE.Object3D, ctx: Ctx, x: number, y: number, z: number, vertical: boolean): void {
  const { mats, run } = ctx
  if (run.handle === 'groove') return
  if (run.handle === 'knob') {
    roundedBox(parent, mats.handle, 'handle', 0.025, 0.025, 0.02, x, y, z + 0.01, 0.004)
    return
  }
  const long = 0.22
  roundedBox(parent, mats.handle, 'handle', vertical ? 0.012 : long, vertical ? long : 0.012, 0.02, x, y, z + 0.01, 0.003)
}

/** One door leaf centred at its own origin, front face at +z = LEAF / 2; mirror doors get a framed glass face. */
function leaf(parent: THREE.Object3D, ctx: Ctx, w: number, h: number, x: number, y: number, z: number): void {
  const { mats, options } = ctx
  if (options.doors === 'mirror') {
    roundedBox(parent, mats.body, 'frame', w, h, LEAF, x, y, z, 0.002)
    roundedBox(parent, mats.mirror, 'mirror', Math.max(w - 2 * FRAME, 0.01), Math.max(h - 2 * FRAME, 0.01), 0.004, x, y, z + LEAF / 2 + 0.001, 0)
  } else {
    roundedBox(parent, mats.front, 'door', w, h, LEAF, x, y, z, 0.002)
  }
}

/** A hinged leaf whose hinge is at `hingeX`; `dir` +1 when the leaf extends to +x of the hinge. */
function hingedLeaf(parent: THREE.Object3D, ctx: Ctx, hingeX: number, dir: 1 | -1, w: number, y0: number, h: number, z: number): void {
  const pivot = group()
  pivot.position.set(hingeX, 0, z)
  // Rotate the free edge outwards (+z): (dir, 0, 0) turns to (dir cos θ, 0, -dir sin θ).
  if (ctx.options.open) pivot.rotation.y = -dir * SWING
  leaf(pivot, ctx, w, h, (dir * w) / 2, y0 + h / 2, 0)
  handle(pivot, ctx, dir * (w - 0.04), y0 + h * 0.5, LEAF / 2, true)
  parent.add(pivot)
}

function shelves(parent: THREE.Object3D, ctx: Ctx, a: number, b: number, y0: number, y1: number, depth: number, count: number): void {
  for (let i = 1; i <= count; i++) {
    const y = y0 + ((y1 - y0) * i) / (count + 1)
    roundedBox(parent, ctx.mats.body, 'shelf', b - a, PANEL, depth, (a + b) / 2, y, BACK + depth / 2, 0.002)
  }
}

function hanging(parent: THREE.Object3D, ctx: Ctx, a: number, b: number, depth: number): void {
  const railY = ctx.height - 0.25
  cylinder(parent, ctx.mats.chrome, 'rail', RAIL_R, b - a, (a + b) / 2, railY, BACK + depth / 2, 'x')
  roundedBox(parent, ctx.mats.body, 'shelf', b - a, PANEL, depth, (a + b) / 2, railY + 0.08, BACK + depth / 2, 0.002)
}

function interior(parent: THREE.Object3D, ctx: Ctx, kind: WardrobeOptions['interior'], a: number, b: number, y0: number, y1: number, depth: number): void {
  if (kind === 'shelves') shelves(parent, ctx, a, b, y0, y1, depth, 5)
  else if (kind === 'hanging') hanging(parent, ctx, a, b, depth)
  else {
    const mid = (a + b) / 2
    hanging(parent, ctx, a, mid - PANEL / 2, depth)
    roundedBox(parent, ctx.mats.body, 'divider', PANEL, y1 - y0, depth, mid, (y0 + y1) / 2, BACK + depth / 2, 0.002)
    shelves(parent, ctx, mid + PANEL / 2, b, y0, y1, depth, 5)
  }
}

function bay(parent: THREE.Object3D, ctx: Ctx, b: WardrobeBay): void {
  const { run, mats, height: H, depth } = ctx
  const { x0, x1 } = b
  const w = x1 - x0
  const cx = (x0 + x1) / 2
  const type = b.module.type
  const sliding = type === 'sliding'
  // Carcass front: sliding doors need two tracks in front of it.
  const zc = sliding ? depth - 2 * LEAF - 0.01 : type === 'open-shelves' ? depth : depth - LEAF - GAP
  const p = run.plinth
  const top = sliding ? H - TRACK_H : H
  // Carcass: two sides, top, bottom, back.
  roundedBox(parent, mats.body, 'side', PANEL, H - p, zc, x0 + PANEL / 2, p + (H - p) / 2, zc / 2, 0.002)
  roundedBox(parent, mats.body, 'side', PANEL, H - p, zc, x1 - PANEL / 2, p + (H - p) / 2, zc / 2, 0.002)
  roundedBox(parent, mats.body, 'top', w - 2 * PANEL, PANEL, zc, cx, top - PANEL / 2, zc / 2, 0.002)
  roundedBox(parent, mats.body, 'bottom', w - 2 * PANEL, PANEL, zc, cx, p + PANEL / 2, zc / 2, 0.002)
  roundedBox(parent, mats.body, 'back', w - 2 * PANEL, H - p, BACK, cx, p + (H - p) / 2, BACK / 2, 0)
  if (p > 0) roundedBox(parent, mats.plinth, 'plinth', w, p, depth - PLINTH_RECESS, cx, p / 2, (depth - PLINTH_RECESS) / 2, 0.002)

  const a = x0 + PANEL
  const bx = x1 - PANEL
  const y0 = p + PANEL
  const y1 = top - PANEL
  const inner = zc - BACK
  const doorH = top - p - GAP
  const zLeaf = depth - LEAF / 2

  if (type === 'open-shelves') {
    shelves(parent, ctx, a, bx, y0, y1, inner, 5)
    return
  }
  if (type === 'drawers') {
    // Four drawer fronts in the lower part, one hinged door above them.
    const drawH = Math.min(0.8, (top - p) * 0.4)
    const each = drawH / 4
    for (let i = 0; i < 4; i++) {
      const y = p + each * i + each / 2
      roundedBox(parent, mats.front, 'drawer', w - GAP, each - GAP, LEAF, cx, y, zLeaf, 0.002)
      handle(parent, ctx, cx, y, depth, false)
    }
    const upper = top - p - drawH - GAP
    hingedLeaf(parent, ctx, x0 + GAP / 2, 1, w - GAP, p + drawH + GAP / 2, upper - GAP, zLeaf)
    if (ctx.options.open) shelves(parent, ctx, a, bx, p + drawH, y1, inner, 3)
    return
  }
  if (sliding) {
    roundedBox(parent, mats.handle, 'track', w, TRACK_H, depth - zc, cx, H - TRACK_H / 2, (zc + depth) / 2, 0.002)
    const lw = w / 2 + OVERLAP / 2
    const rearZ = zc + LEAF / 2 + 0.002
    const frontZ = rearZ + LEAF
    const yC = p + GAP + (doorH - GAP) / 2
    leaf(parent, ctx, lw, doorH - GAP, x0 + lw / 2, yC, rearZ)
    // Open: the front leaf slides over the rear one, uncovering the right half.
    const frontX = ctx.options.open ? x0 + lw / 2 : x1 - lw / 2
    leaf(parent, ctx, lw, doorH - GAP, frontX, yC, frontZ)
  } else {
    // Hinged pair: two leaves with a 3 mm gap between them and at the ends.
    const lw = (w - 3 * GAP) / 2
    hingedLeaf(parent, ctx, x0 + GAP, 1, lw, p + GAP, doorH - GAP, zLeaf)
    hingedLeaf(parent, ctx, x1 - GAP, -1, lw, p + GAP, doorH - GAP, zLeaf)
  }
  if (ctx.options.open) interior(parent, ctx, ctx.options.interior, a, bx, y0, y1, inner)
}

/** Add the wardrobe's bays and end filler to `parent` (run space). */
export function buildWardrobe(parent: THREE.Group, run: BuiltinRun, bays: readonly WardrobeBay[], filler: [number, number] | null, height: number, depth: number): void {
  const ctx: Ctx = {
    run,
    options: run.wardrobe ?? wardrobeDefaults(),
    height,
    depth,
    mats: {
      body: getMaterial({ id: 'oak-veneer' }),
      front: getMaterial(run.front),
      handle: getMaterial({ id: 'steel-brushed' }),
      mirror: getMaterial({ id: 'mirror' }),
      chrome: getMaterial({ id: 'chrome' }),
      plinth: getMaterial({ id: 'plaster-white', tint: '#2B2620' }),
    },
  }
  for (const b of bays) bay(parent, ctx, b)
  if (filler && filler[1] - filler[0] > 1e-3) {
    const [f0, f1] = filler
    roundedBox(parent, ctx.mats.front, 'filler', f1 - f0, height, PANEL, (f0 + f1) / 2, height / 2, depth - PANEL / 2, 0.002)
  }
}
