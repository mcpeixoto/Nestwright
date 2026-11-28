import { dist } from '../model/geometry'
import { cornerDragSnap, insertCorner, MIN_PLOT_CORNERS, nearestEdge, plotArea, removeCorner } from '../model/plotEdit'
import type { Vec2 } from '../model/types'
import { formatArea } from '../model/units'
import { useStore } from '../store'
import { registerShortcut } from '../ui/shortcuts'
import { screenTol } from '../plan2d/snap'
import { fill } from '../i18n'
import { useSettings } from '../settings'
import { createChain, strokeChain, type ChainSnapshot } from './chain'
import { icon } from './icons'
import { registerTool } from './registry'

let drag = -1
let dragMoved = false
let dragLabel = 'Move plot corner'

function hitVertex(point: Vec2): number {
  const boundary = useStore.getState().project.terrain.boundary
  let best = -1
  let bestD = 0.6
  boundary.forEach((corner, index) => {
    const d = dist(point, corner)
    if (d <= bestD) {
      best = index
      bestD = d
    }
  })
  return best
}

const chain = createChain({
  minPoints: 3,
  closeMetres: 0.8,
  onCommit(points) {
    const body = points.length > 3 && points[0] && points[points.length - 1] && dist(points[0], points[points.length - 1]) < 1e-6
      ? points.slice(0, -1)
      : points
    if (body.length < 3) return
    useStore.getState().apply('Plot boundary', (draft) => {
      draft.terrain.boundary = body.map((p) => ({ x: p.x, y: p.y }))
    })
  },
})

export function boundaryPreview(): ChainSnapshot {
  return chain.snapshot()
}

export interface BoundaryPointerOptions {
  /** Alt turns the axis snap of a dragged corner off. */
  alt?: boolean
  /** Plan zoom, for the edge hit tolerance of a double-click. Omitted in 3D. */
  zoom?: number
}

/** A second click this soon, on the same spot, is a double-click (wallChain uses the same distance). */
const DOUBLE_CLICK_MS = 400
const DOUBLE_CLICK_DIST = 0.15

let lastDown: { time: number; point: Vec2 } | null = null

function plotMessage(): void {
  const state = useStore.getState()
  const area = plotArea(state.project.terrain.boundary)
  state.setMessage(fill(useSettings.getState().language, 'Plot {area}', { area: formatArea(area, state.project.units) }))
}

/** A drag after 'Add plot corner' folds into that step, so add-and-place is one undo. */
function startDrag(index: number, label = 'Move plot corner'): void {
  drag = index
  dragLabel = label
  dragMoved = label !== 'Move plot corner'
  useStore.getState().beginStroke(label)
}

/** Double-click on a corner removes it; on an edge it adds a corner and starts dragging it. */
function doubleClick(point: Vec2, options: BoundaryPointerOptions): boolean {
  const state = useStore.getState()
  const boundary = state.project.terrain.boundary
  if (boundary.length < MIN_PLOT_CORNERS) return false
  const vertex = hitVertex(point)
  const edge = vertex >= 0 ? null : nearestEdge(boundary, point, screenTol(options.zoom ?? 1, 10))
  if (vertex < 0 && !edge) return false
  // The first click of the pair may have started a new chain on the edge: drop it.
  chain.reset()
  if (vertex >= 0) {
    if (boundary.length <= MIN_PLOT_CORNERS) {
      state.setMessage(fill(useSettings.getState().language, 'A plot needs at least 3 corners', {}))
      return true
    }
    state.apply('Remove plot corner', (draft) => {
      draft.terrain.boundary = removeCorner(draft.terrain.boundary, vertex)
    }, { coalesce: false })
    plotMessage()
    return true
  }
  if (!edge) return false
  state.apply('Add plot corner', (draft) => {
    draft.terrain.boundary = insertCorner(draft.terrain.boundary, edge.index, edge.point)
  }, { coalesce: false })
  plotMessage()
  startDrag(edge.index + 1, 'Add plot corner')
  return true
}

export function boundaryPointer(phase: 'down' | 'move' | 'up', point: Vec2, options: BoundaryPointerOptions = {}): void {
  if (phase === 'up') {
    if (drag >= 0) useStore.getState().endStroke()
    drag = -1
    return
  }
  if (phase === 'down') {
    const pending = chain.snapshot().points.length
    if (pending <= 1) {
      const now = Date.now()
      const previous = lastDown
      lastDown = { time: now, point: { x: point.x, y: point.y } }
      if (previous && now - previous.time <= DOUBLE_CLICK_MS && dist(previous.point, point) <= DOUBLE_CLICK_DIST) {
        lastDown = null
        if (drag >= 0) useStore.getState().endStroke()
        drag = -1
        if (doubleClick(point, options)) return
      }
    }
    const drawing = chain.snapshot().points.length > 0
    const vertex = drawing ? -1 : hitVertex(point)
    if (vertex >= 0) {
      startDrag(vertex)
      return
    }
    chain.add(point)
    return
  }
  if (drag >= 0) {
    const index = drag
    const boundary = useStore.getState().project.terrain.boundary
    const target = cornerDragSnap(point, boundary, index, options.alt ? 0 : 0.1)
    // The first move of a drag starts its own undo step, even right after another drag.
    const first = !dragMoved
    dragMoved = true
    useStore.getState().apply(
      dragLabel,
      (draft) => {
        const corner = draft.terrain.boundary[index]
        if (!corner) return
        corner.x = target.x
        corner.y = target.y
      },
      first ? { coalesce: false } : undefined,
    )
    plotMessage()
    return
  }
  chain.hover(point)
}

registerShortcut({
  id: 'tool-boundary',
  keys: 'l',
  description: 'Plot boundary',
  run: () => useStore.getState().setTool('plot-boundary'),
})

registerTool({
  id: 'plot-boundary',
  label: 'Garden boundary',
  shortcut: 'L',
  group: 'outside',
  cursor: 'crosshair',
  icon: icon('<path d="M5 7l4-3 10 2-2 8-8 3-4-3z"/><path d="M5 7v7M9 4v10M19 6v8"/>'),
  activate() {
    chain.reset()
    drag = -1
    lastDown = null
    plotMessage()
  },
  deactivate() {
    chain.reset()
    if (drag >= 0) useStore.getState().endStroke()
    drag = -1
    lastDown = null
  },
  onPointerDown(ctx) {
    boundaryPointer('down', ctx.point, { alt: ctx.alt, zoom: ctx.transform.zoom })
  },
  onPointerMove(ctx) {
    boundaryPointer('move', ctx.point, { alt: ctx.alt, zoom: ctx.transform.zoom })
  },
  onPointerUp(ctx) {
    boundaryPointer('up', ctx.point, { alt: ctx.alt, zoom: ctx.transform.zoom })
  },
  onKeyDown(ctx) {
    if (chain.key(ctx.key)) ctx.handled = true
  },
  drawOverlay(ctx2d, ctx) {
    const preview = boundaryPreview()
    ctx2d.save()
    ctx2d.strokeStyle = '#3FB8AF'
    ctx2d.fillStyle = '#3FB8AF'
    ctx2d.setLineDash([5, 4])
    ctx2d.lineWidth = 1.5
    strokeChain(ctx2d, (p) => ctx.transform.worldToScreen(p), preview.points, preview.hover, true)
    ctx2d.restore()
  },
})
