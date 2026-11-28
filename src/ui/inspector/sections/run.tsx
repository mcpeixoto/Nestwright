import { addModule, fitModules, moveModule, removeModule, RUN_MODULES } from '../../../model/builtins'
import type { BuiltinRun, RunKind, RunModuleType } from '../../../model/types'
import { formatLength } from '../../../model/units'
import { moduleLabel } from '../../../plan2d/layers/runs'
import { useSettings } from '../../../settings'
import { selectActiveLevel, useStore } from '../../../store'
import { MaterialPicker } from '../../MaterialPicker'
import { selectionFacts } from '../facts'
import { NumberField, patchLevel } from '../fields'
import { registerInspectorSection, type InspectorSectionProps } from '../registry'
import { T } from '../../../i18n/T'
import { useTranslate } from '../../../i18n'

const HANDLES: BuiltinRun['handle'][] = ['bar', 'knob', 'groove']

function patchRun(label: string, id: string, recipe: (run: BuiltinRun) => void): void {
  patchLevel(label, (level) => {
    const run = level.runs?.find((entry) => entry.id === id)
    if (run) recipe(run)
  })
}

function RunSection({ selection }: InspectorSectionProps) {
  const tr = useTranslate()
  const language = useSettings((s) => s.language)
  const units = useStore((s) => s.project.units)
  const id = selection[0] ?? ''
  const level = useStore(selectActiveLevel)
  const run = level?.runs?.find((entry) => entry.id === id)
  if (!run) return null
  const kindLabel: Record<RunKind, string> = { kitchen: tr('Kitchen'), wardrobe: 'Wardrobe', vanity: 'Vanity' }
  const handleLabel: Record<BuiltinRun['handle'], string> = { bar: tr('Bar'), knob: tr('Knob'), groove: tr('Groove') }
  return (
    <div className="card-body">
      <h3>{kindLabel[run.kind]}</h3>
      {run.modules.map((module, index) => (
        <div className="mod-row" key={module.id}>
          <select
            aria-label={`${tr('Modules')} ${index + 1}`}
            value={module.type}
            onChange={(event) => {
              const type = event.target.value as RunModuleType
              patchRun('Run module', id, (draft) => {
                const modules = draft.modules.map((entry) => (entry.id === module.id ? { ...entry, type } : { ...entry }))
                draft.modules = fitModules(modules, draft.end - draft.start).modules
              })
            }}
          >
            {RUN_MODULES[run.kind].map((type) => (
              <option key={type} value={type}>
                {moduleLabel(language, type)}
              </option>
            ))}
          </select>
          <span className="mod-width">{formatLength(module.width, units)}</span>
          <button
            type="button"
            onClick={() => patchRun('Run module', id, (draft) => { draft.modules = moveModule(draft, module.id, -1).modules })}
            disabled={index === 0}
            aria-label={tr('Move module up')}
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => patchRun('Run module', id, (draft) => { draft.modules = moveModule(draft, module.id, 1).modules })}
            disabled={index === run.modules.length - 1}
            aria-label={tr('Move module down')}
          >
            ↓
          </button>
          <button
            type="button"
            onClick={() => patchRun('Remove module', id, (draft) => { draft.modules = removeModule(draft, module.id).modules })}
            disabled={run.modules.length < 2}
            aria-label={tr('Remove module')}
          >
            ✕
          </button>
        </div>
      ))}
      <button type="button" onClick={() => patchRun('Add module', id, (draft) => { draft.modules = addModule(draft, 'base-door').modules })}>
        <T k="Add module" />
      </button>
      <label className="field">
        <T k="Front" />
        <MaterialPicker value={run.front} onChange={(next) => patchRun('Run front', id, (draft) => { draft.front = next })} />
      </label>
      {run.kind === 'kitchen' && (
        <label className="field">
          <T k="Worktop" />
          <MaterialPicker
            value={run.worktop ?? { id: 'stone-slate' }}
            onChange={(next) => patchRun('Run worktop', id, (draft) => { draft.worktop = next })}
          />
        </label>
      )}
      <label className="field">
        <T k="Handle" />
        <select
          value={run.handle}
          onChange={(event) => {
            const handle = event.target.value as BuiltinRun['handle']
            patchRun('Run handle', id, (draft) => { draft.handle = handle })
          }}
        >
          {HANDLES.map((handle) => (
            <option key={handle} value={handle}>
              {handleLabel[handle]}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        label="Plinth"
        value={run.plinth}
        step={0.01}
        onCommit={(value) => patchRun('Run plinth', id, (draft) => { draft.plinth = Math.min(0.2, Math.max(0, value)) })}
      />
    </div>
  )
}

registerInspectorSection({
  id: 'run',
  order: 31,
  title: 'Run',
  match: (selection, state) => {
    const facts = selectionFacts(selection, state)
    return facts.total === 1 && facts.run !== null
  },
  Component: RunSection,
})
