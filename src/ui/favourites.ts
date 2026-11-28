export const FAVOURITES_KEY = 'nestwright:favourites'

/** Starred materials and colourway presets (`${catalogId}:${presetId}`). Catalog-entry favourites live in library/prefs. */
export interface Favourites {
  materials: string[]
  presets: string[]
}

const listeners = new Set<() => void>()
let snapshot: Favourites | null = null

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [])

function read(): Favourites {
  try {
    const raw = globalThis.localStorage?.getItem(FAVOURITES_KEY)
    if (!raw) return { materials: [], presets: [] }
    const parsed = JSON.parse(raw) as Partial<Favourites> | null
    return { materials: strings(parsed?.materials), presets: strings(parsed?.presets) }
  } catch {
    return { materials: [], presets: [] }
  }
}

function write(next: Favourites): void {
  snapshot = next
  try {
    globalThis.localStorage?.setItem(FAVOURITES_KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked: the stars still update for this session.
  }
  for (const listener of [...listeners]) listener()
}

const toggled = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key])

/** Current favourites. Empty when storage is missing or holds invalid JSON. */
export function favourites(): Favourites {
  snapshot ??= read()
  return snapshot
}

export function isFavouriteMaterial(id: string): boolean {
  return favourites().materials.includes(id)
}

export function toggleFavouriteMaterial(id: string): void {
  const current = favourites()
  write({ ...current, materials: toggled(current.materials, id) })
}

export function isFavouritePreset(catalogId: string, presetId: string): boolean {
  return favourites().presets.includes(`${catalogId}:${presetId}`)
}

export function toggleFavouritePreset(catalogId: string, presetId: string): void {
  const current = favourites()
  write({ ...current, presets: toggled(current.presets, `${catalogId}:${presetId}`) })
}

/** For useSyncExternalStore. */
export function subscribeFavourites(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Test hook: forget the cached snapshot so the next read hits storage. */
export function resetFavouritesCache(): void {
  snapshot = null
}
