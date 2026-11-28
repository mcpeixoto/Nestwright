import { useSyncExternalStore } from 'react'
import { hasModel, subscribeModels } from '../../../catalog/models'
import { getEntry } from '../../../catalog/registry'
import { catalogName, slotLabelKey } from '../../../i18n/catalog'
import { useTranslate } from '../../../i18n'
import { touchItem } from '../../../model/dress'
import { formatMoney } from '../../../model/money'
import { useSettings } from '../../../settings'
import { selectActiveLevel, useStore } from '../../../store'
import { MaterialPicker } from '../../MaterialPicker'
import { copyStyleFromSelection, hasStyle, pasteStyleToSelection, subscribeStyle } from '../../styleClipboard'
import { selectionFacts } from '../facts'
import { AngleField, labelOf, LengthField, patchLevel } from '../fields'
import { ApplyToAllButton, ItemPresets } from '../ItemPresets'
import { registerInspectorSection } from '../registry'

function ItemSection() {
  const tr = useTranslate()
  const language = useSettings((s) => s.language)
  const id = useStore((s) => s.selection[0] ?? '')
  const level = useStore(selectActiveLevel)
  const currency = useStore((s) => s.project.budget.currency)
  const item = level?.items.find((entry) => entry.id === id)
  const catalogId = item?.catalogId ?? ''
  const scanned = useSyncExternalStore(
    subscribeModels,
    () => catalogId !== '' && hasModel(catalogId),
    () => false,
  )
  const styleReady = useSyncExternalStore(subscribeStyle, hasStyle, hasStyle)
  if (!item) return null
  const entry = getEntry(item.catalogId)
  const catalogPrice = entry?.price ?? 0
  const money = (amount: number) => formatMoney(amount, currency, language)
  const slots = entry ? Object.keys(entry.materialSlots) : Object.keys(item.materials)
  return (
    <div className="card-body">
      <p className="card-subtitle">{entry ? catalogName(language, entry.id, entry.name) : item.catalogId}</p>
      <LengthField
        label="Width"
        value={item.size.w}
        onCommit={(value) =>
          patchLevel('Item size', (draft) => {
            const found = draft.items.find((entry) => entry.id === id)
            if (found && value > 0.05) {
              found.size.w = value
              touchItem(found)
            }
          })
        }
      />
      <LengthField
        label="Depth"
        value={item.size.d}
        onCommit={(value) =>
          patchLevel('Item size', (draft) => {
            const found = draft.items.find((entry) => entry.id === id)
            if (found && value > 0.05) {
              found.size.d = value
              touchItem(found)
            }
          })
        }
      />
      <LengthField
        label="Height"
        value={item.size.h}
        onCommit={(value) =>
          patchLevel('Item size', (draft) => {
            const found = draft.items.find((entry) => entry.id === id)
            if (found && value > 0.05) {
              found.size.h = value
              touchItem(found)
            }
          })
        }
      />
      <AngleField
        label="Rotation °"
        value={(item.rotation * 180) / Math.PI}
        onCommit={(value) =>
          patchLevel('Rotate', (draft) => {
            const found = draft.items.find((entry) => entry.id === id)
            if (found) {
              found.rotation = (value * Math.PI) / 180
              touchItem(found)
            }
          })
        }
      />
      <LengthField
        label="Elevation"
        value={item.elevation}
        allowZero
        onCommit={(value) =>
          patchLevel('Item elevation', (draft) => {
            const found = draft.items.find((entry) => entry.id === id)
            if (found) {
              found.elevation = value
              touchItem(found)
            }
          })
        }
      />
      <ItemPresets item={item} entry={entry} />
      {slots.map((slot) => {
        const picker = (
          <MaterialPicker
            value={item.materials[slot] ?? entry?.materialSlots[slot] ?? { id: 'plaster-white' }}
            onChange={(next) =>
              patchLevel('Item material', (draft) => {
                const found = draft.items.find((entry) => entry.id === id)
                if (found) {
                  found.materials[slot] = next
                  touchItem(found)
                }
              })
            }
          />
        )
        return (
          <label className="field" key={slot}>
            {tr(slotLabelKey(slot, labelOf(slot)))}
            {scanned ? (
              // A scanned model keeps its own materials; the picks only drive the procedural fallback.
              <>
                <fieldset className="mat-locked" disabled>
                  {picker}
                </fieldset>
                <span className="hint">{tr('Scanned model — material fixed')}</span>
              </>
            ) : (
              picker
            )}
          </label>
        )
      })}
      <div className="multi-actions">
        {level && <ApplyToAllButton item={item} entry={entry} level={level} />}
        <button type="button" onClick={() => copyStyleFromSelection()}>
          {tr('Copy style')}
        </button>
        <button type="button" disabled={!styleReady} onClick={() => pasteStyleToSelection()}>
          {tr('Paste style')}
        </button>
      </div>
      <p className="readout">
        {tr('Catalog price')}: {money(catalogPrice)}
      </p>
      <label className="field">
        {tr('Quoted price')}
        <input
          type="number"
          min={0}
          step={1}
          aria-label={tr('Quoted price')}
          value={item.price ?? ''}
          placeholder={String(catalogPrice)}
          onChange={(event) => {
            const raw = event.target.value
            patchLevel('Item price', (draft) => {
              const found = draft.items.find((entry) => entry.id === id)
              if (!found) return
              if (raw.trim() === '') {
                delete found.price
                return
              }
              const next = Number(raw)
              if (Number.isFinite(next) && next >= 0) found.price = next
            })
          }}
        />
      </label>
      {typeof item.price === 'number' && (
        <>
          <p className="readout">{tr('Quoted: {amount}', { amount: money(item.price) })}</p>
          <button
            type="button"
            onClick={() =>
              patchLevel('Reset price', (draft) => {
                const found = draft.items.find((entry) => entry.id === id)
                if (found) delete found.price
              })
            }
          >
            {tr('Reset')}
          </button>
        </>
      )}
    </div>
  )
}

registerInspectorSection({
  id: 'item',
  order: 30,
  title: 'Item',
  match: (selection, state) => {
    const facts = selectionFacts(selection, state)
    return facts.total === 1 && facts.items.length === 1
  },
  Component: ItemSection,
})
