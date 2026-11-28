import { getEntry } from '../../../catalog/registry'
import { roomNetArea } from '../../../model/areas'
import { suggestBathroom } from '../../../model/bathroomLayout'
import { RUN_DEPTH } from '../../../model/builtins'
import { applyDress } from '../../../model/dress'
import { addItem } from '../../../model/ops'
import { dropElevation } from '../../../model/placementCheck'
import { formatArea } from '../../../model/units'
import type { MaterialRef, Room, RoomType } from '../../../model/types'
import { roomsFor, selectActiveLevel, useStore } from '../../../store'
import { MaterialPicker } from '../../MaterialPicker'
import { selectionFacts } from '../facts'
import { labelOf, patchLevel } from '../fields'
import { registerInspectorSection } from '../registry'
import { T } from '../../../i18n/T'
import { useTranslate } from '../../../i18n'
import { roomDisplayName } from '../../../i18n/rooms'
import { useSettings } from '../../../settings'

const ROOM_TYPES: RoomType[] = [
  'living',
  'kitchen',
  'dining',
  'bedroom',
  'bathroom',
  'wc',
  'office',
  'hall',
  'storage',
  'laundry',
  'garage',
  'balcony',
  'terrace',
  'kids',
  'other',
]

/** One undo step: toilet, shower and vanity run from suggestBathroom, then select them. */
function arrangeBathroom(room: Room, tr: ReturnType<typeof useTranslate>) {
  const state = useStore.getState()
  const level = selectActiveLevel(state)
  const toilet = getEntry('wc-wall-hung')
  const shower = getEntry('walk-in-shower')
  if (!level || !toilet || !shower) return
  const plan = suggestBathroom(
    level,
    room,
    { toilet: toilet.defaultSize, shower: shower.defaultSize, vanityDepth: RUN_DEPTH.vanity },
    { toilet: toilet.id, shower: shower.id },
  )
  const ids = [...plan.items.map((item) => item.id), ...(plan.run ? [plan.run.id] : [])]
  if (ids.length > 0) {
    patchLevel('Arrange bathroom', (draft) => {
      for (const item of plan.items) {
        const entry = getEntry(item.catalogId)
        if (!entry) continue
        addItem(draft, {
          ...item,
          position: { ...item.position },
          size: { ...item.size },
          elevation: dropElevation(draft, item.position, entry, draft.height),
          materials: Object.fromEntries(Object.entries(entry.materialSlots).map(([key, value]) => [key, { ...value }])),
          price: entry.price,
        })
      }
      if (plan.run) {
        draft.runs ??= []
        draft.runs.push(plan.run)
      }
    })
    state.select(ids)
  }
  if (plan.notes.length > 0) {
    const names = plan.notes.map((note) =>
      note === 'toilet' ? tr('catalog.wc-wall-hung') : note === 'shower' ? tr('catalog.walk-in-shower') : tr('Vanity'),
    )
    state.setMessage(tr('No room for {what}', { what: names.join(', ') }))
  }
}

function RoomSection() {
  const tr = useTranslate()
  const language = useSettings((s) => s.language)
  const roomKey = useStore((s) => s.selection[0] ?? '')
  const level = useStore(selectActiveLevel)
  const units = useStore((s) => s.project.units)
  const room = level ? roomsFor(level).find((item) => item.key === roomKey) : undefined
  if (!room || !level) return null
  const edit = (label: string, recipe: (props: { name: string; type: RoomType; floor: MaterialRef }) => void) => {
    patchLevel(label, (draft) => {
      let props = draft.rooms.find((item) => item.key === roomKey)
      if (!props) {
        props = { key: roomKey, name: room.name, type: room.type, floor: { ...room.floor }, ceiling: { ...room.ceiling } }
        draft.rooms.push(props)
      }
      recipe(props)
    })
  }
  return (
    <div className="card-body">
      <label className="field">
        <T k="Name" />
        <input
          value={roomDisplayName(language, room.name)}
          onChange={(event) => {
            const next = event.target.value
            edit('Room name', (props) => {
              props.name = next
            })
          }}
        />
      </label>
      <label className="field">
        <T k="Type" />
        <select
          value={room.type}
          onChange={(event) => {
            const next = event.target.value as RoomType
            edit('Room type', (props) => {
              props.type = next
            })
          }}
        >
          {ROOM_TYPES.map((type) => (
            <option key={type} value={type}>
              {tr(labelOf(type))}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <T k="Floor" />
        <MaterialPicker
          value={room.floor}
          onChange={(next) =>
            edit('Room floor', (props) => {
              props.floor = next
            })
          }
        />
      </label>
      <button type="button" onClick={() => patchLevel('Dress room', (draft) => applyDress(draft, room, getEntry))}>
        <T k="Dress room" />
      </button>
      {(room.type === 'bathroom' || room.type === 'wc') && (
        <button type="button" onClick={() => arrangeBathroom(room, tr)}>
          {tr('Arrange bathroom')}
        </button>
      )}
      <p className="readout">
        {tr('Net area {area}', { area: formatArea(roomNetArea(level, room), units) })}
        <br />
        {tr('Gross area {area}', { area: formatArea(room.area, units) })}
        <br />
        <span className="hint">{tr('Net floor area, inside the wall faces')}</span>
      </p>
    </div>
  )
}

registerInspectorSection({
  id: 'room',
  order: 30,
  title: 'Room',
  match: (selection, state) => {
    const facts = selectionFacts(selection, state)
    return facts.total === 1 && facts.room != null
  },
  Component: RoomSection,
})
