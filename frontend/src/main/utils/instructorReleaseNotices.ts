// The "Notices for releasing TA/ULA Assignments to Instructors" text (issue #579): what the
// read-only assignments page shows at its top while a recruitment's hiring decisions have been
// released to instructors but the students have not yet been told.

/** One saved version, as the API returns it. */
export type InstructorReleaseNoticeVersion = {
  id: number;
  type: "TA" | "ULA";
  /** Markdown. */
  content: string;
  /** ISO local date-time, e.g. 2026-01-02T03:04:05. */
  createdAt: string;
};

/** The card's heading on the TA or ULA App Settings page, as the issue words it. */
export const instructorReleaseNoticesTitle = (type: "TA" | "ULA"): string =>
  `Notices for releasing ${type} Assignments to Instructors`;

export const INSTRUCTOR_RELEASE_NOTICES_HISTORY_URL =
  "/api/admin/instructorReleaseNotices/all";
export const INSTRUCTOR_RELEASE_NOTICES_SAVE_URL =
  "/api/admin/instructorReleaseNotices";

/** Where Help > Admins explains the card and when the notice is shown. */
export const INSTRUCTOR_RELEASE_NOTICES_HELP_PATH =
  "/help/admins#instructor-release-notices";
