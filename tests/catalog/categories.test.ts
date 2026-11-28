import { describe, expect, it } from 'vitest'
import { CATEGORIES, getEntry, listEntries } from '../../src/catalog'
import { categoryNameKey } from '../../src/i18n/catalog'
import { CATEGORY_ICONS } from '../../src/ui/library/icons'

describe('catalog categories', () => {
  it('has the new tabs, moved appliances and an icon and name for each', () => {
    expect(CATEGORIES[0]).toBe('living')
    for (const c of ['appliances', 'kids', 'laundry', 'hall', 'storage']) expect(CATEGORIES).toContain(c)
    for (const e of listEntries()) expect(CATEGORIES as readonly string[]).toContain(e.category)
    expect(getEntry('washing-machine')!.category).toBe('laundry')
    expect(getEntry('dryer')!.category).toBe('laundry')
    for (const id of ['fridge-tall', 'fridge-american', 'range-hood', 'microwave', 'coffee-machine'])
      expect(getEntry(id)!.category).toBe('appliances')
    expect(listEntries('kitchen')).toHaveLength(4)
    for (const c of [...CATEGORIES, 'imported']) {
      if (c !== 'imported') expect(categoryNameKey(c)).toBeDefined()
      expect(CATEGORY_ICONS[c]).toBeTruthy()
    }
  })
})
