import { getEntry } from '../catalog/registry'
import type { CatalogEntry } from '../catalog/types'
import { newId } from '../model/ids'
import { resolveItemPose } from '../model/itemCollision'
import { addItem } from '../model/ops'
import { dropElevation, ghostOverlaps } from '../model/placementCheck'
import { nearestWallPoint } from '../model/rooms'
import { itemCorners } from '../plan2d/snap'
import type { Level, Vec2 } from '../model/types'
import { selectActiveLevel, useStore } from '../store'
import { icon } from './icons'
import { registerTool } from './registry'

let catalogId: string | null = null
let presetId: string | undefined
interface Ghost {
  position: Vec2
  rotation: number
  elevation: number
  /** The item would overlap a wall or another item here. */
  bad: boolean
}

let ghost: Ghost | null = null

export function placeGhost(): { catalogId: string; position: Vec2; rotation: number; bad: boolean } | null {
  if (!catalogId || !ghost) return null
  return { catalogId, position: ghost.position, rotation: ghost.rotation, bad: ghost.bad }
}

export function beginPlace(id: string, preset?: string): void {
  catalogId = id
  presetId = preset
  ghost = null
  useStore.getState().setTool('place-item')
}

function elevationFor(point: Vec2, entry: CatalogEntry, level: Level): number {
  return dropElevation(level, point, entry, level.height)
}

function wallPose(point: Vec2, entry: CatalogEntry, level: Level): { position: Vec2; rotation: number } {
  const near = nearestWallPoint(level, point)
  const reach = entry.againstWall ? Math.max(1.4, entry.defaultSize.d + 0.8) : 0.45 + entry.defaultSize.d
  if (!near || near.distance > reach) return { position: point, rotation: 0 }
  const dx = point.x - near.point.x
  const dy = point.y - near.point.y
  const mag = Math.hypot(dx, dy) || 1
  const nx = dx / mag
  const ny = dy / mag
  const gap = near.wall.thickness / 2 + entry.defaultSize.d / 2
  return {
    position: { x: near.point.x + nx * gap, y: near.point.y + ny * gap },
    rotation: Math.atan2(-nx, ny),
  }
}

/** Where a click at `point` drops the item; unless `free` (Alt), pushed clear of walls and furniture. */
function poseAt(point: Vec2, free: boolean): Ghost {
  const level = selectActiveLevel(useStore.getState())
  const id = catalogId
  const entry = id ? getEntry(id) : undefined
  if (!level || !entry || !id) return { position: point, rotation: 0, elevation: 0, bad: false }
  const elevation = elevationFor(point, entry, level)
  const pose = wallPose(point, entry, level)
  const position = free
    ? pose.position
    : resolveItemPose(level, { ...pose, size: entry.defaultSize, elevation, catalogId: id }).position
  const bad = ghostOverlaps(level, { position, rotation: pose.rotation, size: entry.defaultSize, elevation, catalogId: id })
  return { position, rotation: pose.rotation, elevation, bad }
}

registerTool({
  id: 'place-item',
  label: 'Place',
  group: 'interior',
  cursor: 'copy',
  icon: icon('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
  activate() {
    ghost = null
  },
  deactivate() {
    catalogId = null
    presetId = undefined
    ghost = null
  },
  onPointerMove(ctx) {
    if (!catalogId) return
    ghost = poseAt(ctx.point, ctx.alt)
  },
  onPointerDown(ctx) {
    if (!catalogId) return
    const entry = getEntry(catalogId)
    const level = selectActiveLevel(useStore.getState())
    if (!entry || !level) return
    const pose = poseAt(ctx.point, ctx.alt)
    ghost = pose
    // Alt is free placement: the ghost still turns red, but a tucked-in chair or a deliberate overlap is allowed.
    if (pose.bad && !ctx.alt) {
      useStore.getState().setMessage('Not enough room here')
      return
    }
    const id = catalogId
    const levelId = level.id
    const elevation = pose.elevation
    const slots = entry.presets?.find((p) => p.id === presetId)?.slots ?? entry.materialSlots
    // Every placement is its own undo step, however quickly the next one follows.
    useStore.getState().apply(
      'Place item',
      (draft) => {
        const target = draft.levels.find((l) => l.id === levelId)
        if (!target) return
        addItem(target, {
          id: newId('item'),
          catalogId: id,
          position: pose.position,
          elevation,
          rotation: pose.rotation,
          size: { ...entry.defaultSize },
          materials: Object.fromEntries(Object.entries(slots).map(([key, value]) => [key, { ...value }])),
          params: {},
          price: entry.price,
          lightOn: entry.light ? true : undefined,
        })
      },
      { coalesce: false },
    )
  },
  onKeyDown(ctx) {
    if (ctx.key === 'Escape') {
      catalogId = null
      ghost = null
      useStore.getState().setTool('select')
      ctx.handled = true
    }
  },
  drawOverlay(ctx2d, ctx) {
    const pose = placeGhost()
    if (!pose) return
    const entry = getEntry(pose.catalogId)
    if (!entry) return
    const corners = itemCorners(pose.position, entry.defaultSize.w, entry.defaultSize.d, pose.rotation)
    ctx2d.save()
    ctx2d.fillStyle = pose.bad ? 'rgba(200, 71, 59, 0.35)' : 'rgba(63, 184, 175, 0.35)'
    ctx2d.strokeStyle = pose.bad ? '#C8473B' : '#3FB8AF'
    ctx2d.beginPath()
    const first = ctx.transform.worldToScreen(corners[0]!)
    ctx2d.moveTo(first.x, first.y)
    for (const corner of corners.slice(1)) {
      const s = ctx.transform.worldToScreen(corner)
      ctx2d.lineTo(s.x, s.y)
    }
    ctx2d.closePath()
    ctx2d.fill()
    ctx2d.stroke()
    ctx2d.restore()
  },
})
