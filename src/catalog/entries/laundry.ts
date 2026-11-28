import type { CatalogEntry } from '../types'
import { buildCabinet } from '../families'
import { cylinder, group, matOf, roundedBox } from '../parts'
import { registerEntries } from '../registry'

const ref = (id: string) => ({ id })

const LEG_TILT = 0.35

const entries: CatalogEntry[] = [
  {
    id: 'utility-sink',
    name: 'Utility sink',
    category: 'laundry',
    tags: ['laundry', 'sink'],
    defaultSize: { w: 0.6, d: 0.5, h: 0.9 },
    price: 240,
    againstWall: true,
    materialSlots: { body: ref('plaster-white'), metal: ref('chrome') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      roundedBox(g, matOf(ctx, 'body'), 'body', w, 0.25, d, 0, h - 0.3 - 0.125, 0)
      for (const sx of [-1, 1]) {
        cylinder(g, metal, 'metal', 0.02, h - 0.55, sx * w * 0.4, (h - 0.55) / 2, 0)
      }
      cylinder(g, metal, 'metal', 0.012, 0.28, 0, h - 0.16, -d * 0.3)
      cylinder(g, metal, 'metal', 0.01, d * 0.3, 0, h - 0.01, -d * 0.15, 'z')
      return g
    },
  },
  {
    id: 'ironing-board',
    name: 'Ironing board',
    category: 'laundry',
    tags: ['laundry'],
    defaultSize: { w: 1.2, d: 0.35, h: 0.85 },
    price: 60,
    materialSlots: { top: ref('fabric-linen'), legs: ref('steel-brushed') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'top'), 'top', w, 0.03, d, 0, h - 0.015, 0, 0.01)
      const legs = matOf(ctx, 'legs')
      const legH = h - 0.03
      for (const tilt of [-LEG_TILT, LEG_TILT]) {
        const leg = cylinder(g, legs, 'legs', 0.012, legH / Math.cos(LEG_TILT), 0, legH / 2, 0, 'y')
        leg.rotation.z = tilt
      }
      return g
    },
  },
  {
    id: 'drying-rack',
    name: 'Drying rack',
    category: 'laundry',
    tags: ['laundry'],
    defaultSize: { w: 1.0, d: 0.55, h: 1.0 },
    price: 45,
    materialSlots: { metal: ref('steel-brushed') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          cylinder(g, metal, 'metal', 0.008, h, sx * (w / 2 - 0.01), h / 2, sz * (d / 2 - 0.01))
        }
      }
      for (let i = 0; i < 6; i++) {
        const z = (i % 2 === 0 ? -1 : 1) * d * 0.25
        cylinder(g, metal, 'metal', 0.006, w - 0.02, 0, h * (0.3 + i * 0.12), z, 'x')
      }
      return g
    },
  },
  {
    id: 'utility-cupboard',
    name: 'Tall utility cupboard',
    category: 'laundry',
    tags: ['laundry', 'storage'],
    defaultSize: { w: 0.6, d: 0.4, h: 2.0 },
    price: 380,
    againstWall: true,
    materialSlots: { body: ref('plaster-white'), front: ref('plaster-white'), handle: ref('metal-black') },
    build: (ctx) => buildCabinet(ctx, { doors: 1, drawers: 0, handle: 'bar', plinth: 0.08 }),
  },
]

registerEntries(entries)
