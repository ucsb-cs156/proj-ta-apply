import { useState } from "react";
import OurTable, { ButtonColumn } from "main/components/Common/OurTable";
import ourTableFixtures from "fixtures/ourTableFixtures";

export default {
  title: "components/OurTable",
  component: OurTable,
};

const Template = (args) => {
  return <OurTable {...args} />;
};

export const SimpleExample = Template.bind({});

SimpleExample.args = {
  data: ourTableFixtures.simpleExample.data,
  columns: ourTableFixtures.simpleExample.columns,
};

export const SimpleLegacyExample = Template.bind({});

SimpleLegacyExample.args = {
  data: ourTableFixtures.simpleLegacyExample.data,
  columns: ourTableFixtures.simpleLegacyExample.columns,
};

export const NewStyleTable = Template.bind({});

NewStyleTable.args = {
  columns: ourTableFixtures.newStyleColumns.columns,
  data: ourTableFixtures.newStyleColumns.data,
};

/**
 * Issue #342: a column marked enableResizing with a size, minSize and no maxSize is that wide to
 * begin with and has a drag handle (and arrow-key resizing) at the right edge of its heading.
 */
export const ResizableColumn = Template.bind({});

ResizableColumn.args = {
  data: [
    { id: 1, notes: "A long answer that wraps in the wide column. ".repeat(6) },
    { id: 2, notes: "Short" },
  ],
  columns: [
    { header: "id", accessorKey: "id" },
    {
      header: "Notes",
      accessorKey: "notes",
      size: 400,
      minSize: 200,
      maxSize: Number.MAX_SAFE_INTEGER,
      enableResizing: true,
    },
  ],
};

export const ComplexArgs = Template.bind({});

ComplexArgs.args = {
  data: ourTableFixtures.complexData.data,
  columns: ourTableFixtures.complexData.columns,
};

const columnsWithButton = [
  ...ourTableFixtures.simpleExample.columns,
  ButtonColumn("Click", "primary", () => {}, "myTestId"),
];

export const SampleWithButtonColumn = Template.bind({});

SampleWithButtonColumn.args = {
  columns: columnsWithButton,
  data: ourTableFixtures.simpleExample.data,
  testid: "myTestId",
};

export const PlaceholderExample = Template.bind({});

PlaceholderExample.args = {
  columns: ourTableFixtures.placeholderExample.columns,
  data: ourTableFixtures.placeholderExample.data,
};

/**
 * Issue #510: the first two columns are frozen at the left while the table scrolls sideways in
 * its wrapper. Narrow the window, or the Storybook canvas, until the table scrolls, then scroll
 * it: First and Last stay put, the other columns pass under them, and the right edge of Last
 * marks the frozen part.
 */
export const PinnedColumns = (args) => (
  <div className="table-responsive">
    <OurTable {...args} />
  </div>
);

PinnedColumns.args = {
  data: [
    {
      first: "Grace",
      last: "Hopper",
      email: "grace@ucsb.edu",
      course: "CMPSC 156",
      instructor: "Phill Conrad",
      status: "Proceed",
      notes: "A long comment that makes the table wider than the page. ".repeat(
        3,
      ),
    },
    {
      first: "Alan",
      last: "Turing",
      email: "alan@ucsb.edu",
      course: "CMPSC 8",
      instructor: "Ziad Matni",
      status: "Decline",
      notes: "Another long comment, so there is something to scroll. ".repeat(
        3,
      ),
    },
  ],
  columns: [
    { header: "First", accessorKey: "first", size: 120 },
    { header: "Last", accessorKey: "last", size: 120 },
    { header: "Email", accessorKey: "email" },
    { header: "Course", accessorKey: "course" },
    { header: "Instructor", accessorKey: "instructor" },
    { header: "Status", accessorKey: "status" },
    {
      header: "Notes",
      accessorKey: "notes",
      size: 600,
      minSize: 200,
      enableResizing: true,
    },
  ],
  fitContent: true,
  pinnedColumns: ["first", "last"],
};

const wideRows = PinnedColumns.args.data;
const wideColumns = PinnedColumns.args.columns;
const choicesOf = (ids) =>
  wideColumns
    .filter((column) => ids.includes(column.accessorKey))
    .map((column) => ({ id: column.accessorKey, label: column.header }));

/**
 * A table whose freeze links work (issue #525): the story keeps the boundary that a page would
 * keep on the backend through `useFrozenColumn`, and hides a column when its hide link is clicked.
 */
const FreezableTable = ({
  frozenThrough: initial,
  hidden: hiddenAtFirst,
  ...args
}) => {
  const [frozenThrough, setFrozenThrough] = useState(initial);
  const [hidden, setHidden] = useState(hiddenAtFirst);
  return (
    <div className="table-responsive">
      <OurTable
        {...args}
        columnVisibility={Object.fromEntries(hidden.map((id) => [id, false]))}
        hideLinks={{
          choices: choicesOf(["email", "course", "instructor", "status"]),
          onHide: (id) => setHidden([...hidden, id]),
        }}
        freezeLinks={{
          choices: choicesOf(["first", "last", "email", "course"]),
          frozenThrough,
          onFreeze: setFrozenThrough,
        }}
      />
    </div>
  );
};

const freezableArgs = {
  data: wideRows,
  columns: wideColumns,
  fitContent: true,
  frozenThrough: null,
  hidden: [],
};

/**
 * Issue #525: a small "freeze" link in the top left of the First, Last, Email and Course headings,
 * opposite the "hide" link. Nothing is frozen yet. Click "freeze" over Email: First, Last and
 * Email stay put while the rest scroll under them (narrow the canvas until the table scrolls),
 * Email's link now reads "unfreeze", and First and Last have no link. Instructor, Status and Notes
 * never have one. In a narrow canvas a link that would leave less than 200px to scroll is faded,
 * and pointing at it says why.
 */
export const FreezeLinks = (args) => <FreezableTable {...args} />;
FreezeLinks.args = freezableArgs;

/**
 * Issue #525: frozen through Email. Email's link reads "unfreeze" and its right edge marks the
 * frozen part; First and Last, to its left, have no link; Course still offers "freeze".
 */
export const FrozenThroughEmail = (args) => <FreezableTable {...args} />;
FrozenThroughEmail.args = { ...freezableArgs, frozenThrough: "email" };

/**
 * Issue #525: frozen through Email, but Email is hidden. The columns are frozen through Last, the
 * nearest one shown to its left, which carries "unfreeze"; the stored boundary is still Email, so
 * showing it again freezes it too.
 */
export const FrozenBoundaryHidden = (args) => <FreezableTable {...args} />;
FrozenBoundaryHidden.args = {
  ...freezableArgs,
  frozenThrough: "email",
  hidden: ["email"],
};

/**
 * Issue #525 with issue #510's `pinnedColumns`: First and Last are the floor, always frozen and
 * without a link. Email and Course can be frozen after them; "unfreeze" releases only those.
 */
export const FreezeLinksAfterPinnedColumns = (args) => (
  <FreezableTable {...args} />
);
FreezeLinksAfterPinnedColumns.args = {
  ...freezableArgs,
  pinnedColumns: ["first", "last"],
  frozenThrough: "email",
};

/** A small "hide" link in the top right of each listed column's heading (issue #314). */
export const WithHideLinks = Template.bind({});

WithHideLinks.args = {
  columns: ourTableFixtures.simpleExample.columns,
  data: ourTableFixtures.simpleExample.data,
  hideLinks: {
    choices: ourTableFixtures.simpleExample.columns.map((column) => ({
      id: column.accessor ?? column.accessorKey ?? column.id,
      label: column.Header ?? column.header,
    })),
    onHide: () => {},
  },
};
