import { touchItem } from './dress'
import type { Item, Level, MaterialRef, Wall } from './types'

/** Materials and tints remembered by "Copy style". */
export type Style =
  | { kind: 'item'; catalogId: string; materials: Record<string, MaterialRef> }
  | { kind: 'wall'; left: MaterialRef; right: MaterialRef }

function copyRef(ref: MaterialRef): MaterialRef {
  return { ...ref }
}

export function copyStyleFromItem(item: Item): Style {
  const materials: Record<string, MaterialRef> = {}
  for (const [slot, ref] of Object.entries(item.materials)) materials[slot] = copyRef(ref)
  return { kind: 'item', catalogId: item.catalogId, materials }
}

export function copyStyleFromWall(wall: Wall): Style {
  return { kind: 'wall', left: copyRef(wall.left), right: copyRef(wall.right) }
}

function pasteOnItem(item: Item, style: Extract<Style, { kind: 'item' }>): boolean {
  const own = Object.keys(item.materials)
  // An unknown catalog id leaves `materials` empty: only the same id can take every slot.
  const slots = own.length > 0 ? own : item.catalogId === style.catalogId ? Object.keys(style.materials) : []
  let changed = false
  for (const slot of slots) {
    const ref = style.materials[slot]
    if (!ref) continue
    item.materials[slot] = copyRef(ref)
    changed = true
  }
  if (changed) touchItem(item)
  return changed
}

/** Apply `style` to the items or walls in `ids`. Returns how many targets changed. */
export function pasteStyle(level: Level, ids: readonly string[], style: Style): number {
  let count = 0
  if (style.kind === 'item') {
    for (const item of level.items) {
      if (!ids.includes(item.id) || item.locked) continue
      if (pasteOnItem(item, style)) count++
    }
  } else {
    for (const wall of level.walls) {
      if (!ids.includes(wall.id)) continue
      wall.left = copyRef(style.left)
      wall.right = copyRef(style.right)
      count++
    }
  }
  return count
}

/** "Apply to all": copy the source item's materials to every other unlocked item of its kind. Returns how many changed. */
export function applyMaterialsToAll(level: Level, sourceId: string): number {
  const source = level.items.find((item) => item.id === sourceId)
  if (!source) return 0
  let count = 0
  for (const item of level.items) {
    if (item === source || item.catalogId !== source.catalogId || item.locked) continue
    const materials: Record<string, MaterialRef> = {}
    for (const [slot, ref] of Object.entries(source.materials)) materials[slot] = copyRef(ref)
    item.materials = materials
    touchItem(item)
    count++
  }
  return count
}
