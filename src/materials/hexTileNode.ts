import * as THREE from 'three'
import { cos, dot, float, floor, fract, max, sin, step, texture, vec2, vec4 } from 'three/tsl'
import { HASH, HEX_SCALE, SKEW_X, SKEW_Y } from './hexTile'

type N2 = THREE.Node<'vec2'>
type N1 = THREE.Node<'float'>

const TAU = Math.PI * 2

function hash(id: N2, seed: number): N1 {
  return fract(sin(dot(id, vec2(HASH.x, HASH.y)).add(seed * HASH.seed)).mul(HASH.gain))
}

export interface HexTileOptions {
  /**
   * The texture is a two-channel normal (X in G, Y in A). Each sample's normal is turned back
   * by its cell's rotation, so relief keeps facing the same way across cells.
   */
  normalGA?: boolean
}

/**
 * `tex` sampled through hex-grid stochastic tiling (see hexTile.ts, which mirrors this maths):
 * three samples, each rotated and offset per cell, blended by sharpened barycentric weights.
 * Every sample is a plain `texture()` so mips work; UV derivatives are continuous inside a cell
 * and a cell's weight is zero where its derivative jumps. All three share one sampler.
 */
export function hexTiled(tex: THREE.Texture, uvNode: THREE.Node, options: HexTileOptions = {}): THREE.Node<'vec4'> {
  const p = vec2(uvNode as N2).mul(HEX_SCALE)
  const skewed = vec2(p.x.add(p.y.mul(SKEW_X)), p.y.mul(SKEW_Y))
  const base = floor(skewed)
  const f = fract(skewed)
  const fz = float(1).sub(f.x).sub(f.y)
  const s = step(fz, 0)
  const s2 = s.mul(2).sub(1)
  const cells: [N2, N1][] = [
    [base.add(vec2(s, s)), fz.negate().mul(s2)],
    [base.add(vec2(s, s.oneMinus())), s.sub(f.y.mul(s2))],
    [base.add(vec2(s.oneMinus(), s)), s.sub(f.x.mul(s2))],
  ]
  const uvIn = vec2(uvNode as N2)
  let sum: THREE.Node<'vec4'> | null = null
  let total: N1 | null = null
  for (const [id, w] of cells) {
    const centre = vec2(id.x.add(id.y.mul(0.5)), id.y.mul(0.8660254)).div(HEX_SCALE)
    const angle = hash(id, 0).mul(TAU)
    const c = cos(angle)
    const sn = sin(angle)
    const d = uvIn.sub(centre)
    const rotated = vec2(c.mul(d.x).sub(sn.mul(d.y)), sn.mul(d.x).add(c.mul(d.y)))
    const q = rotated.add(centre).add(vec2(hash(id, 1), hash(id, 2)))
    let sample: THREE.Node<'vec4'> = vec4(texture(tex, q))
    if (options.normalGA) {
      const nx = sample.g.mul(2).sub(1)
      const ny = sample.a.mul(2).sub(1)
      // The pattern is turned by -angle on the surface, so its normals turn by -angle too.
      const rx = c.mul(nx).add(sn.mul(ny))
      const ry = sn.negate().mul(nx).add(c.mul(ny))
      sample = vec4(sample.r, rx.mul(0.5).add(0.5), sample.b, ry.mul(0.5).add(0.5))
    }
    const wk = max(w, 0).pow(4)
    sum = sum ? sum.add(sample.mul(wk)) : sample.mul(wk)
    total = total ? total.add(wk) : wk
  }
  return sum!.div(max(total!, 1e-6))
}
