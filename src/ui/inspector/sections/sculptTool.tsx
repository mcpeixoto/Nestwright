import type { Falloff } from '../../../model/terrain'
import { setBrush, useBrush, type SculptMode } from '../../../tools/brushState'
import { useTranslate } from '../../../i18n'
import { T } from '../../../i18n/T'
import { NumberField } from '../fields'
import { registerInspectorSection } from '../registry'

const MODES: readonly { id: SculptMode; label: 'Raise' | 'Lower' | 'Flatten' | 'Smooth' }[] = [
  { id: 'raise', label: 'Raise' },
  { id: 'lower', label: 'Lower' },
  { id: 'flatten', label: 'Flatten' },
  { id: 'smooth', label: 'Smooth' },
]

const FALLOFF_LABELS: readonly { id: Falloff; label: 'Smooth falloff' | 'Straight' | 'Sharp' }[] = [
  { id: 'smooth', label: 'Smooth falloff' },
  { id: 'linear', label: 'Straight' },
  { id: 'sharp', label: 'Sharp' },
]

function SculptToolSection() {
  const tr = useTranslate()
  const brush = useBrush()
  return (
    <div className="card-body">
      <label className="field">
        <T k="Brush" />
        <select value={brush.sculpt} onChange={(event) => setBrush({ sculpt: event.target.value as SculptMode })}>
          {MODES.map((mode) => (
            <option key={mode.id} value={mode.id}>
              {tr(mode.label)}
            </option>
          ))}
        </select>
      </label>
      <NumberField label="Radius" value={brush.radius} step={0.5} onCommit={(radius) => setBrush({ radius })} />
      <NumberField label="Strength" value={brush.strength} step={0.05} onCommit={(strength) => setBrush({ strength })} />
      <label className="field">
        <T k="Falloff" />
        <select value={brush.falloff} onChange={(event) => setBrush({ falloff: event.target.value as Falloff })}>
          {FALLOFF_LABELS.map((falloff) => (
            <option key={falloff.id} value={falloff.id}>
              {tr(falloff.label)}
            </option>
          ))}
        </select>
      </label>
      <p className="hint">{tr('[ ] resize · Shift inverts')}</p>
    </div>
  )
}

registerInspectorSection({
  id: 'sculpt-tool',
  order: 5,
  title: 'Shape ground',
  match: (_selection, state) => state.tool === 'terrain-sculpt',
  Component: SculptToolSection,
})
