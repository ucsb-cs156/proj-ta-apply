import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";

import AuditTrailTable from "main/components/AuditTrail/AuditTrailTable";
import auditTrailFixtures from "fixtures/auditTrailFixtures";

const [majorRow, courseRow, commentsRow] = auditTrailFixtures.threeRows;

function renderTable(props = {}) {
  render(
    <MemoryRouter>
      <AuditTrailTable rows={auditTrailFixtures.threeRows} {...props} />
    </MemoryRouter>,
  );
}

describe("AuditTrailTable tests", () => {
  test("has the table's columns in order, with sorting left to the page", () => {
    renderTable();

    const headers = [...screen.getAllByRole("columnheader")].map(
      (th) => th.textContent,
    );
    expect(headers).toEqual([
      "id",
      "Edited",
      "Edited By",
      "App",
      "Field",
      "Old Value",
      "New Value",
    ]);
    // Headers are not clickable: the page sorts on the server.
    expect(
      screen.getByTestId("AuditTrailTable-header-id-sort-header"),
    ).not.toHaveStyle({ cursor: "pointer" });
  });

  test("shows each row's id, time and field", () => {
    renderTable();

    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-id"),
    ).toHaveTextContent("3");
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-editedAt"),
    ).toHaveTextContent("4/2/2026, 4:20:00 PM");
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-fieldName"),
    ).toHaveTextContent("major");
  });

  /** Issue #337: who made the change; a row from before that was recorded has a blank cell. */
  test("the Edited By column shows the editor's email, blank when there is none", () => {
    renderTable();

    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-editorEmail"),
    ).toHaveTextContent("admin@ucsb.edu");
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-1-col-editorEmail"),
    ).toHaveTextContent("phtcon@ucsb.edu");
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-2-col-editorEmail")
        .textContent,
    ).toBe("");
    expect(screen.queryByText("null")).toBeNull();
    // The column is sized to its content, like the other short ones.
    expect(
      screen.getByTestId("AuditTrailTable-header-editorEmail").style.width,
    ).toBe("1%");
  });

  test("a row from before the email was recorded at all (no field) is blank too", () => {
    const { editorEmail: _ignored, ...older } = majorRow;
    renderTable({ rows: [older] });

    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-editorEmail")
        .textContent,
    ).toBe("");
  });

  /** Issue #63: the two id columns are one, "TA 7" or "ULA 9", linking to the application. */
  test("the App column names the application by kind and id, and links to its page", () => {
    renderTable();

    const taCell = screen.getByTestId("AuditTrailTable-cell-row-0-col-app");
    expect(taCell.textContent).toBe("TA 7");
    const taLink = screen.getByTestId(
      "AuditTrailTable-cell-row-0-col-app-link",
    );
    expect(taLink).toHaveTextContent("TA 7");
    expect(taLink).toHaveAttribute("href", "/admin/applications/7");

    const ulaLink = screen.getByTestId(
      "AuditTrailTable-cell-row-1-col-app-link",
    );
    expect(ulaLink).toHaveTextContent("ULA 9");
    expect(ulaLink).toHaveAttribute("href", "/admin/applications/9");
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-2-col-app-link"),
    ).toHaveAttribute("href", "/admin/applications/9");
  });

  test("a row with neither id (bad data) has a blank App cell and no link", () => {
    renderTable({
      rows: [{ ...majorRow, taApplicationId: null, ulaApplicationId: null }],
    });

    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-app").textContent,
    ).toBe("");
    expect(
      screen.queryByTestId("AuditTrailTable-cell-row-0-col-app-link"),
    ).toBeNull();
  });

  test("a short value is shown whole, and a null value as blank, with no link", () => {
    renderTable();

    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-oldValue"),
    ).toHaveTextContent("Computer Science");
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-newValue"),
    ).toHaveTextContent("Computer Engineering");
    expect(
      screen.queryByTestId("AuditTrailTable-cell-row-0-col-oldValue-see"),
    ).toBeNull();
    // The course row was added: no old value; the comments row was blanked: no new value.
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-1-col-oldValue").textContent,
    ).toBe("");
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-2-col-newValue").textContent,
    ).toBe("");
  });

  test("a value over 30 characters is cut to 15 with an ellipsis and a [See value] link", () => {
    renderTable();

    const cell = screen.getByTestId("AuditTrailTable-cell-row-1-col-newValue");
    expect(cell).toHaveTextContent('{"id":21,"ucsbC... [See value]');
    expect(cell.textContent).not.toContain("courseNumber");
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-1-col-newValue-see"),
    ).toHaveTextContent("[See value]");
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-2-col-oldValue"),
    ).toHaveTextContent("Happy to help w... [See value]");
  });

  test("a value of exactly 30 characters is shown whole", () => {
    renderTable({
      rows: [
        { ...majorRow, oldValue: "x".repeat(30), newValue: "y".repeat(31) },
      ],
    });

    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-oldValue"),
    ).toHaveTextContent("x".repeat(30));
    expect(
      screen.queryByTestId("AuditTrailTable-cell-row-0-col-oldValue-see"),
    ).toBeNull();
    expect(
      screen.getByTestId("AuditTrailTable-cell-row-0-col-newValue-see"),
    ).toBeInTheDocument();
  });

  test("[See value] opens the whole value in a modal, which closes again", async () => {
    renderTable();

    expect(screen.queryByTestId("AuditTrailTable-value-modal-body")).toBeNull();
    await userEvent.click(
      screen.getByTestId("AuditTrailTable-cell-row-1-col-newValue-see"),
    );

    const body = await screen.findByTestId("AuditTrailTable-value-modal-body");
    expect(body.textContent).toBe(courseRow.newValue);
    expect(
      screen.getByText("New Value of priorCoursework (audit trail row 2)"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("dialog", {
        name: "New Value of priorCoursework (audit trail row 2)",
      }),
    ).toBeInTheDocument();
    // The modal is centered and keeps the value's line breaks, wrapping long ones.
    expect(
      screen.getByTestId("AuditTrailTable-value-modal"),
    ).toBeInTheDocument();
    expect(document.querySelector(".modal-dialog")).toHaveClass(
      "modal-dialog-centered",
    );
    expect(body).toHaveStyle({
      whiteSpace: "pre-wrap",
      wordBreak: "break-word",
    });

    await userEvent.click(
      screen.getByTestId("AuditTrailTable-value-modal-close"),
    );
    await waitFor(() =>
      expect(
        screen.queryByTestId("AuditTrailTable-value-modal-body"),
      ).toBeNull(),
    );

    // A second link shows its own value and title.
    await userEvent.click(
      screen.getByTestId("AuditTrailTable-cell-row-2-col-oldValue-see"),
    );
    expect(
      (await screen.findByTestId("AuditTrailTable-value-modal-body"))
        .textContent,
    ).toBe(commentsRow.oldValue);
    expect(
      screen.getByText("Old Value of comments (audit trail row 1)"),
    ).toBeInTheDocument();

    // Escape closes it too (the modal's own hide, not just the Close button).
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        screen.queryByTestId("AuditTrailTable-value-modal-body"),
      ).toBeNull(),
    );
  });

  test("renders an empty table, tolerates a non-array, and takes a test id prefix", () => {
    renderTable({ rows: null, testIdPrefix: "AuditTrailPage-table" });

    expect(screen.getAllByRole("columnheader")).toHaveLength(7);
    expect(
      screen.queryByTestId("AuditTrailPage-table-cell-row-0-col-id"),
    ).toBeNull();
  });
});
