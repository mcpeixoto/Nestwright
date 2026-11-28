import { useSyncExternalStore } from 'react'
import { paintBrush, setPaintBrush, subscribePaintBrush } from '../../../tools/paint'
import { useStore } from '../../../store'
import { MaterialPicker } from '../../MaterialPicker'
import { registerInspectorSection } from '../registry'
import { T } from '../../../i18n/T'
import { finishOf, getMaterialDef, PAINT_FINISHES, type PaintFinish } from '../../../materials/library'

const FINISH_LABEL: Record<PaintFinish, string> = { matte: 'Matte', eggshell: 'Eggshell', satin: 'Satin' }

function PaintSection() {
  const brush = useSyncExternalStore(subscribePaintBrush, paintBrush, paintBrush)
  const tool = useStore((s) => s.tool)
  if (tool !== 'paint') return null
  const def = getMaterialDef(brush.id)
  const finish = def ? finishOf(def, brush) : null
  return (
    <div className="card-body">
      <p className="hint"><T k="Click a wall side, floor, ceiling, roof, or a furniture material. Shift paints the ceiling. Alt-click picks up a material." /></p>
      <MaterialPicker value={brush} onChange={setPaintBrush} />
      {finish && (
        <label className="field">
          <T k="Finish" />
          <select value={finish} onChange={(event) => setPaintBrush({ ...brush, finish: event.target.value as PaintFinish })}>
            {PAINT_FINISHES.map((f) => (
              <option key={f} value={f}>
                <T k={FINISH_LABEL[f]} />
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}

registerInspectorSection({
  id: 'paint',
  order: 5,
  title: 'Paint',
  match: (_selection, state) => state.tool === 'paint',
  Component: PaintSection,
})
