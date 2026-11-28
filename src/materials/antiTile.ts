import * as THREE from 'three'
import { materialColor, materialRoughness, uv, vec2, vec4 } from 'three/tsl'
import { hexTiled } from './hexTileNode'
import { packedNormalNode, type PbrMaps } from './pbrTextures'

/**
 * A stand-in for the base colour or roughness of an anti-tiled material. The facade and
 * weather wrappers attach to an outdoor twin before its scan arrives and wrap whatever node is
 * there; wrapping this slot instead of `materialColor` lets the scan swap in later without
 * rebuilding them. The program cache key is computed with force, so a new target recompiles.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- node classes are untyped in @types/three
class BaseSlotNode extends (THREE as any).Node {
  static get type(): string {
    return 'BaseSlotNode'
  }

  target: THREE.Node

  constructor(type: string, target: THREE.Node) {
    super(type)
    this.target = target
  }

  setup(): THREE.Node {
    return this.target
  }
}

export interface BaseSlots {
  color: THREE.Node<'vec4'> & { target: THREE.Node }
  roughness: THREE.Node<'float'> & { target: THREE.Node }
}

const slots = new WeakMap<THREE.Material, BaseSlots>()

/** Node slots three's WebGPU build reads off a classic material. */
type NodeSlots = THREE.MeshStandardMaterial & { colorNode?: THREE.Node | null; roughnessNode?: THREE.Node | null }

/**
 * Put base slots on `mat` (once) and return them. Until a scan fills them they pass the
 * material's own colour and roughness through, so the material looks as it did.
 */
export function baseSlots(mat: THREE.MeshStandardMaterial): BaseSlots {
  const hit = slots.get(mat)
  if (hit) return hit
  const nodes = mat as NodeSlots
  const made: BaseSlots = {
    color: new BaseSlotNode('vec4', nodes.colorNode ?? materialColor) as unknown as BaseSlots['color'],
    roughness: new BaseSlotNode('float', nodes.roughnessNode ?? materialRoughness) as unknown as BaseSlots['roughness'],
  }
  nodes.colorNode = made.color
  nodes.roughnessNode = made.roughness
  slots.set(mat, made)
  return made
}

export function baseSlotsOf(mat: THREE.Material): BaseSlots | undefined {
  return slots.get(mat)
}

export interface AntiTileNodes {
  color: THREE.Node
  /** Roughness scaled by the hex-tiled ORM green channel; null without an ORM map. */
  roughness: THREE.Node | null
  normal: THREE.Node | null
}

const built = new WeakMap<PbrMaps, AntiTileNodes>()

/**
 * Hex-tiled colour, roughness and normal for one set of scanned maps, shared by the indoor
 * material and its twins. The textures keep their own repeat (from `tileRepeat`); an explicit
 * UV makes three skip the texture matrix, so the repeat is applied here.
 */
export function antiTileNodes(maps: PbrMaps): AntiTileNodes {
  const hit = built.get(maps)
  if (hit) return hit
  const r = maps.albedo.repeat
  const uvRepeat = uv().mul(vec2(r.x, r.y))
  const color = vec4(hexTiled(maps.albedo, uvRepeat).rgb.mul(materialColor.rgb), 1)
  const roughness = maps.orm ? materialRoughness.mul(hexTiled(maps.orm, uvRepeat).g) : null
  const normal = packedNormalNode(maps.normal, maps.info.normalScale ?? 1, {
    detail: true,
    sampler: (t) => hexTiled(t, uvRepeat, { normalGA: true }),
  })
  const nodes = { color, roughness, normal }
  built.set(maps, nodes)
  return nodes
}
