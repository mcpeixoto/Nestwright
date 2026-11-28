import { describe, expect, it, vi } from 'vitest'
import { createLevel, createProject } from '../../src/model/defaults'
import type { Roof, RoofShape } from '../../src/model/types'
import { listPlanLayers, type PlanDrawContext } from '../../src/plan2d/layers'
import '../../src/plan2d/layers/structure'
import { useStore } from '../../src/store'

function roof(shape: RoofShape): Roof {
  const outline = [
    { x: 0, y: 0 },
    { x: 8, y: 0 },
    { x: 8, y: 6 },
    { x: 4, y: 6 },
    { x: 4, y: 10 },
    { x: 0, y: 10 },
  ]
  return { id: 'r1', shape, outline, pitch: Math.PI / 6, overhang: 0, ridgeAngle: 0, thickness: 0.08, material: { id: 'roof-tiles' }, cutouts: [] }
}

function draw(shape: RoofShape) {
  useStore.setState({ showRoofs: true })
  const level = createLevel('Ground', 0)
  level.roofs = [roof(shape)]
  const dashes: number[][] = []
  const widths: number[] = []
  const ctx2d = new Proxy({} as Record<string | symbol, unknown>, {
    get: (target, key) => {
      if (key === 'setLineDash') return (d: number[]) => dashes.push([...d])
      if (!(key in target)) target[key] = vi.fn()
      return target[key]
    },
    set: (target, key, value) => {
      if (key === 'lineWidth') widths.push(value as number)
      target[key] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  const ctx = {
    worldToScreen: (p: { x: number; y: number }) => ({ x: p.x * 50, y: p.y * 50 }),
    zoom: 1,
    width: 800,
    height: 600,
    level,
    project: createProject('Test', 'house'),
    selection: [],
    levelDisplay: 'current',
  } as unknown as PlanDrawContext
  listPlanLayers().find((l) => l.id === 'structure')!.draw(ctx2d, ctx)
  return { dashes, widths }
}

describe('roof plan overlay', () => {
  it('dashes hips and valleys and draws ridges solid', () => {
    const { dashes, widths } = draw('hip')
    expect(dashes).toContainEqual([6, 4])
    expect(dashes).toContainEqual([])
    expect(widths).toContain(1.5)
  })

  it('draws only eaves on a flat roof', () => {
    const { dashes, widths } = draw('flat')
    expect(dashes).not.toContainEqual([6, 4])
    expect(widths).toContain(0.75)
    expect(widths).not.toContain(1.5)
  })
})
