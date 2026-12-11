import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import { vi } from "vitest";

import PublishedAssignmentsPage from "main/pages/Assignments/PublishedAssignmentsPage";
import publishedAssignmentsFixtures from "fixtures/publishedAssignmentsFixtures";
import { apiCurrentUserFixtures } from "fixtures/currentUserFixtures";
import { systemInfoFixtures } from "fixtures/systemInfoFixtures";

const mockToast = vi.fn();
vi.mock("react-toastify", async (importOriginal) => ({
  ...(await importOriginal()),
  toast: (x) => mockToast(x),
}));

const axiosMock = new AxiosMockAdapter(axios);

function renderPage(recruitmentId = 1) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter
        initialEntries={[`/recruitments/${recruitmentId}/assignments`]}
      >
        <Routes>
          <Route
            path="/recruitments/:recruitmentId/assignments"
            element={<PublishedAssignmentsPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The page with a link to another recruitment's, which reuses the mounted page (issue #581). */
function renderPageWithLinkTo(other) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={["/recruitments/1/assignments"]}>
        <Link to={`/recruitments/${other}/assignments`}>Other recruitment</Link>
        <Routes>
          <Route
            path="/recruitments/:recruitmentId/assignments"
            element={<PublishedAssignmentsPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const gets = () =>
  axiosMock.history.get
    .filter((r) => r.url === "/api/assignments")
    .map((r) => r.params);

// Issue #581: the heading names the recruitment; both fixtures are W27's.
const TA_HEADING = "Tentative TA Assignments for W27";
const ULA_HEADING = "Tentative ULA Assignments for W27";
const heading = () => screen.getByTestId("PublishedAssignmentsPage-heading");
/** Resolves once the table has loaded: only then does the heading name the recruitment. */
const loaded = (name = TA_HEADING) =>
  screen.findByRole("heading", { level: 1, name });

const cellText = (row, col) =>
  screen.getByTestId(
    `PublishedAssignmentsPage-table-cell-row-${row}-col-c${col}`,
  ).textContent;

describe("PublishedAssignmentsPage tests", () => {
  beforeEach(() => {
    mockToast.mockClear();
    axiosMock.reset();
    axiosMock.resetHistory();
    axiosMock
      .onGet("/api/currentUser")
      .reply(200, apiCurrentUserFixtures.instructorUser);
    axiosMock
      .onGet("/api/systemInfo")
      .reply(200, systemInfoFixtures.showingNeither);
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "course" },
      })
      .reply(200, publishedAssignmentsFixtures.taByCourse);
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "student" },
      })
      .reply(200, publishedAssignmentsFixtures.taByStudent);
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "2", layout: "course" },
      })
      .reply(200, publishedAssignmentsFixtures.ulaByCourseEmpty);
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "2", layout: "student" },
      })
      .reply(200, publishedAssignmentsFixtures.ulaByStudent);
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "2", layout: "first-time-ula" },
      })
      .reply(200, publishedAssignmentsFixtures.ulaFirstTime);
  });

  test("opens on one row per course, with the headers and rows the backend sent", async () => {
    renderPage(1);

    // Issue #581: the heading names the type and quarter, and the line that said the type is gone.
    expect(await loaded()).toBe(heading());
    expect(heading().tagName).toBe("H1");
    expect(heading()).toHaveTextContent(/^Tentative TA Assignments for W27$/);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.queryByTestId("PublishedAssignmentsPage-type"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("PublishedAssignmentsPage").textContent,
    ).not.toMatch(/who has been assigned|TA recruitment/);

    const course = screen.getByLabelText("One Row per course");
    const student = screen.getByLabelText("One Row per TA/ULA");
    expect(course).toBeChecked();
    expect(student).not.toBeChecked();
    expect(
      screen.queryByLabelText("One Row per first time ULA"),
    ).not.toBeInTheDocument();
    expect(course).toHaveAttribute("type", "radio");
    expect(course).toHaveAttribute("name", "layout");
    expect(course).toBe(
      screen.getByTestId("PublishedAssignmentsPage-layout-course"),
    );
    expect(course.closest(".form-check")).toHaveClass("form-check-inline");
    expect(screen.getByTestId("PublishedAssignmentsPage-layout")).toHaveClass(
      "mb-3",
    );

    expect(gets()).toEqual([{ recruitmentId: "1", layout: "course" }]);
    const headers = [
      ...screen
        .getByTestId("PublishedAssignmentsPage-table")
        .querySelectorAll("th"),
    ].map((th) => th.textContent.replace(/[🔼🔽]/g, "").trim());
    expect(headers).toEqual([
      "Course",
      "Instructor",
      "Instructor email",
      "TA",
      "TA",
    ]);
    expect(cellText(0, 0)).toBe("CMPSC 8");
    expect(cellText(0, 1)).toBe("CONRAD P");
    expect(cellText(0, 2)).toBe("pconrad@ucsb.edu");
    expect(cellText(0, 3)).toBe("Grace Hopper (grace@ucsb.edu)");
    expect(cellText(0, 4)).toBe("Ada Lovelace (ada@ucsb.edu)");
    expect(cellText(1, 2)).toBe("Not mapped");
    expect(cellText(1, 4)).toBe("");
    expect(cellText(2, 0)).toBe("CMPSC 130A");
    expect(
      screen
        .getByTestId("PublishedAssignmentsPage-table")
        .querySelectorAll("tbody tr"),
    ).toHaveLength(3);
    expect(
      screen.queryByTestId("PublishedAssignmentsPage-error"),
    ).not.toBeInTheDocument();
  });

  test("the other radio button fetches and shows one row per TA", async () => {
    renderPage(1);
    await screen.findByTestId(
      "PublishedAssignmentsPage-table-cell-row-0-col-c0",
    );

    await userEvent.click(screen.getByLabelText("One Row per TA/ULA"));

    await waitFor(() =>
      expect(gets()).toEqual([
        { recruitmentId: "1", layout: "course" },
        { recruitmentId: "1", layout: "student" },
      ]),
    );
    await waitFor(() => expect(cellText(0, 0)).toBe("Grace"));
    expect(screen.getByLabelText("One Row per TA/ULA")).toBeChecked();
    expect(screen.getByLabelText("One Row per course")).not.toBeChecked();
    const headers = [
      ...screen
        .getByTestId("PublishedAssignmentsPage-table")
        .querySelectorAll("th"),
    ].map((th) => th.textContent.replace(/[🔼🔽]/g, "").trim());
    expect(headers).toEqual([
      "First name",
      "Last name",
      "Email",
      "Course assignment",
      "Course instructor",
      "Course instructor email",
    ]);
    expect(cellText(2, 5)).toBe("Not mapped");

    // And back again, from the cache.
    await userEvent.click(screen.getByLabelText("One Row per course"));
    await waitFor(() => expect(cellText(0, 0)).toBe("CMPSC 8"));
  });

  test("a ULA recruitment has the previous-quarter count and first-time-only view", async () => {
    renderPage(2);
    expect(await loaded(ULA_HEADING)).toBe(heading());
    await waitFor(() => expect(cellText(0, 0)).toBe("CMPSC 1A"));
    expect(
      screen
        .getByTestId("PublishedAssignmentsPage-table")
        .querySelectorAll("th"),
    ).toHaveLength(3);
    expect(
      screen.getByLabelText("One Row per first time ULA"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("PublishedAssignmentsPage-csv-first-time-ula"),
    ).toHaveAttribute(
      "href",
      "/api/assignments/csv?recruitmentId=2&layout=first-time-ula",
    );

    await userEvent.click(screen.getByLabelText("One Row per TA/ULA"));

    await waitFor(() => expect(cellText(0, 6)).toBe("0"));
    expect(cellText(1, 6)).toBe("2");
    expect(
      screen.getByTestId("PublishedAssignmentsPage-table-header-c6"),
    ).toHaveTextContent("Previous ULA Quarters");

    await userEvent.click(screen.getByLabelText("One Row per first time ULA"));
    await waitFor(() =>
      expect(gets().at(-1)).toEqual({
        recruitmentId: "2",
        layout: "first-time-ula",
      }),
    );
    await waitFor(() => expect(cellText(0, 0)).toBe("Bob"));
    expect(
      screen
        .getByTestId("PublishedAssignmentsPage-table")
        .querySelectorAll("th"),
    ).toHaveLength(6);
    expect(
      screen.queryByText("First time ULA", { selector: "th" }),
    ).not.toBeInTheDocument();
    expect(cellText(0, 2)).toBe("bob@ucsb.edu");
  });

  test("copy buttons copy the unique emails shown in the current table", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderPage(1);
    await loaded();

    await userEvent.click(
      screen.getByTestId("PublishedAssignmentsPage-copy-instructor-emails"),
    );
    expect(writeText).toHaveBeenLastCalledWith("pconrad@ucsb.edu");
    await userEvent.click(
      screen.getByTestId("PublishedAssignmentsPage-copy-student-emails"),
    );
    expect(writeText).toHaveBeenLastCalledWith(
      "grace@ucsb.edu\nada@ucsb.edu\nalan@ucsb.edu",
    );

    await userEvent.click(screen.getByLabelText("One Row per TA/ULA"));
    await waitFor(() => expect(cellText(0, 0)).toBe("Grace"));
    await userEvent.click(
      screen.getByTestId("PublishedAssignmentsPage-copy-student-emails"),
    );
    expect(writeText).toHaveBeenLastCalledWith(
      "grace@ucsb.edu\nada@ucsb.edu\nalan@ucsb.edu",
    );
    await userEvent.click(
      screen.getByTestId("PublishedAssignmentsPage-copy-instructor-emails"),
    );
    expect(writeText).toHaveBeenLastCalledWith("pconrad@ucsb.edu");
  });

  test("the download links point at the CSV endpoint for each layout", async () => {
    renderPage(1);
    await screen.findByTestId(
      "PublishedAssignmentsPage-table-cell-row-0-col-c0",
    );

    const byCourse = screen.getByTestId("PublishedAssignmentsPage-csv-course");
    expect(byCourse).toHaveTextContent("Download CSV (row per course)");
    expect(byCourse).toHaveAttribute(
      "href",
      "/api/assignments/csv?recruitmentId=1&layout=course",
    );
    expect(byCourse).toHaveAttribute("download", "assignments-1-course.csv");
    expect(byCourse).toHaveClass("btn", "btn-outline-secondary");
    const byStudent = screen.getByTestId(
      "PublishedAssignmentsPage-csv-student",
    );
    expect(byStudent).toHaveTextContent("Download CSV (row per student)");
    expect(byStudent).toHaveAttribute(
      "href",
      "/api/assignments/csv?recruitmentId=1&layout=student",
    );
    expect(byStudent).toHaveAttribute("download", "assignments-1-student.csv");
    expect(byCourse.parentElement).toHaveClass(
      "d-flex",
      "flex-wrap",
      "gap-2",
      "mt-3",
    );
    expect(byCourse.parentElement).toBe(byStudent.parentElement);
  });

  test("before the answer arrives the table is empty and nothing is said about the type", () => {
    renderPage(1);

    expect(screen.getByRole("heading", { level: 1, name: "Assignments" })).toBe(
      heading(),
    );
    expect(
      screen.queryByTestId("PublishedAssignmentsPage-type"),
    ).not.toBeInTheDocument();
    expect(
      screen
        .getByTestId("PublishedAssignmentsPage-table")
        .querySelectorAll("tbody tr"),
    ).toHaveLength(0);
    expect(
      screen
        .getByTestId("PublishedAssignmentsPage-table")
        .querySelectorAll("th"),
    ).toHaveLength(0);
  });

  test("unpublished assignments show the backend's message instead of a table, without a toast", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "3", layout: "course" },
      })
      .reply(400, {
        type: "IllegalArgumentException",
        message: "Assignments not published yet",
      });
    renderPage(3);

    const alert = await screen.findByTestId("PublishedAssignmentsPage-error");
    expect(alert).toHaveTextContent("Assignments not published yet");
    // Issue #581: nothing has said which recruitment this is, so the heading is the plain one.
    expect(heading()).toHaveTextContent(/^Assignments$/);
    expect(
      screen.queryByTestId("PublishedAssignmentsPage-unpublished"),
    ).not.toBeInTheDocument();
    expect(alert).toHaveAttribute("role", "alert");
    expect(
      screen.queryByTestId("PublishedAssignmentsPage-table"),
    ).not.toBeInTheDocument();
    expect(mockToast).not.toHaveBeenCalled();
    // The downloads are still offered; the backend refuses them the same way.
    expect(
      screen.getByTestId("PublishedAssignmentsPage-csv-course"),
    ).toHaveAttribute(
      "href",
      "/api/assignments/csv?recruitmentId=3&layout=course",
    );
  });

  // Issue #471: the backend serves an admin the table before publishing, with published false.
  test("an unpublished table (as an admin sees it) carries a red note above the table", async () => {
    axiosMock
      .onGet("/api/currentUser")
      .reply(200, apiCurrentUserFixtures.adminUser);
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "course" },
      })
      .reply(200, publishedAssignmentsFixtures.taByCourseUnpublished);
    renderPage();

    const note = await screen.findByTestId(
      "PublishedAssignmentsPage-unpublished",
    );
    expect(note).toHaveTextContent(
      "Not published yet: only admins can see this table. Instructors will see it once the assignments are published.",
    );
    expect(note).toHaveClass("fw-bold", "text-danger");
    expect(
      note.compareDocumentPosition(
        screen.getByTestId("PublishedAssignmentsPage-layout"),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      heading().compareDocumentPosition(note) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // The table itself is there, as are the downloads, and nothing is said about an error.
    await waitFor(() => expect(cellText(0, 0)).toBe("CMPSC 8"));
    expect(
      screen.queryByTestId("PublishedAssignmentsPage-error"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("PublishedAssignmentsPage-tentative"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("PublishedAssignmentsPage-csv-course"),
    ).toHaveAttribute(
      "href",
      "/api/assignments/csv?recruitmentId=1&layout=course",
    );
  });

  test("a published table has no unpublished note, even without the published field", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "course" },
      })
      .reply(200, {
        ...publishedAssignmentsFixtures.taByCourse,
        published: undefined,
      });
    renderPage();
    await loaded();

    expect(
      screen.queryByTestId("PublishedAssignmentsPage-unpublished"),
    ).not.toBeInTheDocument();
  });

  test("a tentative table carries the note between the heading and the layout choice", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "course" },
      })
      .reply(200, publishedAssignmentsFixtures.taByCourseTentative);
    renderPage();

    const note = await screen.findByTestId(
      "PublishedAssignmentsPage-tentative",
    );
    expect(note).toHaveTextContent(
      "Tentative; part of the hiring process has been reopened",
    );
    expect(note).toHaveClass("fw-bold");
    expect(
      note.compareDocumentPosition(
        screen.getByTestId("PublishedAssignmentsPage-layout"),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      heading().compareDocumentPosition(note) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("a table that is not tentative has no note, and nothing says Final", async () => {
    renderPage();
    await loaded();

    expect(
      screen.queryByTestId("PublishedAssignmentsPage-tentative"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("PublishedAssignmentsPage-unpublished"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("PublishedAssignmentsPage").textContent,
    ).not.toMatch(/final/i);
  });

  // Issue #579: the admin-written notice while the students have not yet been told.
  test("a table with an instructor notice shows it as Markdown at the top, above the other notes", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "course" },
      })
      .reply(200, {
        ...publishedAssignmentsFixtures.taByCourseWithNotice,
        tentative: true,
      });
    renderPage();

    const notice = await screen.findByTestId(
      "PublishedAssignmentsPage-instructor-notice",
    );
    expect(notice).toHaveClass("alert", "alert-warning", "mb-3");
    expect(notice).toHaveTextContent(
      "Notice: These are tentative placements. Instructors MUST NOT contact any students until AFTER the students have been officially notified. Please wait for notice from Maritza that this has taken place before contacting students",
    );
    // Rendered as Markdown: the asterisks became emphasis.
    expect(notice.querySelector("em")).toHaveTextContent(
      "tentative placements",
    );
    expect(notice.textContent).not.toContain("*");
    // Under the heading, above the Tentative note.
    expect(
      screen
        .getByRole("heading", { level: 1, name: TA_HEADING })
        .compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      notice.compareDocumentPosition(
        screen.getByTestId("PublishedAssignmentsPage-tentative"),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await waitFor(() => expect(cellText(0, 0)).toBe("CMPSC 8"));
  });

  test("the notice is GitHub-flavoured Markdown: strikethrough is rendered", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "course" },
      })
      .reply(200, {
        ...publishedAssignmentsFixtures.taByCourse,
        instructorNotice: "Wait for ~~Maritza~~ the office.",
      });
    renderPage();

    const notice = await screen.findByTestId(
      "PublishedAssignmentsPage-instructor-notice",
    );
    expect(notice.querySelector("del")).toHaveTextContent("Maritza");
  });

  test("a table without an instructor notice, null or absent or blank, shows none", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "course" },
      })
      .reply(200, {
        ...publishedAssignmentsFixtures.taByCourse,
        instructorNotice: null,
      });
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "student" },
      })
      .reply(200, {
        ...publishedAssignmentsFixtures.taByStudent,
        instructorNotice: "   ",
      });
    renderPage();
    await loaded();

    expect(
      screen.queryByTestId("PublishedAssignmentsPage-instructor-notice"),
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByTestId("PublishedAssignmentsPage-layout-student"),
    );
    await waitFor(() => expect(gets()).toHaveLength(2));
    await waitFor(() => expect(cellText(0, 0)).toBe("Grace"));
    expect(
      screen.queryByTestId("PublishedAssignmentsPage-instructor-notice"),
    ).not.toBeInTheDocument();
  });

  // ---- issue #581: the heading ----

  test("the heading keeps the recruitment's name while another layout loads", async () => {
    // The other layout never answers, so the table stays null for as long as the test looks.
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "student" },
      })
      .reply(() => new Promise(() => {}));
    renderPage(1);
    await loaded();
    await waitFor(() => expect(cellText(0, 0)).toBe("CMPSC 8"));

    await userEvent.click(screen.getByLabelText("One Row per TA/ULA"));

    await waitFor(() => expect(gets()).toHaveLength(2));
    await waitFor(() =>
      expect(
        screen
          .getByTestId("PublishedAssignmentsPage-table")
          .querySelectorAll("tbody tr"),
      ).toHaveLength(0),
    );
    expect(heading()).toHaveTextContent(/^Tentative TA Assignments for W27$/);
  });

  test("the heading keeps the recruitment's name when another layout is refused", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "student" },
      })
      .reply(500, { message: "Something broke" });
    renderPage(1);
    await loaded();

    await userEvent.click(screen.getByLabelText("One Row per TA/ULA"));

    await screen.findByTestId("PublishedAssignmentsPage-error");
    expect(heading()).toHaveTextContent(/^Tentative TA Assignments for W27$/);
  });

  test("the heading follows the table's own type and quarter", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "course" },
      })
      .reply(200, {
        ...publishedAssignmentsFixtures.taByCourse,
        type: "ULA",
        quarter: "20264",
      });
    renderPage(1);

    expect(
      await loaded("Tentative ULA Assignments for F26"),
    ).toBeInTheDocument();
  });

  test("a table that does not say its quarter gets the plain heading", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "1", layout: "course" },
      })
      .reply(200, {
        ...publishedAssignmentsFixtures.taByCourse,
        quarter: undefined,
      });
    renderPage(1);
    await waitFor(() => expect(cellText(0, 0)).toBe("CMPSC 8"));

    expect(heading()).toHaveTextContent(/^Assignments$/);
  });

  test("the heading of one recruitment is not carried over to another that is refused", async () => {
    axiosMock
      .onGet("/api/assignments", {
        params: { recruitmentId: "3", layout: "course" },
      })
      .reply(400, {
        type: "IllegalArgumentException",
        message: "Assignments not published yet",
      });
    renderPageWithLinkTo(3);
    await loaded();

    await userEvent.click(screen.getByText("Other recruitment"));

    await screen.findByTestId("PublishedAssignmentsPage-error");
    expect(heading()).toHaveTextContent(/^Assignments$/);
  });

  test("the heading changes with the recruitment the page is showing", async () => {
    renderPageWithLinkTo(2);
    await loaded();

    await userEvent.click(screen.getByText("Other recruitment"));

    expect(await loaded(ULA_HEADING)).toBe(heading());
    await waitFor(() => expect(cellText(0, 0)).toBe("CMPSC 1A"));
  });

  // ---- issue #581: the course column ----

  test("the column that names the course has the set-width class, in each layout, and no other column does", async () => {
    const header = (col) =>
      screen.getByTestId(`PublishedAssignmentsPage-table-header-c${col}`);
    const cell = (row, col) =>
      screen.getByTestId(
        `PublishedAssignmentsPage-table-cell-row-${row}-col-c${col}`,
      );
    renderPage(1);
    await waitFor(() => expect(cellText(0, 0)).toBe("CMPSC 8"));

    // One row per course: "Course" is the first column.
    expect(header(0)).toHaveTextContent("Course");
    expect(header(0)).toHaveClass("assignments-course-column");
    expect(cell(0, 0)).toHaveClass("assignments-course-column");
    expect(cell(2, 0)).toHaveClass("assignments-course-column");
    for (const col of [1, 2, 3, 4]) {
      expect(header(col)).not.toHaveClass("assignments-course-column");
      expect(cell(0, col)).not.toHaveClass("assignments-course-column");
    }

    // One row per TA/ULA: "Course assignment" is the fourth, and "Course instructor" is not it.
    await userEvent.click(screen.getByLabelText("One Row per TA/ULA"));
    await waitFor(() => expect(cellText(0, 0)).toBe("Grace"));
    expect(header(3)).toHaveTextContent("Course assignment");
    expect(header(3)).toHaveClass("assignments-course-column");
    expect(cell(0, 3)).toHaveClass("assignments-course-column");
    expect(header(4)).toHaveTextContent("Course instructor");
    for (const col of [0, 1, 2, 4, 5]) {
      expect(header(col)).not.toHaveClass("assignments-course-column");
      expect(cell(0, col)).not.toHaveClass("assignments-course-column");
    }
  });
});
