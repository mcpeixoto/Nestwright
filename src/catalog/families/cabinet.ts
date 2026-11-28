import type * as THREE from 'three'
import { clamp, group, handle, matOf, roundedBox } from '../parts'
import type { BuildContext } from '../types'

export interface CabinetOptions {
  /** 0..6 side by side, each gets a handle. */
  doors: number
  /** 0..6 stacked above the doors (0.18 m each, at most 40 % of the body height). */
  drawers: number
  handle: 'bar' | 'knob' | 'groove' | 'none'
  /** Metres, 0 = none. Default 0.08. */
  plinth?: number
  slots?: { body?: string; front?: string; handle?: string }
}

const FRONT_T = 0.018
const GAP = 0.004
/** How far each handle style reaches in front of its centre. */
const HANDLE_REACH = { bar: 0.008, knob: 0.014, groove: 0.004 } as const

export function buildCabinet(ctx: BuildContext, opts: CabinetOptions): THREE.Group {
  const { w, d, h } = ctx.size
  const g = group()
  const bodySlot = opts.slots?.body ?? 'body'
  const frontSlot = opts.slots?.front ?? 'front'
  const handleSlot = opts.slots?.handle ?? 'handle'
  const bodyMat = matOf(ctx, bodySlot)
  const frontMat = matOf(ctx, frontSlot)
  const handleMat = matOf(ctx, handleSlot)
  const doors = clamp(Math.round(opts.doors), 0, 6)
  const drawers = clamp(Math.round(opts.drawers), 0, 6)
  const plinth = clamp(opts.plinth ?? 0.08, 0, h * 0.3)
  const bodyH = h - plinth

  roundedBox(g, bodyMat, bodySlot, w, bodyH, d - 0.02, 0, plinth + bodyH / 2, -0.01, 0.006)
  if (plinth > 0) {
    roundedBox(g, bodyMat, bodySlot, w - 0.04, plinth, d - 0.06, 0, plinth / 2, -0.03, 0.002)
  }

  const frontZ = d / 2 - FRONT_T / 2
  const style = opts.handle
  const handleZ = style === 'none' ? 0 : Math.min(d / 2 + 0.012, d / 2 - HANDLE_REACH[style])
  const addHandle = (x: number, y: number, vertical: boolean) => {
    if (style !== 'none') handle(g, handleMat, handleSlot, style, x, y, handleZ, vertical)
  }

  const bandH = drawers > 0 ? Math.min(drawers * 0.18, 0.4 * bodyH) : 0
  const frontW = w - 2 * GAP

  if (drawers > 0) {
    const rowH = (bandH - GAP * (drawers + 1)) / drawers
    for (let i = 0; i < drawers; i++) {
      const y = h - GAP - rowH / 2 - i * (rowH + GAP)
      roundedBox(g, frontMat, frontSlot, frontW, rowH, FRONT_T, 0, y, frontZ, 0.003)
      addHandle(0, y, false)
    }
  }

  if (doors > 0) {
    const top = h - bandH - GAP
    const bottom = plinth + GAP
    const doorH = Math.max(top - bottom, 0.004)
    const doorW = (frontW - GAP * (doors - 1)) / doors
    const y = bottom + doorH / 2
    const handleY = clamp(top - 0.1, bottom + 0.07, top - 0.07)
    for (let i = 0; i < doors; i++) {
      const x = -frontW / 2 + doorW / 2 + i * (doorW + GAP)
      roundedBox(g, frontMat, frontSlot, doorW, doorH, FRONT_T, x, y, frontZ, 0.003)
      const inset = Math.max(doorW / 2 - 0.04, 0)
      addHandle(x + (x <= 1e-6 ? inset : -inset), doorH > 0.2 ? handleY : y, true)
    }
  }
  return g
}
