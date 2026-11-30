import { describe, expect, test } from "vitest";
import {
  layoutFrozenColumns,
  MIN_SCROLL_ROOM,
  type FreezableColumn,
} from "main/components/Common/frozenColumns";

/** Columns a, b, c, d and e, each 100px wide unless told otherwise, all shown. */
const columns = (
  overrides: Record<string, Partial<FreezableColumn>> = {},
): FreezableColumn[] =>
  ["a", "b", "c", "d", "e"].map((id) => ({
    id,
    size: 100,
    visible: true,
    ...overrides[id],
  }));

/** The layout in a form that is easy to compare. */
const layout = (...args: Parameters<typeof layoutFrozenColumns>) => {
  const { offsets, lastId, unfreezeId, tooWide } = layoutFrozenColumns(...args);
  return { offsets: [...offsets], lastId, unfreezeId, tooWide: [...tooWide] };
};

describe("layoutFrozenColumns (issues #510 and #525)", () => {
  test("the least room to scroll is 200px", () => {
    expect(MIN_SCROLL_ROOM).toBe(200);
  });

  test("with no floor and no boundary nothing is frozen", () => {
    expect(layout(columns(), 0, null, 0)).toEqual({
      offsets: [],
      lastId: null,
      unfreezeId: null,
      tooWide: [],
    });
  });

  test("the floor alone is frozen at the sum of the sizes before each column, and has no unfreeze link", () => {
    expect(layout(columns({ a: { size: 120 } }), 2, null, 0)).toEqual({
      offsets: [
        ["a", 0],
        ["b", 120],
      ],
      lastId: "b",
      unfreezeId: null,
      tooWide: [],
    });
  });

  test("a boundary freezes every column from the left through it, and it carries the unfreeze link", () => {
    expect(layout(columns({ b: { size: 70 } }), 0, "c", 0)).toEqual({
      offsets: [
        ["a", 0],
        ["b", 100],
        ["c", 170],
      ],
      lastId: "c",
      unfreezeId: "c",
      tooWide: [],
    });
  });

  test("the first column can be the boundary", () => {
    expect(layout(columns(), 0, "a", 0)).toEqual({
      offsets: [["a", 0]],
      lastId: "a",
      unfreezeId: "a",
      tooWide: [],
    });
  });

  test("a boundary beyond the floor extends it; unfreezing is offered on the boundary", () => {
    expect(layout(columns(), 2, "d", 0)).toEqual({
      offsets: [
        ["a", 0],
        ["b", 100],
        ["c", 200],
        ["d", 300],
      ],
      lastId: "d",
      unfreezeId: "d",
      tooWide: [],
    });
  });

  test("a boundary inside the floor, or on its last column, adds nothing to it", () => {
    const floorOnly = {
      offsets: [
        ["a", 0],
        ["b", 100],
      ],
      lastId: "b",
      unfreezeId: null,
      tooWide: [],
    };
    expect(layout(columns(), 2, "a", 0)).toEqual(floorOnly);
    expect(layout(columns(), 2, "b", 0)).toEqual(floorOnly);
  });

  test("a boundary that is not a column freezes nothing beyond the floor", () => {
    expect(layout(columns(), 0, "gone", 0).offsets).toEqual([]);
    expect(layout(columns(), 1, "gone", 0)).toEqual({
      offsets: [["a", 0]],
      lastId: "a",
      unfreezeId: null,
      tooWide: [],
    });
  });

  test("a hidden column inside the range takes no room and is not listed", () => {
    expect(layout(columns({ b: { visible: false } }), 0, "c", 0)).toEqual({
      offsets: [
        ["a", 0],
        ["c", 100],
      ],
      lastId: "c",
      unfreezeId: "c",
      tooWide: [],
    });
  });

  test("a hidden boundary freezes through the nearest shown column to its left, which unfreezes", () => {
    expect(layout(columns({ c: { visible: false } }), 0, "c", 0)).toEqual({
      offsets: [
        ["a", 0],
        ["b", 100],
      ],
      lastId: "b",
      unfreezeId: "b",
      tooWide: [],
    });
    // With the column before it hidden too, the range ends one further left.
    expect(
      layout(
        columns({ b: { visible: false }, c: { visible: false } }),
        0,
        "c",
        0,
      ),
    ).toEqual({
      offsets: [["a", 0]],
      lastId: "a",
      unfreezeId: "a",
      tooWide: [],
    });
  });

  test("a hidden boundary with only the floor shown to its left leaves the floor, with no unfreeze link", () => {
    expect(layout(columns({ c: { visible: false } }), 2, "c", 0)).toEqual({
      offsets: [
        ["a", 0],
        ["b", 100],
      ],
      lastId: "b",
      unfreezeId: null,
      tooWide: [],
    });
  });

  test("a hidden floor column takes no room, and the edge is on the last one shown", () => {
    expect(layout(columns({ a: { visible: false } }), 2, null, 0)).toEqual({
      offsets: [["b", 0]],
      lastId: "b",
      unfreezeId: null,
      tooWide: [],
    });
    expect(
      layout(
        columns({ a: { visible: false }, b: { visible: false } }),
        2,
        null,
        0,
      ).lastId,
    ).toBeNull();
  });

  describe("room to scroll", () => {
    test("room of 0 is not known yet, and limits nothing", () => {
      expect(layout(columns(), 0, "e", 0)).toEqual({
        offsets: [
          ["a", 0],
          ["b", 100],
          ["c", 200],
          ["d", 300],
          ["e", 400],
        ],
        lastId: "e",
        unfreezeId: "e",
        tooWide: [],
      });
    });

    test("a column that leaves exactly 200px may be frozen through; one pixel less may not", () => {
      // Through c is 300px: in 500px that leaves exactly 200.
      expect(layout(columns(), 0, null, 500).tooWide).toEqual(["d", "e"]);
      expect(layout(columns(), 0, null, 499).tooWide).toEqual(["c", "d", "e"]);
      expect(layout(columns(), 0, null, 501).tooWide).toEqual(["d", "e"]);
      expect(layout(columns(), 0, null, 600).tooWide).toEqual(["e"]);
      expect(layout(columns(), 0, null, 700).tooWide).toEqual([]);
    });

    test("a stored range that no longer fits is cut at the first column that does not, which then offers no freezing", () => {
      expect(layout(columns(), 0, "e", 500)).toEqual({
        offsets: [
          ["a", 0],
          ["b", 100],
          ["c", 200],
        ],
        lastId: "c",
        unfreezeId: "c",
        tooWide: ["d", "e"],
      });
    });

    test("a stored range of which nothing fits freezes nothing", () => {
      expect(layout(columns(), 0, "c", 250)).toEqual({
        offsets: [],
        lastId: null,
        unfreezeId: null,
        tooWide: ["a", "b", "c", "d", "e"],
      });
    });

    test("the floor is never cut, however little room it leaves; the columns after it are", () => {
      expect(layout(columns(), 2, "d", 300)).toEqual({
        offsets: [
          ["a", 0],
          ["b", 100],
        ],
        lastId: "b",
        unfreezeId: null,
        tooWide: ["c", "d", "e"],
      });
    });

    test("hidden columns take no room when measuring what fits", () => {
      // a and d shown before e: through e is 300px, which leaves 200 of 500.
      expect(
        layout(
          columns({ b: { visible: false }, c: { visible: false } }),
          0,
          "e",
          500,
        ),
      ).toEqual({
        offsets: [
          ["a", 0],
          ["d", 100],
          ["e", 200],
        ],
        lastId: "e",
        unfreezeId: "e",
        tooWide: [],
      });
    });

    test("a wide column is measured at its size", () => {
      expect(layout(columns({ b: { size: 400 } }), 0, null, 700)).toEqual({
        offsets: [],
        lastId: null,
        unfreezeId: null,
        tooWide: ["c", "d", "e"],
      });
    });
  });
});
