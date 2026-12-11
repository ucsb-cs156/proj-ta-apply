import { describe, expect, test } from "vitest";
import {
  ASSIGNMENTS_HEADING,
  CLOSE_APPLICATIONS_FIRST,
  CLOSE_RANKING_FIRST,
  COURSE_COLUMN_CLASS,
  COURSE_COLUMN_HEADERS,
  LAYOUT_LABELS,
  assignmentsCsvFileName,
  assignmentsCsvUrl,
  assignmentsHeading,
  publishedAssignmentEmails,
  publishModalText,
  unmetPrerequisite,
} from "main/utils/publishedAssignments";

describe("publishedAssignments utilities", () => {
  test("the radio labels are the design's", () => {
    expect(LAYOUT_LABELS).toEqual({
      course: "One Row per course",
      student: "One Row per TA/ULA",
      "first-time-ula": "One Row per first time ULA",
    });
  });

  // Issue #581.
  test("the heading names the type and the quarter as QXX", () => {
    expect(assignmentsHeading({ type: "TA", quarter: "20271" })).toBe(
      "Tentative TA Assignments for W27",
    );
    expect(assignmentsHeading({ type: "ULA", quarter: "20264" })).toBe(
      "Tentative ULA Assignments for F26",
    );
    expect(assignmentsHeading({ type: "ULA", quarter: "20262" })).toBe(
      "Tentative ULA Assignments for S26",
    );
  });

  test("without a table, or a quarter, the heading is the plain one", () => {
    expect(ASSIGNMENTS_HEADING).toBe("Assignments");
    expect(assignmentsHeading(null)).toBe("Assignments");
    expect(assignmentsHeading(undefined)).toBe("Assignments");
    expect(assignmentsHeading({ type: "TA" })).toBe("Assignments");
    expect(assignmentsHeading({ type: "TA", quarter: "" })).toBe("Assignments");
  });

  test("the course column is the one headed Course or Course assignment, and has its class", () => {
    expect(COURSE_COLUMN_HEADERS).toEqual(["Course", "Course assignment"]);
    expect(COURSE_COLUMN_CLASS).toBe("assignments-course-column");
  });

  test("the CSV url and file name carry the recruitment and layout", () => {
    expect(assignmentsCsvUrl(7, "course")).toBe(
      "/api/assignments/csv?recruitmentId=7&layout=course",
    );
    expect(assignmentsCsvUrl("12", "student")).toBe(
      "/api/assignments/csv?recruitmentId=12&layout=student",
    );
    expect(assignmentsCsvFileName(7, "course")).toBe(
      "assignments-7-course.csv",
    );
    expect(assignmentsCsvFileName("12", "student")).toBe(
      "assignments-12-student.csv",
    );
    expect(assignmentsCsvUrl(12, "first-time-ula")).toBe(
      "/api/assignments/csv?recruitmentId=12&layout=first-time-ula",
    );
    expect(assignmentsCsvFileName(12, "first-time-ula")).toBe(
      "assignments-12-first-time-ula.csv",
    );
  });

  test("gets the shown instructor and student emails from either table layout once", () => {
    expect(
      publishedAssignmentEmails(
        {
          type: "ULA",
          headers: ["Instructor email", "ULA", "ULA"],
          rows: [
            ["instructor@ucsb.edu", "Ada Lovelace (ada@ucsb.edu)", ""],
            ["Not mapped", "Grace Hopper (grace@ucsb.edu)", ""],
            ["instructor@ucsb.edu", "", ""],
          ],
        },
        "instructor",
      ),
    ).toEqual(["instructor@ucsb.edu"]);
    expect(
      publishedAssignmentEmails(
        {
          type: "ULA",
          headers: ["First name", "Email", "Previous ULA Quarters"],
          rows: [
            ["Ada", "ada@ucsb.edu", "2"],
            ["Grace", "grace@ucsb.edu", "0"],
          ],
        },
        "student",
      ),
    ).toEqual(["ada@ucsb.edu", "grace@ucsb.edu"]);
    expect(
      publishedAssignmentEmails(
        {
          type: "ULA",
          headers: ["Email", "Course instructor email"],
          rows: [
            ["ada@ucsb.edu", "instructor@ucsb.edu"],
            ["grace@ucsb.edu", "instructor@ucsb.edu"],
          ],
        },
        "student",
      ),
    ).toEqual(["ada@ucsb.edu", "grace@ucsb.edu"]);
    expect(
      publishedAssignmentEmails(
        {
          type: "ULA",
          headers: ["Email", "Course instructor email"],
          rows: [
            ["ada@ucsb.edu", "instructor@ucsb.edu"],
            ["grace@ucsb.edu", "instructor@ucsb.edu"],
          ],
        },
        "instructor",
      ),
    ).toEqual(["instructor@ucsb.edu"]);
  });

  test("the modal text names the recruitment's type", () => {
    expect(publishModalText("TA")).toEqual([
      "Proceeding will create a new page that shows the table of Assignments, with all courses, and information about the TAs hired, and make this available to admins and faculty. It will also unlock the ability to download a CSV file of assignments to pass off to the financial office to start hiring paperwork.",
      "It is still possible to update assignments after this point, but it's best to wait on this step until most assignments are finalized.",
      "Proceed?",
    ]);
    expect(publishModalText("ULA")[0]).toContain(
      "information about the ULAs hired",
    );
    expect(publishModalText("ULA")).toHaveLength(3);
  });

  test("unmetPrerequisite names ranking first, then applications, then nothing", () => {
    expect(CLOSE_RANKING_FIRST).toBe(
      "Close Faculty Ranking before releasing hiring decisions.",
    );
    expect(CLOSE_APPLICATIONS_FIRST).toBe(
      "Close Applications before releasing hiring decisions.",
    );
    expect(
      unmetPrerequisite({ applicationStatus: "OPEN", reviewStatus: "Open" }),
    ).toBe(CLOSE_RANKING_FIRST);
    expect(
      unmetPrerequisite({
        applicationStatus: "CLOSED",
        reviewStatus: "NotStarted",
      }),
    ).toBe(CLOSE_RANKING_FIRST);
    expect(
      unmetPrerequisite({ applicationStatus: "OPEN", reviewStatus: "Closed" }),
    ).toBe(CLOSE_APPLICATIONS_FIRST);
    expect(
      unmetPrerequisite({
        applicationStatus: "CLOSED",
        reviewStatus: "Closed",
      }),
    ).toBeNull();
  });
});
