import { describe, expect, it } from 'vitest'
import '../../src/catalog'
import { listEntries } from '../../src/catalog/registry'
import { en } from '../../src/i18n/en'
import { pt } from '../../src/i18n/pt'
import { getMaterialDef } from '../../src/materials/library'

describe('catalog presets', () => {
  const withPresets = listEntries().filter((entry) => entry.presets)

  it('ships presets on the eight listed pieces', () => {
    expect(withPresets.map((e) => e.id).sort()).toEqual(
      ['armchair', 'bed-double', 'coffee-table', 'dining-chair', 'dining-table', 'sofa-2', 'sofa-3', 'wardrobe'],
    )
  })

  it('keeps every preset valid and translated', () => {
    for (const entry of withPresets) {
      const presets = entry.presets!
      expect(new Set(presets.map((p) => p.id)).size, entry.id).toBe(presets.length)
      for (const preset of presets) {
        for (const [slot, ref] of Object.entries(preset.slots)) {
          expect(entry.materialSlots[slot], `${entry.id}/${preset.id}/${slot}`).toBeDefined()
          expect(getMaterialDef(ref.id), `${entry.id}/${preset.id}: ${ref.id}`).toBeDefined()
        }
        const key = preset.name as keyof typeof en
        expect(en[key], preset.name).toBe(preset.name)
        expect(pt[key], preset.name).toBeTruthy()
        expect(pt[key], preset.name).not.toBe(en[key])
      }
    }
  })
})
