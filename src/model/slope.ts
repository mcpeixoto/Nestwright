import { flattenUnderHouse, gridIndex, gridToWorld, sampleHeight } from './terrain'
import type { Project, Terrain, Vec2 } from './types'

export type SlopePreset = 'flat' | 'gentle' | 'hill'

export const SLOPE_PRESETS: readonly SlopePreset[] = ['flat', 'gentle', 'hill']

/** Rise per metre of run. */
export const SLOPE_GRADE: Record<SlopePreset, number> = { flat: 0, gentle: 0.05, hill: 0.12 }

/** Height of a plane through the plot centre at `grade`, rising toward `direction` (radians, plan angle). */
export function slopeHeightAt(x: number, y: number, grade: number, direction: number): number {
  return grade * (x * Math.cos(direction) + y * Math.sin(direction))
}

/** Rewrite the whole heightfield as a plane. Flat resets every sample to 0. */
export function applySlope(terrain: Terrain, preset: SlopePreset, direction: number): void {
  const n = terrain.resolution
  if (n < 1) return
  const grade = SLOPE_GRADE[preset] ?? 0
  const dir = Number.isFinite(direction) ? direction : 0
  const need = (n + 1) * (n + 1)
  if (terrain.heights.length !== need) terrain.heights = new Array<number>(need).fill(0)
  for (let iy = 0; iy <= n; iy++) {
    for (let ix = 0; ix <= n; ix++) {
      const world = gridToWorld(terrain, ix, iy)
      terrain.heights[gridIndex(ix, iy, n)] = slopeHeightAt(world.x, world.y, grade, dir)
    }
  }
}

/**
 * Cut/fill platform under the house: the same pad as `flattenUnderHouse`, plus the earth moved.
 * Volumes count every sample the pad changes (footprint and blend ring), one cell area each.
 */
export function platformUnderHouse(project: Project, floor = -0.02, margin = 1.15): { cut: number; fill: number } {
  const terrain = project.terrain
  const n = terrain.resolution
  if (n < 1) return { cut: 0, fill: 0 }
  const before = terrain.heights.slice()
  flattenUnderHouse(project, floor, margin)
  const cell = (terrain.width / n) * (terrain.depth / n)
  let cut = 0
  let fill = 0
  for (let i = 0; i < before.length; i++) {
    const delta = (terrain.heights[i] ?? 0) - (before[i] ?? 0)
    if (delta < 0) cut -= delta * cell
    else fill += delta * cell
  }
  return { cut, fill }
}

/** Lowest and highest ground along a wall. */
export function groundUnderWall(terrain: Terrain, a: Vec2, b: Vec2, samples = 8): { min: number; max: number } {
  const count = Math.max(1, Math.round(samples))
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const h = sampleHeight(terrain, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)
    min = Math.min(min, h)
    max = Math.max(max, h)
  }
  return { min, max }
}
