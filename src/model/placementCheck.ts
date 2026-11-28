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
import { surfaceElevationAt, type SurfaceLookup } from './surfaces'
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

/** Catalog fields `dropElevation` reads. */
export type DropEntry = Pick<CatalogEntry, 'defaultSize' | 'mount' | 'mountHeight' | 'tags' | 'surface'>

/** Entries without `surface` whose tags mark a usable top (their full height). */
const SURFACE_TAGS = ['table', 'desk', 'counter', 'nightstand']
/** Surfaces higher than this (wardrobe tops, shelves) are not drop targets. */
const SURFACE_MAX = 1.2

const dropSurface: SurfaceLookup = (id) => {
  const host = getEntry(id)
  if (!host) return undefined
  if (host.surface) return host
  if (host.tags.some((tag) => SURFACE_TAGS.includes(tag))) {
    return { surface: { height: host.defaultSize.h }, defaultSize: host.defaultSize }
  }
  return undefined
}

/** Base height for an item dropped at `point`: ceiling, wall mount, a table top under it, or the floor. */
export function dropElevation(level: Level, point: Vec2, entry: DropEntry, levelHeight: number): number {
  const h = entry.defaultSize.h
  if (entry.mount === 'ceiling') return Math.max(0, levelHeight - h)
  if (entry.mount === 'wall') return Math.max(0, Math.min(entry.mountHeight ?? 1.45, levelHeight - h))
  // Only small things go on surfaces: a wardrobe is never put on a table.
  if (h > 0.9 || entry.defaultSize.w > 0.8) return 0
  return surfaceElevationAt(level, point, dropSurface, SURFACE_MAX)
}
