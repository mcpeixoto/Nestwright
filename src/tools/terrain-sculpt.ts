import { clampBrushHit } from '../model/brushClamp'
import { dabStrength, flatten, lower, raise, sampleHeight, smooth } from '../model/terrain'
import { useStore } from '../store'
import { registerShortcut } from '../ui/shortcuts'
import { allowDab, getBrush, lastDabGap, resetDabGap, setBrush, type SculptMode } from './brushState'
import { strokeCircle } from './chain'
import { icon } from './icons'
import { registerTool } from './registry'
import type { Vec2 } from '../model/types'

let painting = false
let armed = false
let target = 0

export function terrainPreview(): Vec2[] {
  return []
}

/** The mode a dab applies: Shift swaps raise and lower. */
export function effectiveSculpt(mode: SculptMode, invert: boolean): SculptMode {
  if (!invert) return mode
  if (mode === 'raise') return 'lower'
  if (mode === 'lower') return 'raise'
  return mode
}

const GLYPH: Record<SculptMode, string> = { raise: '+', lower: '\u2212', flatten: '=', smooth: '~' }

export function terrainPointer(phase: 'down' | 'move' | 'up', point: Vec2, shift = false): void {
  if (phase !== 'up' && getBrush().invert !== shift) setBrush({ invert: shift })
  if (phase === 'up') {
    painting = false
    useStore.getState().endStroke()
    return
  }
  const terrain = useStore.getState().project.terrain
  const hit = clampBrushHit(point, terrain)
  if (!hit) return
  armed = true
  if (phase === 'down') {
    painting = true
    target = sampleHeight(terrain, hit.x, hit.y)
    resetDabGap()
    useStore.getState().beginStroke('Sculpt terrain')
  }
  if (!painting || !allowDab()) return
  const brush = getBrush()
  const amount = dabStrength(brush.strength, lastDabGap())
  const mode = effectiveSculpt(brush.sculpt, brush.invert)
  useStore.getState().apply('Sculpt terrain', (draft) => {
    const terrain = draft.terrain
    if (!terrain) return
    if (mode === 'raise') raise(terrain, hit, brush.radius, amount, brush.falloff)
    else if (mode === 'lower') lower(terrain, hit, brush.radius, amount, brush.falloff)
    else if (mode === 'flatten') flatten(terrain, hit, brush.radius, target, brush.strength, brush.falloff)
    else smooth(terrain, hit, brush.radius, brush.strength, brush.falloff)
  })
}

registerShortcut({
  id: 'tool-sculpt',
  keys: 'h',
  description: 'Sculpt terrain',
  run: () => useStore.getState().setTool('terrain-sculpt'),
})

registerTool({
  id: 'terrain-sculpt',
  label: 'Shape ground',
  shortcut: 'H',
  group: 'outside',
  cursor: 'crosshair',
  icon: icon('<path d="M3 17c3-1 4-6 7-6s3 4 6 4 4-3 5-4"/><path d="M4 20h16"/>'),
  activate() {
    painting = false
    armed = false
  },
  deactivate() {
    painting = false
    armed = false
    useStore.getState().endStroke()
  },
  onPointerDown(ctx) {
    terrainPointer('down', ctx.raw, ctx.shift)
  },
  onPointerMove(ctx) {
    terrainPointer('move', ctx.raw, ctx.shift)
  },
  onKeyDown(ctx) {
    if (ctx.meta || ctx.ctrl || ctx.alt) return
    const brush = getBrush()
    if (ctx.key === '[') setBrush({ radius: brush.radius - 0.5 })
    else if (ctx.key === ']') setBrush({ radius: brush.radius + 0.5 })
    else if (ctx.key === '-') setBrush({ strength: brush.strength - 0.05 })
    else if (ctx.key === '=') setBrush({ strength: brush.strength + 0.05 })
    else return
    ctx.handled = true
  },
  onPointerUp() {
    terrainPointer('up', { x: 0, y: 0 })
  },
  drawOverlay(ctx2d, ctx) {
    if (!armed) return
    const brush = getBrush()
    const toScreen = (p: Vec2) => ctx.transform.worldToScreen(p)
    ctx2d.save()
    ctx2d.strokeStyle = '#3FB8AF'
    ctx2d.lineWidth = 1.5
    strokeCircle(ctx2d, toScreen, ctx.raw, brush.radius)
    // Inner ring: where the falloff drops to about half.
    const inner = brush.falloff === 'sharp' ? 0.5 : brush.falloff === 'smooth' ? 0.7 : 0
    if (inner > 0) {
      ctx2d.globalAlpha = 0.55
      ctx2d.setLineDash([4, 4])
      strokeCircle(ctx2d, toScreen, ctx.raw, brush.radius * inner)
      ctx2d.setLineDash([])
      ctx2d.globalAlpha = 1
    }
    const c = toScreen(ctx.raw)
    ctx2d.fillStyle = '#3FB8AF'
    ctx2d.font = '600 14px system-ui, sans-serif'
    ctx2d.textAlign = 'center'
    ctx2d.textBaseline = 'middle'
    ctx2d.fillText(GLYPH[effectiveSculpt(brush.sculpt, ctx.shift || brush.invert)], c.x, c.y)
    ctx2d.restore()
  },
})
