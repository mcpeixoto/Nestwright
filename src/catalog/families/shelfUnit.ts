import type * as THREE from 'three'
import { clamp, group, matOf, roundedBox } from '../parts'
import type { BuildContext } from '../types'

export interface ShelfUnitOptions {
  /** 1..12 shelves; the bottom one sits on the floor. The top is extra. */
  shelves: number
  backPanel: boolean
  sideThickness?: number
  slots?: { frame?: string; shelf?: string }
}

const BACK_T = 0.012

export function buildShelfUnit(ctx: BuildContext, opts: ShelfUnitOptions): THREE.Group {
  const { w, d, h } = ctx.size
  const g = group()
  const frameSlot = opts.slots?.frame ?? 'frame'
  const shelfSlot = opts.slots?.shelf ?? 'shelf'
  const frameMat = matOf(ctx, frameSlot)
  const shelfMat = matOf(ctx, shelfSlot)
  const t = clamp(opts.sideThickness ?? 0.025, 0.006, Math.min(w / 4, h / 4))
  const shelves = clamp(Math.round(opts.shelves), 1, 12)
  const innerW = w - 2 * t
  const back = opts.backPanel ? BACK_T : 0
  const shelfD = d - back
  const shelfZ = back / 2

  for (const x of [-w / 2 + t / 2, w / 2 - t / 2]) {
    roundedBox(g, frameMat, frameSlot, t, h, d, x, h / 2, 0, 0.003)
  }
  roundedBox(g, shelfMat, shelfSlot, innerW, t, shelfD, 0, h - t / 2, shelfZ, 0.003)
  const step = (h - t) / shelves
  for (let i = 0; i < shelves; i++) {
    roundedBox(g, shelfMat, shelfSlot, innerW, t, shelfD, 0, t / 2 + i * step, shelfZ, 0.003)
  }
  if (opts.backPanel) {
    roundedBox(g, frameMat, frameSlot, innerW, h, BACK_T, 0, h / 2, -d / 2 + BACK_T / 2, 0.002)
  }
  return g
}
