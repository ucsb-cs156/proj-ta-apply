/**
 * The published assignments of a recruitment (issue #180), as GET /api/assignments returns them:
 * a header row and text rows, in one of three layouts.
 */

import { yyyyqToQyy } from "main/utils/quarterUtilities";

export type AssignmentsLayout = "course" | "student" | "first-time-ula";

export type PublishedAssignmentsTable = {
  recruitmentId: number;
  type: "TA" | "ULA";
  /** The recruitment's quarter as yyyyq, such as "20271" (issue #581). */
  quarter?: string;
  layout: AssignmentsLayout;
  headers: string[];
  rows: string[][];
  /** Released, but applications or faculty ranking have been reopened since (issue #237). */
  tentative?: boolean;
  /** False only on the table an admin sees before publishing (issue #471). */
  published?: boolean;
  /**
   * The Markdown shown at the top of the page while the assignments are published but the students
   * have not yet been told (issue #579); null or absent otherwise.
   */
  instructorNotice?: string | null;
};

/** The page's heading while the recruitment is not known: before the table loads, or if refused. */
export const ASSIGNMENTS_HEADING = "Assignments";

/**
 * The page's heading (issue #581): "Tentative TA Assignments for W27", from the recruitment's type
 * and its quarter as QXX. Without a table, or a table without its quarter, the plain heading.
 */
export const assignmentsHeading = (
  table: Pick<PublishedAssignmentsTable, "type" | "quarter"> | null | undefined,
): string =>
  table?.quarter
    ? `Tentative ${table.type} Assignments for ${yyyyqToQyy(table.quarter)}`
    : ASSIGNMENTS_HEADING;

/**
 * The headings of the column that names the course (issue #581): "Course" with one row per course,
 * "Course assignment" with one row per TA/ULA or per first-time ULA.
 */
export const COURSE_COLUMN_HEADERS: readonly string[] = [
  "Course",
  "Course assignment",
];

/**
 * The class of that column's heading and cells (issue #581), defined in index.css: a set 180px,
 * rather than a share of the page's width that depends on what the other columns hold.
 */
export const COURSE_COLUMN_CLASS = "assignments-course-column";

/** What the page says above an admin's table while the assignments are not published. */
export const UNPUBLISHED_NOTE =
  "Not published yet: only admins can see this table. Instructors will see it once the assignments are published.";

/** The radio button labels, as the design words them. */
export const LAYOUT_LABELS: Record<AssignmentsLayout, string> = {
  course: "One Row per course",
  student: "One Row per TA/ULA",
  "first-time-ula": "One Row per first time ULA",
};

/** The email addresses shown in the current table, in table order, without duplicates. */
export const publishedAssignmentEmails = (
  table: Pick<PublishedAssignmentsTable, "headers" | "rows" | "type">,
  kind: "instructor" | "student",
): string[] => {
  const indexes =
    kind === "instructor"
      ? table.headers.flatMap((header, index) =>
          header === "Instructor email" || header === "Course instructor email"
            ? [index]
            : [],
        )
      : table.headers.flatMap((header, index) =>
          header === "Email" || header === table.type ? [index] : [],
        );
  const emails = table.rows.flatMap((row) =>
    indexes.flatMap((index) => {
      const cell = row[index] ?? "";
      if (kind === "instructor") {
        return cell && cell !== "Not mapped" ? [cell] : [];
      }
      if (table.headers[index] === "Email") {
        return cell ? [cell] : [];
      }
      const match = cell.match(/\(([^()]*)\)$/);
      return match?.[1] ? [match[1]] : [];
    }),
  );
  return [...new Set(emails)];
};

/** Where the CSV of one layout is downloaded from. */
export const assignmentsCsvUrl = (
  recruitmentId: string | number,
  layout: AssignmentsLayout,
): string =>
  `/api/assignments/csv?recruitmentId=${recruitmentId}&layout=${layout}`;

/** The file name the browser saves the CSV under, matching the backend's. */
export const assignmentsCsvFileName = (
  recruitmentId: string | number,
  layout: AssignmentsLayout,
): string => `assignments-${recruitmentId}-${layout}.csv`;

/** The design's modal text, for the recruitment's type. */
export const publishModalText = (type: "TA" | "ULA"): string[] => [
  `Proceeding will create a new page that shows the table of Assignments, with all courses, and information about the ${type}s hired, and make this available to admins and faculty. It will also unlock the ability to download a CSV file of assignments to pass off to the financial office to start hiring paperwork.`,
  "It is still possible to update assignments after this point, but it's best to wait on this step until most assignments are finalized.",
  "Proceed?",
];

/** What the backend says when faculty ranking has not been closed (issue #237). */
export const CLOSE_RANKING_FIRST =
  "Close Faculty Ranking before releasing hiring decisions.";
/** What the backend says when applications are still open (issue #237). */
export const CLOSE_APPLICATIONS_FIRST =
  "Close Applications before releasing hiring decisions.";

/**
 * The first prerequisite of releasing hiring decisions that the recruitment itself shows is not
 * met, in the order the backend checks them, or null. Whether anyone has been assigned is not known
 * here; the backend refuses that case and the modal shows its message.
 */
export const unmetPrerequisite = (recruitment: {
  applicationStatus: "OPEN" | "CLOSED";
  reviewStatus: "NotStarted" | "Open" | "Closed";
}): string | null => {
  if (recruitment.reviewStatus !== "Closed") {
    return CLOSE_RANKING_FIRST;
  }
  return recruitment.applicationStatus === "OPEN"
    ? CLOSE_APPLICATIONS_FIRST
    : null;
};
