import type * as THREE from 'three'
import { buildCabinet } from '../families'
import { cylinder, glassPane, group, matOf, roundedBox, torusRing } from '../parts'
import { registerEntries } from '../registry'
import type { BuildContext, CatalogEntry } from '../types'

const ref = (id: string) => ({ id })

/** Base cabinet + worktop + basin + tap. The item height includes the tap (0.3 m at full size). */
function sinkUnit(ctx: BuildContext, doors: number): THREE.Group {
  const { w, d, h } = ctx.size
  const tapH = Math.min(0.3, h * 0.4)
  const base = h - tapH
  const g = buildCabinet(
    { ...ctx, size: { ...ctx.size, h: base } },
    { doors, drawers: 0, handle: 'bar', plinth: 0.1, slots: { body: 'body', front: 'front', handle: 'metal' } },
  )
  const metal = matOf(ctx, 'metal')
  roundedBox(g, matOf(ctx, 'top'), 'top', w, 0.04, d, 0, base + 0.02, 0, 0.004)
  roundedBox(g, metal, 'metal', w * 0.7, 0.012, d * 0.6, 0, base + 0.046, 0, 0.004)
  const tapLen = tapH - 0.04
  cylinder(g, metal, 'metal', 0.012, tapLen, 0, base + 0.04 + tapLen / 2, -d * 0.3, 'y', 10)
  cylinder(g, metal, 'metal', 0.01, d * 0.3, 0, h - 0.01, -d * 0.15, 'z', 10)
  return g
}

const entries: CatalogEntry[] = [
  {
    id: 'dishwasher',
    name: 'Dishwasher',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.6, d: 0.6, h: 0.85 },
    price: 520,
    materialSlots: { front: ref('steel-brushed'), body: ref('plaster-white'), handle: ref('chrome') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = buildCabinet(ctx, { doors: 1, drawers: 0, handle: 'bar', plinth: 0.1, slots: { body: 'body', front: 'front', handle: 'handle' } })
      roundedBox(g, matOf(ctx, 'front'), 'front', w * 0.9, 0.04, 0.01, 0, h - 0.03, d / 2 - 0.005, 0.002)
      return g
    },
  },
  {
    id: 'oven-single',
    name: 'Single oven',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.6, d: 0.58, h: 0.6 },
    price: 640,
    materialSlots: { body: ref('metal-black'), glass: ref('glass'), metal: ref('chrome') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      roundedBox(g, matOf(ctx, 'body'), 'body', w, h, d, 0, h / 2, 0, 0.008)
      glassPane(g, matOf(ctx, 'glass'), 'glass', w * 0.8, h * 0.55, 0.01, 0, h * 0.45, d / 2 - 0.01, 0.3)
      cylinder(g, metal, 'metal', 0.01, w * 0.8, 0, h * 0.78, d / 2 - 0.012, 'x', 8)
      for (const x of [-w * 0.3, w * 0.3]) cylinder(g, metal, 'metal', 0.014, 0.02, x, h * 0.9, d / 2 - 0.012, 'z', 12)
      return g
    },
  },
  {
    id: 'hob-4',
    name: 'Hob, 4 rings',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.6, d: 0.52, h: 0.05 },
    price: 380,
    materialSlots: { top: ref('metal-black'), metal: ref('steel-brushed') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const tube = 0.006
      const plateH = Math.max(h - 2 * tube, 0.004)
      roundedBox(g, matOf(ctx, 'top'), 'top', w, plateH, d, 0, plateH / 2, 0, 0.004)
      const radius = Math.min(w, d) * 0.14
      for (const x of [-w * 0.25, w * 0.25]) {
        for (const z of [-d * 0.22, d * 0.22]) torusRing(g, matOf(ctx, 'metal'), 'metal', radius, tube, x, h - tube, z)
      }
      return g
    },
  },
  {
    id: 'range-cooker-90',
    name: 'Range cooker 90',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.9, d: 0.6, h: 0.9 },
    price: 2200,
    materialSlots: { body: ref('paint-charcoal'), metal: ref('steel-brushed'), glass: ref('glass') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      roundedBox(g, matOf(ctx, 'body'), 'body', w, h * 0.95, d, 0, h * 0.475, 0, 0.008)
      roundedBox(g, metal, 'metal', w, h * 0.05, d, 0, h * 0.975, 0, 0.004)
      for (const x of [-w * 0.23, w * 0.23]) {
        glassPane(g, matOf(ctx, 'glass'), 'glass', w * 0.42, h * 0.5, 0.01, x, h * 0.38, d / 2 - 0.01, 0.3)
      }
      cylinder(g, metal, 'metal', 0.012, w * 0.95, 0, h * 0.72, d / 2 - 0.012, 'x', 10)
      for (let i = 0; i < 5; i++) cylinder(g, metal, 'metal', 0.014, 0.02, -w * 0.4 + i * w * 0.2, h * 0.86, d / 2 - 0.012, 'z', 12)
      return g
    },
  },
  {
    id: 'island-hood',
    name: 'Island hood',
    category: 'appliances',
    tags: ['appliance'],
    mount: 'ceiling',
    defaultSize: { w: 0.9, d: 0.5, h: 0.6 },
    price: 780,
    materialSlots: { body: ref('steel-brushed'), glass: ref('glass') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const body = matOf(ctx, 'body')
      // Chimney runs from the canopy top to the ceiling so it never floats.
      roundedBox(g, body, 'body', w * 0.3, h * 0.88, d * 0.4, 0, h * 0.56, 0, 0.006)
      roundedBox(g, body, 'body', w, h * 0.12, d, 0, h * 0.06, 0, 0.008)
      glassPane(g, matOf(ctx, 'glass'), 'glass', w, 0.01, d * 0.6, 0, h * 0.13, d * 0.1, 0.3)
      return g
    },
  },
  {
    id: 'sink-unit-60',
    name: 'Sink unit 60',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.6, d: 0.6, h: 1.2 },
    price: 420,
    materialSlots: { body: ref('plaster-white'), front: ref('oak-planks'), top: ref('quartz-worktop'), metal: ref('chrome') },
    build: (ctx) => sinkUnit(ctx, 1),
  },
  {
    id: 'sink-unit-80',
    name: 'Sink unit 80',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.8, d: 0.6, h: 1.2 },
    price: 520,
    materialSlots: { body: ref('plaster-white'), front: ref('oak-planks'), top: ref('quartz-worktop'), metal: ref('chrome') },
    build: (ctx) => sinkUnit(ctx, 2),
  },
  {
    id: 'fridge-freezer',
    name: 'Fridge-freezer',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.6, d: 0.65, h: 1.85 },
    price: 820,
    materialSlots: { body: ref('steel-brushed'), metal: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      roundedBox(g, matOf(ctx, 'body'), 'body', w, h, d, 0, h / 2, 0, 0.01)
      roundedBox(g, metal, 'metal', w, 0.006, 0.01, 0, h * 0.38, d / 2 - 0.005, 0)
      cylinder(g, metal, 'metal', 0.012, h * 0.2, w * 0.36, h * 0.55, d / 2 - 0.012, 'y', 8)
      cylinder(g, metal, 'metal', 0.012, h * 0.12, w * 0.36, h * 0.2, d / 2 - 0.012, 'y', 8)
      return g
    },
  },
  {
    id: 'fridge-under-counter',
    name: 'Under-counter fridge',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.6, d: 0.6, h: 0.85 },
    price: 360,
    materialSlots: { body: ref('plaster-white'), metal: ref('chrome') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'body'), 'body', w, h, d, 0, h / 2, 0, 0.01)
      cylinder(g, matOf(ctx, 'metal'), 'metal', 0.01, h * 0.3, w * 0.36, h * 0.6, d / 2 - 0.012, 'y', 8)
      return g
    },
  },
  {
    id: 'wine-fridge',
    name: 'Wine fridge',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.6, d: 0.6, h: 0.85 },
    price: 690,
    materialSlots: { body: ref('metal-black'), glass: ref('glass'), metal: ref('chrome') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'body'), 'body', w, h, d, 0, h / 2, 0, 0.008)
      glassPane(g, matOf(ctx, 'glass'), 'glass', w * 0.85, h * 0.8, 0.01, 0, h * 0.5, d / 2 - 0.01, 0.3)
      for (let i = 0; i < 4; i++) {
        roundedBox(g, matOf(ctx, 'metal'), 'metal', w * 0.8, 0.008, 0.02, 0, h * (0.2 + i * 0.17), d / 2 - 0.03, 0)
      }
      return g
    },
  },
  {
    id: 'washer-dryer',
    name: 'Washer-dryer',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 0.6, d: 0.6, h: 0.85 },
    price: 640,
    materialSlots: { body: ref('plaster-white'), door: ref('chrome') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const door = matOf(ctx, 'door')
      roundedBox(g, matOf(ctx, 'body'), 'body', w, h, d, 0, h / 2, 0, 0.01)
      torusRing(g, door, 'door', Math.min(w, h) * 0.22, 0.015, 0, h * 0.48, d / 2 - 0.01, false)
      roundedBox(g, door, 'door', w * 0.7, h * 0.06, 0.015, 0, h * 0.82, d / 2 - 0.012, 0)
      torusRing(g, door, 'door', Math.min(w, h) * 0.08, 0.008, w * 0.3, h * 0.82, d / 2 - 0.01, false)
      return g
    },
  },
  {
    id: 'chest-freezer',
    name: 'Chest freezer',
    category: 'appliances',
    tags: ['appliance'],
    againstWall: true,
    defaultSize: { w: 1.0, d: 0.6, h: 0.85 },
    price: 430,
    materialSlots: { body: ref('plaster-white'), metal: ref('metal-black') },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const bodyH = h - 0.03
      roundedBox(g, matOf(ctx, 'body'), 'body', w, bodyH, d - 0.02, 0, bodyH / 2, -0.01, 0.01)
      roundedBox(g, matOf(ctx, 'body'), 'body', w, 0.03, d, 0, h - 0.015, 0, 0.006)
      cylinder(g, matOf(ctx, 'metal'), 'metal', 0.01, w * 0.3, 0, h - 0.045, d / 2 - 0.01, 'x', 8)
      return g
    },
  },
]

registerEntries(entries)
