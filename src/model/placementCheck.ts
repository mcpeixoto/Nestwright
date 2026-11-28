import { getEntry } from '../catalog/registry'
import type { CatalogEntry } from '../catalog/types'
import {
  convexPenetration,
  isFlatItem,
  itemFootprint,
  OVERLAP_EPS,
  solidItem,
  verticalOverlap,
  wallPieces,
  wallReaches,
} from './clearance'
import type { Item, Level, Vec2 } from './types'

export type GhostPose = Pick<Item, 'position' | 'rotation' | 'size' | 'elevation' | 'catalogId'>

/** True when an item at `pose` would overlap a wall or another solid item. Flat items never do. */
export function ghostOverlaps(level: Level, pose: GhostPose, ignore: readonly string[] = []): boolean {
  if (isFlatItem(pose)) return false
  const foot = itemFootprint(pose)
  for (const piece of wallPieces(level)) {
    if (!wallReaches(piece.wall, pose.elevation)) continue
    if (convexPenetration(foot, piece.polygon) > OVERLAP_EPS) return true
  }
  const skip = new Set(ignore)
  for (const other of level.items) {
    if (skip.has(other.id) || !solidItem(other) || !verticalOverlap(pose, other)) continue
    if (convexPenetration(foot, itemFootprint(other)) > OVERLAP_EPS) return true
  }
  return false
}

/** Catalog fields `dropElevation` reads. `surface` comes with c01 (height of the usable top). */
export type DropEntry = Pick<CatalogEntry, 'defaultSize' | 'mount' | 'mountHeight' | 'tags'> & {
  id?: string
  surface?: number
}

const SURFACE_TAGS = ['table', 'desk', 'counter', 'nightstand']
/** Surfaces higher than this (wardrobe tops, shelves) are not drop targets. */
const SURFACE_MAX = 1.2

function containsPoint(item: Item, point: Vec2): boolean {
  const c = Math.cos(item.rotation)
  const s = Math.sin(item.rotation)
  const dx = point.x - item.position.x
  const dy = point.y - item.position.y
  const lx = dx * c + dy * s
  const ly = -dx * s + dy * c
  return Math.abs(lx) <= item.size.w / 2 && Math.abs(ly) <= item.size.d / 2
}

/** Base height for an item dropped at `point`: ceiling, wall mount, a table top under it, or the floor. */
export function dropElevation(level: Level, point: Vec2, entry: DropEntry, levelHeight: number): number {
  const h = entry.defaultSize.h
  if (entry.mount === 'ceiling' || entry.id === 'pendant-lamp') return Math.max(0, levelHeight - h)
  if (entry.mount === 'wall') return Math.max(0, Math.min(entry.mountHeight ?? 1.45, levelHeight - h))
  // Only small things go on surfaces: a wardrobe is never put on a table.
  if (h > 0.9 || entry.defaultSize.w > 0.8) return 0
  let best = 0
  for (const item of level.items) {
    if (!containsPoint(item, point)) continue
    const host = getEntry(item.catalogId) as DropEntry | undefined
    if (!host) continue
    if (host.surface === undefined && !host.tags.some((tag) => SURFACE_TAGS.includes(tag))) continue
    if (item.elevation + item.size.h > SURFACE_MAX) continue
    const top = item.elevation + (host.surface ?? item.size.h)
    if (top > best) best = top
  }
  return best
}
