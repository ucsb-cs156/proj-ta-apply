/**
 * Which columns of an OurTable are shown frozen at its left edge, and where (issues #510 and
 * #525). Kept apart from the component so the rules can be read, and tested, without a table.
 */

/**
 * The least room, in pixels, the frozen columns leave of the table's scroll container for the
 * other columns to scroll in (issue #525). Frozen columns never move, so a frozen range as wide as
 * the container would leave nothing reachable: not the scrolled columns, nor the link that
 * unfreezes.
 */
export const MIN_SCROLL_ROOM = 200;

/** A leaf column as the layout needs it: the width it is shown at when frozen. */
export type FreezableColumn = { id: string; size: number; visible: boolean };

export type FrozenLayout = {
  /** The left offset, in pixels, of each column shown frozen, by id, in the order shown. */
  offsets: Map<string, number>;
  /** The last column shown frozen, which draws the frozen part's right edge; null when none is. */
  lastId: string | null;
  /**
   * The column whose link reads "unfreeze": the last one frozen by the admin's choice; null when
   * nothing beyond the floor is.
   */
  unfreezeId: string | null;
  /** The columns that may not be frozen through: it would leave less than MIN_SCROLL_ROOM. */
  tooWide: Set<string>;
};

/**
 * Lays out the frozen columns of a table.
 *
 * The stored range is every column from the left through `frozenThrough`, and never less than
 * the floor. What is shown frozen is worked out from it on every render, and the stored boundary
 * is never rewritten, so each of these undoes itself when its cause goes away:
 *
 * - a hidden column takes no width, and when the boundary itself is hidden the range ends at the
 *   nearest column shown to its left;
 * - a boundary that is not a column of the table (a stale id) freezes nothing beyond the floor;
 * - a column beyond the floor is frozen only while the range through it leaves MIN_SCROLL_ROOM of
 *   the scroll container; the range is cut at the first column that does not fit.
 *
 * @param columns every leaf column, hidden ones too, in the order the table shows them
 * @param floor how many of the leading columns the table always freezes (its `pinnedColumns`);
 *   these are never cut
 * @param frozenThrough the id of the rightmost column the admin froze; null for none
 * @param room the width of the scroll container in pixels; 0 while it is not known, which limits
 *   nothing
 */
export const layoutFrozenColumns = (
  columns: FreezableColumn[],
  floor: number,
  frozenThrough: string | null,
  room: number,
): FrozenLayout => {
  const fits = (width: number) => room === 0 || width + MIN_SCROLL_ROOM <= room;
  const boundary = columns.findIndex((column) => column.id === frozenThrough);
  const offsets = new Map<string, number>();
  const tooWide = new Set<string>();
  let lastId: string | null = null;
  let unfreezeId: string | null = null;
  // The width of the columns shown so far: where the next one starts.
  let left = 0;
  columns.forEach((column, index) => {
    if (!column.visible) return;
    const right = left + column.size;
    if (index < floor) {
      offsets.set(column.id, left);
      lastId = column.id;
    } else if (index <= boundary && fits(right)) {
      // Widths only add up, so once a column does not fit, none after it does: the frozen
      // columns are always the leading ones.
      offsets.set(column.id, left);
      lastId = column.id;
      unfreezeId = column.id;
    } else if (!fits(right)) {
      tooWide.add(column.id);
    }
    left = right;
  });
  return { offsets, lastId, unfreezeId, tooWide };
};
