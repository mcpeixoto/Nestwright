/**
 * Hex-grid stochastic tiling (after Mikkelsen, "Practical Real-Time Hex-Tiling", 2022), the
 * pure maths shared by the TSL node in `hexTileNode.ts` and the tests. A point in texture
 * space sits in one triangle of a triangular lattice; the triangle's three vertices are hex
 * cells, each with its own rotation and offset of the texture, blended by barycentric weight.
 */

/** Hex cells per texture tile (one tile per cell). */
export const HEX_SCALE = 1
/** Skew that maps (u, v) onto the lattice basis (1, 0), (0.5, √3/2). */
export const SKEW_X = -0.57735027
export const SKEW_Y = 1.15470054
export const HASH = { x: 127.1, y: 311.7, seed: 74.7, gain: 43758.5453 } as const

type Id = [number, number]
type Triple = [number, number, number]

const fract = (x: number) => x - Math.floor(x)

export function hexCells(u: number, v: number): { ids: [Id, Id, Id]; weights: Triple } {
  const px = u * HEX_SCALE
  const py = v * HEX_SCALE
  const sx = px + SKEW_X * py
  const sy = SKEW_Y * py
  const bx = Math.floor(sx)
  const by = Math.floor(sy)
  const fx = sx - bx
  const fy = sy - by
  const fz = 1 - fx - fy
  const s = fz < 0 ? 1 : 0
  const s2 = 2 * s - 1
  return {
    ids: [
      [bx + s, by + s],
      [bx + s, by + 1 - s],
      [bx + 1 - s, by + s],
    ],
    weights: [-fz * s2, s - fy * s2, s - fx * s2],
  }
}

/** Centre of a lattice cell in (u, v), the pivot its texture rotates about. */
export function cellCentre(ix: number, iy: number): [number, number] {
  return [(ix + 0.5 * iy) / HEX_SCALE, (0.8660254 * iy) / HEX_SCALE]
}

/** Deterministic 0–1 hash of a cell; `seed` gives independent streams. */
export function cellHash(ix: number, iy: number, seed = 0): number {
  return fract(Math.sin(ix * HASH.x + iy * HASH.y + seed * HASH.seed) * HASH.gain)
}

export function cellRotation(ix: number, iy: number): number {
  return cellHash(ix, iy) * 2 * Math.PI
}

export function cellOffset(ix: number, iy: number): [number, number] {
  return [cellHash(ix, iy, 1), cellHash(ix, iy, 2)]
}

/** `w_i^sharpness / Σ`: one sample dominates, so the blend blurs little. */
export function blendWeights(w: Triple, sharpness = 4): Triple {
  const p = w.map((x) => Math.max(x, 0) ** sharpness) as Triple
  const sum = p[0] + p[1] + p[2]
  return sum > 0 ? [p[0] / sum, p[1] / sum, p[2] / sum] : [1 / 3, 1 / 3, 1 / 3]
}
