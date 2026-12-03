import type { Application } from "main/components/Applications/ApplicationTable";
import {
  ALL_APPLICATION_COLUMNS,
  show,
  type ApplicationColumn,
  type ApplicationType,
} from "main/utils/applicationColumns";
import { IDENTITY_LABELS, type Assignments } from "main/utils/assignments";
import type { PriorCourse } from "main/utils/priorCoursework";

/**
 * The other columns of an application on the admin Assignments page (issue #574): every answer the
 * admin's Applications page can show that the page's identity columns do not, plus the middle name
 * (which that page folds into its Name column) and the prior coursework (which it leaves out). They
 * start hidden, so the page looks as it did, and are offered in the Columns menu after the identity
 * columns and before Tentative Assignment, in the order the fields come on the application form.
 */
export type DetailColumn = {
  id: string;
  /** The heading, and the name in the Columns menu. */
  label: string;
  /** A heading on two lines, when the label is long and the values short. */
  stacked?: [string, string];
  /**
   * Narrow columns shrink to their content; the long text ones take their natural width, or the
   * wide, resizable width of `wideColumnProps` when they are in `WIDE_COLUMN_IDS`.
   */
  shrink: boolean;
  /** Only for recruitments of these types; both when absent. */
  types?: ApplicationType[];
  /** The value is a URL, shown as a link that opens in a new tab (the ULA form's Video Link). */
  link?: true;
  value: (application: Application) => string;
};

/** The ids of the answers that are URLs: only the ULA form's Video Link. */
export const LINK_COLUMN_IDS: readonly string[] = ["videoLink"];

/**
 * "CMPSC 263 A; CS 143 (Another University) A-": each course listed as relevant background, with the
 * school when it is not UCSB and the grade when one was given, in the order the applicant gave them;
 * blank when none.
 */
export const priorCourseworkText = (
  courses: PriorCourse[] | null | undefined,
): string =>
  (courses ?? [])
    .map((course) => {
      const school = course.ucsbCourse ? "" : ` (${show(course.otherSchool)})`;
      const grade = show(course.grade) === "" ? "" : ` ${course.grade}`;
      return `${course.courseNumber}${school}${grade}`;
    })
    .join("; ");

/** The two answers the Applications page has no column of its own for. */
const OWN_COLUMNS: Record<string, DetailColumn> = {
  middleName: {
    id: "middleName",
    label: "Middle Name",
    stacked: ["Middle", "Name"],
    shrink: true,
    value: (a) => show(a.middleName),
  },
  priorCoursework: {
    id: "priorCoursework",
    label: "Prior Coursework",
    shrink: false,
    value: (a) => priorCourseworkText(a.priorCoursework),
  },
};

/**
 * The columns of the Applications page that are never offered here: Cancelled, because the
 * Assignments page lists no cancelled application (they have their own table under it).
 */
export const EXCLUDED_APPLICATION_COLUMN_IDS: readonly string[] = ["cancelled"];

/**
 * Every detail column's id, in the order of the application form: the names, the Academics
 * section, the TA-only and then the ULA-only questions, the coursework and experience, the course
 * choices with their availability, the other courses of interest, the free-text answers, and last
 * the bookkeeping (when it was submitted, its status, the notice version). The identity columns
 * are listed too, in their place, so that a field the page shows for one type of recruitment is
 * offered as a detail on the other (the GPAs on a TA recruitment); {@link assignmentDetailColumns}
 * leaves out whichever the page already has.
 */
const DETAIL_ORDER: readonly string[] = [
  "middleName",
  "email",
  "major",
  "gpaMajor",
  "gpaOverall",
  "yearInProgram",
  "graduationDate",
  "changingMajor",
  "classLevel",
  "residencyStatus",
  "languageExam",
  "languageExamDatePassed",
  "permNumber",
  "previousServiceAsUla",
  "videoLink",
  "bsMsStudent",
  "studentStatusNextQuarter",
  "wantsTaEligibility",
  "otherCampusJob",
  "priorUcsbEmployment",
  "employeeId",
  "i9Appointment",
  "trainingCommitment",
  "trainingCommitmentExplanation",
  "priorCoursework",
  "topicProficiencies",
  "interests",
  "prevExperience",
  "firstChoiceCourse",
  "availableForLecturesFirstChoice",
  "availableForDiscussionFirstChoice",
  "availabilityCommentsFirstChoice",
  "secondChoiceCourse",
  "availableForLecturesSecondChoice",
  "availableForDiscussionSecondChoice",
  "availabilityCommentsSecondChoice",
  "courseInterests",
  "comments",
  "postApplicationComments",
  "adminComments",
  "submittedAt",
  "status",
  "noticeVersionId",
];

/**
 * A detail column from the Applications page's catalogue. A field the Assignments page names
 * itself on the other type of recruitment keeps that name here ("GPA (Major)", not the
 * Applications page's "GPA in Major"), so a column is called the same whatever the recruitment.
 */
const fromApplicationColumn = (column: ApplicationColumn): DetailColumn => ({
  id: column.id,
  ...(column.id in IDENTITY_LABELS
    ? { label: IDENTITY_LABELS[column.id] }
    : { label: column.label, stacked: column.stacked }),
  shrink: column.shrink,
  types: column.types,
  ...(LINK_COLUMN_IDS.includes(column.id) ? { link: true } : {}),
  value: column.value,
});

const applicationColumn = (id: string): ApplicationColumn => {
  const column = ALL_APPLICATION_COLUMNS.find((c) => c.id === id);
  // Stryker disable next-line all : the catalogue test guarantees every id is found
  if (column === undefined) throw new Error(`No application column ${id}`);
  return column;
};

/** Every detail column, for both types, in table order. */
export const ALL_DETAIL_COLUMNS: DetailColumn[] = DETAIL_ORDER.map(
  (id) => OWN_COLUMNS[id] ?? fromApplicationColumn(applicationColumn(id)),
);

/**
 * The detail columns of a recruitment's Assignments page, in table order: those for its type that
 * are not already among its identity columns.
 */
export const assignmentDetailColumns = (
  page: Pick<Assignments, "type" | "identityHeaders">,
): DetailColumn[] =>
  ALL_DETAIL_COLUMNS.filter(
    (column) =>
      (column.types === undefined || column.types.includes(page.type)) &&
      !page.identityHeaders.includes(column.id),
  );

/**
 * The columns hidden until an admin shows them: every detail column (issue #574), so the page shows
 * what it always did. Written to the backend the first time the page is opened for a recruitment,
 * with the marker that says so, by `useHiddenColumns`.
 */
export const defaultHiddenAssignmentColumns = (
  page: Pick<Assignments, "type" | "identityHeaders">,
): string[] => assignmentDetailColumns(page).map((column) => column.id);
