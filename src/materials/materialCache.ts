import * as THREE from 'three'
import type { MaterialRef } from '../model/types'
import { finishOf, getMaterialDef, LEATHER_COAT, materialKind, paintable, paintRoughness, SHEEN, type MaterialDef, type PaintFinish } from './library'
import { albedoTint, loadPbrMaps, packedNormalNode, pbrScalars, type PbrMaps } from './pbrTextures'
import { getPatternTextures } from './textures'
import { reflectRoom } from '../view3d/lighting/reflectionProbe'
import { attachFacadeWeathering } from './facadeWeathering'
import { attachIndoorGrime } from './indoorGrime'
import { antiTileNodes, baseSlots, baseSlotsOf } from './antiTile'
import { applyBreakup, needsBreakup } from './floorBreakup'
import { materialColor, materialRoughness, mix, texture } from 'three/tsl'

const cache = new Map<string, THREE.MeshStandardMaterial>()
/** Cache key of every material this module handed out, so an outdoor twin can be found from a mesh. */
const keys = new WeakMap<THREE.Material, string>()

export interface MaterialOptions {
  /**
   * A separate instance for meshes outside the house (roofs, ground, outdoor items). Weather
   * nodes go on this twin only, so the same library material indoors stays dry.
   */
  outdoor?: boolean
  /**
   * An outdoor twin that also weathers (grime, rain streaks, colour drift) for the exterior
   * faces of walls. Needs the `weather` vertex attribute (see facadeWeathering).
   */
  facade?: boolean
  /**
   * An indoor twin with skirting/corner grime for the room faces of walls. Needs the `grime`
   * vertex attribute (see indoorGrime). Ignored with `outdoor`/`facade`.
   */
  interior?: boolean
}

const OUTDOOR_SUFFIX = '|outdoor'
// Ends in OUTDOOR_SUFFIX: a facade twin is an outdoor twin, so weather and outdoor lights take it.
const FACADE_SUFFIX = '|facade' + OUTDOOR_SUFFIX
const INTERIOR_SUFFIX = '|interior'

export function materialCacheKey(ref: MaterialRef | undefined, options?: MaterialOptions): string {
  const id = ref?.id || 'plaster-white'
  const tint = ref?.tint ?? ''
  const scale = ref?.scale && ref.scale > 0 ? ref.scale : 1
  const suffix = options?.facade ? FACADE_SUFFIX : options?.outdoor ? OUTDOOR_SUFFIX : options?.interior ? INTERIOR_SUFFIX : ''
  // A finish only splits the key on paintable ids, so every older key stays as it was.
  const def = ref?.finish ? getMaterialDef(id) : undefined
  const finish = def && paintable(def) ? ref?.finish : undefined
  return `${id}|${tint}|${scale}${finish ? '|' + finish : ''}${suffix}`
}

function baseKey(key: string): string {
  if (key.endsWith(FACADE_SUFFIX)) return key.slice(0, -FACADE_SUFFIX.length)
  if (key.endsWith(OUTDOOR_SUFFIX)) return key.slice(0, -OUTDOOR_SUFFIX.length)
  if (key.endsWith(INTERIOR_SUFFIX)) return key.slice(0, -INTERIOR_SUFFIX.length)
  return key
}

/** True for a material from this cache (shared; callers must not dispose or patch it in place). */
export function isCachedMaterial(material: THREE.Material | null | undefined): boolean {
  return !!material && keys.has(material)
}

/** True for an outdoor twin handed out by `getMaterial(ref, { outdoor: true })`. */
export function isOutdoorMaterial(material: THREE.Material | null | undefined): boolean {
  return !!material && (keys.get(material)?.endsWith(OUTDOOR_SUFFIX) ?? false)
}

/**
 * The outdoor twin of a cached library material. A material this cache did not create is
 * returned as it is: it belongs to one mesh, so patching it cannot leak indoors.
 */
export function outdoorVariant<T extends THREE.Material>(material: T): T | THREE.MeshStandardMaterial {
  const key = keys.get(material)
  if (key === undefined || key.endsWith(OUTDOOR_SUFFIX)) return material
  return twinOf(material, baseKey(key) + OUTDOOR_SUFFIX)
}

/**
 * The weathered outdoor twin of a cached library material, for exterior wall faces. A material
 * this cache did not create is returned as it is.
 */
export function facadeVariant<T extends THREE.Material>(material: T): T | THREE.MeshStandardMaterial {
  const key = keys.get(material)
  if (key === undefined || key.endsWith(FACADE_SUFFIX)) return material
  const twin = twinOf(material, baseKey(key) + FACADE_SUFFIX)
  attachFacadeWeathering(twin)
  return twin
}

/**
 * The grimy indoor twin of a cached library material, for room faces of walls. A material this
 * cache did not create is returned as it is.
 */
export function interiorVariant<T extends THREE.Material>(material: T): T | THREE.MeshStandardMaterial {
  const key = keys.get(material)
  if (key === undefined || key.endsWith(INTERIOR_SUFFIX) || key.endsWith(OUTDOOR_SUFFIX)) return material
  return interiorTwinOf(material, key + INTERIOR_SUFFIX)
}

function interiorTwinOf(material: THREE.Material, twinKey: string): THREE.MeshStandardMaterial {
  const hit = cache.get(twinKey)
  if (hit) return hit
  const original = cache.get(baseKey(twinKey)) ?? (material as unknown as THREE.MeshStandardMaterial)
  const twin = original.clone()
  twin.userData = { ...original.userData }
  delete twin.userData.outdoor
  reflectRoom(twin)
  // clone() does not copy node slots: put the floor breakup back before slots and wrappers.
  if (twin.userData.breakup) applyBreakup(twin)
  cache.set(twinKey, twin)
  keys.set(twin, twinKey)
  const source = pbrSources.get(original)
  // Slots go on before grime wraps the twin, so a later anti-tiled scan swaps in underneath it.
  if (source?.def.antiTile || source?.breakupFrom) baseSlots(twin)
  if (source) requestPbr(twin, source)
  attachIndoorGrime(twin)
  return twin
}

function twinOf(material: THREE.Material, twinKey: string): THREE.MeshStandardMaterial {
  const hit = cache.get(twinKey)
  if (hit) return hit
  const original = cache.get(baseKey(twinKey)) ?? (material as unknown as THREE.MeshStandardMaterial)
  // clone() keeps the subclass: a physical fabric/leather twin keeps its sheen or clearcoat.
  const twin = original.clone()
  twin.userData = { ...original.userData, outdoor: true }
  // Outdoors reflects the sky, never the camera's room (clone() does not copy envNode anyway).
  ;(twin as THREE.MeshStandardMaterial & { envNode?: unknown }).envNode = null
  // clone() does not copy node slots: put the floor breakup back before slots and wrappers.
  if (twin.userData.breakup) applyBreakup(twin)
  cache.set(twinKey, twin)
  keys.set(twin, twinKey)
  // A twin cloned before the scan arrived still has the procedural maps; give it its own swap.
  const source = pbrSources.get(original)
  // Slots go on before facade or weather wrap the twin, so a later scan swaps in underneath them.
  if (source?.def.antiTile || source?.breakupFrom) baseSlots(twin)
  if (source) requestPbr(twin, source)
  return twin
}

interface PbrSource {
  def: MaterialDef
  scale: number
  tint: string
  /** Roughness / metalness the material should average to, after per-id overrides. */
  roughness: number
  metalness: number
  /** Paint finish of a paintable def (already folded into `roughness`). */
  finish?: PaintFinish
  /** A paint with no scan of its own borrows this scan's normal and roughness (see applyPaintBreakup). */
  breakupFrom?: string
}

const pbrSources = new WeakMap<THREE.Material, PbrSource>()
/** Glass and mirrors stay analytic: a scan would only fight their opacity and reflection. */
const NO_SCAN = new Set(['glass', 'frosted-glass', 'mirror'])

/** Node slots three's WebGPU build reads off a classic material when it converts it. */
type NodeSlots = THREE.MeshStandardMaterial & {
  normalNode?: THREE.Node | null
  colorNode?: THREE.Node | null
  roughnessNode?: THREE.Node | null
}

/** Sheen tint for a fabric: its albedo lightened toward white, so the grazing rim reads as fibre. */
export function sheenColorFor(color: THREE.Color): THREE.Color {
  return color.clone().lerp(new THREE.Color(1, 1, 1), SHEEN.lighten)
}

/** Library colour × tint: what the swatch shows, independent of any map multiplier. */
function swatchColour(def: MaterialDef | undefined, tint: string): THREE.Color {
  const color = new THREE.Color(def?.color ?? '#f4f1ea')
  if (tint) color.multiply(new THREE.Color(tint))
  return color
}

function mapSignature(mat: THREE.MeshStandardMaterial): string {
  const nodes = mat as NodeSlots
  const slots = baseSlotsOf(mat)
  const tiled = [slots && slots.color.target !== materialColor, slots && slots.roughness.target !== materialRoughness]
  return [mat.map, mat.normalMap, nodes.normalNode, mat.roughnessMap, mat.metalnessMap, mat.aoMap, mat.bumpMap, nodes.colorNode, nodes.roughnessNode, ...tiled]
    .map((m) => (m ? 1 : 0))
    .join('')
}

/**
 * Swap the scanned maps into `mat` in place. False (material untouched) when the scan is too
 * far from the library colour to tint (see `albedoTint`). Exported for tests.
 */
export function applyPbrMaps(mat: THREE.MeshStandardMaterial, source: PbrSource, maps: PbrMaps): boolean {
  if (source.breakupFrom) return applyPaintBreakup(mat, source, maps)
  const color = albedoTint(source.def.color, maps.info.meanAlbedoSrgb)
  if (!color) return false
  if (source.tint) color.multiply(new THREE.Color(source.tint))
  const before = mapSignature(mat)
  const scalars = pbrScalars(source.roughness, source.metalness, maps.info.meanOrm)
  mat.map = maps.albedo
  mat.color.copy(color)
  // The sheen lobe follows the swatch, not the tint-corrected scan multiplier.
  const physical = mat as THREE.MeshPhysicalMaterial
  if (physical.isMeshPhysicalMaterial && physical.sheen > 0) {
    physical.sheenColor.copy(sheenColorFor(swatchColour(source.def, source.tint)))
  }
  // The scan's normal is two-channel (see PbrMaps.normalNode); normalMap would read it as XYZ.
  mat.normalMap = null
  ;(mat as NodeSlots).normalNode = maps.normalNode
  mat.bumpMap = null
  mat.bumpScale = 1
  mat.roughness = scalars.roughness
  mat.roughnessMap = maps.orm && scalars.roughnessMap ? maps.orm : null
  mat.metalness = scalars.metalness
  mat.metalnessMap = maps.orm && scalars.metalnessMap ? maps.orm : null
  mat.aoMap = maps.orm && scalars.aoMap ? maps.orm : null
  if (!mat.roughnessMap) mat.roughness = source.roughness
  if (!mat.metalnessMap) mat.metalness = source.metalness
  if (source.def.antiTile) {
    // Albedo, roughness and normal go through hex tiling; AO and metalness stay plain (metalness
    // is 0 on these ids and AO tiling does not show).
    const tiled = antiTileNodes(maps)
    const slots = baseSlots(mat)
    const ormRough = mat.roughnessMap ? tiled.roughness : null
    mat.map = null
    mat.roughnessMap = null
    slots.color.target = tiled.color
    slots.roughness.target = ormRough ?? materialRoughness
    ;(mat as NodeSlots).normalNode = tiled.normal
  }
  // The anti-tile path replaced the slot target; wrap the scan's roughness again.
  if (mat.userData.breakup) applyBreakup(mat)
  mat.userData = { ...mat.userData, scanned: maps.info.key }
  // Only a different set of maps needs a new program; the same set is a uniform update.
  if (mapSignature(mat) !== before) mat.needsUpdate = true
  return true
}

/** How much of the borrowed plaster scan's normal and roughness variation a paint shows. */
export const PAINT_BREAKUP = 0.2

/**
 * Paint over plaster: keep the paint's own colour and map, borrow the plaster scan's relief and
 * roughness variation at PAINT_BREAKUP strength. Roughness goes through the base slot, so the
 * indoor grime and facade wrappers on the twins stay on top. Binds map, normal, ORM and the
 * shared detail normal: four textures at most.
 */
function applyPaintBreakup(mat: THREE.MeshStandardMaterial, source: PbrSource, maps: PbrMaps): boolean {
  if (!maps.normal && !maps.orm) return false
  const before = mapSignature(mat)
  const slots = baseSlots(mat)
  mat.normalMap = null
  mat.bumpMap = null
  mat.bumpScale = 1
  mat.roughnessMap = null
  mat.roughness = source.roughness
  ;(mat as NodeSlots).normalNode = packedNormalNode(maps.normal, PAINT_BREAKUP * (maps.info.normalScale ?? 1), { detail: true })
  const meanRough = maps.info.meanOrm?.[1] || 0.5
  slots.roughness.target = maps.orm
    ? materialRoughness.mul(mix(1, texture(maps.orm).g.div(meanRough), PAINT_BREAKUP))
    : materialRoughness
  mat.userData = { ...mat.userData, scanned: source.breakupFrom }
  if (mapSignature(mat) !== before) mat.needsUpdate = true
  return true
}

function requestPbr(mat: THREE.MeshStandardMaterial, source: PbrSource): void {
  pbrSources.set(mat, source)
  void loadPbrMaps(source.breakupFrom ?? source.def.id, source.scale).then((maps) => {
    if (maps) applyPbrMaps(mat, source, maps)
  })
}

/**
 * Shared standard material. UVs are in metres, so the texture repeats every
 * `tileSize / scale` — one tile of the library art covers `tileSize` metres
 * at scale 1. Tint multiplies the colour (or the texture, when one exists).
 */
export function getMaterial(ref: MaterialRef | undefined, options?: MaterialOptions): THREE.MeshStandardMaterial {
  if (options?.facade) return facadeVariant(getMaterial(ref)) as THREE.MeshStandardMaterial
  if (options?.outdoor) return outdoorVariant(getMaterial(ref)) as THREE.MeshStandardMaterial
  if (options?.interior) return interiorVariant(getMaterial(ref)) as THREE.MeshStandardMaterial
  const id = ref?.id || 'plaster-white'
  const tint = ref?.tint ?? ''
  const scale = ref?.scale && ref.scale > 0 ? ref.scale : 1
  const key = materialCacheKey(ref)
  const hit = cache.get(key)
  if (hit) return hit

  const def = getMaterialDef(id) ?? getMaterialDef('plaster-white')
  const kind = def ? materialKind(def) : 'standard'
  const params = { roughness: def?.roughness ?? 0.8, metalness: def?.metalness ?? 0 }
  const mat =
    kind === 'fabric' || kind === 'leather'
      ? new THREE.MeshPhysicalMaterial(params)
      : new THREE.MeshStandardMaterial(params)
  mat.userData.kind = kind
  const maps = def ? getPatternTextures(def.id) : null
  if (maps && def) {
    const color = maps.color.clone()
    color.wrapS = THREE.RepeatWrapping
    color.wrapT = THREE.RepeatWrapping
    color.colorSpace = THREE.SRGBColorSpace
    const repeat = scale / def.tileSize
    color.repeat.set(repeat, repeat)
    const rough = maps.rough.clone()
    rough.wrapS = THREE.RepeatWrapping
    rough.wrapT = THREE.RepeatWrapping
    rough.colorSpace = THREE.NoColorSpace
    rough.repeat.set(repeat, repeat)
    mat.map = color
    mat.roughnessMap = rough
    mat.bumpMap = rough
    mat.bumpScale = 0.008
    mat.color.set(tint || '#ffffff')
    color.needsUpdate = true
    rough.needsUpdate = true
    mat.needsUpdate = true
  } else {
    mat.color.copy(swatchColour(def, tint))
  }
  if (mat instanceof THREE.MeshPhysicalMaterial) {
    // Scalars only: a sheen or clearcoat map would cost samplers (16 per stage on Apple GPUs).
    if (kind === 'fabric') {
      mat.sheen = SHEEN.sheen
      mat.sheenRoughness = SHEEN.sheenRoughness
      mat.sheenColor.copy(sheenColorFor(swatchColour(def, tint)))
    } else {
      mat.clearcoat = LEATHER_COAT.clearcoat
      mat.clearcoatRoughness = LEATHER_COAT.clearcoatRoughness
    }
  }
  if (id === 'glass' || id === 'frosted-glass') {
    mat.transparent = true
    mat.opacity = id === 'frosted-glass' ? 0.5 : 0.28
    mat.roughness = id === 'frosted-glass' ? 0.65 : 0.05
    mat.metalness = 0
    mat.depthWrite = false
    mat.bumpMap = null
    mat.bumpScale = 0
  }
  if (id === 'roof-tiles') {
    mat.metalness = 0
    mat.roughness = Math.max(mat.roughness, 0.82)
    // No envMapIntensity: without a material envMap, three scales the scene environment by
    // scene.environmentIntensity and ignores it (MaterialProperties materialEnvIntensity).
    mat.bumpScale = 0.04
  }
  if (id === 'mirror') {
    mat.roughness = 0.02
    mat.metalness = 1
    mat.bumpMap = null
    mat.bumpScale = 0
  }
  // Paints and plasters take their finish's roughness (the ref's finish, else the library one).
  if (def && paintable(def)) mat.roughness = paintRoughness(def, ref)
  // The scalar multiplies the rough map, so divide by the map's mean: otherwise the grey
  // canvas (≈0.5) halves every material's roughness and plaster reads as satin.
  const target = { roughness: mat.roughness, metalness: mat.metalness }
  if (maps && mat.roughnessMap) mat.roughness = target.roughness / maps.roughMean
  // Indoor instance: reflects the camera's room capture instead of the sky (see reflectionProbe).
  reflectRoom(mat)
  // Glossy non-metals: smudge breakup in the roughness, so SSR reflections go patchy.
  if (def && needsBreakup(def)) applyBreakup(mat)
  cache.set(key, mat)
  keys.set(mat, key)
  mat.needsUpdate = true
  if (def && !NO_SCAN.has(def.id)) {
    const finish = finishOf(def, ref) ?? undefined
    // Paints have no scan of their own: they borrow the white plaster's (cached, same textures).
    const breakup = def.category === 'Paint' ? { breakupFrom: 'plaster-white' } : {}
    requestPbr(mat, { def, scale, tint, ...target, ...(finish ? { finish } : {}), ...breakup })
  }
  return mat
}
