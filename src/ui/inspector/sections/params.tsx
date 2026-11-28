import { getEntry } from '../../../catalog/registry'
import type { ParamDef } from '../../../catalog/types'
import { kitchenKind } from '../../../model/kitchen'
import { selectActiveLevel, useStore } from '../../../store'
import { selectionFacts } from '../facts'
import { NumberField, patchLevel } from '../fields'
import { registerInspectorSection } from '../registry'
import { useTranslate } from '../../../i18n'

function valueOf(params: Record<string, number | string | boolean>, def: ParamDef): number | string | boolean {
  const raw = params[def.key]
  return raw === undefined ? def.default : raw
}

function ParamsSection() {
  const tr = useTranslate()
  const id = useStore((s) => s.selection[0] ?? '')
  const level = useStore(selectActiveLevel)
  const item = level?.items.find((entry) => entry.id === id)
  const entry = item ? getEntry(item.catalogId) : undefined
  if (!item || !entry?.params || entry.params.length === 0 || kitchenKind(item.catalogId)) return null
  const defs = entry.params.filter((def) => def.key !== 'ready')
  if (defs.length === 0) return null
  const commit = (key: string, value: number | string | boolean) => {
    patchLevel('Item', (draft) => {
      const found = draft.items.find((entry) => entry.id === id)
      if (!found) return
      found.params[key] = value
      if (found.catalogId === 'wardrobe-modular' && key === 'width') found.size.w = value === 'Narrow 100' ? 1.0 : value === 'Wide 200' ? 2.0 : 1.5
      if (key === 'length' && typeof value === 'number' && (found.catalogId === 'linear-pendant' || found.catalogId === 'under-cabinet-light')) found.size.w = value
      if (found.catalogId === 'vanity-unit' && key === 'width') {
        found.size.w = value === 'Narrow 60' ? 0.6 : value === 'Wide 120' ? 1.2 : 0.9
      }
    })
  }
  return (
    <div className="card-body">
      {defs.map((def) => {
        const value = valueOf(item.params, def)
        if (def.kind === 'boolean') {
          return (
            <label className="check" key={def.key}>
              <input type="checkbox" checked={Boolean(value)} onChange={(event) => commit(def.key, event.target.checked)} />
              {tr(def.label)}
            </label>
          )
        }
        if (def.kind === 'enum') {
          return (
            <label className="field" key={def.key}>
              {tr(def.label)}
              <select value={String(value)} onChange={(event) => commit(def.key, event.target.value)}>
                {(def.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {tr(option)}
                  </option>
                ))}
              </select>
            </label>
          )
        }
        return (
          <NumberField
            key={def.key}
            label={def.label}
            value={typeof value === 'number' ? value : Number(def.default)}
            step={def.step ?? 0.05}
            onCommit={(next) => commit(def.key, next)}
          />
        )
      })}
    </div>
  )
}

registerInspectorSection({
  id: 'params',
  order: 40,
  title: 'Options',
  match: (selection, state) => {
    const facts = selectionFacts(selection, state)
    const item = facts.items[0]
    if (facts.total !== 1 || !item || kitchenKind(item.catalogId)) return false
    const entry = getEntry(item.catalogId)
    return Boolean(entry?.params && entry.params.length > 0)
  },
  Component: ParamsSection,
})
