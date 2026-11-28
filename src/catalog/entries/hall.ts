import type { CatalogEntry } from '../types'
import { buildCabinet } from '../families'
import { cushion, cylinder, fourLegs, group, matOf, roundedBox } from '../parts'
import { registerEntries } from '../registry'

const ref = (id: string) => ({ id })

const entries: CatalogEntry[] = [
  {
    id: 'coat-rack',
    name: 'Coat rack',
    category: 'hall',
    tags: ['hall', 'storage'],
    defaultSize: { w: 0.8, d: 0.25, h: 1.8 },
    price: 95,
    againstWall: true,
    materialSlots: { frame: ref('metal-black'), shelf: ref('oak-planks') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const frame = matOf(ctx, 'frame')
      for (const sx of [-1, 1]) {
        cylinder(g, frame, 'frame', 0.012, h, sx * (w / 2 - 0.02), h / 2, -d / 2 + 0.02)
      }
      roundedBox(g, matOf(ctx, 'shelf'), 'shelf', w, 0.02, d, 0, h * 0.92, 0)
      cylinder(g, frame, 'frame', 0.01, w - 0.04, 0, h * 0.85, 0, 'x')
      for (let i = 0; i < 5; i++) {
        const x = -w * 0.4 + (i * w * 0.8) / 4
        cylinder(g, frame, 'frame', 0.006, d * 0.4, x, h * 0.85, d * 0.1, 'z')
      }
      return g
    },
  },
  {
    id: 'shoe-cabinet',
    name: 'Shoe cabinet',
    category: 'hall',
    tags: ['hall', 'storage'],
    defaultSize: { w: 0.8, d: 0.3, h: 1.0 },
    surface: { height: 1.0 },
    price: 210,
    againstWall: true,
    materialSlots: { body: ref('oak-planks'), front: ref('plaster-white'), handle: ref('metal-black') },
    build: (ctx) => buildCabinet(ctx, { doors: 0, drawers: 3, handle: 'groove', plinth: 0.05 }),
  },
  {
    id: 'console-table',
    name: 'Console table',
    category: 'hall',
    tags: ['hall', 'table'],
    roomTags: ['hall', 'living'],
    defaultSize: { w: 1.1, d: 0.35, h: 0.8 },
    surface: { height: 0.8 },
    price: 240,
    againstWall: true,
    materialSlots: { top: ref('walnut-planks'), legs: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'top'), 'top', w, 0.03, d, 0, h - 0.015, 0)
      fourLegs(g, matOf(ctx, 'legs'), 'legs', w, d, h - 0.03, 0.015)
      return g
    },
  },
  {
    id: 'hall-bench',
    name: 'Hall bench',
    category: 'hall',
    tags: ['hall', 'seating'],
    defaultSize: { w: 1.0, d: 0.4, h: 0.45 },
    price: 170,
    materialSlots: { seat: ref('boucle'), frame: ref('oak-planks') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'frame'), 'frame', w, h - 0.06, d, 0, (h - 0.06) / 2, 0)
      cushion(g, matOf(ctx, 'seat'), 'seat', w - 0.02, 0.06, d - 0.02, 0, h - 0.03, 0)
      return g
    },
  },
  {
    id: 'key-shelf',
    name: 'Key shelf',
    category: 'hall',
    tags: ['hall', 'storage'],
    defaultSize: { w: 0.4, d: 0.1, h: 0.12 },
    price: 35,
    mount: 'wall',
    mountHeight: 1.4,
    materialSlots: { shelf: ref('oak-planks'), metal: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const shelf = matOf(ctx, 'shelf')
      roundedBox(g, shelf, 'shelf', w, 0.02, d, 0, h - 0.01, 0)
      roundedBox(g, shelf, 'shelf', w, h - 0.02, 0.012, 0, (h - 0.02) / 2, -d / 2 + 0.006)
      const metal = matOf(ctx, 'metal')
      for (let i = 0; i < 4; i++) {
        const x = -w * 0.3 + (i * w * 0.6) / 3
        cylinder(g, metal, 'metal', 0.004, d * 0.5, x, h * 0.4, 0, 'z')
      }
      return g
    },
  },
  {
    id: 'wall-mirror',
    name: 'Wall mirror',
    category: 'hall',
    tags: ['hall', 'mirror'],
    defaultSize: { w: 0.6, d: 0.04, h: 1.2 },
    price: 120,
    mount: 'wall',
    mountHeight: 0.6,
    materialSlots: { frame: ref('oak-planks'), mirror: ref('mirror') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'frame'), 'frame', w, h, d, 0, h / 2, 0, 0.004)
      roundedBox(g, matOf(ctx, 'mirror'), 'mirror', w - 0.06, h - 0.06, 0.006, 0, h / 2, d / 2 - 0.003, 0)
      return g
    },
  },
]

registerEntries(entries)
