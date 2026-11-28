import type { CatalogEntry } from '../types'
import { buildCabinet, buildShelfUnit } from '../families'
import { clamp, cylinder, group, matOf, occupy, paramNum, roundedBox } from '../parts'
import { registerEntries } from '../registry'

const ref = (id: string) => ({ id })

const WARDROBE_DOORS: Record<string, number> = { 'Narrow 100': 2, 'Standard 150': 3, 'Wide 200': 4 }

const entries: CatalogEntry[] = [
  {
    id: 'wardrobe-modular',
    name: 'Modular wardrobe',
    category: 'storage',
    tags: ['storage'],
    defaultSize: { w: 1.5, d: 0.6, h: 2.2 },
    price: 890,
    againstWall: true,
    materialSlots: { body: ref('oak-veneer'), front: ref('plaster-white'), handle: ref('metal-black') },
    params: [{ key: 'width', label: 'Width preset', kind: 'enum', options: ['Narrow 100', 'Standard 150', 'Wide 200'], default: 'Standard 150' }],
    build: (ctx) => {
      const doors = WARDROBE_DOORS[String(ctx.params.width ?? 'Standard 150')] ?? 3
      return buildCabinet(ctx, { doors, drawers: 0, handle: 'bar', plinth: 0.06 })
    },
  },
  {
    id: 'bookcase-open',
    name: 'Open bookcase',
    category: 'storage',
    tags: ['storage'],
    defaultSize: { w: 0.9, d: 0.35, h: 1.9 },
    price: 320,
    materialSlots: { frame: ref('oak-planks'), shelf: ref('oak-planks') },
    params: [{ key: 'shelves', label: 'Shelves', kind: 'number', min: 1, max: 8, step: 1, default: 4 }],
    build: (ctx) =>
      buildShelfUnit(ctx, { shelves: Math.round(clamp(paramNum(ctx.params, 'shelves', 4), 1, 8)), backPanel: false }),
  },
  {
    id: 'garage-shelving',
    name: 'Garage shelving',
    category: 'storage',
    tags: ['storage'],
    defaultSize: { w: 1.2, d: 0.45, h: 1.8 },
    price: 140,
    materialSlots: { frame: ref('steel-brushed'), shelf: ref('oak-planks') },
    build: (ctx) => buildShelfUnit(ctx, { shelves: 4, backPanel: false, sideThickness: 0.03 }),
  },
  {
    id: 'bike-rack',
    name: 'Wall bike rack',
    category: 'storage',
    tags: ['storage'],
    defaultSize: { w: 0.5, d: 0.35, h: 0.3 },
    price: 40,
    mount: 'wall',
    mountHeight: 1.6,
    materialSlots: { metal: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      roundedBox(g, metal, 'metal', w * 0.3, h, 0.02, 0, h / 2, -d / 2 + 0.01)
      for (const x of [-w * 0.35, w * 0.35]) cylinder(g, metal, 'metal', 0.012, d - 0.02, x, h * 0.7, 0, 'z')
      cylinder(g, metal, 'metal', 0.012, w * 0.7, 0, h * 0.7, d / 2 - 0.012, 'x')
      occupy(g, ctx.size)
      return g
    },
  },
  {
    id: 'tall-cupboard',
    name: 'Tall cupboard',
    category: 'storage',
    tags: ['storage'],
    defaultSize: { w: 0.8, d: 0.4, h: 2.0 },
    price: 420,
    againstWall: true,
    materialSlots: { body: ref('plaster-white'), front: ref('plaster-white'), handle: ref('metal-brass') },
    build: (ctx) => buildCabinet(ctx, { doors: 2, drawers: 0, handle: 'knob', plinth: 0.08 }),
  },
]

registerEntries(entries)
