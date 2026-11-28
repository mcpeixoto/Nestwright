import * as THREE from 'three'
import { float, mix, texture, uv } from 'three/tsl'

/** Metres of glass one smudge tile covers. */
export const SMUDGE_TILE_M = 0.6

const SIZE = 256
let smudgeTex: THREE.DataTexture | null = null

/** Tileable value noise on a `cells` lattice, wrapping at the texture edge. */
function valueNoise(cellsX: number, cellsY: number, seed: number): (u: number, v: number) => number {
  const lattice = new Float32Array(cellsX * cellsY)
  let s = seed >>> 0
  for (let i = 0; i < lattice.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    lattice[i] = s / 0xffffffff
  }
  const at = (x: number, y: number) => lattice[(((y % cellsY) + cellsY) % cellsY) * cellsX + (((x % cellsX) + cellsX) % cellsX)]
  return (u, v) => {
    const x = u * cellsX
    const y = v * cellsY
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = x - x0
    const fy = y - y0
    const sx = fx * fx * (3 - 2 * fx)
    const sy = fy * fy * (3 - 2 * fy)
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx
    return a + (b - a) * sy
  }
}

/**
 * Shared 256² smudge mask for glass, value in R: three octaves of fbm plus a streaky layer
 * stretched 4× along u (wiped smears). Built once; repeats, no colour space, mipmapped.
 */
export function smudgeTexture(): THREE.DataTexture {
  if (smudgeTex) return smudgeTex
  const octaves = [valueNoise(4, 4, 11), valueNoise(8, 8, 23), valueNoise(16, 16, 37)]
  // Streaks: 4 cells across u, 16 down v, so each blob is four times longer along u.
  const streak = valueNoise(4, 16, 53)
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE
      const v = y / SIZE
      const fbm = octaves[0](u, v) * 0.57 + octaves[1](u, v) * 0.29 + octaves[2](u, v) * 0.14
      const smear = Math.max(0, streak(u, v) - 0.55) / 0.45
      const value = Math.min(1, Math.max(0, fbm * 0.75 + smear * 0.5 - 0.1))
      const i = (y * SIZE + x) * 4
      data[i] = Math.round(value * 255)
      data[i + 1] = 0
      data[i + 2] = 0
      data[i + 3] = 255
    }
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.NoColorSpace
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  smudgeTex = tex
  return tex
}

/** Roughness between `lo` and `hi` following the smudge mask. One sampler. */
export function smudgeRoughnessNode(lo: number, hi: number, uvNode: THREE.Node = uv().div(SMUDGE_TILE_M)): THREE.Node {
  return mix(float(lo), float(hi), texture(smudgeTexture(), uvNode).r)
}
