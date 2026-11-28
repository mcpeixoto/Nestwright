import { describe, expect, it } from "vitest";
import "../../src/catalog";
import { getEntry } from "../../src/catalog/registry";
import { estimateBudget } from "../../src/model/budget";
import {
  createLevel,
  createProject,
  createWall,
} from "../../src/model/defaults";
import { applyDress, dressRoom } from "../../src/model/dress";
import {
  closestPointOnSegment,
  pointInPolygon,
} from "../../src/model/geometry";
import { detectRooms } from "../../src/model/rooms";
import type { Item, Level, RoomType, Vec2 } from "../../src/model/types";

const lookup = (id: string) => getEntry(id);

function box(level: Level, x0: number, y0: number, x1: number, y1: number) {
  const pts: Vec2[] = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
  for (let i = 0; i < 4; i++)
    level.walls.push(createWall(pts[i]!, pts[(i + 1) % 4]!));
}

function item(
  id: string,
  catalogId: string,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
): Item {
  return {
    id,
    catalogId,
    position: { x, y },
    elevation: 0,
    rotation: 0,
    size: { w, d, h },
    materials: {},
    params: {},
  };
}

function setup(type: RoomType = "living", items: Item[] = []) {
  const level = createLevel("Ground", 0);
  box(level, 0, 0, 4, 5);
  const key = detectRooms(level)[0]!.key;
  level.rooms = [
    {
      key,
      name: "Living",
      type,
      floor: { id: "oak-planks" },
      ceiling: { id: "plaster-white" },
    },
  ];
  level.items.push(...items);
  return { level, room: detectRooms(level)[0]! };
}

const living = () =>
  setup("living", [
    item("table", "coffee-table", 2, 2.5, 1.2, 0.6, 0.45),
    item("sofa", "sofa-3", 2, 1, 2.2, 0.95, 0.8),
  ]);

describe("dressRoom", () => {
  it("places flagged props on the table, the sofa and in free corners", () => {
    const { level, room } = living();
    const props = dressRoom(level, room, lookup);
    expect(
      props.every(
        (p) => p.id.startsWith(`dress:${room.key}:`) && p.prop === true,
      ),
    ).toBe(true);
    const onTable = props.filter((p) => p.id.includes(":table:"));
    expect(onTable).toHaveLength(1);
    expect(["vase", "candles"]).toContain(onTable[0]!.catalogId);
    expect(onTable[0]!.elevation).toBeCloseTo(0.45, 6);
    expect(onTable[0]!.position).toEqual({ x: 2, y: 2.5 });
    const cushion = props.filter((p) => p.catalogId === "cushion");
    expect(cushion).toHaveLength(1);
    expect(cushion[0]!.elevation).toBeCloseTo(0.44, 6);
    const corners = props.filter((p) => p.catalogId === "plant-pot");
    expect(corners.length).toBeGreaterThan(0);
    expect(corners.length).toBeLessThanOrEqual(2);
    for (const p of corners) {
      expect(pointInPolygon(p.position, room.polygon)).toBe(true);
      for (const wall of level.walls) {
        const q = closestPointOnSegment(p.position, wall.a, wall.b).point;
        expect(
          Math.hypot(q.x - p.position.x, q.y - p.position.y),
        ).toBeGreaterThanOrEqual(0.3);
      }
    }
  });

  it("caps props by surface area", () => {
    const { level, room } = setup("dining", [
      item("dt", "dining-table", 2, 2.5, 3, 1, 0.75),
    ]);
    expect(
      dressRoom(level, room, lookup).filter((p) => p.id.includes(":dt:")),
    ).toHaveLength(2);
    const small = setup("living", [
      item("st", "side-table", 2, 2.5, 0.5, 0.5, 0.55),
    ]);
    expect(
      dressRoom(small.level, small.room, lookup).filter((p) =>
        p.id.includes(":st:"),
      ),
    ).toHaveLength(1);
  });

  it("puts a laundry basket in bathroom corners", () => {
    const { level, room } = setup("bathroom");
    const ids = dressRoom(level, room, lookup).map((p) => p.catalogId);
    expect(ids).toContain("laundry-basket");
    expect(ids).not.toContain("plant-pot");
  });

  it("replaces the previous props when run again", () => {
    const { level, room } = living();
    applyDress(level, room, lookup);
    const once = level.items.length;
    applyDress(level, room, lookup);
    expect(level.items.length).toBe(once);
  });
});

describe("budget and props", () => {
  it("counts a prop only once the player touched it", () => {
    const project = createProject("p", "house");
    const prop = { ...item("p1", "vase", 1, 1, 0.22, 0.22, 0.36), prop: true };
    project.levels[0]!.items.push(prop);
    expect(estimateBudget(project).byCategory.items).toBe(0);
    delete project.levels[0]!.items[0]!.prop;
    expect(estimateBudget(project).byCategory.items).toBe(
      getEntry("vase")!.price,
    );
  });
});
