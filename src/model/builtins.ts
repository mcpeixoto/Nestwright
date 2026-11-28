// Built-in cabinet runs (kitchen, wardrobe, vanity) that stand against one wall.
// Pure model: module widths snap to a 15 cm grid and fill the run; layoutRun turns a run
// into plan rectangles the plan, the 3D builder and the inspector share.
import { add, pointInPolygon, scale } from './geometry'
import { newId } from './ids'
import { ceilingHeight } from './levels'
import type { BuiltinRun, Id, Level, RunKind, RunModule, RunModuleType, Vec2, Wall } from './types'
import { sampleFrame, wallDirection, wallFrame, wallLength } from './walls'

export const RUN_GRID = 0.15
export const RUN_DEPTH: Record<RunKind, number> = { kitchen: 0.6, wardrobe: 0.6, vanity: 0.5 }
export const RUN_HEIGHT: Record<RunKind, number> = { kitchen: 0.9, wardrobe: 2.2, vanity: 0.85 }
export const RUN_MODULES: Record<RunKind, readonly RunModuleType[]> = {
  kitchen: ['base-door', 'base-drawers', 'sink', 'hob', 'oven-tower', 'fridge-tall', 'corner', 'dishwasher'],
  wardrobe: ['hinged-2', 'sliding', 'open-shelves', 'drawers'],
  vanity: ['basin-60', 'basin-90', 'vanity-drawers'],
}

export interface ModuleSpec {
  fixed?: number
  min: number
  max: number
  flex: boolean
}

const fixed = (w: number): ModuleSpec => ({ fixed: w, min: w, max: w, flex: false })
const flex = (min: number, max: number): ModuleSpec => ({ min, max, flex: true })

export const MODULE_SPECS: Record<RunModuleType, ModuleSpec> = {
  'base-door': flex(0.3, 1.2),
  'base-drawers': flex(0.45, 1.2),
  sink: { min: 0.6, max: 0.9, flex: false },
  hob: fixed(0.6),
  'oven-tower': fixed(0.6),
  'fridge-tall': fixed(0.6),
  corner: fixed(0.9),
  dishwasher: fixed(0.6),
  'hinged-2': flex(0.6, 1.2),
  sliding: flex(1.2, 3.0),
  'open-shelves': flex(0.3, 0.9),
  drawers: flex(0.45, 1.0),
  'basin-60': fixed(0.6),
  'basin-90': fixed(0.9),
  'vanity-drawers': flex(0.3, 0.9),
}

const EPS = 1e-6
const tidy = (w: number): number => Math.round(w * 1e9) / 1e9
const minUnits = (spec: ModuleSpec): number => Math.ceil(spec.min / RUN_GRID - EPS)
const maxUnits = (spec: ModuleSpec): number => Math.floor(spec.max / RUN_GRID + EPS)

/** Snap a width to the 15 cm grid, clamped to the module's spec. */
export function snapWidth(w: number, type: RunModuleType): number {
  const spec = MODULE_SPECS[type]
  if (spec.fixed !== undefined) return spec.fixed
  if (!spec.flex) return w >= spec.max - EPS ? spec.max : spec.min
  const units = Math.min(maxUnits(spec), Math.max(minUnits(spec), Math.round(w / RUN_GRID)))
  return tidy(units * RUN_GRID)
}

function defaultWidth(type: RunModuleType): number {
  return snapWidth(0.6, type)
}

export function createModule(type: RunModuleType, width = defaultWidth(type)): RunModule {
  return { id: newId('module'), type, width: snapWidth(width, type) }
}

export interface FitResult {
  modules: RunModule[]
  overflow: RunModule[]
  /** Blank panel at the end of the run, metres. */
  filler: number
}

/**
 * Fit modules into `length`: fixed modules keep their width, flex modules share the rest in
 * proportion to their current width, snapped to the grid. What the grid cannot absorb becomes
 * `filler`. When the modules cannot fit even at their minimum, modules from the end move to
 * `overflow`. `pinned` flex modules keep their own (snapped) width.
 */
export function fitModules(modules: readonly RunModule[], length: number, pinned: ReadonlySet<Id> = new Set()): FitResult {
  const isFlex = (m: RunModule): boolean => MODULE_SPECS[m.type].flex && !pinned.has(m.id)
  const kept = modules.map((m) => ({ ...m, width: snapWidth(m.width, m.type) }))
  const overflow: RunModule[] = []
  const required = (): number =>
    kept.reduce((sum, m) => sum + (isFlex(m) ? minUnits(MODULE_SPECS[m.type]) * RUN_GRID : m.width), 0)
  while (kept.length > 0 && required() > length + EPS) overflow.unshift(kept.pop()!)

  const fixedSum = kept.reduce((sum, m) => sum + (isFlex(m) ? 0 : m.width), 0)
  const flexMods = kept.filter(isFlex)
  let rem = length - fixedSum
  if (flexMods.length > 0) {
    const avail = rem
    const weight = flexMods.reduce((sum, m) => sum + m.width, 0)
    const target = flexMods.map((m) => (weight > EPS ? (avail * m.width) / weight : avail / flexMods.length))
    const units = flexMods.map((m, i) => {
      const spec = MODULE_SPECS[m.type]
      return Math.min(maxUnits(spec), Math.max(minUnits(spec), Math.round((target[i] ?? 0) / RUN_GRID)))
    })
    const used = (): number => units.reduce((s, u) => s + u, 0) * RUN_GRID
    // Give or take whole grid steps where the target is furthest from the snapped width.
    while (avail - used() >= RUN_GRID - EPS) {
      let best = -1
      for (let i = 0; i < units.length; i++) {
        if ((units[i] ?? 0) >= maxUnits(MODULE_SPECS[flexMods[i]!.type])) continue
        const gap = (target[i] ?? 0) - (units[i] ?? 0) * RUN_GRID
        if (best < 0 || gap > (target[best] ?? 0) - (units[best] ?? 0) * RUN_GRID) best = i
      }
      if (best < 0) break
      units[best] = (units[best] ?? 0) + 1
    }
    while (avail - used() < -EPS) {
      let best = -1
      for (let i = 0; i < units.length; i++) {
        if ((units[i] ?? 0) <= minUnits(MODULE_SPECS[flexMods[i]!.type])) continue
        const over = (units[i] ?? 0) * RUN_GRID - (target[i] ?? 0)
        if (best < 0 || over > (units[best] ?? 0) * RUN_GRID - (target[best] ?? 0)) best = i
      }
      if (best < 0) break
      units[best] = (units[best] ?? 0) - 1
    }
    flexMods.forEach((m, i) => {
      m.width = tidy((units[i] ?? 0) * RUN_GRID)
    })
    rem = avail - used()
  }
  return { modules: kept, overflow, filler: Math.max(0, tidy(rem)) }
}

const DEFAULT_MODULES: Record<RunKind, readonly RunModuleType[]> = {
  kitchen: ['base-door', 'sink', 'base-drawers', 'hob', 'oven-tower'],
  wardrobe: ['hinged-2', 'hinged-2'],
  vanity: ['basin-60', 'vanity-drawers'],
}

export type WardrobeOptions = NonNullable<BuiltinRun['wardrobe']>

export function wardrobeDefaults(): WardrobeOptions {
  return { fullHeight: false, doors: 'hinged', interior: 'mixed', open: false }
}

/** Run height: a floor-to-ceiling wardrobe reaches the level's ceiling. */
export function runHeight(run: Pick<BuiltinRun, 'kind' | 'wardrobe'>, level: Pick<Level, 'height'>): number {
  if (run.kind === 'wardrobe' && run.wardrobe?.fullHeight) return ceilingHeight(level)
  return RUN_HEIGHT[run.kind]
}

/** Wardrobe modules for `length`: sliding bays of about 1.8 m, or 1 m hinged pairs plus drawers. */
function wardrobeModules(length: number, doors: WardrobeOptions['doors']): RunModule[] {
  if (doors !== 'hinged') {
    const n = Math.max(1, Math.round(length / 1.8))
    return Array.from({ length: n }, () => createModule('sliding', length / n))
  }
  const n = Math.max(1, Math.floor(length + EPS))
  const modules = Array.from({ length: n }, () => createModule('hinged-2', 1))
  const rest = length - n
  if (rest >= 0.45 - EPS) modules.push(createModule('drawers', rest))
  return modules
}

/** Default modules of a new run; a wardrobe's depend on its doors (mirror doors slide). */
export function defaultModules(kind: RunKind, length: number, doors: WardrobeOptions['doors'] = 'hinged'): FitResult {
  if (kind === 'wardrobe') return fitModules(wardrobeModules(length, doors), length)
  return fitModules(
    DEFAULT_MODULES[kind].map((type) => createModule(type)),
    length,
  )
}

/** Usable length of the run: `end - start` with both ends clamped to the wall. */
export function runLength(run: BuiltinRun, wall: Wall): number {
  const total = wallLength(wall)
  const start = Math.min(Math.max(run.start, 0), total)
  const end = Math.min(Math.max(run.end, start), total)
  return end - start
}

export interface RunRect {
  module: RunModule
  /** Back-left, back-right, front-right, front-left in plan. */
  corners: Vec2[]
  centre: Vec2
  /** Distance of the module centre from wall.a. */
  along: number
  width: number
}

export interface RunLayout {
  rects: RunRect[]
  filler: number
  depth: number
  height: number
  /** Item-style rotation: local +x runs along the run, local +Z (the fronts) faces away from the wall. */
  rotation: number
}

export function layoutRun(run: BuiltinRun, wall: Wall): RunLayout {
  const length = runLength(run, wall)
  const start = Math.min(Math.max(run.start, 0), wallLength(wall))
  const fit = fitModules(run.modules, length)
  const depth = RUN_DEPTH[run.kind]
  const sign = run.side === 'left' ? 1 : -1
  const frame = wallFrame(wall)
  const dir = wallDirection(wall)
  const rotation = Math.atan2(dir.y, dir.x) + (run.side === 'left' ? 0 : Math.PI)
  const rects: RunRect[] = []
  let cursor = start
  for (const module of fit.modules) {
    const width = module.width
    const d = module.type === 'corner' ? width : depth
    const along = cursor + width / 2
    const sample = sampleFrame(frame, along)
    const out = scale(sample.normal, sign)
    const face = add(sample.point, scale(out, wall.thickness / 2))
    const half = scale(sample.tangent, width / 2)
    const backL = add(face, scale(half, -1))
    const backR = add(face, half)
    const deep = scale(out, d)
    rects.push({
      module,
      corners: [backL, backR, add(backR, deep), add(backL, deep)],
      centre: add(face, scale(out, d / 2)),
      along,
      width,
    })
    cursor += width
  }
  return { rects, filler: fit.filler, depth, height: RUN_HEIGHT[run.kind], rotation }
}

function runSpan(run: BuiltinRun): number {
  return run.end - run.start
}

export function addModule(run: BuiltinRun, type: RunModuleType, index = run.modules.length): FitResult {
  const modules = [...run.modules]
  modules.splice(Math.min(Math.max(index, 0), modules.length), 0, createModule(type))
  return fitModules(modules, runSpan(run))
}

export function removeModule(run: BuiltinRun, id: Id): FitResult {
  return fitModules(
    run.modules.filter((m) => m.id !== id),
    runSpan(run),
  )
}

/** Move a module `delta` places along the run (negative = towards the start). */
export function moveModule(run: BuiltinRun, id: Id, delta: number): FitResult {
  const modules = [...run.modules]
  const from = modules.findIndex((m) => m.id === id)
  if (from >= 0) {
    const [module] = modules.splice(from, 1)
    const to = Math.min(Math.max(from + Math.round(delta), 0), modules.length)
    modules.splice(to, 0, module!)
  }
  return fitModules(modules, runSpan(run))
}

/** Set a module's width (snapped); the other flex modules absorb the difference. */
export function setModuleWidth(run: BuiltinRun, id: Id, width: number): FitResult {
  const modules = run.modules.map((m) => (m.id === id ? { ...m, width: snapWidth(width, m.type) } : m))
  return fitModules(modules, runSpan(run), new Set([id]))
}

export function runsOnWall(level: Level, wallId: Id): BuiltinRun[] {
  return (level.runs ?? []).filter((r) => r.wallId === wallId)
}

/** The run with a module under `point`; restricted to runs on `wall` when given. */
export function runAt(level: Level, point: Vec2, wall?: Wall): BuiltinRun | null {
  for (const run of level.runs ?? []) {
    if (wall && run.wallId !== wall.id) continue
    const host = wall ?? level.walls.find((w) => w.id === run.wallId)
    if (!host) continue
    if (layoutRun(run, host).rects.some((r) => pointInPolygon(point, r.corners))) return run
  }
  return null
}
