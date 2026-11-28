import { beforeEach, describe, expect, it } from 'vitest'
import {
  FAVOURITES_KEY,
  favourites,
  isFavouriteMaterial,
  isFavouritePreset,
  resetFavouritesCache,
  toggleFavouriteMaterial,
  toggleFavouritePreset,
} from '../../src/ui/favourites'

const store = new Map<string, string>()
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  get length() {
    return store.size
  },
} as Storage

describe('favourites', () => {
  beforeEach(() => {
    store.clear()
    resetFavouritesCache()
  })

  it('toggles a material on and off', () => {
    toggleFavouriteMaterial('oak-planks')
    expect(isFavouriteMaterial('oak-planks')).toBe(true)
    toggleFavouriteMaterial('oak-planks')
    expect(isFavouriteMaterial('oak-planks')).toBe(false)
    expect(favourites().materials).toEqual([])
  })

  it('stores presets as catalogId:presetId', () => {
    toggleFavouritePreset('sofa-3', 'rust')
    expect(isFavouritePreset('sofa-3', 'rust')).toBe(true)
    expect(JSON.parse(store.get(FAVOURITES_KEY)!).presets).toEqual(['sofa-3:rust'])
  })

  it('reads invalid JSON as empty favourites', () => {
    store.set(FAVOURITES_KEY, '{not json')
    expect(favourites()).toEqual({ materials: [], presets: [] })
  })
})
