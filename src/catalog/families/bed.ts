import type * as THREE from 'three'
import { clamp, cushion, fourLegs, group, matOf, roundedBox } from '../parts'
import type { BuildContext } from '../types'

export interface BedOptions {
  headboard: 'none' | 'panel' | 'upholstered' | 'slatted'
  legHeight?: number
  slots?: { frame?: string; linen?: string; headboard?: string }
}

const FRAME_H = 0.12
const MATTRESS_H = 0.22
const PILLOW_H = 0.08

export function buildBed(ctx: BuildContext, opts: BedOptions): THREE.Group {
  const { w, d, h } = ctx.size
  const g = group()
  const frameSlot = opts.slots?.frame ?? 'frame'
  const linenSlot = opts.slots?.linen ?? 'linen'
  const headSlot = opts.slots?.headboard ?? 'headboard'
  const frameMat = matOf(ctx, frameSlot)
  const linenMat = matOf(ctx, linenSlot)
  const headMat = ctx.materials[headSlot] ?? frameMat
  const kind = opts.headboard
  const headT = kind === 'none' ? 0 : Math.min(kind === 'upholstered' ? 0.1 : 0.06, d * 0.25)

  let legH = Math.max(opts.legHeight ?? 0.15, 0)
  let frameH = FRAME_H
  let mattH = MATTRESS_H
  let pillowH = PILLOW_H
  if (kind === 'none') {
    // The mattress top sets the height: keep the base under 60 % of it.
    const base = legH + frameH
    if (base > h * 0.6) {
      const k = (h * 0.6) / base
      legH *= k
      frameH *= k
    }
    mattH = h - legH - frameH
    pillowH = Math.min(PILLOW_H, mattH * 0.5)
  } else {
    // The headboard sets the height: everything else must fit under it.
    const stack = legH + frameH + mattH + pillowH
    if (stack > h) {
      const k = h / stack
      legH *= k
      frameH *= k
      mattH *= k
      pillowH *= k
    }
  }

  const bedD = d - headT
  const bedZ = headT / 2
  if (legH > 0.005) {
    const legs = group()
    fourLegs(legs, frameMat, frameSlot, w - 0.02, bedD - 0.02, legH, 0.025)
    legs.position.z = bedZ
    g.add(legs)
  }
  roundedBox(g, frameMat, frameSlot, w, frameH, bedD, 0, legH + frameH / 2, bedZ, 0.01)

  const mattW = Math.max(w - 0.08, 0.05)
  const mattD = Math.max(d - headT - 0.1, 0.05)
  const mattBottom = legH + frameH
  cushion(g, linenMat, linenSlot, mattW, mattH, mattD, 0, mattBottom + mattH / 2, bedZ)

  const pillowW = Math.max(mattW / 2 - 0.04, 0.04)
  const pillowD = Math.min(0.35, mattD * 0.3)
  const pillowZ = bedZ - mattD / 2 + pillowD / 2 + 0.03
  const pillowY = kind === 'none' ? h - pillowH / 2 : mattBottom + mattH + pillowH / 2
  for (const side of [-1, 1]) {
    cushion(g, linenMat, linenSlot, pillowW, pillowH, pillowD, side * (pillowW / 2 + 0.02), pillowY, pillowZ)
  }

  if (kind === 'none') return g
  const headZ = -d / 2 + headT / 2
  if (kind === 'panel') {
    roundedBox(g, headMat, headSlot, w, h, headT, 0, h / 2, headZ, 0.01)
  } else if (kind === 'upholstered') {
    const boardT = headT * 0.4
    roundedBox(g, frameMat, frameSlot, w, h, boardT, 0, h / 2, -d / 2 + boardT / 2, 0.008)
    const padH = Math.max(h - mattBottom - 0.03, 0.05)
    cushion(g, headMat, headSlot, w - 0.04, padH, headT - boardT, 0, h - 0.015 - padH / 2, -d / 2 + boardT + (headT - boardT) / 2)
  } else {
    const barW = clamp(w * 0.06, 0.03, 0.09)
    for (let i = 0; i < 5; i++) {
      const x = -w / 2 + barW / 2 + (i * (w - barW)) / 4
      roundedBox(g, headMat, headSlot, barW, h, headT, x, h / 2, headZ, 0.006)
    }
    const railH = Math.min(0.06, h * 0.1)
    roundedBox(g, headMat, headSlot, w, railH, headT, 0, h - railH / 2, headZ, 0.006)
  }
  return g
}
