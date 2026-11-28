import type { CatalogEntry } from '../types'
import { buildBed, buildShelfUnit } from '../families'
import { cushion, cylinder, fourLegs, group, lathe, matOf, roundedBox } from '../parts'
import { registerEntries } from '../registry'

const ref = (id: string) => ({ id })

const entries: CatalogEntry[] = [
  {
    id: 'toddler-bed',
    name: 'Toddler bed',
    category: 'kids',
    tags: ['kids', 'sleep'],
    roomTags: ['kids'],
    defaultSize: { w: 1.5, d: 0.75, h: 0.6 },
    price: 260,
    materialSlots: { frame: ref('oak-whitewashed'), linen: ref('fabric-linen') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = buildBed(ctx, { headboard: 'panel', legHeight: 0.1, slots: { frame: 'frame', linen: 'linen', headboard: 'frame' } })
      roundedBox(g, matOf(ctx, 'frame'), 'frame', w * 0.6, 0.12, 0.02, -w * 0.1, h * 0.75, d / 2 - 0.01)
      return g
    },
  },
  {
    id: 'changing-table',
    name: 'Changing table',
    category: 'kids',
    tags: ['kids', 'storage'],
    defaultSize: { w: 0.9, d: 0.75, h: 1.0 },
    price: 320,
    materialSlots: { body: ref('oak-whitewashed'), pad: ref('fabric-linen') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = buildShelfUnit(
        { ...ctx, size: { w, d, h: h - 0.08 } },
        { shelves: 2, backPanel: true, slots: { frame: 'body', shelf: 'body' } },
      )
      cushion(g, matOf(ctx, 'pad'), 'pad', w - 0.04, 0.08, d - 0.04, 0, h - 0.04, 0)
      return g
    },
  },
  {
    id: 'toy-chest',
    name: 'Toy chest',
    category: 'kids',
    tags: ['kids', 'storage'],
    defaultSize: { w: 0.8, d: 0.4, h: 0.45 },
    price: 120,
    materialSlots: { body: ref('paint-sage'), lid: ref('oak-planks') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'body'), 'body', w, h - 0.03, d, 0, (h - 0.03) / 2, 0)
      roundedBox(g, matOf(ctx, 'lid'), 'lid', w, 0.03, d, 0, h - 0.015, 0, 0.006)
      return g
    },
  },
  {
    id: 'kids-desk',
    name: 'Kids desk',
    category: 'kids',
    tags: ['kids', 'table'],
    defaultSize: { w: 0.9, d: 0.5, h: 0.62 },
    surface: { height: 0.62 },
    price: 150,
    materialSlots: { top: ref('oak-whitewashed'), legs: ref('paint-terracotta') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'top'), 'top', w, 0.03, d, 0, h - 0.015, 0)
      fourLegs(g, matOf(ctx, 'legs'), 'legs', w, d, h - 0.03, 0.02)
      return g
    },
  },
  {
    id: 'high-chair',
    name: 'High chair',
    category: 'kids',
    tags: ['kids', 'seating'],
    defaultSize: { w: 0.5, d: 0.55, h: 0.95 },
    price: 110,
    materialSlots: { frame: ref('oak-planks'), seat: ref('fabric-linen') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const frame = matOf(ctx, 'frame')
      // Legs sit at the footprint corners so the bounds reach the full depth.
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          cylinder(g, frame, 'frame', 0.015, h * 0.62, sx * (w * 0.4), h * 0.31, sz * (d / 2 - 0.015))
        }
      }
      cushion(g, matOf(ctx, 'seat'), 'seat', w * 0.7, 0.05, d * 0.6, 0, h * 0.64, 0)
      // Back tops out at h.
      roundedBox(g, frame, 'frame', w * 0.7, h * 0.3, 0.02, 0, h * 0.85, -d * 0.28)
      roundedBox(g, frame, 'frame', w, 0.02, d * 0.4, 0, h * 0.8, d * 0.3)
      return g
    },
  },
  {
    id: 'play-tent',
    name: 'Play tent',
    category: 'kids',
    tags: ['kids', 'play'],
    defaultSize: { w: 1.1, d: 1.1, h: 1.3 },
    price: 80,
    materialSlots: { fabric: ref('fabric-linen'), pole: ref('oak-planks') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const profile = [[0, 0], [0.5, 0], [0.5, 0.05], [0.02, 1], [0, 1]] as const
      lathe(g, matOf(ctx, 'fabric'), 'fabric', profile, w, h * 0.95, d, 0, 0, 0)
      cylinder(g, matOf(ctx, 'pole'), 'pole', 0.012, h * 0.08, 0, h * 0.96, 0)
      return g
    },
  },
]

registerEntries(entries)
