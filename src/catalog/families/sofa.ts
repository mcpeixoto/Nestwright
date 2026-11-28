import type * as THREE from 'three'
import { clamp, cushion, cylinder, fourLegs, group, matOf, roundedBox } from '../parts'
import type { BuildContext } from '../types'

export interface SofaOptions {
  /** 1..6 seat cushions, each with its own back cushion. */
  seats: number
  arms: 'square' | 'rolled' | 'none'
  slots?: { fabric?: string; legs?: string }
}

const LEG_H = 0.08

export function buildSofa(ctx: BuildContext, opts: SofaOptions): THREE.Group {
  const { w, d, h } = ctx.size
  const g = group()
  const fabricSlot = opts.slots?.fabric ?? 'fabric'
  const legsSlot = opts.slots?.legs ?? 'legs'
  const fabric = matOf(ctx, fabricSlot)
  const seats = clamp(Math.round(opts.seats), 1, 6)
  const armW = opts.arms === 'none' ? 0 : Math.min(0.22, w * 0.12)
  const legH = Math.min(LEG_H, h * 0.15)

  fourLegs(g, matOf(ctx, legsSlot), legsSlot, w, d, legH)
  const baseTop = Math.max(0.4 * h, legH + 0.02)
  cushion(g, fabric, fabricSlot, w, baseTop - legH, d, 0, (legH + baseTop) / 2, 0)

  const backD = Math.min(0.22, d * 0.25)
  const innerW = w - 2 * armW
  const seatW = innerW / seats
  const seatH = Math.min(0.14, h * 0.2)
  const seatD = d - backD
  const seatZ = -d / 2 + backD + seatD / 2
  const backH = h - baseTop
  for (let i = 0; i < seats; i++) {
    const x = -innerW / 2 + seatW / 2 + i * seatW
    const seat = cushion(g, fabric, fabricSlot, seatW - 0.01, seatH, seatD, x, baseTop + seatH / 2, seatZ)
    seat.userData.part = 'seat'
    const back = cushion(g, fabric, fabricSlot, seatW - 0.01, backH, backD, x, baseTop + backH / 2, -d / 2 + backD / 2)
    back.userData.part = 'back'
  }

  if (armW > 0) {
    const armTop = Math.max(0.72 * h, baseTop + seatH)
    for (const side of [-1, 1]) {
      const x = side * (w / 2 - armW / 2)
      if (opts.arms === 'rolled') {
        const r = armW / 2
        const boxTop = armTop - r
        roundedBox(g, fabric, fabricSlot, armW, boxTop - legH, d, x, (legH + boxTop) / 2, 0, 0.02)
        const roll = cylinder(g, fabric, fabricSlot, r, d, x, boxTop, 0, 'z', 16)
        roll.userData.part = 'arm'
      } else {
        const arm = cushion(g, fabric, fabricSlot, armW, armTop - legH, d, x, (legH + armTop) / 2, 0)
        arm.userData.part = 'arm'
      }
    }
  }
  return g
}
