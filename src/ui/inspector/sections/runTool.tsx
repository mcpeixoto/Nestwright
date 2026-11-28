import type { RunKind } from '../../../model/types'
import { useTranslate } from '../../../i18n'
import { T } from '../../../i18n/T'
import { RUN_KINDS, setRunKind, useRunKind } from '../../../tools/run'
import { registerInspectorSection } from '../registry'

function RunToolSection() {
  const tr = useTranslate()
  const kind = useRunKind()
  const labels: Record<RunKind, string> = { kitchen: tr('Kitchen'), wardrobe: tr('Wardrobe'), vanity: tr('Vanity') }
  return (
    <label className="field">
      <T k="Run kind" />
      <select value={kind} onChange={(event) => setRunKind(event.target.value as RunKind)}>
        {RUN_KINDS.map((k) => (
          <option key={k} value={k}>
            {labels[k]}
          </option>
        ))}
      </select>
    </label>
  )
}

registerInspectorSection({
  id: 'run-tool',
  order: 5,
  title: 'Run kind',
  match: (_selection, state) => state.tool === 'run',
  Component: RunToolSection,
})
