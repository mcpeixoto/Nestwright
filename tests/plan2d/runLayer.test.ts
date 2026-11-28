import { describe, expect, it, vi } from 'vitest'
import { defaultModules } from '../../src/model/builtins'
import { createLevel, createProject, createWall } from '../../src/model/defaults'
import type { Level, Vec2 } from '../../src/model/types'
import { listPlanLayers, type PlanDrawContext } from '../../src/plan2d/layers'
import '../../src/plan2d/layers/runs'

function stub() {
  const names = ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke', 'fillRect', 'strokeRect', 'fillText']
  const fns = Object.fromEntries(names.map((n) => [n, vi.fn()])) as Record<string, ReturnType<typeof vi.fn>>
  return { fns, ctx2d: fns as unknown as CanvasRenderingContext2D }
}

function ctxFor(level: Level): PlanDrawContext {
  return {
    level,
    project: createProject('P', 'house'),
    selection: [],
    zoom: 1,
    worldToScreen: (p: Vec2) => ({ x: p.x * 50, y: -p.y * 50 }),
  } as unknown as PlanDrawContext
}

describe('runs plan layer', () => {
  const layer = () => listPlanLayers().find((l) => l.id === 'runs')!

  it('is registered at order 32 and fills one box per module', () => {
    expect(layer().order).toBe(32)
    const level = createLevel('G', 0)
    const wall = createWall({ x: 0, y: 0 }, { x: 6, y: 0 })
    level.walls.push(wall)
    const modules = defaultModules('kitchen', 3).modules
    level.runs = [{ id: 'r', kind: 'kitchen', wallId: wall.id, start: 1, end: 4, side: 'left', modules, front: { id: 'oak-planks' }, plinth: 0.1, handle: 'bar' }]
    const { fns, ctx2d } = stub()
    layer().draw(ctx2d, ctxFor(level))
    expect(fns.fill!.mock.calls.length + fns.fillRect!.mock.calls.length).toBeGreaterThanOrEqual(modules.length)
  })

  it('draws nothing without runs', () => {
    const level = createLevel('G', 0)
    const { fns, ctx2d } = stub()
    layer().draw(ctx2d, ctxFor(level))
    expect(fns.fill).not.toHaveBeenCalled()
    expect(fns.stroke).not.toHaveBeenCalled()
  })
})
