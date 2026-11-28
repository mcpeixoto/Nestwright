import { useSyncExternalStore } from 'react'
import { useStore } from '../../../store'
import { duplicateSelection, rotateSelectionQuarter } from '../../actions'
import { hasStyle, pasteStyleToSelection, subscribeStyle } from '../../styleClipboard'
import { selectionFacts } from '../facts'
import { registerInspectorSection, type InspectorSectionProps } from '../registry'
import { useTranslate } from '../../../i18n'

function MultiSection({ selection, state }: InspectorSectionProps) {
  const tr = useTranslate()
  const count = useStore((s) => s.selection.length)
  const facts = selectionFacts(selection, state)
  const items = facts.items.length
  const styleReady = useSyncExternalStore(subscribeStyle, hasStyle, hasStyle)
  return (
    <div className="card-body">
      <p className="card-subtitle">{tr('{count} selected', { count })}</p>
      {items > 0 && (
        <>
          <p className="readout multi-items">{tr('{count} items', { count: items })}</p>
          <div className="multi-actions">
            <button type="button" onClick={duplicateSelection}>
              {tr('Duplicate')}
            </button>
            <button type="button" onClick={rotateSelectionQuarter}>
              {tr('Rotate 90°')}
            </button>
          </div>
        </>
      )}
      {items + facts.walls.length > 0 && (
        <div className="multi-actions">
          <button type="button" disabled={!styleReady} onClick={() => pasteStyleToSelection()}>
            {tr('Paste style')}
          </button>
        </div>
      )}
    </div>
  )
}

registerInspectorSection({
  id: 'multi',
  order: 20,
  title: 'Selection',
  match: (selection, state) => selectionFacts(selection, state).total > 1,
  Component: MultiSection,
})
