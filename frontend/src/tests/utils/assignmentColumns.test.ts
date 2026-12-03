import { describe, expect, test } from "vitest";
import {
  ASSIGNMENTS_TABLE_KEY,
  TENTATIVE_COLUMN_ID,
  TENTATIVE_COLUMN_LABEL,
  assignmentColumnChoices,
  assignmentFreezeChoices,
  compareTentativeAssignments,
  courseColumnId,
} from "main/utils/assignmentColumns";
import { assignmentDetailColumns } from "main/utils/assignmentDetails";

describe("assignmentColumns (issue #314)", () => {
  test("constants and ids", () => {
    expect(ASSIGNMENTS_TABLE_KEY).toBe("recruitmentAssignments");
    expect(TENTATIVE_COLUMN_ID).toBe("tentativeAssignment");
    expect(courseColumnId(12)).toBe("course-12");
  });

  test("choices are the identity columns, the detail columns, then the lectures, never the Tentative Assignment", () => {
    const course = {
      id: 10,
      courseId: "CMPSC     8",
      section: "0100",
      enrollCode: null,
      allocation: 1,
      assigned: 0,
      left: 1,
      historical: false,
    };
    const page = {
      type: "TA" as const,
      identityHeaders: ["firstName", "gpaMajor", "unknownField"],
      courses: [course],
    };
    const choices = assignmentColumnChoices(page);
    // Issue #574: between the identity columns and the lectures, every other column of a TA
    // application that the page does not show already, by id and label alone (no monospace).
    const details = assignmentDetailColumns(page).map(({ id, label }) => ({
      id,
      label,
    }));
    expect(details.length).toBeGreaterThan(10);
    expect(details.map((d) => d.id)).toContain("residencyStatus");
    expect(details.map((d) => d.id)).not.toContain("gpaMajor");
    expect(details.map((d) => d.id)).not.toContain("permNumber");
    expect(choices).toEqual([
      { id: "firstName", label: "First Name" },
      { id: "gpaMajor", label: "GPA (Major)" },
      { id: "unknownField", label: "unknownField" },
      ...details,
      { id: "course-10", label: "  8", monospace: true },
    ]);
  });

  test("a ULA recruitment's choices carry its own detail columns (issue #574)", () => {
    const ids = assignmentColumnChoices({
      type: "ULA",
      identityHeaders: [
        "firstName",
        "gpaMajor",
        "gpaOverall",
        "previousServiceAsUla",
      ],
      courses: [],
    }).map(({ id }) => id);
    expect(ids.slice(0, 5)).toEqual([
      "firstName",
      "gpaMajor",
      "gpaOverall",
      "previousServiceAsUla",
      "middleName",
    ]);
    expect(ids).toContain("permNumber");
    expect(ids).toContain("availabilityCommentsSecondChoice");
    expect(ids).toContain("interests");
    expect(ids).not.toContain("residencyStatus");
    // Already shown, so not offered twice.
    expect(ids.filter((id) => id === "gpaOverall")).toHaveLength(1);
  });

  test("the lectures are named as the table heads them: aligned, the section only when a course has two (issue #355)", () => {
    const course = (id: number, courseId: string, section: string) => ({
      id,
      courseId,
      section,
      enrollCode: null,
      allocation: 1,
      assigned: 0,
      left: 1,
      historical: false,
    });
    expect(
      assignmentColumnChoices({
        type: "TA",
        identityHeaders: [],
        courses: [
          course(1, "CMPSC    5A", "0100"),
          course(2, "CMPSC     8", "0100"),
          course(3, "CMPSC     8", "0200"),
          course(4, "CMPSC  190DD", "0100"),
        ],
      }).filter((choice) => choice.id.startsWith("course-")),
    ).toEqual([
      { id: "course-1", label: "  5A", monospace: true },
      { id: "course-2", label: "  8   (0100)", monospace: true },
      { id: "course-3", label: "  8   (0200)", monospace: true },
      { id: "course-4", label: "190DD", monospace: true },
    ]);
  });
});

describe("assignmentFreezeChoices (issue #525)", () => {
  test("the Tentative Assignment column's label is its heading in words", () => {
    expect(TENTATIVE_COLUMN_LABEL).toBe("Tentative Assignment");
  });

  test("the identity columns in table order, the detail columns (issue #574), then Tentative Assignment, and never a lecture", () => {
    const page = {
      type: "TA" as const,
      identityHeaders: ["firstName", "gpaMajor", "unknownField"],
    };
    const details = assignmentDetailColumns(page).map(({ id, label }) => ({
      id,
      label,
    }));
    expect(details.map((d) => d.id)).toContain("middleName");
    expect(details.map((d) => d.id)).not.toContain("gpaMajor");
    expect(assignmentFreezeChoices(page)).toEqual([
      { id: "firstName", label: "First Name" },
      { id: "gpaMajor", label: "GPA (Major)" },
      { id: "unknownField", label: "unknownField" },
      ...details,
      { id: "tentativeAssignment", label: "Tentative Assignment" },
    ]);
  });

  test("with no identity columns, the detail columns then Tentative Assignment", () => {
    const choices = assignmentFreezeChoices({
      type: "ULA",
      identityHeaders: [],
    });
    expect(choices[0]).toEqual({ id: "middleName", label: "Middle Name" });
    expect(choices.map(({ id }) => id)).toContain("permNumber");
    expect(choices[choices.length - 1]).toEqual({
      id: "tentativeAssignment",
      label: "Tentative Assignment",
    });
  });
});

describe("compareTentativeAssignments (issue #348)", () => {
  test("a blank sorts after any assignment, and equal blanks tie", () => {
    expect(compareTentativeAssignments("", "  8   (0100)")).toBeGreaterThan(0);
    expect(compareTentativeAssignments("  8   (0100)", "")).toBeLessThan(0);
    expect(compareTentativeAssignments("", "")).toBe(0);
  });

  test("assignments are in natural order and equal ones tie", () => {
    expect(
      compareTentativeAssignments("CMPSC 8 (0100)", "CMPSC 16 (0100)"),
    ).toBeLessThan(0);
    expect(
      compareTentativeAssignments("CMPSC 16 (0100)", "CMPSC 8 (0100)"),
    ).toBeGreaterThan(0);
    expect(compareTentativeAssignments("CMPSC 8", "CMPSC 8")).toBe(0);
  });

  test("the aligned labels of issue #355 sort in course order, padding and sections included", () => {
    const labels = [
      "  5A",
      "  5B",
      "  8   (0100)",
      "  8   (0200)",
      " 16",
      "130A",
      "130B",
      "190DD (0100)",
      "190DD (0200)",
      "",
    ];
    const shuffled = [...labels].reverse();
    expect([...shuffled].sort(compareTentativeAssignments)).toEqual(labels);
    expect(compareTentativeAssignments("  8", "  8")).toBe(0);
  });
});
