import { useSyncExternalStore } from 'react'
import type { CatalogEntry } from '../catalog/types'
import { useTranslate } from '../i18n'
import { swatchColor } from '../materials/library'
import { favourites, subscribeFavourites } from './favourites'
import { Tooltip } from './Tooltip'

type Preset = NonNullable<CatalogEntry['presets']>[number]

/** The colour a chip shows: its first slot's material. */
export function primarySlot(preset: Preset): string {
  return Object.values(preset.slots)[0]?.id ?? ''
}

/** An entry's presets with the starred ones first; re-renders when the stars change. */
export function useSortedPresets(entry: CatalogEntry | undefined): { preset: Preset; starred: boolean }[] {
  const favs = useSyncExternalStore(subscribeFavourites, favourites, favourites)
  const list = (entry?.presets ?? []).map((preset) => ({ preset, starred: favs.presets.includes(`${entry!.id}:${preset.id}`) }))
  return [...list.filter((p) => p.starred), ...list.filter((p) => !p.starred)]
}

export function PresetChip({ preset, starred, active = false, onPick }: { preset: Preset; starred: boolean; active?: boolean; onPick: () => void }) {
  const tr = useTranslate()
  const name = tr(preset.name)
  const classes = ['chip', 'preset-chip', starred ? 'starred' : '', active ? 'on' : ''].filter(Boolean).join(' ')
  return (
    <Tooltip label={name}>
      <button
        type="button"
        className={classes}
        aria-label={name}
        aria-pressed={active}
        data-preset={preset.id}
        style={{ background: swatchColor(primarySlot(preset)) }}
        onClick={(event) => {
          event.stopPropagation()
          onPick()
        }}
      />
    </Tooltip>
  )
}

/** The chips on a library card: each places the piece already in that colourway. */
export function CardPresetChips({ entry, onPick }: { entry: CatalogEntry; onPick: (presetId: string) => void }) {
  const sorted = useSortedPresets(entry)
  if (sorted.length === 0) return null
  return (
    <div className="preset-chips">
      {sorted.map(({ preset, starred }) => (
        <PresetChip key={preset.id} preset={preset} starred={starred} onPick={() => onPick(preset.id)} />
      ))}
    </div>
  )
}
