import { useSyncExternalStore } from 'react'
import { translate } from '../i18n'
import { defaultModules, layoutRun, runAt, RUN_DEPTH, wardrobeDefaults } from '../model/builtins'
import { dot, sub } from '../model/geometry'
import { newId } from '../model/ids'
import type { BuiltinRun, Id, Level, RunKind, Vec2, Wall } from '../model/types'
import { findWallAt, locateOnWall, sampleFrame, wallFrame } from '../model/walls'
import { screenTol } from '../plan2d/snap'
import { useSettings } from '../settings'
import { selectActiveLevel, useStore } from '../store'
import { registerShortcut } from '../ui/shortcuts'
import { showToast } from '../ui/toast'
import { icon } from './icons'
import { registerTool } from './registry'

/** Shortest span a drag must cover to become a run. */
const MIN_RUN = 0.6

interface Drag {
  wallId: Id
  start: number
  end: number
  side: 'left' | 'right'
  /** Run under the pointer when the drag started: a click without a drag selects it. */
  hit: Id | null
}

let drag: Drag | null = null

export const RUN_KINDS: readonly RunKind[] = ['kitchen', 'wardrobe', 'vanity']

let runKind: RunKind = 'kitchen'
const kindListeners = new Set<() => void>()

/** Kind of the next run the tool draws. */
export function getRunKind(): RunKind {
  return runKind
}

export function setRunKind(kind: RunKind): void {
  if (!RUN_KINDS.includes(kind) || kind === runKind) return
  runKind = kind
  for (const listener of kindListeners) listener()
}

function subscribeRunKind(listener: () => void): () => void {
  kindListeners.add(listener)
  return () => kindListeners.delete(listener)
}

export function useRunKind(): RunKind {
  return useSyncExternalStore(subscribeRunKind, getRunKind, getRunKind)
}

export function runPreview(): Readonly<Drag> | null {
  return drag
}

function activeLevel(): Level | undefined {
  return selectActiveLevel(useStore.getState())
}

/** Which side of the wall a point is on: left of a→b or right. */
export function sideOf(wall: Wall, point: Vec2): 'left' | 'right' {
  const loc = locateOnWall(wall, point)
  const normal = sampleFrame(wallFrame(wall), loc.distance).normal
  return dot(sub(point, loc.point), normal) >= 0 ? 'left' : 'right'
}

function draftRun(d: Drag): BuiltinRun {
  const start = Math.min(d.start, d.end)
  const end = Math.max(d.start, d.end)
  const kind = runKind
  const base = { id: 'preview', kind, wallId: d.wallId, start, end, side: d.side, handle: 'bar' } as const
  if (kind === 'wardrobe') {
    const wardrobe = wardrobeDefaults()
    return {
      ...base,
      modules: defaultModules(kind, end - start, wardrobe.doors).modules,
      front: { id: 'oak-veneer' },
      plinth: 0.08,
      wardrobe,
    }
  }
  return {
    ...base,
    modules: defaultModules(kind, end - start).modules,
    front: { id: 'oak-planks' },
    ...(kind === 'kitchen' ? { worktop: { id: 'stone-slate' } } : {}),
    plinth: 0.1,
  }
}

function commit(d: Drag): void {
  const len = Math.abs(d.end - d.start)
  if (len < MIN_RUN) {
    if (d.hit) useStore.getState().select([d.hit])
    return
  }
  const id = newId('run')
  const levelId = useStore.getState().activeLevelId
  const run = { ...draftRun(d), id }
  useStore.getState().apply('Add run', (draft) => {
    const level = draft.levels.find((l) => l.id === levelId)
    if (!level) return
    if (!level.runs) level.runs = []
    level.runs.push(run)
  })
  useStore.getState().select([id])
}

registerShortcut({
  id: 'tool-run',
  keys: 'shift+k',
  description: 'Run',
  run: () => useStore.getState().setTool('run'),
})

registerTool({
  id: 'run',
  label: 'Run',
  shortcut: 'Shift+K',
  group: 'interior',
  cursor: 'crosshair',
  icon: icon('<rect x="3" y="9" width="18" height="10" rx="1"/><path d="M3 12h18M9 12v7M15 12v7"/>'),
  activate() {
    drag = null
  },
  deactivate() {
    drag = null
  },
  onPointerDown(ctx) {
    drag = null
    if (ctx.button === 2) return
    const level = activeLevel()
    if (!level) return
    const wall = findWallAt(level, ctx.point, screenTol(ctx.transform.zoom, 12))
    const hit = runAt(level, ctx.point)
    if (!wall) {
      if (hit) {
        useStore.getState().select([hit.id])
        return
      }
      showToast(translate(useSettings.getState().language, 'Drag along a wall to add a run'))
      return
    }
    const start = locateOnWall(wall, ctx.point).distance
    drag = { wallId: wall.id, start, end: start, side: sideOf(wall, ctx.point), hit: hit?.id ?? null }
  },
  onPointerMove(ctx) {
    if (!drag) return
    const wall = activeLevel()?.walls.find((w) => w.id === drag?.wallId)
    if (wall) drag.end = locateOnWall(wall, ctx.point).distance
  },
  onPointerUp(ctx) {
    if (!drag) return
    const wall = activeLevel()?.walls.find((w) => w.id === drag?.wallId)
    if (wall) drag.end = locateOnWall(wall, ctx.point).distance
    const done = drag
    drag = null
    commit(done)
  },
  onKeyDown(ctx) {
    if (drag && ctx.key === 'Escape') {
      drag = null
      ctx.handled = true
    }
  },
  drawOverlay(ctx2d, ctx) {
    if (!drag || Math.abs(drag.end - drag.start) < 1e-3) return
    const wall = activeLevel()?.walls.find((w) => w.id === drag?.wallId)
    if (!wall) return
    const run = draftRun(drag)
    const layout = layoutRun(run, wall)
    const first = layout.rects[0]
    const last = layout.rects[layout.rects.length - 1]
    if (!first || !last) return
    // Span from the first module's back-left to the last module's back-right, RUN_DEPTH deep.
    const depth = RUN_DEPTH[run.kind]
    const backL = first.corners[0]!
    const backR = last.corners[1]!
    const out = { x: first.corners[3]!.x - backL.x, y: first.corners[3]!.y - backL.y }
    const outLen = Math.hypot(out.x, out.y) || 1
    const o = { x: (out.x / outLen) * depth, y: (out.y / outLen) * depth }
    const poly = [backL, backR, { x: backR.x + o.x, y: backR.y + o.y }, { x: backL.x + o.x, y: backL.y + o.y }].map((p) =>
      ctx.transform.worldToScreen(p),
    )
    ctx2d.save()
    ctx2d.beginPath()
    poly.forEach((p, i) => (i === 0 ? ctx2d.moveTo(p.x, p.y) : ctx2d.lineTo(p.x, p.y)))
    ctx2d.closePath()
    ctx2d.fillStyle = 'rgba(200, 100, 59, 0.12)'
    ctx2d.fill()
    ctx2d.strokeStyle = '#C8643B'
    ctx2d.lineWidth = 1.5
    ctx2d.stroke()
    ctx2d.clip()
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const p of poly) {
      minX = Math.min(minX, p.x)
      maxX = Math.max(maxX, p.x)
      minY = Math.min(minY, p.y)
      maxY = Math.max(maxY, p.y)
    }
    ctx2d.strokeStyle = 'rgba(200, 100, 59, 0.5)'
    ctx2d.lineWidth = 1
    ctx2d.beginPath()
    const span = maxY - minY
    for (let x = minX - span; x < maxX; x += 7) {
      ctx2d.moveTo(x, maxY)
      ctx2d.lineTo(x + span, minY)
    }
    ctx2d.stroke()
    ctx2d.restore()
  },
})
