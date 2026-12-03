import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import AssignmentsTable from "main/components/Assignments/AssignmentsTable";
import {
  assignmentColumnChoices,
  assignmentFreezeChoices,
} from "main/utils/assignmentColumns";
import assignmentsFixtures from "fixtures/assignmentsFixtures";
import assignmentApplicationsFixtures from "fixtures/assignmentApplicationsFixtures";
import { assignmentDetailColumns } from "main/utils/assignmentDetails";

const page = assignmentsFixtures.taPage;

/** The rows as displayed, top to bottom (the test ids keep each row's original index). */
const bodyRows = (prefix) => [
  ...screen.getByTestId(prefix).querySelectorAll("tbody tr"),
];

const emailsInOrder = (prefix) =>
  bodyRows(prefix).map(
    (tr) => tr.querySelector("[data-testid$='-col-email']").textContent,
  );

const selectValuesInOrder = (prefix) =>
  bodyRows(prefix).map((tr) => tr.querySelector("select").value);

describe("AssignmentsTable wide columns (issue #342)", () => {
  test("a long text column in the identity headers is wide and resizable; the others are not", () => {
    const withNotes = {
      ...page,
      identityHeaders: [...page.identityHeaders, "comments"],
      rows: page.rows.map((row) => ({
        ...row,
        identity: { ...row.identity, comments: "Anything else" },
      })),
    };
    render(
      <AssignmentsTable data={withNotes} onAssign={vi.fn()} testIdPrefix="W" />,
    );
    expect(screen.getByTestId("W-header-comments").style.width).toBe("400px");
    expect(screen.getByTestId("W-header-comments-resize")).toHaveAttribute(
      "aria-valuemin",
      "200",
    );
    expect(screen.getByTestId("W-header-email").style.width).toBe("");
    expect(screen.queryByTestId("W-header-email-resize")).toBeNull();
  });

  test("the usual columns have no handle", () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="N" />,
    );
    expect(screen.queryAllByRole("separator")).toHaveLength(0);
  });
});

describe("AssignmentsTable tests (issue #179)", () => {
  test("headers: identity labels, the dropdown column, then a stacked heading per lecture", () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );

    const headers = [
      ...screen.getByTestId("T-header-group-0").querySelectorAll("th"),
    ].map((th) => th.getAttribute("data-testid"));
    expect(headers).toEqual([
      "T-header-firstName",
      "T-header-lastName",
      "T-header-email",
      "T-header-major",
      "T-header-classLevel",
      "T-header-yearInProgram",
      "T-header-graduationDate",
      "T-header-tentativeAssignment",
      "T-header-course-10",
      "T-header-course-20",
      "T-header-course-30",
    ]);
    expect(screen.getByTestId("T-header-firstName")).toHaveTextContent(
      "First Name",
    );
    expect(screen.getByTestId("T-header-classLevel")).toHaveTextContent(
      "Class Level",
    );
    // Issue #355: "Tentative" stacked over "Assignment".
    const tentative = screen.getByTestId("T-header-tentativeAssignment");
    expect(tentative).toHaveTextContent("Tentative Assignment");
    const stackedHeading = tentative.querySelector("br").parentElement;
    expect(stackedHeading.innerHTML).toBe("Tentative <br>Assignment");
    expect(stackedHeading.style.fontSize).toBe("80%");

    expect(screen.getByTestId("T-course-10-header")).toContainElement(
      screen.getByTestId("T-course-10-left"),
    );
    // Issue #355: no CMPSC, and no section when the course has only one.
    expect(screen.getByTestId("T-course-10-label").textContent).toBe("  8");
    expect(screen.getByTestId("T-course-20-label").textContent).toBe(" 16");
    expect(screen.getByTestId("T-course-10-allocation").textContent).toBe(
      "Allocation 2",
    );
    expect(screen.getByTestId("T-course-10-assigned").textContent).toBe(
      "  Assigned 1",
    );
    // Issue #415: "To Assign" (it was "Left"); the two count lines a size smaller than `small`
    // (the course-heading-count class in index.css). Issue #476: the To Assign line is the words
    // over the number, in the classes below, with spaces around the words that keep the text whole,
    // and blank when there is nothing to assign.
    expect(screen.getByTestId("T-course-10-left").textContent).toBe(
      " To Assign 1",
    );
    expect(screen.getByTestId("T-course-10-left")).not.toHaveClass(
      "text-danger",
    );
    for (const line of ["allocation", "assigned"]) {
      const element = screen.getByTestId(`T-course-10-${line}`);
      expect(element).toHaveClass("course-heading-count", "fw-normal");
      expect(element).not.toHaveClass("small");
      expect(element).not.toHaveAttribute("style");
    }
    const toAssign = screen.getByTestId("T-course-10-left");
    expect(toAssign.className).toBe("course-heading-to-assign");
    expect(toAssign).not.toHaveAttribute("style");
    expect(toAssign.children).toHaveLength(2);
    expect(toAssign.children[0].className).toBe(
      "course-heading-to-assign-label",
    );
    expect(toAssign.children[0].textContent).toBe(" To Assign ");
    expect(toAssign.children[1]).toBe(
      screen.getByTestId("T-course-10-left-count"),
    );
    expect(toAssign.children[1].className).toBe(
      "course-heading-to-assign-count",
    );
    expect(toAssign.children[1].textContent).toBe("1");
    expect(screen.getByTestId("T-course-20-left")).toHaveTextContent(
      "To Assign -1",
    );
    expect(screen.getByTestId("T-course-20-left").className).toBe(
      "course-heading-to-assign text-danger",
    );
    expect(screen.getByTestId("T-course-20-left-count").textContent).toBe("-1");
    // Nothing to assign: the line is there (so the heading keeps its shape) but blank, with
    // neither the words nor the number.
    expect(screen.getByTestId("T-course-30-left")).toBeEmptyDOMElement();
    expect(screen.getByTestId("T-course-30-left").className).toBe(
      "course-heading-to-assign",
    );
    expect(screen.queryByTestId("T-course-30-left-count")).toBeNull();
    expect(screen.getByTestId("T-header-course-30")).not.toHaveTextContent(
      "To Assign",
    );
    expect(screen.getByTestId("T-header-course-10")).not.toHaveTextContent(
      "Left",
    );
    // Only a lecture no longer offered carries the badge.
    expect(screen.getByTestId("T-course-30-historical")).toHaveTextContent(
      "not offered",
    );
    expect(screen.getByTestId("T-course-30-historical")).toHaveClass(
      "bg-secondary",
    );
    expect(screen.queryByTestId("T-course-10-historical")).toBeNull();
    expect(screen.queryByTestId("T-course-20-historical")).toBeNull();
    expect(screen.getByTestId("T-course-30-label").textContent).toBe(
      " 24not offered",
    );
  });

  // ---- issue #355: compact, aligned lecture names and narrower columns ----

  const manyCourses = assignmentsFixtures.taPageManyCourses;

  test("lecture headings carry the section only where a course has two, padded so the parentheses line up", () => {
    render(
      <AssignmentsTable
        data={manyCourses}
        onAssign={vi.fn()}
        testIdPrefix="M"
      />,
    );
    expect(
      manyCourses.courses.map(
        (course) =>
          screen.getByTestId(`M-course-${course.id}-label`).textContent,
      ),
    ).toEqual([
      "  5A",
      "  5B",
      "  8   (0100)",
      "  8   (0200)",
      " 16",
      "130A",
      "130B",
      "190DD (0100)",
      "190DD (0200)",
    ]);
    // The counts line up under the name, their labels right-aligned to "Allocation".
    expect(screen.getByTestId("M-course-105-allocation").textContent).toBe(
      "Allocation 1",
    );
    expect(screen.getByTestId("M-course-105-assigned").textContent).toBe(
      "  Assigned 2",
    );
    expect(screen.getByTestId("M-course-105-left").textContent).toBe(
      " To Assign -1",
    );
  });

  test("a lecture heading is yellow while its To Assign is not zero, over- or under-assigned (issue #476)", () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="Y" />,
    );
    // CMPSC 8 has 1 to assign and CMPSC 16 has -1 (over-assigned): both headings are yellow, with
    // course-needs-assignment (index.css) after course-column. CMPSC 24, with 0, is not.
    expect(screen.getByTestId("Y-header-course-10").className).toBe(
      "course-column course-needs-assignment",
    );
    expect(screen.getByTestId("Y-header-course-20").className).toBe(
      "course-column course-needs-assignment",
    );
    expect(screen.getByTestId("Y-header-course-30").className).toBe(
      "course-column",
    );
    // The yellow is the heading's alone: the cells below it keep only course-column.
    for (const row of [0, 1, 2, 3]) {
      expect(
        screen.getByTestId(`Y-cell-row-${row}-col-course-10`).className,
      ).toBe("course-column");
    }
    expect(screen.getByTestId("Y-header-tentativeAssignment")).not.toHaveClass(
      "course-needs-assignment",
    );
  });

  test("a lecture heading is monospace with its spaces kept, in a 100px column (issue #415)", () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );
    // The classes are in index.css: course-label is the monospace font with white-space: pre,
    // course-heading-label the smaller name, so that "190DD (0100)" fits the 100px column.
    const header = screen.getByTestId("T-course-10-header");
    expect(header).toHaveClass("course-label");
    expect(header).not.toHaveClass("font-monospace");
    expect(header).not.toHaveAttribute("style");
    expect(screen.getByTestId("T-course-10-label")).toHaveClass(
      "course-heading-label",
    );
    // The heading and every cell of the column carry course-column (100px, right-aligned, nowrap),
    // through OurTable's column meta; nothing is styled inline.
    const th = screen.getByTestId("T-header-course-10");
    expect(th).toHaveClass("course-column");
    expect(th.style.width).toBe("");
    expect(th.style.textAlign).toBe("");
    const td = screen.getByTestId("T-cell-row-0-col-course-10");
    expect(td).toHaveClass("course-column");
    expect(td).not.toHaveAttribute("style");
    expect(screen.getByTestId("T-cell-row-3-col-course-30")).toHaveClass(
      "course-column",
    );
    // The other columns do not.
    expect(screen.getByTestId("T-header-email")).not.toHaveClass(
      "course-column",
    );
    expect(screen.getByTestId("T-header-tentativeAssignment")).not.toHaveClass(
      "course-column",
    );
    expect(screen.getByTestId("T-cell-row-0-col-email")).not.toHaveClass(
      "course-column",
    );
  });

  test("the dropdown lists the same names, their spaces non-breaking, in a monospace select just wide enough for the longest", () => {
    render(
      <AssignmentsTable
        data={manyCourses}
        onAssign={vi.fn()}
        testIdPrefix="M"
      />,
    );
    const select = screen.getByTestId("M-cell-row-0-tentative-select");
    const nbsp = (text) => text.replaceAll(" ", "\u00a0");
    expect(
      [...select.querySelectorAll("option")].map(
        (option) => option.textContent,
      ),
    ).toEqual([
      "",
      nbsp("  5A"),
      nbsp("  5B"),
      nbsp("  8   (0100)"),
      nbsp("  8   (0200)"),
      nbsp(" 16"),
      nbsp("130A"),
      nbsp("130B"),
      nbsp("190DD (0100)"),
      nbsp("190DD (0200)"),
    ]);
    // Issue #415: the monospace, spaces-kept font is the course-label class; the width, worked out
    // from the longest label, stays inline.
    expect(select).toHaveClass("course-label", "form-select-sm");
    expect(select).not.toHaveClass("font-monospace");
    expect(select.style.whiteSpace).toBe("");
    expect(select.getAttribute("style")).toBe(
      "width: calc(12ch + 2px + 2.75rem);",
    );
    expect(select).toHaveValue("101");
  });

  test("the Tentative Assignment column is no wider than its dropdown (issue #355 replaces the 20em of issue #314)", () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );
    const th = screen.getByTestId("T-header-tentativeAssignment");
    expect(th.style.width).toBe("1%");
    expect(th.style.whiteSpace).toBe("nowrap");
    expect(th.style.minWidth).toBe("");
    const td = screen.getByTestId("T-cell-row-0-col-tentativeAssignment");
    expect(td.style.width).toBe("1%");
    expect(td.style.whiteSpace).toBe("nowrap");
    expect(td.style.minWidth).toBe("");
  });

  test("sorting by Tentative Assignment with the aligned names: course order, two sections in section order, blanks last", async () => {
    render(
      <AssignmentsTable
        data={manyCourses}
        onAssign={vi.fn()}
        testIdPrefix="M"
      />,
    );
    // Ada is in 5A, Grace and Alan in 16, the blank applicant in 8 (0100).
    await userEvent.click(
      screen.getByTestId("M-header-tentativeAssignment-sort-header"),
    );
    expect(emailsInOrder("M")).toEqual([
      "ada@ucsb.edu",
      "blank@ucsb.edu",
      "grace@ucsb.edu",
      "alan@ucsb.edu",
    ]);
    await userEvent.click(
      screen.getByTestId("M-header-tentativeAssignment-sort-header"),
    );
    expect(emailsInOrder("M")).toEqual([
      "grace@ucsb.edu",
      "alan@ucsb.edu",
      "blank@ucsb.edu",
      "ada@ucsb.edu",
    ]);
  });

  test("cells: identity text, each lecture's rank or blank, centred ranks", () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );

    expect(screen.getByTestId("T-cell-row-0-col-firstName")).toHaveTextContent(
      "Ada",
    );
    expect(screen.getByTestId("T-cell-row-0-col-lastName")).toHaveTextContent(
      "Lovelace",
    );
    expect(screen.getByTestId("T-cell-row-0-col-email")).toHaveTextContent(
      "ada@ucsb.edu",
    );
    expect(screen.getByTestId("T-cell-row-0-col-major")).toHaveTextContent(
      "Computer Science",
    );
    expect(screen.getByTestId("T-cell-row-0-col-classLevel")).toHaveTextContent(
      "PHD",
    );
    expect(
      screen.getByTestId("T-cell-row-0-col-yearInProgram"),
    ).toHaveTextContent("3");
    expect(
      screen.getByTestId("T-cell-row-0-col-graduationDate"),
    ).toHaveTextContent("Spring 2027");
    expect(screen.getByTestId("T-cell-row-0-col-course-10")).toHaveTextContent(
      "1",
    );
    expect(screen.getByTestId("T-cell-row-0-col-course-20")).toHaveTextContent(
      "3",
    );
    expect(screen.getByTestId("T-cell-row-0-course-30-rank").textContent).toBe(
      "",
    );
    // Right-aligned by the course-column class (issue #415), not inline.
    expect(screen.getByTestId("T-cell-row-0-col-course-10")).toHaveClass(
      "course-column",
    );
    expect(screen.getByTestId("T-cell-row-2-col-course-30")).toHaveTextContent(
      "1",
    );
    expect(screen.getByTestId("T-cell-row-3-col-firstName").textContent).toBe(
      "",
    );
    expect(screen.getByTestId("T-cell-row-3-course-10-rank").textContent).toBe(
      "",
    );
    // A stored null rank reads as unranked.
    expect(
      screen.getByTestId("T-cell-row-0-col-firstName").closest("table"),
    ).toHaveAttribute("data-testid", "T");
  });

  test("the dropdown lists blank then every lecture, shows the row's choice and reports a change", async () => {
    const onAssign = vi.fn();
    render(
      <AssignmentsTable data={page} onAssign={onAssign} testIdPrefix="T" />,
    );

    const select = screen.getByTestId("T-cell-row-0-tentative-select");
    expect(
      screen.getByTestId("T-cell-row-0-col-tentativeAssignment"),
    ).toContainElement(select);
    expect(select).toHaveAttribute(
      "aria-label",
      "Tentative assignment for ada@ucsb.edu",
    );
    expect(select).toHaveClass("form-select", "form-select-sm");
    expect(
      [...select.querySelectorAll("option")].map((option) => [
        option.value,
        option.textContent,
      ]),
    ).toEqual([
      ["", ""],
      ["10", "\u00a0\u00a08"],
      ["20", "\u00a016"],
      ["30", "\u00a024\u00a0-\u00a0no\u00a0longer\u00a0offered"],
    ]);
    expect(select).toHaveValue("10");
    expect(screen.getByTestId("T-cell-row-1-tentative-select")).toHaveValue(
      "20",
    );
    expect(screen.getByTestId("T-cell-row-3-tentative-select")).toHaveValue("");

    await userEvent.selectOptions(select, "30");
    expect(onAssign).toHaveBeenCalledTimes(1);
    expect(onAssign).toHaveBeenCalledWith(1, 30);

    await userEvent.selectOptions(
      screen.getByTestId("T-cell-row-1-tentative-select"),
      "",
    );
    expect(onAssign).toHaveBeenCalledTimes(2);
    expect(onAssign).toHaveBeenLastCalledWith(2, null);
  });

  test("sorting by a lecture puts the unranked last in both directions and leaves the heading counts alone", async () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );
    expect(emailsInOrder("T")).toEqual([
      "ada@ucsb.edu",
      "grace@ucsb.edu",
      "alan@ucsb.edu",
      "blank@ucsb.edu",
    ]);

    // CMPSC 8 ranked Ada 1 and Alan 2; Grace and the blank applicant are unranked.
    const header = screen.getByTestId("T-header-course-10-sort-header");
    await userEvent.click(header);
    expect(emailsInOrder("T")).toEqual([
      "ada@ucsb.edu",
      "alan@ucsb.edu",
      "grace@ucsb.edu",
      "blank@ucsb.edu",
    ]);
    expect(screen.getByTestId("T-header-course-10")).toHaveTextContent(
      "8Allocation 2 Assigned 1 To Assign 1",
    );

    // The second click reverses the order; applicants who tie (Grace and the blank applicant,
    // both unranked and not interested) keep the order they applied in.
    await userEvent.click(header);
    expect(emailsInOrder("T")).toEqual([
      "grace@ucsb.edu",
      "blank@ucsb.edu",
      "alan@ucsb.edu",
      "ada@ucsb.edu",
    ]);
    expect(screen.getByTestId("T-header-course-10")).toHaveTextContent(
      "8Allocation 2 Assigned 1 To Assign 1",
    );

    // A third click clears the sort.
    await userEvent.click(header);
    expect(emailsInOrder("T")).toEqual([
      "ada@ucsb.edu",
      "grace@ucsb.edu",
      "alan@ucsb.edu",
      "blank@ucsb.edu",
    ]);
  });

  test("each lecture column sorts on its own rank and the student's preference for that lecture (issue #345)", async () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );

    // CMPSC 16: Grace 1 and Ada 3 are ranked; Alan and the blank applicant are unranked and
    // marked nothing, so they keep the order they applied in.
    await userEvent.click(screen.getByTestId("T-header-course-20-sort-header"));
    expect(emailsInOrder("T")).toEqual([
      "grace@ucsb.edu",
      "ada@ucsb.edu",
      "alan@ucsb.edu",
      "blank@ucsb.edu",
    ]);

    // CMPSC 24: Alan is ranked; Grace (2nd choice, unranked) comes before Ada and the blank
    // applicant, who marked nothing. Alan is first here though he is unranked on CMPSC 16.
    await userEvent.click(screen.getByTestId("T-header-course-30-sort-header"));
    expect(emailsInOrder("T")).toEqual([
      "alan@ucsb.edu",
      "grace@ucsb.edu",
      "ada@ucsb.edu",
      "blank@ucsb.edu",
    ]);
  });

  test("unranked applicants sort by 1st choice, 2nd choice, Enthusiastic, Would Consider, then Not Interested, after the ranked ones", async () => {
    const row = (applicationId, email, rankings, preferences) => ({
      ...page.rows[3],
      applicationId,
      identity: { ...page.rows[3].identity, email },
      rankings,
      preferences,
    });
    const data = {
      ...page,
      rows: [
        row(1, "none@ucsb.edu", {}, {}),
        row(2, "consider@ucsb.edu", {}, { 10: "Would Consider" }),
        row(3, "enthusiastic@ucsb.edu", {}, { 10: "Enthusiastic" }),
        row(4, "second@ucsb.edu", {}, { 10: "2nd Choice" }),
        row(5, "first@ucsb.edu", {}, { 10: "1st Choice" }),
        row(6, "rankedNone@ucsb.edu", { 10: 2 }, {}),
        row(7, "ranked@ucsb.edu", { 10: 2 }, { 10: "1st Choice" }),
        row(8, "top@ucsb.edu", { 10: 1 }, { 10: "Would Consider" }),
        row(9, "storedNull@ucsb.edu", { 10: null }, { 10: "Not Interested" }),
      ],
    };
    render(
      <AssignmentsTable data={data} onAssign={vi.fn()} testIdPrefix="T" />,
    );

    await userEvent.click(screen.getByTestId("T-header-course-10-sort-header"));
    // Rank 1, then the two rank 2s by preference, then the unranked by preference; the last two
    // (nothing marked, and Not Interested) tie and stay in application order.
    expect(emailsInOrder("T")).toEqual([
      "top@ucsb.edu",
      "ranked@ucsb.edu",
      "rankedNone@ucsb.edu",
      "first@ucsb.edu",
      "second@ucsb.edu",
      "enthusiastic@ucsb.edu",
      "consider@ucsb.edu",
      "none@ucsb.edu",
      "storedNull@ucsb.edu",
    ]);
  });

  test("identity and Tentative Assignment columns sort by their text", async () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );

    await userEvent.click(screen.getByTestId("T-header-lastName-sort-header"));
    expect(emailsInOrder("T")).toEqual([
      "blank@ucsb.edu",
      "grace@ucsb.edu",
      "ada@ucsb.edu",
      "alan@ucsb.edu",
    ]);
    await userEvent.click(screen.getByTestId("T-header-lastName-sort-header"));
    expect(emailsInOrder("T")).toEqual([
      "alan@ucsb.edu",
      "ada@ucsb.edu",
      "grace@ucsb.edu",
      "blank@ucsb.edu",
    ]);
    await userEvent.click(screen.getByTestId("T-header-lastName-sort-header"));

    // Ada is in CMPSC 8, Grace and Alan in CMPSC 16, the blank applicant nowhere; natural order, the blank last.
    await userEvent.click(
      screen.getByTestId("T-header-tentativeAssignment-sort-header"),
    );
    expect(emailsInOrder("T")).toEqual([
      "ada@ucsb.edu",
      "grace@ucsb.edu",
      "alan@ucsb.edu",
      "blank@ucsb.edu",
    ]);
    // The dropdowns travel with their rows.
    expect(selectValuesInOrder("T")).toEqual(["10", "20", "20", ""]);
  });

  test("Tentative Assignment sorts the blank rows last ascending and first descending (issue #348)", async () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );
    const header = screen.getByTestId(
      "T-header-tentativeAssignment-sort-header",
    );
    await userEvent.click(header);
    expect(selectValuesInOrder("T")).toEqual(["10", "20", "20", ""]);
    await userEvent.click(header);
    // The blank row at the top, then the lectures in reverse; Grace and Alan tie and keep their order.
    expect(emailsInOrder("T")).toEqual([
      "blank@ucsb.edu",
      "grace@ucsb.edu",
      "alan@ucsb.edu",
      "ada@ucsb.edu",
    ]);
    expect(selectValuesInOrder("T")).toEqual(["", "20", "20", "10"]);
  });

  test("a row pencilled into a lecture no longer listed sorts as blank", async () => {
    const data = {
      ...page,
      rows: [{ ...page.rows[3], tentativeAssignment: 999 }, page.rows[0]],
    };
    render(
      <AssignmentsTable data={data} onAssign={vi.fn()} testIdPrefix="T" />,
    );
    await userEvent.click(
      screen.getByTestId("T-header-tentativeAssignment-sort-header"),
    );
    await userEvent.click(
      screen.getByTestId("T-header-tentativeAssignment-sort-header"),
    );
    // Descending: the blank first, then Ada's "  8".
    expect(emailsInOrder("T")).toEqual(["blank@ucsb.edu", "ada@ucsb.edu"]);
    // A choice no longer among the options shows as blank in the dropdown.
    expect(selectValuesInOrder("T")).toEqual(["", "10"]);
  });

  test("ULA page: its own identity columns and a null rank shown as blank; default test id", () => {
    render(
      <AssignmentsTable
        data={assignmentsFixtures.ulaPage}
        onAssign={vi.fn()}
      />,
    );
    const table = screen.getByTestId("AssignmentsTable");
    const headers = [
      ...within(table)
        .getByTestId("AssignmentsTable-header-group-0")
        .querySelectorAll("th"),
    ].map((th) => th.textContent);
    expect(headers).toEqual([
      "First Name",
      "Last Name",
      "Email",
      "Major",
      "Year in Program",
      "Graduation Date",
      "GPA (Major)",
      "GPA (Overall)",
      "Previous ULA Quarters",
      "Tentative Assignment",
      "156Allocation 3  Assigned 0 To Assign 3",
    ]);
    expect(
      screen.getByTestId("AssignmentsTable-cell-row-0-col-gpaMajor"),
    ).toHaveTextContent("3.9");
    expect(
      screen.getByTestId("AssignmentsTable-cell-row-0-course-40-rank")
        .textContent,
    ).toBe("");
    expect(
      screen.getByTestId("AssignmentsTable-cell-row-0-tentative-select"),
    ).toHaveValue("");
  });

  test("an empty page has headers and no rows", () => {
    render(
      <AssignmentsTable
        data={assignmentsFixtures.empty}
        onAssign={vi.fn()}
        testIdPrefix="T"
      />,
    );
    expect(
      screen.getByTestId("T-header-tentativeAssignment"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("T-cell-row-0-col-email")).toBeNull();
    expect(screen.queryByTestId("T-header-course-10")).toBeNull();
  });

  // ---- issue #199: interest colours and symbols in the lecture cells ----

  test("lecture cells are coloured and marked by the applicant's interest, rank at the right", () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );
    const cell = (row, course) =>
      screen.getByTestId(`T-cell-row-${row}-course-${course}`);
    const mark = (row, course) =>
      screen.getByTestId(`T-cell-row-${row}-course-${course}-mark`);
    const rank = (row, course) =>
      screen.getByTestId(`T-cell-row-${row}-course-${course}-rank`);

    // Ada: 1st choice for CMPSC 8 (rank 1), Would Consider CMPSC 16 (rank 3), nothing for 24.
    // Issue #415: the colours are classes in index.css, not inline backgrounds.
    expect(cell(0, 10)).toHaveClass("candidate-course-rank-enthusiastic");
    expect(mark(0, 10)).toHaveTextContent("➊");
    expect(mark(0, 10)).toHaveClass("interest-mark-large");
    expect(rank(0, 10)).toHaveTextContent("1");
    expect(cell(0, 20)).toHaveClass("candidate-course-rank-would-consider");
    expect(mark(0, 20)).toHaveTextContent("▬");
    expect(mark(0, 20)).not.toHaveClass("interest-mark-large");
    expect(rank(0, 20)).toHaveTextContent("3");
    expect(cell(0, 30)).toHaveClass("candidate-course-rank-not-applicable");
    expect(mark(0, 30)).toHaveTextContent("✖");
    expect(rank(0, 30).textContent).toBe("");
    // Grace: Enthusiastic about 16, 2nd choice 24.
    expect(cell(1, 20)).toHaveClass("candidate-course-rank-enthusiastic");
    expect(mark(1, 20)).toHaveTextContent("✓");
    expect(mark(1, 30)).toHaveTextContent("➋");
    expect(cell(0, 10)).toHaveClass(
      "d-flex",
      "justify-content-between",
      "align-items-center",
      "px-1",
    );
    expect(cell(0, 10)).not.toHaveAttribute("style");
    expect(cell(0, 20)).not.toHaveAttribute("style");
    expect(mark(0, 10)).toHaveAttribute("title", "Applicant's 1st choice");
  });

  // ---- issue #415: the cell of the row's tentative assignment is outlined ----

  test("the lecture cell matching the row's tentative assignment has the selected class and nothing else changes", () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="T" />,
    );
    const cell = (row, course) =>
      screen.getByTestId(`T-cell-row-${row}-course-${course}`);

    // Ada is in CMPSC 8, Grace and Alan in CMPSC 16, the blank applicant nowhere.
    expect(cell(0, 10)).toHaveClass("selected-course-assignment-cell");
    expect(cell(0, 20)).not.toHaveClass("selected-course-assignment-cell");
    expect(cell(0, 30)).not.toHaveClass("selected-course-assignment-cell");
    expect(cell(1, 10)).not.toHaveClass("selected-course-assignment-cell");
    expect(cell(1, 20)).toHaveClass("selected-course-assignment-cell");
    expect(cell(2, 20)).toHaveClass("selected-course-assignment-cell");
    expect(cell(2, 30)).not.toHaveClass("selected-course-assignment-cell");
    for (const course of [10, 20, 30]) {
      expect(cell(3, course)).not.toHaveClass(
        "selected-course-assignment-cell",
      );
    }
    // The selected cell keeps its layout, colour, mark and rank; only the class is added.
    expect(cell(0, 10)).toHaveClass(
      "d-flex",
      "justify-content-between",
      "align-items-center",
      "px-1",
      "candidate-course-rank-enthusiastic",
    );
    expect(cell(0, 10)).not.toHaveAttribute("style");
    expect(screen.getByTestId("T-cell-row-0-course-10-mark")).toHaveTextContent(
      "➊",
    );
    expect(screen.getByTestId("T-cell-row-0-course-10-rank")).toHaveTextContent(
      "1",
    );
    // An unselected cell of the same colour differs in that one class only.
    expect(
      cell(0, 10)
        .className.replace("selected-course-assignment-cell", "")
        .trim(),
    ).toBe(
      cell(1, 20)
        .className.replace("selected-course-assignment-cell", "")
        .trim(),
    );
  });

  test("a row pencilled into a lecture no longer listed has no selected cell", () => {
    const data = {
      ...page,
      rows: [{ ...page.rows[0], tentativeAssignment: 999 }],
    };
    render(
      <AssignmentsTable data={data} onAssign={vi.fn()} testIdPrefix="T" />,
    );
    for (const course of [10, 20, 30]) {
      expect(
        screen.getByTestId(`T-cell-row-0-course-${course}`),
      ).not.toHaveClass("selected-course-assignment-cell");
    }
  });

  test("hidden columns leave out heading and cells and nothing else (issue #314)", () => {
    render(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        hiddenColumns={["major", "course-20"]}
        testIdPrefix="T"
      />,
    );
    expect(screen.queryByTestId("T-header-major")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("T-cell-row-0-col-major"),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId("T-header-course-20")).not.toBeInTheDocument();
    expect(screen.queryByTestId("T-course-20-label")).not.toBeInTheDocument();
    expect(screen.getByTestId("T-header-email")).toBeInTheDocument();
    expect(screen.getByTestId("T-header-course-10")).toBeInTheDocument();
    expect(
      screen.getByTestId("T-cell-row-0-tentative-select"),
    ).toBeInTheDocument();
  });

  test("a dropdown with focus stays its applicant's when the view comes back with someone before them (issue #435)", () => {
    const onAssign = vi.fn();
    const { rerender } = render(
      <AssignmentsTable data={page} onAssign={onAssign} testIdPrefix="T" />,
    );
    const select = screen.getByLabelText(
      "Tentative assignment for grace@ucsb.edu",
    );
    select.focus();

    // A refused move puts the view as it now stands in the page: a new applicant comes first.
    const newcomer = {
      ...page.rows[0],
      applicationId: 99,
      identity: { ...page.rows[0].identity, email: "aaron@ucsb.edu" },
      tentativeAssignment: null,
    };
    rerender(
      <AssignmentsTable
        data={{ ...page, rows: [newcomer, ...page.rows] }}
        onAssign={onAssign}
        testIdPrefix="T"
      />,
    );

    expect(
      screen.getByLabelText("Tentative assignment for grace@ucsb.edu"),
    ).toBe(select);
    expect(select).toHaveFocus();
    fireEvent.change(document.activeElement, { target: { value: "30" } });
    expect(onAssign).toHaveBeenCalledWith(2, 30);
  });
});

describe("AssignmentsTable freeze links (issue #525)", () => {
  const hideLinks = (onHide = vi.fn()) => ({
    choices: assignmentColumnChoices(page),
    onHide,
  });
  const freezeLinks = (frozenThrough, onFreeze = vi.fn()) => ({
    choices: assignmentFreezeChoices(page),
    frozenThrough,
    onFreeze,
  });
  /** The ids of the columns whose headings have a freeze link, with what each reads. */
  const links = () =>
    Object.fromEntries(
      [...screen.getAllByTestId(/^T-header-.*-freeze$/)].map((link) => [
        link
          .getAttribute("data-testid")
          .replace(/^T-header-/, "")
          .replace(/-freeze$/, ""),
        link.textContent,
      ]),
    );
  const stickyHeaders = () =>
    [...screen.getByTestId("T-header-group-0").querySelectorAll("th")]
      .filter((th) => th.style.position === "sticky")
      .map((th) => th.getAttribute("data-testid").replace("T-header-", ""));

  test("without freezeLinks the table has no freeze links and nothing is sticky", () => {
    render(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        hideLinks={hideLinks()}
        testIdPrefix="T"
      />,
    );
    expect(screen.queryAllByTestId(/-freeze$/)).toHaveLength(0);
    expect(stickyHeaders()).toEqual([]);
    expect(screen.getByTestId("T").className).toBe(
      "table table-striped table-bordered",
    );
  });

  test("nothing frozen: every identity column and Tentative Assignment has a freeze link beside its hide link; no lecture has one", async () => {
    const onFreeze = vi.fn();
    render(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        hideLinks={hideLinks()}
        freezeLinks={freezeLinks(null, onFreeze)}
        testIdPrefix="T"
      />,
    );
    expect(links()).toEqual({
      firstName: "freeze",
      lastName: "freeze",
      email: "freeze",
      major: "freeze",
      classLevel: "freeze",
      yearInProgram: "freeze",
      graduationDate: "freeze",
      tentativeAssignment: "freeze",
    });
    expect(stickyHeaders()).toEqual([]);
    // The identity headings carry both links; Tentative Assignment, which cannot be hidden,
    // freeze alone; a lecture, hide alone.
    expect(screen.getByTestId("T-header-lastName-hide")).toBeInTheDocument();
    expect(screen.getByTestId("T-header-lastName-freeze")).toBeInTheDocument();
    expect(
      screen.queryByTestId("T-header-tentativeAssignment-hide"),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("T-header-course-10-hide")).toBeInTheDocument();
    expect(
      screen.queryByTestId("T-header-course-10-freeze"),
    ).not.toBeInTheDocument();
    // The names say how far, in the heading's words, two-line heading or not.
    expect(
      screen.getByRole("button", { name: "Freeze columns through Last Name" }),
    ).toBe(screen.getByTestId("T-header-lastName-freeze"));
    const tentative = screen.getByRole("button", {
      name: "Freeze columns through Tentative Assignment",
    });
    expect(tentative).toBe(
      screen.getByTestId("T-header-tentativeAssignment-freeze"),
    );

    await userEvent.click(tentative);
    expect(onFreeze).toHaveBeenCalledTimes(1);
    expect(onFreeze).toHaveBeenCalledWith("tentativeAssignment");
  });

  test("frozen through Last Name: the two names are sticky, Last Name unfreezes, First Name has no link, the rest still offer freeze", async () => {
    const onFreeze = vi.fn();
    render(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        hideLinks={hideLinks()}
        freezeLinks={freezeLinks("lastName", onFreeze)}
        testIdPrefix="T"
      />,
    );
    expect(stickyHeaders()).toEqual(["firstName", "lastName"]);
    expect(screen.getByTestId("T-header-firstName").style.left).toBe("0px");
    expect(screen.getByTestId("T-header-lastName").style.left).toBe("150px");
    expect(screen.getByTestId("T-cell-row-0-col-lastName").style.left).toBe(
      "150px",
    );
    expect(screen.getByTestId("T-cell-row-0-col-email").style.position).toBe(
      "",
    );
    expect(links()).toEqual({
      lastName: "unfreeze",
      email: "freeze",
      major: "freeze",
      classLevel: "freeze",
      yearInProgram: "freeze",
      graduationDate: "freeze",
      tentativeAssignment: "freeze",
    });
    expect(screen.getByTestId("T").className).toBe(
      "table table-striped table-bordered table-frozen-columns",
    );
    // A frozen column keeps its hide link, and the test ids are the ones the table always had.
    expect(screen.getByTestId("T-header-firstName-hide")).toBeInTheDocument();
    expect(screen.getByTestId("T-cell-row-0-col-firstName")).toHaveTextContent(
      "Ada",
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Unfreeze columns" }),
    );
    expect(onFreeze).toHaveBeenCalledWith(null);
  });

  test("frozen through Tentative Assignment: the dropdown's cell is sticky, still assigns, and no lecture is frozen", () => {
    const onAssign = vi.fn();
    render(
      <AssignmentsTable
        data={page}
        onAssign={onAssign}
        hideLinks={hideLinks()}
        freezeLinks={freezeLinks("tentativeAssignment")}
        testIdPrefix="T"
      />,
    );
    expect(stickyHeaders()).toEqual([
      ...page.identityHeaders,
      "tentativeAssignment",
    ]);
    const cell = screen.getByTestId("T-cell-row-0-col-tentativeAssignment");
    expect(cell.style.position).toBe("sticky");
    // Seven identity columns of 150px before it.
    expect(cell.style.left).toBe("1050px");
    expect(cell.style.zIndex).toBe("1");
    expect(
      screen.getByTestId("T-header-tentativeAssignment").style.zIndex,
    ).toBe("2");
    expect(screen.getByTestId("T-header-course-10").style.position).toBe(
      "relative",
    );
    expect(
      screen.getByTestId("T-cell-row-0-col-course-10").style.position,
    ).toBe("");
    expect(links()).toEqual({ tentativeAssignment: "unfreeze" });

    fireEvent.change(screen.getByTestId("T-cell-row-0-tentative-select"), {
      target: { value: "20" },
    });
    expect(onAssign).toHaveBeenCalledWith(1, 20);
  });

  test("a hidden column inside the frozen range costs no width; a hidden boundary freezes through the column before it", () => {
    const { rerender } = render(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        hiddenColumns={["lastName"]}
        freezeLinks={freezeLinks("email")}
        testIdPrefix="T"
      />,
    );
    expect(stickyHeaders()).toEqual(["firstName", "email"]);
    expect(screen.getByTestId("T-header-email").style.left).toBe("150px");
    expect(links().email).toBe("unfreeze");

    rerender(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        hiddenColumns={["email"]}
        freezeLinks={freezeLinks("email")}
        testIdPrefix="T"
      />,
    );
    expect(stickyHeaders()).toEqual(["firstName", "lastName"]);
    expect(links().lastName).toBe("unfreeze");
    expect(links().major).toBe("freeze");

    // Shown again, Email is frozen as it was.
    rerender(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        freezeLinks={freezeLinks("email")}
        testIdPrefix="T"
      />,
    );
    expect(stickyHeaders()).toEqual(["firstName", "lastName", "email"]);
    expect(links().email).toBe("unfreeze");
  });

  test("a stored boundary on a lecture, or on a column the recruitment no longer has, freezes nothing", () => {
    const { rerender } = render(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        freezeLinks={freezeLinks("course-10")}
        testIdPrefix="T"
      />,
    );
    expect(stickyHeaders()).toEqual([]);
    rerender(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        freezeLinks={freezeLinks("gpaMajor")}
        testIdPrefix="T"
      />,
    );
    expect(stickyHeaders()).toEqual([]);
    expect(links().firstName).toBe("freeze");
  });

  test("sorting works on frozen and unfrozen columns alike", async () => {
    render(
      <AssignmentsTable
        data={page}
        onAssign={vi.fn()}
        freezeLinks={freezeLinks("lastName")}
        testIdPrefix="T"
      />,
    );
    await userEvent.click(screen.getByTestId("T-header-lastName-sort-header"));
    expect(emailsInOrder("T")).toEqual([
      "blank@ucsb.edu",
      "grace@ucsb.edu",
      "ada@ucsb.edu",
      "alan@ucsb.edu",
    ]);
    await userEvent.click(screen.getByTestId("T-header-email-sort-header"));
    expect(emailsInOrder("T")).toEqual([
      "ada@ucsb.edu",
      "alan@ucsb.edu",
      "blank@ucsb.edu",
      "grace@ucsb.edu",
    ]);
    expect(stickyHeaders()).toEqual(["firstName", "lastName"]);
  });
});

describe("AssignmentsTable detail columns (issue #574)", () => {
  const taApplications = assignmentApplicationsFixtures.taApplications;
  const ulaApplications = assignmentApplicationsFixtures.ulaApplications;
  const headerIds = (prefix) =>
    [...screen.getByTestId(prefix).querySelectorAll("thead th")].map((th) =>
      th.getAttribute("data-testid").replace(`${prefix}-header-`, ""),
    );
  const lectures = ["course-10", "course-20", "course-30"];

  test("without applications the table has no detail columns", () => {
    render(
      <AssignmentsTable data={page} onAssign={vi.fn()} testIdPrefix="D0" />,
    );
    expect(headerIds("D0")).toEqual([
      ...page.identityHeaders,
      "tentativeAssignment",
      ...lectures,
    ]);
    expect(screen.queryByTestId("D0-header-middleName")).toBeNull();
  });

  test("given the applications, one column per other answer sits between Graduation Date and Tentative Assignment, in the form's order", () => {
    render(
      <AssignmentsTable
        data={page}
        applications={taApplications}
        onAssign={vi.fn()}
        testIdPrefix="D"
      />,
    );
    const details = assignmentDetailColumns(page).map((column) => column.id);
    expect(details.slice(0, 4)).toEqual([
      "middleName",
      "gpaMajor",
      "gpaOverall",
      "residencyStatus",
    ]);
    expect(details[details.length - 1]).toBe("noticeVersionId");
    expect(headerIds("D")).toEqual([
      ...page.identityHeaders,
      ...details,
      "tentativeAssignment",
      ...lectures,
    ]);
    // The page's own name where it has one, the Applications page's otherwise; stacked headings
    // keep their text whole.
    expect(screen.getByTestId("D-header-gpaMajor")).toHaveTextContent(
      "GPA (Major)",
    );
    expect(screen.getByTestId("D-header-middleName")).toHaveTextContent(
      "Middle Name",
    );
    expect(screen.getByTestId("D-header-residencyStatus")).toHaveTextContent(
      "Residency Status",
    );
    expect(screen.getByTestId("D-header-comments")).toHaveTextContent(
      "Anything Else",
    );
    // A TA recruitment has none of the ULA questions.
    expect(screen.queryByTestId("D-header-permNumber")).toBeNull();
    expect(screen.queryByTestId("D-header-interests")).toBeNull();
  });

  test("cells read the answer off the row's application, formatted as on the Applications page; a row whose application is missing is blank", () => {
    render(
      <AssignmentsTable
        data={page}
        applications={taApplications.slice(0, 3)}
        onAssign={vi.fn()}
        testIdPrefix="C"
      />,
    );
    expect(screen.getByTestId("C-cell-row-0-col-middleName")).toHaveTextContent(
      "M",
    );
    expect(screen.getByTestId("C-cell-row-1-col-middleName").textContent).toBe(
      "",
    );
    expect(
      screen.getByTestId("C-cell-row-0-col-residencyStatus"),
    ).toHaveTextContent("F1 Student Visa");
    expect(screen.getByTestId("C-cell-row-1-col-gpaMajor")).toHaveTextContent(
      "3.2",
    );
    expect(screen.getByTestId("C-cell-row-2-col-gpaMajor")).toHaveTextContent(
      "First quarter",
    );
    expect(
      screen.getByTestId("C-cell-row-0-col-priorCoursework"),
    ).toHaveTextContent(
      "CMPSC 263 A; CMPSC 290A IP; CS 143 (Another University) A-",
    );
    expect(
      screen.getByTestId("C-cell-row-0-col-topicProficiencies"),
    ).toHaveTextContent("Java 5; React 3");
    expect(screen.getByTestId("C-cell-row-1-col-status")).toHaveTextContent(
      "HIRED",
    );
    expect(
      screen.getByTestId("C-cell-row-1-col-adminComments"),
    ).toHaveTextContent("Spoke on 1/14; prefers CMPSC 16.");
    // The fourth row's application (id 4) is not among the three given.
    expect(
      screen.getByTestId("C-cell-row-3-col-residencyStatus").textContent,
    ).toBe("");
    expect(screen.getByTestId("C-cell-row-3-col-status").textContent).toBe("");
    expect(screen.getByTestId("C-cell-row-3-col-email")).toHaveTextContent(
      "blank@ucsb.edu",
    );
  });

  test("the long text answers and Prior Coursework are wide and resizable, the short ones shrink to their content", () => {
    render(
      <AssignmentsTable
        data={page}
        applications={taApplications}
        onAssign={vi.fn()}
        testIdPrefix="W"
      />,
    );
    for (const id of [
      "comments",
      "prevExperience",
      "adminComments",
      "priorCoursework",
    ]) {
      expect(screen.getByTestId(`W-header-${id}`).style.width).toBe("400px");
      expect(screen.getByTestId(`W-header-${id}-resize`)).toHaveAttribute(
        "aria-valuemin",
        "200",
      );
    }
    expect(screen.getByTestId("W-header-middleName").style.width).toBe("1%");
    expect(screen.getByTestId("W-header-middleName").style.whiteSpace).toBe(
      "nowrap",
    );
    expect(screen.queryByTestId("W-header-middleName-resize")).toBeNull();
    // The identity columns are as before.
    expect(screen.getByTestId("W-header-email").style.width).toBe("");
  });

  test("hidden detail columns leave out heading and cells; the marker hides nothing", () => {
    render(
      <AssignmentsTable
        data={page}
        applications={taApplications}
        onAssign={vi.fn()}
        hiddenColumns={["middleName", "comments", "_defaultsApplied"]}
        testIdPrefix="H"
      />,
    );
    expect(screen.queryByTestId("H-header-middleName")).toBeNull();
    expect(screen.queryByTestId("H-cell-row-0-col-middleName")).toBeNull();
    expect(screen.queryByTestId("H-header-comments")).toBeNull();
    expect(screen.getByTestId("H-header-residencyStatus")).toBeInTheDocument();
    expect(
      screen.getByTestId("H-cell-row-0-col-residencyStatus"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("H-header-email")).toBeInTheDocument();
  });

  test("a detail column sorts by its text, blanks first ascending", async () => {
    render(
      <AssignmentsTable
        data={page}
        applications={taApplications}
        onAssign={vi.fn()}
        testIdPrefix="S"
      />,
    );
    // Middle names: Ada "M", Grace none, Alan "Mathison", the fourth none.
    await userEvent.click(
      screen.getByTestId("S-header-middleName-sort-header"),
    );
    expect(emailsInOrder("S")).toEqual([
      "grace@ucsb.edu",
      "blank@ucsb.edu",
      "ada@ucsb.edu",
      "alan@ucsb.edu",
    ]);
    await userEvent.click(
      screen.getByTestId("S-header-middleName-sort-header"),
    );
    expect(emailsInOrder("S")).toEqual([
      "alan@ucsb.edu",
      "ada@ucsb.edu",
      "grace@ucsb.edu",
      "blank@ucsb.edu",
    ]);
    // The dropdowns travel with their rows.
    expect(selectValuesInOrder("S")).toEqual(["20", "10", "20", ""]);
  });

  test("an applicant without a video link has a blank cell, not an empty link", () => {
    const [edsger] = ulaApplications;
    render(
      <AssignmentsTable
        data={assignmentsFixtures.ulaPage}
        applications={[{ ...edsger, videoLink: null }]}
        onAssign={vi.fn()}
        testIdPrefix="V"
      />,
    );
    expect(screen.getByTestId("V-cell-row-0-col-videoLink")).toHaveTextContent(
      "",
    );
    expect(screen.queryByTestId("V-cell-row-0-col-videoLink-link")).toBeNull();
    expect(
      screen.getByTestId("V-cell-row-0-col-videoLink").querySelector("a"),
    ).toBeNull();
  });

  test("a ULA page has its own detail columns, and never a second copy of an identity column", () => {
    const ulaPage = assignmentsFixtures.ulaPage;
    render(
      <AssignmentsTable
        data={ulaPage}
        applications={ulaApplications}
        onAssign={vi.fn()}
        testIdPrefix="U"
      />,
    );
    expect(headerIds("U")).toEqual([
      ...ulaPage.identityHeaders,
      ...assignmentDetailColumns(ulaPage).map((column) => column.id),
      "tentativeAssignment",
      "course-40",
    ]);
    expect(screen.getAllByTestId("U-header-gpaMajor")).toHaveLength(1);
    expect(screen.queryByTestId("U-header-residencyStatus")).toBeNull();
    expect(screen.getByTestId("U-header-permNumber")).toHaveTextContent(
      "Perm Number",
    );
    expect(screen.getByTestId("U-cell-row-0-col-permNumber")).toHaveTextContent(
      "A1B2C3D",
    );
    expect(
      screen.getByTestId("U-cell-row-0-col-changingMajor"),
    ).toHaveTextContent("Yes");
    expect(
      screen.getByTestId("U-cell-row-0-col-trainingCommitment"),
    ).toHaveTextContent("I AGREE to this commitment.");
    expect(screen.getByTestId("U-cell-row-0-col-interests")).toHaveTextContent(
      "Grading 2; Tutoring 5",
    );
    // The video link is a link, to the URL as given, opening in a new tab.
    const videoLink = screen.getByTestId("U-cell-row-0-col-videoLink-link");
    expect(videoLink.tagName).toBe("A");
    expect(videoLink).toHaveAttribute(
      "href",
      "https://example.org/edsger-intro",
    );
    expect(videoLink).toHaveAttribute("target", "_blank");
    expect(videoLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(videoLink).toHaveTextContent("https://example.org/edsger-intro");
    expect(screen.getByTestId("U-cell-row-0-col-videoLink")).toContainElement(
      videoLink,
    );
    expect(
      screen.getByTestId("U-cell-row-0-col-availabilityCommentsSecondChoice"),
    ).toHaveTextContent("Not on Mondays.");
    expect(
      screen.getByTestId("U-cell-row-0-col-availableForLecturesSecondChoice"),
    ).toHaveTextContent("Yes");
  });

  test("with the page's choices, a shown detail column has hide and freeze links like an identity column", async () => {
    const onHide = vi.fn();
    const onFreeze = vi.fn();
    render(
      <AssignmentsTable
        data={page}
        applications={taApplications}
        onAssign={vi.fn()}
        hideLinks={{ choices: assignmentColumnChoices(page), onHide }}
        freezeLinks={{
          choices: assignmentFreezeChoices(page),
          frozenThrough: null,
          onFreeze,
        }}
        testIdPrefix="L"
      />,
    );
    await userEvent.click(screen.getByTestId("L-header-residencyStatus-hide"));
    expect(onHide).toHaveBeenCalledWith("residencyStatus");
    // A freeze choice too, named by its label, like the identity columns before it.
    const freeze = screen.getByTestId("L-header-residencyStatus-freeze");
    expect(freeze).toBe(
      screen.getByRole("button", {
        name: "Freeze columns through Residency Status",
      }),
    );
    await userEvent.click(freeze);
    expect(onFreeze).toHaveBeenCalledWith("residencyStatus");
    expect(
      screen.getByTestId("L-header-tentativeAssignment-freeze"),
    ).toBeInTheDocument();
    // A lecture still has none.
    expect(screen.queryByTestId("L-header-course-10-freeze")).toBeNull();
  });

  test("frozen through Tentative Assignment, the shown detail columns between are sticky too", () => {
    render(
      <AssignmentsTable
        data={page}
        applications={taApplications}
        onAssign={vi.fn()}
        hiddenColumns={assignmentDetailColumns(page)
          .map((column) => column.id)
          .filter((id) => id !== "middleName")}
        freezeLinks={{
          choices: assignmentFreezeChoices(page),
          frozenThrough: "tentativeAssignment",
          onFreeze: vi.fn(),
        }}
        testIdPrefix="F"
      />,
    );
    const sticky = [...screen.getByTestId("F").querySelectorAll("thead th")]
      .filter((th) => th.style.position === "sticky")
      .map((th) => th.getAttribute("data-testid").replace("F-header-", ""));
    expect(sticky).toEqual([
      ...page.identityHeaders,
      "middleName",
      "tentativeAssignment",
    ]);
  });
});
