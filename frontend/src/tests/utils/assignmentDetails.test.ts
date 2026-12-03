import { describe, expect, test } from "vitest";
import {
  ALL_DETAIL_COLUMNS,
  EXCLUDED_APPLICATION_COLUMN_IDS,
  LINK_COLUMN_IDS,
  assignmentDetailColumns,
  defaultHiddenAssignmentColumns,
  priorCourseworkText,
  type DetailColumn,
} from "main/utils/assignmentDetails";
import { ALL_APPLICATION_COLUMNS } from "main/utils/applicationColumns";
import type { Application } from "main/components/Applications/ApplicationTable";
import { IDENTITY_LABELS } from "main/utils/assignments";
import { submittedText } from "main/utils/adminApplications";
import { isWideColumnId } from "main/utils/columnWidths";
import assignmentsFixtures from "fixtures/assignmentsFixtures";
import assignmentApplicationsFixtures from "fixtures/assignmentApplicationsFixtures";
import applicationsFixtures from "fixtures/applicationsFixtures";

const ids = (columns: DetailColumn[]) => columns.map((column) => column.id);
const column = (id: string): DetailColumn => {
  const found = ALL_DETAIL_COLUMNS.find((c) => c.id === id);
  if (found === undefined) throw new Error(`no detail column ${id}`);
  return found;
};

// The fixtures are plain JavaScript, so their type field is a string to TypeScript.
const taPage = { ...assignmentsFixtures.taPage, type: "TA" as const };
const ulaPage = { ...assignmentsFixtures.ulaPage, type: "ULA" as const };
// Plain JavaScript fixtures again: their enum fields are strings to TypeScript.
const [ada, grace, alan, blank] =
  assignmentApplicationsFixtures.taApplications as unknown as Application[];
const [edsger] =
  assignmentApplicationsFixtures.ulaApplications as unknown as Application[];

describe("assignmentDetails catalogue (issue #574)", () => {
  test("the detail columns are every column of the Applications page but the excluded ones, plus Middle Name and Prior Coursework", () => {
    const detailIds = ids(ALL_DETAIL_COLUMNS);
    for (const { id } of ALL_APPLICATION_COLUMNS) {
      if (EXCLUDED_APPLICATION_COLUMN_IDS.includes(id)) {
        expect(detailIds).not.toContain(id);
      } else {
        expect(detailIds).toContain(id);
      }
    }
    const applicationIds = ALL_APPLICATION_COLUMNS.map(({ id }) => id);
    const own = detailIds.filter((id) => !applicationIds.includes(id));
    expect(own).toEqual(["middleName", "priorCoursework"]);
    expect(EXCLUDED_APPLICATION_COLUMN_IDS).toEqual(["cancelled"]);
    // Each id once.
    expect(new Set(detailIds).size).toBe(detailIds.length);
  });

  test("in the order of the application form", () => {
    expect(ids(ALL_DETAIL_COLUMNS)).toEqual([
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
    ]);
  });

  test("a field the page names itself keeps that name, on one line; the others keep the Applications page's label and stacking", () => {
    for (const id of Object.keys(IDENTITY_LABELS)) {
      if (id === "firstName" || id === "lastName") continue;
      expect(column(id).label).toBe(IDENTITY_LABELS[id]);
      expect(column(id).stacked).toBeUndefined();
    }
    expect(column("gpaMajor").label).toBe("GPA (Major)");
    expect(column("classLevel").label).toBe("Class Level");
    expect(column("previousServiceAsUla").label).toBe("Previous ULA Quarters");
    expect(column("permNumber")).toMatchObject({
      label: "Perm Number",
      stacked: undefined,
      shrink: true,
    });
    expect(column("residencyStatus")).toMatchObject({
      label: "Residency Status",
      stacked: ["Residency", "Status"],
      shrink: true,
    });
    expect(column("comments")).toMatchObject({
      label: "Anything Else",
      shrink: false,
    });
    expect(column("middleName")).toMatchObject({
      label: "Middle Name",
      stacked: ["Middle", "Name"],
      shrink: true,
    });
    expect(column("middleName").types).toBeUndefined();
    expect(column("priorCoursework")).toMatchObject({
      label: "Prior Coursework",
      shrink: false,
    });
    expect(column("priorCoursework").stacked).toBeUndefined();
    expect(column("priorCoursework").types).toBeUndefined();
  });

  test("Prior Coursework takes the wide, resizable width of the long text answers (issue #342)", () => {
    expect(column("priorCoursework").shrink).toBe(false);
    expect(isWideColumnId("priorCoursework")).toBe(true);
    // The other wide columns are long text answers; Prior Coursework is the one list among them.
    for (const id of ["comments", "prevExperience", "adminComments"]) {
      expect(column(id).shrink).toBe(false);
      expect(isWideColumnId(id)).toBe(true);
    }
    expect(isWideColumnId("firstChoiceCourse")).toBe(false);
  });

  test("only the ULA form's Video Link is a URL, shown as a link", () => {
    expect([...LINK_COLUMN_IDS]).toEqual(["videoLink"]);
    expect(column("videoLink").link).toBe(true);
    for (const other of ALL_DETAIL_COLUMNS) {
      if (other.id !== "videoLink") expect(other.link).toBeUndefined();
    }
  });

  test("the types come from the Applications page: TA-only, ULA-only, or both", () => {
    expect(column("residencyStatus").types).toEqual(["TA"]);
    expect(column("languageExam").types).toEqual(["TA"]);
    expect(column("permNumber").types).toEqual(["ULA"]);
    expect(column("interests").types).toEqual(["ULA"]);
    expect(column("availableForLecturesSecondChoice").types).toEqual(["ULA"]);
    expect(column("firstChoiceCourse").types).toBeUndefined();
    expect(column("gpaMajor").types).toBeUndefined();
  });
});

describe("assignmentDetailColumns (issue #574)", () => {
  test("a TA page: its type's columns, less the identity columns it shows, in order", () => {
    const columns = ids(assignmentDetailColumns(taPage));
    expect(columns[0]).toBe("middleName");
    expect(columns[columns.length - 1]).toBe("noticeVersionId");
    // The GPAs are not identity columns on a TA recruitment, so they are details here.
    expect(columns.slice(0, 4)).toEqual([
      "middleName",
      "gpaMajor",
      "gpaOverall",
      "residencyStatus",
    ]);
    for (const header of taPage.identityHeaders) {
      expect(columns).not.toContain(header);
    }
    expect(columns).toContain("languageExamDatePassed");
    expect(columns).toContain("priorCoursework");
    for (const ulaOnly of [
      "changingMajor",
      "permNumber",
      "previousServiceAsUla",
      "interests",
      "availabilityCommentsFirstChoice",
    ]) {
      expect(columns).not.toContain(ulaOnly);
    }
  });

  test("a ULA page: its own columns, without the GPAs and Previous ULA Quarters it shows already", () => {
    const columns = ids(assignmentDetailColumns(ulaPage));
    expect(columns.slice(0, 3)).toEqual([
      "middleName",
      "changingMajor",
      "permNumber",
    ]);
    for (const header of ulaPage.identityHeaders) {
      expect(columns).not.toContain(header);
    }
    for (const ulaOnly of [
      "videoLink",
      "trainingCommitmentExplanation",
      "interests",
      "availableForLecturesFirstChoice",
      "availabilityCommentsSecondChoice",
    ]) {
      expect(columns).toContain(ulaOnly);
    }
    for (const taOnly of [
      "classLevel",
      "residencyStatus",
      "languageExam",
      "languageExamDatePassed",
    ]) {
      expect(columns).not.toContain(taOnly);
    }
  });

  test("a page that shows no identity column at all offers every column of its type", () => {
    expect(
      ids(assignmentDetailColumns({ type: "TA", identityHeaders: [] })),
    ).toEqual(
      ids(ALL_DETAIL_COLUMNS).filter(
        (id) =>
          column(id).types === undefined || column(id).types?.includes("TA"),
      ),
    );
  });

  test("the default-hidden columns are the detail columns, by id", () => {
    expect(defaultHiddenAssignmentColumns(taPage)).toEqual(
      ids(assignmentDetailColumns(taPage)),
    );
    expect(defaultHiddenAssignmentColumns(ulaPage)).toEqual(
      ids(assignmentDetailColumns(ulaPage)),
    );
    expect(defaultHiddenAssignmentColumns(ulaPage)).toContain("permNumber");
    expect(defaultHiddenAssignmentColumns(ulaPage)).not.toContain("gpaMajor");
  });
});

describe("priorCourseworkText (issue #574)", () => {
  test("blank for none", () => {
    expect(priorCourseworkText(null)).toBe("");
    expect(priorCourseworkText(undefined)).toBe("");
    expect(priorCourseworkText([])).toBe("");
  });

  test("each course with its school when not UCSB and its grade when given, in order", () => {
    expect(
      priorCourseworkText(
        applicationsFixtures.oneTaApplication.priorCoursework,
      ),
    ).toBe("CMPSC 263 A; CMPSC 290A IP; CS 143 (Another University) A-");
    expect(
      priorCourseworkText([
        {
          ucsbCourse: true,
          otherSchool: null,
          courseNumber: "CMPSC 148",
          courseTitle: null,
          term: null,
          grade: null,
        },
        {
          ucsbCourse: false,
          otherSchool: null,
          courseNumber: "CS 1",
          courseTitle: null,
          term: null,
          grade: "",
        },
      ]),
    ).toBe("CMPSC 148; CS 1 ()");
  });
});

describe("detail column values (issue #574)", () => {
  test("the two columns of its own: the middle name and the prior coursework", () => {
    expect(column("middleName").value(ada)).toBe("M");
    expect(column("middleName").value(grace)).toBe("");
    expect(column("priorCoursework").value(grace)).toBe("CMPSC 148");
    expect(column("priorCoursework").value(blank)).toBe("");
  });

  test("the rest show as on the Applications page: labels for the codes, First quarter for the GPAs, the submission time", () => {
    expect(column("gpaMajor").value(ada)).toBe("3.9");
    expect(column("gpaMajor").value(alan)).toBe("First quarter");
    expect(column("gpaOverall").value(blank)).toBe("3.8");
    expect(column("residencyStatus").value(ada)).toBe("F1 Student Visa");
    expect(column("residencyStatus").value(grace)).toBe("US Citizen");
    expect(column("languageExam").value(grace)).toBe("exempt (U.S. Citizen)");
    expect(column("topicProficiencies").value(ada)).toBe("Java 5; React 3");
    expect(column("courseInterests").value(ada)).toBe(
      "CMPSC     8 Enthusiastic; CMPSC    16 Would Consider",
    );
    expect(column("firstChoiceCourse").value(grace)).toBe("CMPSC    16");
    expect(column("secondChoiceCourse").value(grace)).toBe("");
    expect(column("adminComments").value(grace)).toBe(
      "Spoke on 1/14; prefers CMPSC 16.",
    );
    expect(column("postApplicationComments").value(grace)).toBe(
      "Now also free Fridays.",
    );
    expect(column("submittedAt").value(grace)).toBe(
      submittedText("2026-01-13T08:00:00"),
    );
    expect(column("submittedAt").value(alan)).toBe(submittedText(null));
    expect(column("status").value(grace)).toBe("HIRED");
    expect(column("noticeVersionId").value(grace)).toBe("2");
    // ULA answers.
    expect(column("permNumber").value(edsger)).toBe("A1B2C3D");
    expect(column("videoLink").value(edsger)).toBe(
      "https://example.org/edsger-intro",
    );
    expect(column("videoLink").value(blank)).toBe("");
    expect(column("changingMajor").value(edsger)).toBe("Yes");
    expect(column("i9Appointment").value(edsger)).toBe("No");
    expect(column("trainingCommitment").value(edsger)).toBe(
      "I AGREE to this commitment.",
    );
    expect(column("interests").value(edsger)).toBe("Grading 2; Tutoring 5");
    expect(column("availableForLecturesSecondChoice").value(edsger)).toBe(
      "Yes",
    );
    expect(column("availabilityCommentsSecondChoice").value(edsger)).toBe(
      "Not on Mondays.",
    );
  });
});
