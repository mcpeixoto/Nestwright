import { copyStyleFromItem, copyStyleFromWall, pasteStyle, type Style } from '../model/style'
import { selectActiveLevel, useStore } from '../store'

/** The remembered style. In memory only: not the OS clipboard, not saved between sessions. */
let clip: Style | null = null
const listeners = new Set<() => void>()

export function hasStyle(): boolean {
  return clip !== null
}

export function subscribeStyle(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Remember the style of the first selected item, or else the first selected wall. */
export function copyStyleFromSelection(): boolean {
  const state = useStore.getState()
  const level = selectActiveLevel(state)
  if (!level) return false
  const item = level.items.find((entry) => state.selection.includes(entry.id))
  const wall = item ? undefined : level.walls.find((entry) => state.selection.includes(entry.id))
  const next = item ? copyStyleFromItem(item) : wall ? copyStyleFromWall(wall) : null
  if (!next) return false
  clip = next
  for (const listener of listeners) listener()
  return true
}

/** Paste the remembered style onto every selected item or wall, as one undo step. */
export function pasteStyleToSelection(): boolean {
  const state = useStore.getState()
  const style = clip
  if (!style || state.selection.length === 0) return false
  const selection = [...state.selection]
  const activeLevelId = state.activeLevelId
  state.apply('Paste style', (draft) => {
    const level = draft.levels.find((l) => l.id === activeLevelId)
    if (level) pasteStyle(level, selection, style)
  })
  return true
}
