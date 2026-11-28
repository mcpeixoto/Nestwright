import type { CatalogEntry } from "../catalog/types";
import { closestPointOnSegment, pointInPolygon, rotate } from "./geometry";
import type { Item, Level, Room, Vec2 } from "./types";

export type DressLookup = (
  id: string,
) =>
  | Pick<
      CatalogEntry,
      | "defaultSize"
      | "surface"
      | "roomTags"
      | "materialSlots"
      | "price"
      | "mount"
    >
  | undefined;

const SHELVES = new Set([
  "bookshelf",
  "bookshelf-tall",
  "shelving-unit",
  "shelf-wall",
  "bookcase-open",
]);
const TABLES = new Set([
  "coffee-table",
  "side-table",
  "console-table",
  "nightstand",
]);
const DINING = new Set([
  "dining-table",
  "round-table",
  "extendable-table",
  "kitchen-island",
]);
const SOFAS = new Set([
  "sofa-3",
  "sofa-2",
  "sofa-corner",
  "armchair",
  "armchair-wingback",
]);
const BEDS = new Set(["bed-double", "bed-king", "bed-single", "toddler-bed"]);

const CORNER_INSET = 0.35;
const WALL_GAP = 0.3;
const ITEM_GAP = 0.45;
const MAX_CORNERS = 2;

export function dressPrefix(roomKey: string): string {
  return `dress:${roomKey}:`;
}

/** Placed by "Dress room" and untouched since: drop the flag so the budget counts it. */
export function touchItem(item: Item): void {
  delete item.prop;
}

function propChoices(catalogId: string): string[] {
  if (SHELVES.has(catalogId)) return ["books"];
  if (TABLES.has(catalogId)) return ["vase", "candles"];
  if (DINING.has(catalogId)) return ["candles", "vase"];
  return ["vase"];
}

function cornerProp(type: Room["type"]): string {
  if (type === "bathroom" || type === "wc" || type === "laundry")
    return "laundry-basket";
  if (type === "kids") return "toy-chest";
  return "plant-pot";
}

function tagged(
  entry: NonNullable<ReturnType<DressLookup>>,
  room: Room,
): boolean {
  return !entry.roomTags || entry.roomTags.includes(room.type);
}

function unit(v: Vec2): Vec2 {
  const l = Math.hypot(v.x, v.y);
  return l < 1e-12 ? { x: 0, y: 0 } : { x: v.x / l, y: v.y / l };
}

/** The props "Dress room" would place in `room`. Deterministic: no randomness, items in array order. */
export function dressRoom(
  level: Level,
  room: Room,
  lookup: DressLookup,
): Item[] {
  const prefix = dressPrefix(room.key);
  const out: Item[] = [];
  const make = (
    hostId: string,
    catalogId: string,
    n: number,
    position: Vec2,
    elevation: number,
    rotation: number,
  ) => {
    const entry = lookup(catalogId);
    if (!entry) return;
    out.push({
      id: `${prefix}${hostId}:${catalogId}:${n}`,
      catalogId,
      position,
      elevation,
      rotation,
      size: { ...entry.defaultSize },
      materials: Object.fromEntries(
        Object.entries(entry.materialSlots).map(([slot, ref]) => [
          slot,
          { ...ref },
        ]),
      ),
      params: {},
      price: undefined,
      prop: true,
    });
  };

  for (const host of level.items) {
    if (host.prop || !pointInPolygon(host.position, room.polygon)) continue;
    const entry = lookup(host.catalogId);
    if (!entry || !tagged(entry, room)) continue;
    const { w, d, h } = host.size;
    if (entry.surface) {
      const cap = Math.max(1, Math.floor((w * d) / 1.5));
      const top =
        host.elevation + entry.surface.height * (h / entry.defaultSize.h);
      const fitting = propChoices(host.catalogId).filter((id) => {
        const prop = lookup(id);
        return (
          prop != null &&
          prop.defaultSize.w <= w * 0.8 &&
          prop.defaultSize.d <= d * 0.8
        );
      });
      if (fitting.length === 0) continue;
      const count = Math.min(cap, 2);
      const offsets = count === 1 ? [0] : [-w / 4, w / 4];
      offsets.forEach((dx, n) => {
        const catalogId = fitting[n % fitting.length]!;
        const off = rotate({ x: dx, y: 0 }, host.rotation);
        make(
          host.id,
          catalogId,
          n,
          { x: host.position.x + off.x, y: host.position.y + off.y },
          top,
          host.rotation,
        );
      });
    } else if (SOFAS.has(host.catalogId)) {
      make(
        host.id,
        "cushion",
        0,
        { ...host.position },
        host.elevation + h * 0.55,
        host.rotation,
      );
    } else if (BEDS.has(host.catalogId)) {
      const off = rotate({ x: 0, y: -d / 4 }, host.rotation);
      make(
        host.id,
        "cushion",
        0,
        { x: host.position.x + off.x, y: host.position.y + off.y },
        host.elevation + h * 0.6,
        host.rotation,
      );
    }
  }

  const cornerId = cornerProp(room.type);
  if (!lookup(cornerId)) return out;
  const poly = room.polygon;
  let corners = 0;
  for (let i = 0; i < poly.length && corners < MAX_CORNERS; i++) {
    const v = poly[i]!;
    const a = poly[(i + poly.length - 1) % poly.length]!;
    const b = poly[(i + 1) % poly.length]!;
    const e1 = unit({ x: a.x - v.x, y: a.y - v.y });
    const e2 = unit({ x: b.x - v.x, y: b.y - v.y });
    // Counter-clockwise polygon: a convex vertex turns left.
    const convex = (v.x - a.x) * (b.y - v.y) - (v.y - a.y) * (b.x - v.x) > 0;
    const between =
      (Math.acos(Math.max(-1, Math.min(1, e1.x * e2.x + e1.y * e2.y))) * 180) /
      Math.PI;
    const angle = convex ? between : 360 - between;
    if (angle < 70 || angle > 110) continue;
    // Sum of the two unit edge directions: at a right angle this sits CORNER_INSET off each wall.
    const p = {
      x: v.x + CORNER_INSET * (e1.x + e2.x),
      y: v.y + CORNER_INSET * (e1.y + e2.y),
    };
    if (!pointInPolygon(p, poly)) continue;
    const nearWall = level.walls.some((wall) => {
      const q = closestPointOnSegment(p, wall.a, wall.b).point;
      return Math.hypot(q.x - p.x, q.y - p.y) < WALL_GAP;
    });
    if (nearWall) continue;
    const crowded = [...level.items, ...out].some(
      (item) =>
        Math.hypot(item.position.x - p.x, item.position.y - p.y) < ITEM_GAP,
    );
    if (crowded) continue;
    make(`corner-${i}`, cornerId, 0, p, 0, 0);
    corners++;
  }
  return out;
}

/** Replace this room's previous props with a fresh set. */
export function applyDress(
  level: Level,
  room: Room,
  lookup: DressLookup,
): void {
  const prefix = dressPrefix(room.key);
  level.items = level.items.filter((item) => !item.id.startsWith(prefix));
  level.items.push(...dressRoom(level, room, lookup));
}
