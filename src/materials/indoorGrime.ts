import * as THREE from 'three'
import { attribute, clamp, materialColor, mix, mx_noise_float, positionWorld, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl'

/**
 * Per-vertex grime data on room faces of walls (see `buildWall`):
 *   x: world height of the floor the face stands on,
 *   y: distance in metres along the face to the nearest wall end (a vertical corner).
 */
export const GRIME_ATTRIBUTE = 'grime'

export const GRIME = {
  /** Skirting grime fades out over this height above the floor (m). */
  skirtHeight: 0.35,
  skirtDarken: 0.08,
  /** Corner grime fades out over this distance from a wall end (m). */
  cornerReach: 0.4,
  cornerDarken: 0.06,
  /** Never darker than this fraction, so mid-height plaster keeps its lit colour. */
  cap: 0.12,
  /** Household dust is a warm grey. */
  tint: new THREE.Color(0.62, 0.6, 0.57),
} as const

/** Node slots three's WebGPU build reads off a classic material. */
type NodeSlots = THREE.MeshStandardMaterial & { colorNode?: THREE.Node | null }

const grimed = new WeakSet<THREE.Material>()

/** The material's colour, darkened a little along the floor and into vertical corners. */
export function grimeColorNode(base: THREE.Node = materialColor): THREE.Node<'vec4'> {
  const g = attribute(GRIME_ATTRIBUTE, 'vec2')
  const skirt = smoothstep(GRIME.skirtHeight, 0, positionWorld.y.sub(g.x)).mul(GRIME.skirtDarken)
  const corner = smoothstep(GRIME.cornerReach, 0, g.y).mul(GRIME.cornerDarken)
  const ragged = mx_noise_float(vec2(uv().x.mul(3), positionWorld.y.mul(2))).mul(0.3).add(0.85)
  const amount = clamp(skirt.add(corner).mul(ragged), 0, GRIME.cap)
  const c = vec4(base as THREE.Node<'vec4'>)
  const tint = vec3(GRIME.tint.r, GRIME.tint.g, GRIME.tint.b)
  return vec4(mix(c.rgb, c.rgb.mul(tint), amount), c.a)
}

/** Put the indoor grime on a material once. Glass and transparent materials stay clean. */
export function attachIndoorGrime(material: THREE.Material): void {
  const mat = material as NodeSlots
  if (!mat.isMeshStandardMaterial || grimed.has(mat)) return
  grimed.add(mat)
  mat.userData = { ...mat.userData, interior: true }
  if (mat.transparent) return
  mat.colorNode = grimeColorNode(mat.colorNode ?? materialColor)
  mat.needsUpdate = true
}
