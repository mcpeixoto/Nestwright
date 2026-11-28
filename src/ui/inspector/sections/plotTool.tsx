import { plotArea } from '../../../model/plotEdit'
import { formatArea } from '../../../model/units'
import { useSettings } from '../../../settings'
import { useStore } from '../../../store'
import { useTranslate } from '../../../i18n'
import { NumberField } from '../fields'
import { registerInspectorSection } from '../registry'

function PlotToolSection() {
  const tr = useTranslate()
  const boundary = useStore((s) => s.project.terrain.boundary)
  const units = useStore((s) => s.project.units)
  const setback = useSettings((s) => s.plotSetback)
  return (
    <div className="card-body">
      <p className="card-subtitle">{tr('Plot {area}', { area: formatArea(plotArea(boundary), units) })}</p>
      <p className="card-subtitle">{tr('Corners {n}', { n: boundary.length })}</p>
      <NumberField
        label="Setback"
        value={setback}
        step={0.5}
        onCommit={(value) => useSettings.getState().setSettings({ plotSetback: Math.min(20, Math.max(0, value)) })}
      />
      <p className="hint">{tr('Double-click an edge to add a corner, a corner to remove it')}</p>
    </div>
  )
}

registerInspectorSection({
  id: 'plot-tool',
  order: 5,
  title: 'Garden boundary',
  match: (_selection, state) => state.tool === 'plot-boundary',
  Component: PlotToolSection,
})
