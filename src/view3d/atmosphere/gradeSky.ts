import * as THREE from 'three'
import { abs, cameraPosition, clamp, max, mix, positionWorld, pow, smoothstep, uniform, vec4 } from 'three/tsl'
import { GLOW, HAZE } from './skyShape'

export interface SkyGrade {
  zenith: THREE.Color
  horizon: THREE.Color
  sunDisc: THREE.Color
  /** Below the horizon. The environment dome uses real ground bounce; the visible dome repeats the horizon. */
  ground: THREE.Color
  /** Horizon haze band colour (skyShape `hazeColor`). */
  haze: THREE.Color
}

export interface GradedSky {
  mesh: THREE.Mesh
  /** Unit vector towards the sun; write into it. */
  sunDirection: THREE.Vector3
  setShowSun(show: boolean): void
  /** Sun altitude in radians: the glow's skirt widens near the horizon. */
  setAltitude(alt: number): void
  dispose(): void
}

// Refit for AgX (r13): skyParams.ts targets are fitted under the active curve (invertTone), the
// dome gains a horizon haze band and a two-lobe sun glow. The shape maths lives in skyShape.ts
// and is mirrored here; analytic only, no textures (16-sampler limit per stage on Apple GPUs).
/**
 * The sky dome. Under WebGL this was three's Preetham `Sky` with its fragment colour
 * replaced; only the sun direction survived from the scattering model. ACES turns the
 * physical zenith cyan, so the pixel is a graded gradient whose linear values already
 * compensate the tone map, plus a hard sun disc. Same maths as before, as a node material.
 */
export function createGradedSky(grade: SkyGrade): GradedSky {
  const sunDirection = new THREE.Vector3(0.35, 0.78, 0.25).normalize()
  const uZenith = uniform(grade.zenith)
  const uHorizon = uniform(grade.horizon)
  const uSunDisc = uniform(grade.sunDisc)
  const uGround = uniform(grade.ground)
  const uSun = uniform(sunDirection)
  const uShowSun = uniform(1)
  const uHaze = uniform(grade.haze)
  const uHazeAmount = uniform(HAZE.amount)
  const uAltitude = uniform(0.7)
  // Glow colour = sunDisc × 0.35; derived in the shader so it can never drift from the disc.
  const uGlow = uSunDisc.mul(0.35)
  const direction = positionWorld.sub(cameraPosition).normalize()
  const cosTheta = direction.dot(uSun)
  const above = mix(uHorizon, uZenith, smoothstep(0.0, 0.62, clamp(direction.y, 0.0, 1.0)))
  const sky = mix(above, uGround, smoothstep(0.0, 0.18, direction.y.negate()))
  // skyShape.hazeWeight
  const hazed = mix(sky, uHaze, smoothstep(HAZE.band, 0.0, abs(direction.y)).mul(uHazeAmount))
  // skyShape.sunGlow
  const c = max(cosTheta, 0.0)
  const lowSun = smoothstep(0.35, 0.0, uAltitude).mul(2).add(1)
  const glow = pow(c, GLOW.core).mul(GLOW.coreGain).add(pow(c, GLOW.skirt).mul(GLOW.skirtGain).mul(lowSun))
  const graded = hazed.add(uGlow.mul(glow).mul(uShowSun)).add(uSunDisc.mul(smoothstep(0.99955, 0.99992, cosTheta)).mul(uShowSun))
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false })
  material.colorNode = vec4(graded, 1)
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material)
  return {
    mesh,
    sunDirection,
    setShowSun(show) {
      uShowSun.value = show ? 1 : 0
    },
    setAltitude(alt) {
      uAltitude.value = Number.isFinite(alt) ? alt : 0.7
    },
    dispose() {
      mesh.geometry.dispose()
      material.dispose()
    },
  }
}
