import { translate } from '../../i18n'
import { layoutRun } from '../../model/builtins'
import { add, scale, sub } from '../../model/geometry'
import type { RunModuleType } from '../../model/types'
import { useSettings } from '../../settings'
import { registerPlanLayer } from '../layers'

const FILL = '#FFFDF8'
const STROKE = '#7A7065'
const ACCENT = '#C8643B'
/** The worktop lip sits this far behind the front edge. */
const LIP = 0.05
const FONT = 'ui-sans-serif, system-ui, sans-serif'

const labelOf = (value: string): string => value.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

/** Short plan label of a module type; literal keys so the i18n scanner sees them. */
export function moduleLabel(language: string, type: RunModuleType): string {
  switch (type) {
    case 'base-door':
      return translate(language, 'Base door')
    case 'base-drawers':
      return translate(language, 'Base drawers')
    case 'sink':
      return translate(language, 'Sink')
    case 'hob':
      return translate(language, 'Hob')
    case 'oven-tower':
      return translate(language, 'Oven tower')
    case 'fridge-tall':
      return translate(language, 'Tall fridge')
    case 'corner':
      return translate(language, 'Corner')
    case 'dishwasher':
      return translate(language, 'Dishwasher')
    case 'hinged-2':
      return translate(language, 'Hinged pair')
    case 'sliding':
      return translate(language, 'Sliding')
    case 'open-shelves':
      return translate(language, 'Open shelves')
    case 'drawers':
      return translate(language, 'Drawers')
    case 'basin-60':
      return translate(language, 'Basin 60')
    case 'basin-90':
      return translate(language, 'Basin 90')
    case 'vanity-drawers':
      return translate(language, 'Vanity drawers')
    default:
      return translate(language, labelOf(type))
  }
}

registerPlanLayer({
  id: 'runs',
  order: 32,
  draw(ctx2d, ctx) {
    const level = ctx.level
    if (!level?.runs?.length) return
    const language = useSettings.getState().language
    for (const run of level.runs) {
      const wall = level.walls.find((w) => w.id === run.wallId)
      if (!wall) continue
      const selected = ctx.selection.includes(run.id)
      for (const rect of layoutRun(run, wall).rects) {
        const pts = rect.corners.map((p) => ctx.worldToScreen(p))
        ctx2d.save()
        ctx2d.beginPath()
        pts.forEach((p, i) => (i === 0 ? ctx2d.moveTo(p.x, p.y) : ctx2d.lineTo(p.x, p.y)))
        ctx2d.closePath()
        ctx2d.fillStyle = FILL
        ctx2d.fill()
        ctx2d.strokeStyle = selected ? ACCENT : STROKE
        ctx2d.lineWidth = selected ? 2 : 1
        ctx2d.stroke()
        // Worktop lip: a line LIP behind the front edge (corners 3 → 2).
        const [backL, , frontR, frontL] = rect.corners
        if (backL && frontR && frontL) {
          const depth = Math.hypot(frontL.x - backL.x, frontL.y - backL.y) || 1
          const back = scale(sub(backL, frontL), LIP / depth)
          ctx2d.strokeStyle = STROKE
          ctx2d.lineWidth = 1
          ctx2d.beginPath()
          // Sliding wardrobes run on two tracks: a second line halfway to the front.
          const sliding = run.kind === 'wardrobe' && run.wardrobe?.doors !== undefined && run.wardrobe.doors !== 'hinged'
          for (const t of sliding ? [1, 0.5] : [1]) {
            const a = ctx.worldToScreen(add(frontL, scale(back, t)))
            const b = ctx.worldToScreen(add(frontR, scale(back, t)))
            ctx2d.moveTo(a.x, a.y)
            ctx2d.lineTo(b.x, b.y)
          }
          ctx2d.stroke()
        }
        const p0 = pts[0]
        const p1 = pts[1]
        if ((rect.module.type === 'basin-60' || rect.module.type === 'basin-90') && p0 && p1) {
          // Basin bowl, 0.45 × 0.35 m, as in 3D.
          const perMetre = Math.hypot(p1.x - p0.x, p1.y - p0.y) / (rect.width || 1)
          const c = ctx.worldToScreen(rect.centre)
          ctx2d.strokeStyle = STROKE
          ctx2d.lineWidth = 1
          ctx2d.beginPath()
          ctx2d.ellipse(c.x, c.y, 0.225 * perMetre, 0.175 * perMetre, Math.atan2(p1.y - p0.y, p1.x - p0.x), 0, Math.PI * 2)
          ctx2d.stroke()
        }
        const wide = p0 && p1 ? Math.hypot(p1.x - p0.x, p1.y - p0.y) : 0
        if (wide >= 24) {
          const c = ctx.worldToScreen(rect.centre)
          ctx2d.font = `10px ${FONT}`
          ctx2d.textAlign = 'center'
          ctx2d.textBaseline = 'middle'
          ctx2d.fillStyle = '#3a342c'
          ctx2d.fillText(moduleLabel(language, rect.module.type), c.x, c.y, wide - 4)
        }
        ctx2d.restore()
      }
    }
  },
})
