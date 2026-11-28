import type { CatalogEntry } from '../../catalog/types'
import { catalogName } from '../../i18n/catalog'
import { useTranslate } from '../../i18n'
import { touchItem } from '../../model/dress'
import { applyMaterialsToAll } from '../../model/style'
import type { Item, Level, MaterialRef } from '../../model/types'
import { useSettings } from '../../settings'
import { toggleFavouritePreset } from '../favourites'
import { PresetChip, useSortedPresets } from '../PresetChips'
import { Tooltip } from '../Tooltip'
import { patchLevel } from './fields'

const cloneSlots = (slots: Record<string, MaterialRef>) => Object.fromEntries(Object.entries(slots).map(([key, ref]) => [key, { ...ref }]))

const matches = (item: Item, slots: Record<string, MaterialRef>) =>
  Object.entries(slots).every(([slot, ref]) => item.materials[slot]?.id === ref.id && !item.materials[slot]?.tint)

/** Colourway chips (with a star each) above the item's slot pickers. */
export function ItemPresets({ item, entry }: { item: Item; entry: CatalogEntry | undefined }) {
  const tr = useTranslate()
  const sorted = useSortedPresets(entry)
  if (!entry || sorted.length === 0) return null
  return (
    <div className="preset-rows" role="group" aria-label={tr('Preset')}>
      {sorted.map(({ preset, starred }) => (
        <div key={preset.id} className="preset-row">
          <span className="preset-chips">
            <PresetChip
              preset={preset}
              starred={starred}
              active={matches(item, preset.slots)}
              onPick={() =>
                patchLevel('Preset', (draft) => {
                  const found = draft.items.find((other) => other.id === item.id)
                  if (!found) return
                  found.materials = cloneSlots(preset.slots)
                  touchItem(found)
                })
              }
            />
          </span>
          <span className="preset-name">{tr(preset.name)}</span>
          <Tooltip label={tr('Favourite')}>
            <button
              type="button"
              className="preset-star"
              aria-label={tr('Favourite')}
              aria-pressed={starred}
              onClick={() => toggleFavouritePreset(entry.id, preset.id)}
            >
              {starred ? '★' : '☆'}
            </button>
          </Tooltip>
        </div>
      ))}
    </div>
  )
}

/** "Apply to all <name>": hidden unless the level holds another piece of the same kind. */
export function ApplyToAllButton({ item, entry, level }: { item: Item; entry: CatalogEntry | undefined; level: Level }) {
  const tr = useTranslate()
  const language = useSettings((s) => s.language)
  if (level.items.filter((other) => other.catalogId === item.catalogId).length < 2) return null
  const name = entry ? catalogName(language, entry.id, entry.name) : item.catalogId
  return (
    <button
      type="button"
      onClick={() =>
        patchLevel('Apply to all', (draft) => {
          applyMaterialsToAll(draft, item.id)
        })
      }
    >
      {tr('Apply to all {name}', { name })}
    </button>
  )
}
