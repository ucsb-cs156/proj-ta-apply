import type { ColumnChoice } from "main/components/Common/ColumnVisibilityControl";
import {
  identityLabel,
  labelCourses,
  type Assignments,
} from "main/utils/assignments";
import { assignmentDetailColumns } from "main/utils/assignmentDetails";

/**
 * The Assignments table's key in the hidden-columns table (issue #314) and in the frozen-columns
 * table (issue #525).
 */
export const ASSIGNMENTS_TABLE_KEY = "recruitmentAssignments";

/** The id of the Tentative Assignment column, which can never be hidden. */
export const TENTATIVE_COLUMN_ID = "tentativeAssignment";

/** That column's heading in words; the table stacks it on two lines. */
export const TENTATIVE_COLUMN_LABEL = "Tentative Assignment";

/** The id of a lecture's column. */
export const courseColumnId = (courseId: number): string =>
  `course-${courseId}`;

/**
 * Every column an admin may hide on the Assignments page, in table order, with the label the
 * Columns menu shows (issue #314): each of the applicant's identity columns, then the other
 * columns of the application for the recruitment's type (issue #574, hidden until shown), then
 * each lecture, the lectures named as the table heads them and the dropdown lists them, in a
 * monospace font (issue #355). The Tentative Assignment column is the point of the page, so it is
 * not listed.
 */
export const assignmentColumnChoices = (
  data: Pick<Assignments, "type" | "identityHeaders" | "courses">,
): ColumnChoice[] => [
  ...data.identityHeaders.map((header) => ({
    id: header,
    label: identityLabel(header),
  })),
  ...assignmentDetailColumns(data).map(({ id, label }) => ({ id, label })),
  ...labelCourses(data.courses).map((course) => ({
    id: courseColumnId(course.id),
    label: course.label,
    monospace: true,
  })),
];

/**
 * Every column an admin may freeze the Assignments table through (issue #525), in table order: the
 * applicant's identity columns, the detail columns of the application that follow them (issue
 * #574; a hidden one has no heading, so no link), then Tentative Assignment, so the dropdown can
 * be kept in view. Not the lectures: freezing through one would hold most of the table still. The
 * label is what the freeze link's accessible name says ("Freeze columns through Last Name").
 */
export const assignmentFreezeChoices = (
  data: Pick<Assignments, "type" | "identityHeaders">,
): ColumnChoice[] => [
  ...data.identityHeaders.map((header) => ({
    id: header,
    label: identityLabel(header),
  })),
  ...assignmentDetailColumns(data).map(({ id, label }) => ({ id, label })),
  { id: TENTATIVE_COLUMN_ID, label: TENTATIVE_COLUMN_LABEL },
];

/**
 * The lecture columns, each with whether its lecture is complete: as many applicants pencilled in
 * (the page's "Assigned", the tentative assignments) as its allocation, the hiring target the page
 * shows as "Allocation". Over the target counts as complete too (issue #343).
 */
export const courseColumnStatus = (
  data: Pick<Assignments, "courses">,
): { id: string; complete: boolean }[] =>
  data.courses.map((course) => ({
    id: courseColumnId(course.id),
    complete: course.assigned >= course.allocation,
  }));

/**
 * The Tentative Assignment column's order (issue #348), on the text its cells show: a blank (no
 * tentative assignment) counts as greater than every assignment, and the assignments are in
 * natural order, so "  8" comes before " 16" and "130A" (the padding that aligns the labels sorts
 * before a digit, as the numbers would anyway). Ascending therefore lists the assigned rows
 * first and the blank rows last; TanStack inverts this for descending, which lists the blank rows
 * first and the assigned rows after them, in reverse. Rows that tie keep the order they came in.
 */
export const compareTentativeAssignments = (a: string, b: string): number => {
  if (a === "" || b === "") return (a === "" ? 1 : 0) - (b === "" ? 1 : 0);
  return a.localeCompare(b, "en", { numeric: true });
};
