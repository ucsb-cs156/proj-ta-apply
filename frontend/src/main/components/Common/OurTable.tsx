import { useMemo, useState, type CSSProperties } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type Cell,
  type Column,
  type ColumnDef,
  type VisibilityState,
} from "@tanstack/react-table";
import { Button } from "react-bootstrap";
import type { ColumnChoice } from "main/components/Common/ColumnVisibilityControl";
import SortCaret from "main/components/Common/SortCaret";
import {
  convertOldStyleColumnsToNewStyle,
  type LegacyColumn,
} from "main/components/Common/OurTableUtils";
import {
  layoutFrozenColumns,
  MIN_SCROLL_ROOM,
  type FrozenLayout,
} from "main/components/Common/frozenColumns";
import { useScrollportWidth } from "main/utils/useScrollportWidth";

/**
 * Optional per-column presentation, passed through a column's `meta` key: an inline style, or a
 * class defined in index.css (issue #415). Either goes on the column's heading, cells and footer.
 * `headerClassName` goes on the heading alone, after `className` (issue #476: the yellow of a
 * lecture column on the Assignments page that still has places to assign).
 */
type ColumnStyleMeta = {
  style?: CSSProperties;
  className?: string;
  headerClassName?: string;
};

const styleOf = (meta: unknown): CSSProperties | undefined =>
  (meta as ColumnStyleMeta | undefined)?.style;

const classOf = (meta: unknown): string | undefined =>
  (meta as ColumnStyleMeta | undefined)?.className;

/** The heading's classes: the column's, then the heading's own; undefined when there is neither. */
const headerClassOf = (meta: unknown): string | undefined => {
  const { className, headerClassName } =
    (meta as ColumnStyleMeta | undefined) ?? {};
  const classes = [className, headerClassName].filter(
    (name) => name !== undefined,
  );
  return classes.length === 0 ? undefined : classes.join(" ");
};

/** How far an arrow key moves a column's edge, in pixels. */
const KEYBOARD_RESIZE_CHANGE: Record<string, number> = {
  ArrowRight: 20,
  ArrowLeft: -20,
};

/**
 * A column marked `enableResizing: true`, with a `size`, has a set width and a drag handle (issue
 * #342). TanStack gives every column a default size of 150, so the size alone does not say.
 */
const isSized = <T,>(column: Column<T, unknown>): boolean =>
  column.columnDef.enableResizing === true;

/** The width a sized column is shown at: its size now, and never less than its minimum. */
const sizedStyle = <T,>(column: Column<T, unknown>): CSSProperties => ({
  width: column.getSize(),
  minWidth: column.getSize(),
});

/** A heading cell sits over the body cells of the frozen columns, which sit over the rest. */
const PINNED_HEADER_Z_INDEX = 2;
const PINNED_CELL_Z_INDEX = 1;

/**
 * The right edge of the frozen part, drawn on the last frozen column. Bootstrap 5.3 paints a
 * striped or hovered row as an inset shadow over the cell's own background, and an inline shadow
 * would replace it, so the edge is listed first (on top) and Bootstrap's shadow is repeated after.
 */
const PINNED_EDGE_SHADOW =
  "inset -2px 0 0 var(--bs-table-border-color), inset 0 0 0 9999px var(--bs-table-bg-state, var(--bs-table-bg-type, var(--bs-table-accent-bg)))";

/**
 * Where a frozen column's heading, cells and footer sit while the table scrolls sideways (issues
 * #510 and #525): fixed at `left`, the sum of the sizes of the frozen columns before it. The
 * column is shown at its size (its `size`, or TanStack's default of 150px) for the offset and
 * the rendered width to agree, with long words broken rather than widening it. The background is
 * the table's, opaque, since the scrolled cells pass under it.
 */
const frozenStyle = <T,>(
  column: Column<T, unknown>,
  left: number,
  last: boolean,
  zIndex: number,
): CSSProperties => ({
  ...sizedStyle(column),
  overflowWrap: "anywhere",
  position: "sticky",
  left,
  zIndex,
  backgroundColor: "var(--bs-table-bg)",
  ...(last && { boxShadow: PINNED_EDGE_SHADOW }),
});

/**
 * The class of a table that has a frozen column, defined in index.css beside the `.table` rules
 * it undoes: without it the sticky cells scroll away with the table in Chrome and Safari, and
 * the scrolled cells show through the lines between them (issue #525).
 */
const FROZEN_TABLE_CLASS = "table-frozen-columns";

/**
 * Where the freeze link sits: the top-left corner of the heading's cell, at the hide link's size.
 * The hide link has the top-right corner, so a heading with both keeps the two apart, and its
 * label and sort caret clear, at any width.
 */
const FREEZE_LINK_STYLE: CSSProperties = {
  position: "absolute",
  top: 0,
  left: "0.25rem",
  fontSize: "0.6rem",
  lineHeight: 1.2,
};

/** What a freeze link that cannot be used says when pointed at (its `title`). */
export const TOO_WIDE_TO_FREEZE = `Freezing through this column would leave less than ${MIN_SCROLL_ROOM}px for the other columns to scroll in. Hide a column, or widen the window, first.`;

/** How such a link looks: faded, with the cursor that says a click does nothing. */
const TOO_WIDE_LINK_STYLE: CSSProperties = {
  opacity: 0.5,
  cursor: "not-allowed",
};

/**
 * Small "hide" links over the headings of the columns that can be hidden (issue #314): `choices`
 * are the columns in the Columns menu, so a column outside it (an id, View or Edit column) gets no
 * link, and `onHide` does what unticking the column in the menu does.
 */
export type HideLinks = {
  choices: ColumnChoice[];
  onHide: (columnId: string) => void;
};

/**
 * Small "freeze" links over the headings of the columns that can be frozen (issue #525), beside
 * the hide links. Clicking one freezes every column from the left edge of the table through that
 * column: they stay put while the rest scroll sideways under them. There is a single boundary, so
 * there is nothing to pick column by column.
 *
 * - On a column of `choices` to the right of the frozen ones the link reads "freeze"; on the last
 *   frozen column it reads "unfreeze", which releases them all; the columns to its left have no
 *   link. A column outside `choices` (the lecture columns of the Assignments page) never has a
 *   freeze link.
 * - `frozenThrough` is the id of the rightmost frozen column, kept by the caller (on the backend,
 *   through `useFrozenColumn`); null when nothing is frozen. An id that is not among `choices`
 *   freezes nothing.
 * - `onFreeze` is called with the clicked column's id, and with null for "unfreeze".
 *
 * What is shown frozen is worked out from `frozenThrough` on every render and never written
 * back (see `layoutFrozenColumns`): a hidden column takes no room, a hidden boundary freezes
 * through the nearest shown column to its left, and the range stops short of a column that would
 * leave less than MIN_SCROLL_ROOM of the scroll container to scroll in. A "freeze" link that
 * would do that is shown disabled, with a tooltip saying why.
 *
 * With `pinnedColumns` too, those are the floor: always frozen, first, with no link, and
 * "unfreeze" releases only the columns after them.
 */
export type FreezeLinks = {
  /** The columns that may be frozen through, with the label the link's accessible name uses. */
  choices: ColumnChoice[];
  frozenThrough: string | null;
  onFreeze: (columnId: string | null) => void;
};

/** The freeze link over one heading: what it reads, its accessible name, and what a click does. */
type FreezeLink = {
  text: "freeze" | "unfreeze";
  name: string;
  /** Freezing through here would leave too little room to scroll, so a click does nothing. */
  tooWide: boolean;
  onClick: () => void;
};

/**
 * The freeze link of a column's heading, if it has one: "unfreeze" on the last column the admin
 * froze, nothing on the other frozen ones, and "freeze" on a freezable column that is not frozen
 * (which puts it to the right of every frozen one).
 */
const freezeLinkOf = (
  links: FreezeLinks,
  frozen: FrozenLayout,
  columnId: string,
): FreezeLink | undefined => {
  if (frozen.unfreezeId === columnId) {
    return {
      text: "unfreeze",
      name: "Unfreeze columns",
      tooWide: false,
      onClick: () => links.onFreeze(null),
    };
  }
  if (frozen.offsets.has(columnId)) return undefined;
  const choice = links.choices.find(({ id }) => id === columnId);
  return (
    choice && {
      text: "freeze",
      name: `Freeze columns through ${choice.label}`,
      tooWide: frozen.tooWide.has(columnId),
      onClick: () => links.onFreeze(columnId),
    }
  );
};

type OurTableProps<T extends object> = {
  data: T[];
  columns: LegacyColumn[];
  testid?: string;
  enableSorting?: boolean;
  /**
   * Size the table to its content (Bootstrap `w-auto`) instead of the full width of the page,
   * so each column has its natural width and the slack is left on the right (issue #84).
   */
  fitContent?: boolean;
  /**
   * Columns to leave out, by id, as TanStack's visibility state: `{ room: false }` hides the
   * Room column, cells, footer and all (issue #185). Columns not named are shown.
   */
  columnVisibility?: VisibilityState;
  /** Centre every heading in its cell (issue #185); cells keep their own alignment. */
  centerHeaders?: boolean;
  /** A "hide" link over each hideable column's heading (issue #314); none when absent. */
  hideLinks?: HideLinks;
  /**
   * What identifies a row whatever its position (issue #435), such as a course's enroll code. Each
   * row is rendered under this key, so a box in a row stays that row's box when a re-read adds or
   * removes rows before it. Without it a row is its position in `data`, which is enough for a
   * table whose rows never change while someone types in one. The test ids keep the position.
   */
  getRowId?: (row: T, index: number) => string;
  /**
   * Columns frozen at the left edge while the table scrolls sideways (issue #510), by id, in the
   * order they are to be shown: they come first whatever their place in `columns`, and the rest
   * scroll under them. Each is shown at its `size` (TanStack's default of 150px without one). They
   * stay in view of whatever the table scrolls in: a wrapper such as a `div.table-responsive`, or
   * the page when it has none. With `freezeLinks` too, these are the columns always frozen.
   */
  pinnedColumns?: string[];
  /**
   * A "freeze" link over each freezable column's heading (issue #525), which freezes the columns
   * from the left through that one; none when absent. See {@link FreezeLinks}.
   */
  freezeLinks?: FreezeLinks;
};

export default function OurTable<T extends object>({
  data,
  columns,
  testid = "testid",
  enableSorting = true,
  fitContent = false,
  columnVisibility = {},
  centerHeaders = false,
  hideLinks,
  getRowId,
  pinnedColumns,
  freezeLinks,
}: OurTableProps<T>): React.JSX.Element {
  const newColumns = convertOldStyleColumnsToNewStyle(columns);
  const memoizedData = useMemo(() => data, [data]);
  const memoizedColumns = useMemo(
    () => newColumns as ColumnDef<T>[],
    [newColumns],
  );

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table returns new function references each render; React Compiler correctly skips memoizing this component
  const table = useReactTable({
    data: memoizedData,
    columns: memoizedColumns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableSorting,
    // Only columns marked enableResizing get a handle (issue #342); the rest keep their width.
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    // A column pinned left is frozen there (issue #510); TanStack ignores an id it does not know.
    state: { columnVisibility, columnPinning: { left: pinnedColumns } },
    // Without it TanStack's row id is the row's position in `data`.
    getRowId,
  });

  // The table itself, to measure what it scrolls in. Only a table with freeze links is given the
  // ref (below), so no other table is rendered a second time to store it, or measured.
  const [tableElement, setTableElement] = useState<HTMLTableElement | null>(
    null,
  );
  const scrollRoom = useScrollportWidth(tableElement);
  // The columns in the order shown: TanStack puts the pinned ones first.
  const pinnedLeafColumns = table.getLeftLeafColumns();
  const frozen = layoutFrozenColumns(
    [...pinnedLeafColumns, ...table.getCenterLeafColumns()].map((column) => ({
      id: column.id,
      size: column.getSize(),
      visible: column.getIsVisible(),
    })),
    pinnedLeafColumns.length,
    freezeLinks?.choices.some(
      (choice) => choice.id === freezeLinks.frozenThrough,
    )
      ? freezeLinks.frozenThrough
      : null,
    scrollRoom,
  );
  /** The sticky position of a frozen column's heading, cell or footer; nothing for any other. */
  const stickyStyle = (
    column: Column<T, unknown>,
    zIndex: number,
  ): CSSProperties | undefined => {
    const left = frozen.offsets.get(column.id);
    return left === undefined
      ? undefined
      : frozenStyle(column, left, frozen.lastId === column.id, zIndex);
  };

  /** Nudge a column by the keyboard, the alternative to dragging its handle. */
  const resizeFromKeyboard = (
    column: Column<T, unknown>,
    event: React.KeyboardEvent,
  ) => {
    const change = KEYBOARD_RESIZE_CHANGE[event.key];
    if (change === undefined) return;
    event.preventDefault();
    // getSize never goes below the column's minimum, so neither does a nudge from it.
    const size = column.getSize() + change;
    table.setColumnSizing((sizes) => ({ ...sizes, [column.id]: size }));
  };

  return (
    <table
      className={`table table-striped table-bordered${fitContent ? " w-auto" : ""}${frozen.lastId === null ? "" : ` ${FROZEN_TABLE_CLASS}`}`}
      data-testid={testid}
      ref={freezeLinks ? setTableElement : undefined}
    >
      <thead>
        {table.getHeaderGroups().map((headerGroup, i) => (
          <tr
            data-testid={`${testid}-header-group-${i}`}
            // Stryker disable next-line StringLiteral : React key property not exposed in dom
            key={`${testid}-header-group-${i}`}
          >
            {headerGroup.headers.map((header) => {
              const hideChoice = hideLinks?.choices.find(
                (choice) => choice.id === header.column.id,
              );
              const resizable =
                isSized(header.column) && header.column.getCanResize();
              const freezeLink =
                freezeLinks &&
                freezeLinkOf(freezeLinks, frozen, header.column.id);
              const thStyle = centerHeaders
                ? {
                    ...styleOf(header.column.columnDef.meta),
                    textAlign: "center" as const,
                  }
                : styleOf(header.column.columnDef.meta);
              const columnLabel =
                typeof header.column.columnDef.header === "string"
                  ? header.column.columnDef.header
                  : header.column.id;
              return (
                <th
                  data-testid={`${testid}-header-${header.column.id}`}
                  key={`${testid}-header-${header.column.id}`}
                  colSpan={header.colSpan}
                  className={headerClassOf(header.column.columnDef.meta)}
                  style={{
                    ...thStyle,
                    ...(isSized(header.column) && sizedStyle(header.column)),
                    ...((hideChoice || resizable || freezeLink) && {
                      position: "relative",
                    }),
                    // A sticky cell places its links and handle as a relative one does.
                    ...stickyStyle(header.column, PINNED_HEADER_Z_INDEX),
                  }}
                >
                  {freezeLink && (
                    <button
                      type="button"
                      // The hide link's classes exactly, so the two links look alike.
                      className="btn btn-link p-0 border-0 table-heading-link"
                      style={{
                        ...FREEZE_LINK_STYLE,
                        ...(freezeLink.tooWide && TOO_WIDE_LINK_STYLE),
                      }}
                      aria-label={freezeLink.name}
                      // Not the disabled attribute: the link stays focusable, so its tooltip can
                      // be read from the keyboard too.
                      aria-disabled={freezeLink.tooWide || undefined}
                      title={
                        freezeLink.tooWide ? TOO_WIDE_TO_FREEZE : undefined
                      }
                      onClick={
                        freezeLink.tooWide ? undefined : freezeLink.onClick
                      }
                      data-testid={`${testid}-header-${header.column.id}-freeze`}
                    >
                      {freezeLink.text}
                    </button>
                  )}
                  {hideChoice && hideLinks && (
                    <button
                      type="button"
                      className="btn btn-link p-0 border-0 table-heading-link"
                      // Tucked into the cell's top-right corner so the row is no taller and the
                      // heading and its sort caret keep their place. A resizable column keeps
                      // its right edge, where the drag handle is, clear of the link.
                      style={{
                        position: "absolute",
                        top: 0,
                        right: resizable ? "0.6rem" : "0.25rem",
                        fontSize: "0.6rem",
                        lineHeight: 1.2,
                      }}
                      aria-label={`Hide ${hideChoice.label} column`}
                      onClick={() => hideLinks.onHide(hideChoice.id)}
                      data-testid={`${testid}-header-${header.column.id}-hide`}
                    >
                      hide
                    </button>
                  )}
                  {header.isPlaceholder ? null : (
                    <div
                      // Add onClick handler for sorting if the column is sortable
                      {...(header.column.getCanSort() && {
                        onClick: header.column.getToggleSortingHandler(),
                        style: { cursor: "pointer" }, // Add cursor style for visual cue
                      })}
                      data-testid={`${testid}-header-${header.column.id}-sort-header`}
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                      <SortCaret header={header} testId={testid} />
                    </div>
                  )}
                  {resizable && (
                    <div
                      role="separator"
                      aria-orientation="vertical"
                      aria-label={`Resize ${columnLabel} column`}
                      aria-valuenow={header.column.getSize()}
                      aria-valuemin={header.column.columnDef.minSize}
                      tabIndex={0}
                      // A strip down the cell's right edge: drag it, or focus it and press the
                      // left and right arrow keys. It sits beside the sort header, not in it,
                      // so grabbing it never sorts.
                      style={{
                        position: "absolute",
                        top: 0,
                        right: 0,
                        bottom: 0,
                        width: "6px",
                        cursor: "col-resize",
                        userSelect: "none",
                        touchAction: "none",
                        borderRight: header.column.getIsResizing()
                          ? "3px solid #0d6efd"
                          : "3px solid rgba(0, 0, 0, 0.15)",
                      }}
                      onMouseDown={header.getResizeHandler()}
                      onTouchStart={header.getResizeHandler()}
                      onClick={(event) => event.stopPropagation()}
                      onKeyDown={(event) =>
                        resizeFromKeyboard(header.column, event)
                      }
                      data-testid={`${testid}-header-${header.column.id}-resize`}
                    />
                  )}
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => {
          const rowTestId = `${testid}-row-${row.index}`;
          return (
            <tr
              data-testid={rowTestId}
              // The row's id, not its position (issue #435): a row and the boxes in it stay
              // together when rows are added or removed before it.
              key={row.id}
            >
              {row.getVisibleCells().map((cell) => {
                const testId = `${testid}-cell-row-${cell.row.index}-col-${cell.column.id}`;
                return (
                  <td
                    data-testid={testId}
                    // The row's id and the column's (issue #435), so the cell, and a box in it,
                    // is not made anew when the row's position changes.
                    key={cell.id}
                    className={classOf(cell.column.columnDef.meta)}
                    style={{
                      ...styleOf(cell.column.columnDef.meta),
                      ...(isSized(cell.column) && sizedStyle(cell.column)),
                      ...stickyStyle(cell.column, PINNED_CELL_Z_INDEX),
                    }}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
      {/* A totals row, only when some column defines a footer (issue #176). */}
      {memoizedColumns.some((column) => column.footer !== undefined) && (
        <tfoot>
          {table.getFooterGroups().map((footerGroup, i) => (
            <tr
              data-testid={`${testid}-footer-group-${i}`}
              // Stryker disable next-line StringLiteral : React key property not exposed in dom
              key={`${testid}-footer-group-${i}`}
            >
              {footerGroup.headers.map((header) => {
                const content = header.isPlaceholder
                  ? null
                  : flexRender(
                      header.column.columnDef.footer,
                      header.getContext(),
                    );
                // A footer cell with nothing in it is not a heading (axe empty-table-header).
                const FooterCell = content === null ? "td" : "th";
                return (
                  <FooterCell
                    data-testid={`${testid}-footer-${header.column.id}`}
                    // Stryker disable next-line StringLiteral : React key property not exposed in dom
                    key={`${testid}-footer-${header.column.id}`}
                    colSpan={header.colSpan}
                    className={classOf(header.column.columnDef.meta)}
                    style={{
                      ...styleOf(header.column.columnDef.meta),
                      ...stickyStyle(header.column, PINNED_CELL_Z_INDEX),
                    }}
                  >
                    {content}
                  </FooterCell>
                );
              })}
            </tr>
          ))}
        </tfoot>
      )}
    </table>
  );
}

export function ButtonColumn<T extends object>(
  label: string,
  variant: string,
  callback: (cell: Cell<T, unknown>) => void,
  testid: string,
): ColumnDef<T> {
  const columnHelper = createColumnHelper<T>();

  return columnHelper.display({
    id: label, // Unique ID for display columns
    header: label,
    cell: ({ cell }) => (
      <Button
        variant={variant}
        onClick={() => callback(cell)}
        data-testid={`${testid}-cell-row-${cell.row.index}-col-${cell.column.id}-button`}
      >
        {label}
      </Button>
    ),
  });
}
