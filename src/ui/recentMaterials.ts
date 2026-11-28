export const RECENT_KEY = 'nestwright:recent-materials'
const MAX_RECENT = 12

const listeners = new Set<() => void>()
let snapshot: string[] | null = null

function read(): string[] {
  try {
    const raw = globalThis.localStorage?.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}

/** Last picked material ids, newest first. Empty when storage is missing or holds invalid JSON. */
export function recentMaterials(): string[] {
  if (snapshot === null) snapshot = read()
  return snapshot
}

export function rememberRecent(id: string): void {
  const next = [id, ...read().filter((other) => other !== id)].slice(0, MAX_RECENT)
  snapshot = next
  try {
    globalThis.localStorage?.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked: the list still updates for this session.
  }
  for (const listener of listeners) listener()
}

/** For useSyncExternalStore. */
export function subscribeRecent(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Test hook: forget the cached snapshot so the next read hits storage. */
export function resetRecentCache(): void {
  snapshot = null
}
