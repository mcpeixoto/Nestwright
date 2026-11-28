import * as THREE from 'three'
import { positionView, smoothstep, texture, vec3 } from 'three/tsl'

/** One repeat of the detail relief covers this many metres. */
export const DETAIL_TILE_M = 0.08
export const DETAIL_STRENGTH = 0.35
/** The relief fades out between these view distances (m): past 6 m it is sub-pixel noise. */
export const DETAIL_FADE_M: [number, number] = [2, 6]

const SIZE = 512
const SLOPE = 0.6
/** Lattice cells per tile and amplitude of each value-noise octave. */
const OCTAVES: [number, number][] = [
  [8, 0.5],
  [16, 0.3],
  [32, 0.2],
]

let shared: THREE.DataTexture | null = null

function latticeHash(x: number, y: number, o: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + o * 74.7) * 43758.5453
  return s - Math.floor(s)
}

/** Tileable value noise: lattice coordinates wrap at `cells`. */
function valueNoise(x: number, y: number, cells: number, o: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = x - xi
  const fy = y - yi
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const w = (i: number) => ((i % cells) + cells) % cells
  const a = latticeHash(w(xi), w(yi), o)
  const b = latticeHash(w(xi + 1), w(yi), o)
  const c = latticeHash(w(xi), w(yi + 1), o)
  const d = latticeHash(w(xi + 1), w(yi + 1), o)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

/**
 * The shared 512² tangent-space detail normal (RGB = n · 0.5 + 0.5). Built once: every scanned
 * material binds this one texture, so it costs each of them a single sampler.
 */
export function detailNormalTexture(): THREE.DataTexture {
  if (shared) return shared
  const height = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let h = 0
      OCTAVES.forEach(([cells, amp], o) => {
        h += amp * valueNoise((x / SIZE) * cells, (y / SIZE) * cells, cells, o)
      })
      height[y * SIZE + x] = h
    }
  }
  const at = (x: number, y: number) => height[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)]!
  // Gradient per finest lattice cell, so SLOPE reads the same at any texture size.
  const perCell = SIZE / OCTAVES[OCTAVES.length - 1]![0]
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5 * perCell * SLOPE
      const dy = (at(x, y + 1) - at(x, y - 1)) * 0.5 * perCell * SLOPE
      const len = Math.hypot(dx, dy, 1)
      const i = (y * SIZE + x) * 4
      data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255)
      data[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255)
      data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255)
      data[i + 3] = 255
    }
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.colorSpace = THREE.NoColorSpace
  tex.name = 'detail-normal'
  tex.needsUpdate = true
  shared = tex
  return tex
}

/** Unpacked tangent-space detail normal, scaled by strength and faded out with view distance. */
export function detailTangentNode(uvNode: THREE.Node): THREE.Node<'vec3'> {
  const n = vec3(texture(detailNormalTexture(), uvNode as THREE.Node<'vec2'>).xyz).mul(2).sub(1)
  // smoothstep(2, 6, d).oneMinus() rather than smoothstep(6, 2, d): GLSL leaves edge0 > edge1 undefined.
  const fade = smoothstep(DETAIL_FADE_M[0], DETAIL_FADE_M[1], positionView.z.negate()).oneMinus()
  return n.mul(fade.mul(DETAIL_STRENGTH))
}
