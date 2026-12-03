import React, { useState } from "react";
import { fn } from "storybook/test";
import AssignmentsTable from "main/components/Assignments/AssignmentsTable";
import {
  assignmentColumnChoices,
  assignmentFreezeChoices,
} from "main/utils/assignmentColumns";
import assignmentsFixtures from "fixtures/assignmentsFixtures";
import assignmentApplicationsFixtures from "fixtures/assignmentApplicationsFixtures";

export default {
  title: "components/Assignments/AssignmentsTable",
  component: AssignmentsTable,
  args: { onAssign: fn() },
};

const Template = (args) => <AssignmentsTable {...args} />;

/**
 * Issue #415: each lecture column is 100px wide, its heading shows Allocation, Assigned and To
 * Assign in a smaller font, and the cell of the lecture each row is pencilled into (Ada's CMPSC 8,
 * Grace's and Alan's CMPSC 16) has a thick black outline. The cells' colours are classes, not inline
 * styles. CMPSC 24 is no longer offered, so its heading carries the badge.
 */
export const Default = Template.bind({});
Default.args = { data: assignmentsFixtures.taPage };

/**
 * Issue #355 and #415: nine lectures, with two sections each of CMPSC 8 and CMPSC 190DD, so the
 * longest name the page can produce, "190DD (0100)" (12 characters), is on show. It fits on one line
 * in its 100px column because the name is shown at 80% of the heading size.
 */
export const ManyCourses = Template.bind({});
ManyCourses.args = { data: assignmentsFixtures.taPageManyCourses };

/** A ULA recruitment: its own identity columns, and nobody assigned yet, so no cell is outlined. */
export const UlaRecruitment = Template.bind({});
UlaRecruitment.args = { data: assignmentsFixtures.ulaPage };

/** Nothing to show: headings alone. */
export const Empty = Template.bind({});
Empty.args = { data: assignmentsFixtures.empty };

/**
 * Issue #574: given the recruitment's applications, the table has a column for every other answer
 * on a TA application, between Graduation Date and Tentative Assignment, in the order of the form:
 * Middle Name, the GPAs, Residency Status, the language exam, Prior Coursework, Topic Proficiencies,
 * the choices, the comments, Submitted, Status, Notice Version. The page hides them until the admin
 * shows one; here they are all shown. Alan is in his first quarter, so his GPAs say so; the fourth
 * applicant's application has blank answers.
 */
export const DetailColumns = Template.bind({});
DetailColumns.args = {
  data: assignmentsFixtures.taPage,
  applications: assignmentApplicationsFixtures.taApplications,
};

/**
 * Issue #574: a ULA recruitment's detail columns are its own: Changing Major, Perm Number, Video
 * Link, the BS/MS, employment, I-9 and training answers, Interests, and the availability for each
 * choice; the GPAs and Previous ULA Quarters are identity columns already, so not repeated.
 */
export const UlaDetailColumns = Template.bind({});
UlaDetailColumns.args = {
  data: assignmentsFixtures.ulaPage,
  applications: assignmentApplicationsFixtures.ulaApplications,
};

/**
 * The table as the Assignments page shows it, with working "hide" and "freeze" links (issue #525):
 * the story keeps what the page keeps on the backend, the hidden columns and the frozen boundary.
 */
const FreezableTemplate = ({
  frozenThrough: initial,
  hiddenColumns: hiddenAtFirst,
  ...args
}) => {
  const [frozenThrough, setFrozenThrough] = useState(initial);
  const [hiddenColumns, setHiddenColumns] = useState(hiddenAtFirst);
  return (
    <AssignmentsTable
      {...args}
      hiddenColumns={hiddenColumns}
      hideLinks={{
        choices: assignmentColumnChoices(args.data),
        onHide: (id) => setHiddenColumns([...hiddenColumns, id]),
      }}
      freezeLinks={{
        choices: assignmentFreezeChoices(args.data),
        frozenThrough,
        onFreeze: setFrozenThrough,
      }}
    />
  );
};

const freezableArgs = {
  data: assignmentsFixtures.taPageManyCourses,
  frozenThrough: null,
  hiddenColumns: [],
};

/**
 * Issue #525: nothing frozen. Each identity heading has "freeze" at its top left and "hide" at its
 * top right; Tentative Assignment has "freeze" alone (it cannot be hidden); the lecture headings
 * have "hide" alone. Click a "freeze" link to freeze the columns from the left through that one.
 */
export const FreezeLinks = FreezableTemplate.bind({});
FreezeLinks.args = freezableArgs;

/**
 * Issue #525: frozen through Last Name. Scroll sideways: First Name and Last Name stay put and the
 * other columns pass under them. Last Name's link reads "unfreeze"; First Name has none.
 */
export const FrozenThroughLastName = FreezableTemplate.bind({});
FrozenThroughLastName.args = { ...freezableArgs, frozenThrough: "lastName" };

/**
 * Issue #525: with the columns between hidden, the names and the Tentative Assignment dropdown are
 * frozen side by side, so each row can be assigned while its lecture ranks scroll past.
 */
export const FrozenThroughTentativeAssignment = FreezableTemplate.bind({});
FrozenThroughTentativeAssignment.args = {
  ...freezableArgs,
  frozenThrough: "tentativeAssignment",
  hiddenColumns: [
    "email",
    "major",
    "classLevel",
    "yearInProgram",
    "graduationDate",
  ],
};
