import * as THREE from 'three'
import { materialRoughness, mix, positionWorld } from 'three/tsl'
import { baseSlotsOf } from './antiTile'
import type { MaterialDef } from './library'
import { smudgeRoughnessNode } from './smudge'

/** Glossy non-metals blend the shared smudge map into their roughness so SSR breaks up. */
export const BREAKUP = { maxRoughness: 0.3, blend: 0.25, lo: 0.15, hi: 0.55, tileMeters: 1.7 }

/** Glass and mirrors stay analytic (same set as materialCache's NO_SCAN; importing it would cycle). */
const NO_SCAN_IDS = new Set(['glass', 'frosted-glass', 'mirror'])

export function needsBreakup(def: MaterialDef): boolean {
  return def.roughness < BREAKUP.maxRoughness && def.metalness < 0.5 && !NO_SCAN_IDS.has(def.id)
}

const breakupNodes = new WeakSet<THREE.Node>()

/**
 * `base` mixed 25 % toward the smudge roughness, in world XZ: floors are horizontal and the
 * pattern never lines up with the scan's tile; on a vertical wall it reads as wipe streaks.
 */
export function breakupRoughnessNode(base: THREE.Node): THREE.Node<'float'> {
  const smudge = smudgeRoughnessNode(BREAKUP.lo, BREAKUP.hi, positionWorld.xz.div(BREAKUP.tileMeters))
  const node = mix(base as THREE.Node<'float'>, smudge as THREE.Node<'float'>, BREAKUP.blend) as THREE.Node<'float'>
  breakupNodes.add(node)
  return node
}

function wrapped(node: THREE.Node): THREE.Node {
  return breakupNodes.has(node) ? node : breakupRoughnessNode(node)
}

/** True when `node` is a roughness node built by `breakupRoughnessNode`. */
export function isBreakupNode(node: THREE.Node | null | undefined): boolean {
  return !!node && breakupNodes.has(node)
}

type RoughSlots = THREE.MeshStandardMaterial & { roughnessNode?: THREE.Node | null }

/**
 * Put the breakup on `mat`'s roughness (idempotent). With anti-tile base slots it wraps the
 * slot target, so whatever wraps the slot keeps reading it and a later scan can re-wrap.
 */
export function applyBreakup(mat: THREE.MeshStandardMaterial): void {
  const slots = baseSlotsOf(mat)
  if (slots) slots.roughness.target = wrapped(slots.roughness.target)
  else {
    const nodes = mat as RoughSlots
    nodes.roughnessNode = wrapped(nodes.roughnessNode ?? materialRoughness)
  }
  mat.userData.breakup = true
}
