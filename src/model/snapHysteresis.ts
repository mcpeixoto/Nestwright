import { snapItemPose, type SnapOptions, type SnapPose, type SnapResult } from './furnitureSnap'
import type { Level } from './types'

/** A dragged item snaps to a wall when its back edge comes this close. */
export const SNAP_ENTER = 0.12
/** Once snapped, it lets go only past this distance, so it does not flicker at the threshold. */
export const SNAP_LEAVE = 0.2

/** Per-drag state: the wall the item is currently snapped to. */
export interface SnapMemory {
  wallId: string | null
}

/** `snapItemPose` with enter/leave hysteresis on the wall snap. Mutates `memory`. */
export function snapWithHysteresis(level: Level, pose: SnapPose, opts: SnapOptions, memory: SnapMemory): SnapResult {
  let result = snapItemPose(level, pose, { ...opts, wallDistance: SNAP_ENTER })
  if (result.wallId === null && memory.wallId !== null && opts.snap !== false) {
    const held = snapItemPose(level, pose, { ...opts, wallDistance: SNAP_LEAVE, onlyWall: memory.wallId })
    if (held.wallId !== null) result = held
  }
  memory.wallId = result.wallId
  return result
}
