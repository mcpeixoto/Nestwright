import { describe, expect, it } from 'vitest'
import { migrate } from '../../src/io/migrate'
import { createModule, defaultModules, fitModules, layoutRun, snapWidth } from '../../src/model/builtins'
import { createLevel, createWall } from '../../src/model/defaults'
import type { BuiltinRun, Project, RunModuleType } from '../../src/model/types'
import { PROJECT_VERSION } from '../../src/model/types'
import { splitWall } from '../../src/model/walls'
import { createSampleProject } from '../../src/sample'

const sum = (ws: { width: number }[]): number => ws.reduce((s, m) => s + m.width, 0)
const onGrid = (w: number): boolean => Math.abs(w / 0.15 - Math.round(w / 0.15)) < 1e-6

function run(types: RunModuleType[], props: Partial<BuiltinRun> = {}): BuiltinRun {
  return {
    id: 'run_1',
    kind: 'kitchen',
    wallId: 'wall_1',
    start: 0,
    end: 4,
    side: 'left',
    modules: types.map((t) => createModule(t)),
    front: { id: 'oak-planks' },
    plinth: 0.1,
    handle: 'bar',
    ...props,
  }
}

const wall = { ...createWall({ x: 0, y: 0 }, { x: 4, y: 0 }, { thickness: 0.2 }), id: 'wall_1' }

describe('built-in runs', () => {
  it('fills a 3 m kitchen run exactly', () => {
    const fit = defaultModules('kitchen', 3)
    expect(sum(fit.modules)).toBeCloseTo(3, 6)
    expect(fit.modules.every((m) => onGrid(m.width))).toBe(true)
    expect(fit.filler).toBe(0)
    expect(fit.overflow).toHaveLength(0)
  })

  it('snaps widths to 15 cm', () => {
    expect(snapWidth(0.52, 'base-door')).toBeCloseTo(0.45, 9)
    expect(snapWidth(0.2, 'base-door')).toBeCloseTo(0.3, 9)
  })

  it('reports overflow when fixed modules do not fit', () => {
    const mods = (['sink', 'hob', 'oven-tower', 'fridge-tall'] as const).map((t) => createModule(t))
    const fit = fitModules(mods, 1.5)
    expect(fit.overflow.map((m) => m.type)).toEqual(['oven-tower', 'fridge-tall'])
    expect(sum(fit.modules)).toBeCloseTo(1.2, 6)
    expect(fit.filler).toBeCloseTo(0.3, 6)
  })

  it('a corner module is 0.9 square against the wall', () => {
    const corners = layoutRun(run(['corner']), wall).rects[0]!.corners
    const has = (x: number, y: number) => corners.some((c) => Math.abs(c.x - x) < 1e-6 && Math.abs(c.y - y) < 1e-6)
    expect(has(0, 0.1)).toBe(true)
    expect(has(0.9, 1.0)).toBe(true)
  })

  it('rects stand on the chosen side and face away from the wall', () => {
    const layout = layoutRun(run(['base-door', 'sink', 'hob'], { side: 'right' }), wall)
    for (const r of layout.rects) for (const c of r.corners) expect(c.y).toBeLessThanOrEqual(-0.1 + 1e-9)
    // Local +Z in plan is (-sin r, cos r), as in itemFootprint.
    expect(-Math.sin(layout.rotation)).toBeCloseTo(0, 9)
    expect(Math.cos(layout.rotation)).toBeCloseTo(-1, 9)
  })

  it('layout clamps the run to the wall length', () => {
    const layout = layoutRun(run(['base-door', 'sink', 'base-drawers', 'hob', 'oven-tower', 'fridge-tall'], { end: 10 }), wall)
    expect(sum(layout.rects)).toBeLessThanOrEqual(4 + 1e-9)
  })

  it('migrate adds runs to a version-1 file and bumps the version', () => {
    const file = JSON.parse(JSON.stringify(createSampleProject())) as Record<string, unknown>
    file.version = 1
    for (const level of file.levels as Record<string, unknown>[]) delete level.runs
    const out = migrate(file) as Project
    expect(out.version).toBe(PROJECT_VERSION)
    expect(PROJECT_VERSION).toBe(3)
    for (const level of out.levels) expect(level.runs).toEqual([])
  })

  it('splitWall moves a run to the half under it', () => {
    const level = createLevel('G', 0)
    const w = createWall({ x: 0, y: 0 }, { x: 6, y: 0 })
    level.walls.push(w)
    level.runs = [run(['base-door'], { wallId: w.id, start: 2.5, end: 3.5 })]
    const r = splitWall(level, w.id, { x: 2, y: 0 })
    const moved = level.runs[0]!
    expect(moved.wallId).toBe(r?.b.id)
    expect(moved.start).toBeCloseTo(0.5, 9)
    expect(moved.end).toBeCloseTo(1.5, 9)
  })
})
