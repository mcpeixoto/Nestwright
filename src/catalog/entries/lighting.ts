import type { CatalogEntry } from '../types'
import { clamp, cylinder, ellipsoid, group, markShade, matOf, roundedBox, torusRing } from '../parts'
import { registerEntries } from '../registry'

const ref = (id: string) => ({ id })

const entries: CatalogEntry[] = [
  {
    id: 'ceiling-light',
    name: 'Ceiling light',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 0.48, d: 0.48, h: 0.22 },
    price: 90,
    materialSlots: { shade: ref('plaster-white'), metal: ref('metal-brass') },
    mount: 'ceiling',
    light: { color: '#fff4e0', intensity: 40, lumens: 1000, kelvin: 3000, distance: 8, offsetY: 0.08 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const canopy = cylinder(g, matOf(ctx, 'metal'), 'metal', 0.5, h * 0.2, 0, h - h * 0.1, 0, 'y', 16)
      canopy.scale.set(w * 0.45, 1, d * 0.45)
      const shade = cylinder(g, matOf(ctx, 'shade'), 'shade', 0.5, h * 0.7, 0, h * 0.4, 0, 'y', 20)
      shade.scale.set(w, 1, d)
      markShade(shade)
      return g
    },
  },
  {
    id: 'wall-sconce',
    name: 'Wall sconce',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 0.16, d: 0.22, h: 0.28 },
    price: 70,
    materialSlots: { shade: ref('fabric-linen'), metal: ref('metal-brass') },
    mount: 'wall',
    mountHeight: 1.55,
    light: { color: '#ffe0b8', intensity: 12, lumens: 400, kelvin: 2700, distance: 4, offsetY: 0.12 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'metal'), 'metal', w, h, d * 0.2, 0, h / 2, -d / 2 + d * 0.1, 0.004)
      const shade = roundedBox(g, matOf(ctx, 'shade'), 'shade', w, h * 0.55, d * 0.8, 0, h * 0.55, d * 0.05, 0.02)
      markShade(shade)
      return g
    },
  },
  {
    id: 'spotlight-track',
    name: 'Spotlight track',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 1.2, d: 0.12, h: 0.16 },
    price: 160,
    materialSlots: { metal: ref('metal-black'), shade: ref('paint-charcoal') },
    mount: 'ceiling',
    light: { color: '#fff6ea', intensity: 28, lumens: 400, kelvin: 3000, distance: 6, offsetY: 0.04, spot: true, angle: 0.6 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'metal'), 'metal', w, h * 0.25, d, 0, h - h * 0.12, 0, 0.003)
      for (const x of [-w * 0.32, 0, w * 0.32]) {
        cylinder(g, matOf(ctx, 'metal'), 'metal', 0.015, h * 0.4, x, h * 0.55, 0, 'y', 8)
        const head = cylinder(g, matOf(ctx, 'shade'), 'shade', Math.min(d, h) * 0.35, h * 0.35, x, h * 0.22, 0, 'y', 12)
        markShade(head)
      }
      return g
    },
  },
  {
    id: 'table-lamp',
    name: 'Table lamp',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 0.28, d: 0.28, h: 0.48 },
    price: 75,
    materialSlots: { shade: ref('fabric-linen'), stand: ref('plaster-white') },
    light: { color: '#ffe6c2', intensity: 14, lumens: 450, kelvin: 2700, distance: 4, offsetY: 0.32 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const base = cylinder(g, matOf(ctx, 'stand'), 'stand', 0.5, h * 0.12, 0, h * 0.06, 0, 'y', 16)
      base.scale.set(w, 1, d)
      cylinder(g, matOf(ctx, 'stand'), 'stand', Math.min(w, d) * 0.06, h * 0.4, 0, h * 0.32, 0, 'y', 8)
      const shade = cylinder(g, matOf(ctx, 'shade'), 'shade', 0.5, h * 0.38, 0, h * 0.78, 0, 'y', 16)
      shade.scale.set(w * 0.9, 1, d * 0.9)
      markShade(shade)
      return g
    },
  },
  {
    id: 'arc-floor-lamp',
    name: 'Arc floor lamp',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 1.5, d: 0.4, h: 1.9 },
    price: 260,
    materialSlots: { shade: ref('fabric-linen'), stand: ref('metal-brass') },
    light: { color: '#ffe3c0', intensity: 22, lumens: 1200, kelvin: 2700, distance: 6, offsetY: 1.7 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const stand = matOf(ctx, 'stand')
      const baseW = clamp(w * 0.28, 0.2, 0.45)
      roundedBox(g, stand, 'stand', baseW, 0.06, d, -w / 2 + baseW / 2, 0.03, 0, 0.008)
      cylinder(g, stand, 'stand', 0.015, h * 0.72, -w / 2 + baseW * 0.5, h * 0.4, 0, 'y', 8)
      cylinder(g, stand, 'stand', 0.012, w * 0.7, w * 0.05, h * 0.78, 0, 'x', 8)
      const shadeW = clamp(w * 0.22, 0.16, 0.36)
      const shadeH = clamp(h * 0.18, 0.12, 0.28)
      const shade = roundedBox(g, matOf(ctx, 'shade'), 'shade', shadeW, shadeH, d, w / 2 - shadeW / 2, h - shadeH / 2, 0, 0.02)
      markShade(shade)
      return g
    },
  },
  {
    id: 'chandelier',
    name: 'Chandelier',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 0.7, d: 0.7, h: 0.7 },
    price: 480,
    materialSlots: { metal: ref('metal-brass'), shade: ref('plaster-warm') },
    mount: 'ceiling',
    light: { color: '#fff0d0', intensity: 34, lumens: 1500, kelvin: 2700, distance: 7, offsetY: 0.28 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      cylinder(g, metal, 'metal', 0.01, h * 0.35, 0, h * 0.82, 0, 'y', 8)
      torusRing(g, metal, 'metal', Math.min(w, d) * 0.28, 0.012, 0, h * 0.45, 0)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const x = Math.cos(a) * (w / 2 - w * 0.12)
        const z = Math.sin(a) * (d / 2 - d * 0.12)
        const shade = cylinder(g, matOf(ctx, 'shade'), 'shade', Math.min(w, d) * 0.08, h * 0.22, x, h * 0.22, z, 'y', 10)
        markShade(shade)
      }
      const cap = cylinder(g, metal, 'metal', 0.5, 0.03, 0, h - 0.015, 0, 'y', 12)
      cap.scale.set(w * 0.25, 1, d * 0.25)
      return g
    },
  },
  {
    id: 'led-strip',
    name: 'LED strip',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 2, d: 0.04, h: 0.04 },
    price: 60,
    materialSlots: { metal: ref('metal-black'), glow: ref('plaster-white') },
    mount: 'wall',
    mountHeight: 2.2,
    light: { color: '#fff8ee', intensity: 16, lumens: 500, kelvin: 3000, distance: 4, offsetY: 0.02 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'metal'), 'metal', w, h, d, 0, h / 2, 0, 0.002)
      const glow = roundedBox(g, matOf(ctx, 'glow'), 'glow', w * 0.96, h * 0.35, d * 0.4, 0, h * 0.55, 0, 0)
      markShade(glow)
      return g
    },
  },
  {
    id: 'desk-lamp',
    name: 'Desk lamp',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 0.18, d: 0.35, h: 0.45 },
    price: 65,
    materialSlots: { metal: ref('metal-black'), shade: ref('metal-black') },
    light: { color: '#fff1dc', intensity: 10, lumens: 400, kelvin: 3000, distance: 3, offsetY: 0.4, spot: true, angle: 0.9 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      const r = Math.min(w / 2, d * 0.25)
      const zBase = d / 2 - r
      const zHead = -d / 2 + r
      const base = cylinder(g, metal, 'metal', 0.5, 0.02, 0, 0.01, zBase, 'y', 18)
      base.scale.set(w, 1, r * 2)
      cylinder(g, metal, 'metal', 0.008, h * 0.84, 0, 0.02 + h * 0.42, zBase, 'y', 8)
      cylinder(g, metal, 'metal', 0.008, zBase - zHead, 0, h * 0.86, (zBase + zHead) / 2, 'z', 8)
      const head = cylinder(g, matOf(ctx, 'shade'), 'shade', r, h * 0.14, 0, h * 0.93, zHead, 'y', 16)
      markShade(head)
      return g
    },
  },
  {
    id: 'tripod-floor-lamp',
    name: 'Tripod floor lamp',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 0.55, d: 0.55, h: 1.55 },
    price: 190,
    materialSlots: { legs: ref('oak-planks'), shade: ref('fabric-linen') },
    light: { color: '#ffe6c2', intensity: 16, lumens: 800, kelvin: 2700, distance: 6, offsetY: 1.3 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const legs = matOf(ctx, 'legs')
      const r = Math.min(w, d) * 0.4
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        cylinder(g, legs, 'legs', 0.015, h * 0.75, r * Math.cos(a), h * 0.375, r * Math.sin(a), 'y', 8)
      }
      const shade = cylinder(g, matOf(ctx, 'shade'), 'shade', 0.5, h * 0.22, 0, h * 0.89, 0, 'y', 20)
      shade.scale.set(w, 1, d)
      markShade(shade)
      return g
    },
  },
  {
    id: 'picture-light',
    name: 'Picture light',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 0.4, d: 0.12, h: 0.08 },
    price: 85,
    materialSlots: { metal: ref('metal-brass') },
    mount: 'wall',
    mountHeight: 1.9,
    light: { color: '#fff4e0', intensity: 8, lumens: 300, kelvin: 2700, distance: 2.5, offsetY: 0.0, spot: true, angle: 1.1 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      const rt = Math.min(h * 0.25, d * 0.25)
      roundedBox(g, metal, 'metal', Math.min(w * 0.2, 0.06), h, 0.01, 0, h / 2, -d / 2 + 0.005, 0.002)
      const zFrom = -d / 2 + 0.01
      const zTo = d / 2 - rt
      cylinder(g, metal, 'metal', 0.008, zTo - zFrom, 0, h - rt, (zFrom + zTo) / 2, 'z', 8)
      const tube = cylinder(g, metal, 'metal', rt, w, 0, h - rt, d / 2 - rt, 'x', 14)
      markShade(tube)
      return g
    },
  },
  {
    id: 'linear-pendant',
    name: 'Linear pendant',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 1.2, d: 0.08, h: 0.9 },
    price: 260,
    materialSlots: { metal: ref('metal-black'), shade: ref('plaster-white') },
    mount: 'ceiling',
    params: [{ key: 'length', label: 'Length', kind: 'number', min: 0.6, max: 2.4, step: 0.1, default: 1.2 }],
    light: { color: '#fff6ea', intensity: 30, lumens: 1800, kelvin: 3000, distance: 6, offsetY: 0.05 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      roundedBox(g, metal, 'metal', w * 0.2, 0.02, d, 0, h - 0.01, 0, 0.004)
      for (const x of [-w * 0.35, w * 0.35]) {
        cylinder(g, metal, 'metal', 0.003, h - 0.08, x, (h - 0.08) / 2 + 0.06, 0, 'y', 6)
      }
      const bar = roundedBox(g, matOf(ctx, 'shade'), 'shade', w, 0.06, d, 0, 0.03, 0, 0.01)
      markShade(bar)
      return g
    },
  },
  {
    id: 'under-cabinet-light',
    name: 'Under-cabinet light',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 0.6, d: 0.04, h: 0.03 },
    price: 40,
    materialSlots: { metal: ref('aluminium-brushed'), shade: ref('plaster-white') },
    mount: 'wall',
    mountHeight: 1.45,
    params: [{ key: 'length', label: 'Length', kind: 'number', min: 0.3, max: 1.8, step: 0.1, default: 0.6 }],
    light: { color: '#fff8ee', intensity: 12, lumens: 500, kelvin: 4000, distance: 2.5, offsetY: 0.0 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      roundedBox(g, matOf(ctx, 'metal'), 'metal', w, h, d, 0, h / 2, 0, 0.004)
      const diffuser = roundedBox(g, matOf(ctx, 'shade'), 'shade', w - 0.01, 0.006, d - 0.01, 0, 0.003, 0, 0)
      markShade(diffuser)
      return g
    },
  },
  {
    id: 'ceiling-fan-light',
    name: 'Ceiling fan with light',
    category: 'lighting',
    tags: ['light'],
    defaultSize: { w: 1.2, d: 1.2, h: 0.45 },
    price: 320,
    materialSlots: { metal: ref('steel-brushed'), blades: ref('walnut-planks'), shade: ref('plaster-white') },
    mount: 'ceiling',
    light: { color: '#fff4e0', intensity: 32, lumens: 1200, kelvin: 3000, distance: 8, offsetY: 0.08 },
    build: (ctx) => {
      const { w, d, h } = ctx.size
      const g = group()
      const metal = matOf(ctx, 'metal')
      const blades = matOf(ctx, 'blades')
      cylinder(g, metal, 'metal', 0.02, h * 0.5, 0, h * 0.75, 0, 'y', 8)
      cylinder(g, metal, 'metal', 0.09, h * 0.2, 0, h * 0.4, 0, 'y', 18)
      const y = h * 0.42
      for (const s of [-1, 1]) {
        roundedBox(g, blades, 'blades', w * 0.5 - 0.1, 0.012, d * 0.1, s * (w * 0.25 + 0.05), y, 0, 0.004)
        roundedBox(g, blades, 'blades', w * 0.1, 0.012, d * 0.5 - 0.1, 0, y, s * (d * 0.25 + 0.05), 0.004)
      }
      const shade = ellipsoid(g, matOf(ctx, 'shade'), 'shade', Math.min(0.3, w * 0.5), h * 0.3, Math.min(0.3, d * 0.5), 0, h * 0.15, 0)
      markShade(shade)
      return g
    },
  },
]

registerEntries(entries)
