import { useState, useSyncExternalStore } from 'react'
import { materialCategoryName } from '../i18n/catalog'
import { useTranslate } from '../i18n'
import { useSettings } from '../settings'
import { getMaterialDef, MATERIAL_CATEGORIES, MATERIALS, swatchColor, type MaterialDef } from '../materials/library'
import type { MaterialRef } from '../model/types'
import { Tooltip } from './Tooltip'
import { recentMaterials, rememberRecent, subscribeRecent } from './recentMaterials'
import { swatchThumb } from './swatchThumb'

export function SwatchPicker({ value, onChange, onClose }: { value: MaterialRef; onChange: (next: MaterialRef) => void; onClose?: () => void }) {
  const tr = useTranslate()
  const language = useSettings((s) => s.language)
  const [query, setQuery] = useState('')
  const recent = useSyncExternalStore(subscribeRecent, recentMaterials, recentMaterials)
  const q = query.trim().toLowerCase()

  const matches = MATERIALS.filter(
    (def) => !q || tr(def.name).toLowerCase().includes(q) || def.name.toLowerCase().includes(q) || def.id.includes(q),
  )

  const pick = (id: string) => {
    rememberRecent(id)
    onChange({ ...value, id })
    onClose?.()
  }

  const cell = (def: MaterialDef, keyPrefix: string) => {
    const thumb = swatchThumb(def.id)
    const name = tr(def.name)
    return (
      <div key={`${keyPrefix}${def.id}`} className="swatch-cell">
        <Tooltip label={name}>
          <button
            type="button"
            className={def.id === value.id ? 'swatch swatch-lg on' : 'swatch swatch-lg'}
            aria-label={name}
            data-material={def.id}
            style={{ background: thumb ? `url(${thumb})` : swatchColor(def.id), backgroundSize: 'cover' }}
            onClick={() => pick(def.id)}
          />
        </Tooltip>
        <span className="swatch-name">{name}</span>
      </div>
    )
  }

  const recentDefs = q ? [] : recent.map((id) => getMaterialDef(id)).filter((def): def is MaterialDef => !!def)

  return (
    <div className="swatch-pop swatch-pop-lg">
      <input
        className="search"
        aria-label={tr('Search materials')}
        placeholder={tr('Search materials')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {recentDefs.length > 0 && (
        <div className="swatch-group" data-group="recent">
          <div className="swatch-cat">{tr('Recent')}</div>
          <div className="swatch-grid">{recentDefs.map((def) => cell(def, 'recent-'))}</div>
        </div>
      )}
      {MATERIAL_CATEGORIES.map((category) => {
        const defs = matches.filter((def) => def.category === category)
        if (defs.length === 0) return null
        return (
          <div key={category} className="swatch-group" data-group={category}>
            <div className="swatch-cat">{materialCategoryName(language, category)}</div>
            <div className="swatch-grid">{defs.map((def) => cell(def, ''))}</div>
          </div>
        )
      })}
    </div>
  )
}
