import { afterEach, describe, expect, it } from 'vitest'
import { recentMaterials, rememberRecent, resetRecentCache, RECENT_KEY } from '../../src/ui/recentMaterials'

function stubStorage(): Map<string, string> {
  const map = new Map<string, string>()
  Object.assign(globalThis, {
    localStorage: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) },
  })
  return map
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'localStorage')
  resetRecentCache()
})

describe('recent materials', () => {
  it('keeps newest first, dedupes and caps at 12', () => {
    const map = stubStorage()
    for (let i = 0; i < 14; i++) rememberRecent(`m${i}`)
    rememberRecent('m5')
    const list = JSON.parse(map.get(RECENT_KEY)!) as string[]
    expect(list).toHaveLength(12)
    expect(list[0]).toBe('m5')
    expect(list.filter((id) => id === 'm5')).toHaveLength(1)
    expect(list[1]).toBe('m13')
    resetRecentCache()
    expect(recentMaterials()).toEqual(list)
  })

  it('is empty without storage', () => {
    expect(recentMaterials()).toEqual([])
  })
})
