import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import { vi } from "vitest";

import RecruitmentsDashboard from "main/components/Recruitments/RecruitmentsDashboard";
import Footer from "main/components/Nav/Footer";
import DeveloperModeFooterProvider from "main/components/Nav/DeveloperModeFooterProvider";
import recruitmentsFixtures from "fixtures/recruitmentsFixtures";
import recruitmentStepsFixtures from "fixtures/recruitmentStepsFixtures";
import { apiCurrentUserFixtures } from "fixtures/currentUserFixtures";
import { systemInfoFixtures } from "fixtures/systemInfoFixtures";

const mockToast = vi.fn();
vi.mock("react-toastify", async (importOriginal) => {
  return {
    ...(await importOriginal()),
    toast: (x) => mockToast(x),
  };
});

const axiosMock = new AxiosMockAdapter(axios);

function renderDashboard(queryClient = new QueryClient(), today = undefined) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DeveloperModeFooterProvider>
          <RecruitmentsDashboard today={today} />
          <Footer />
        </DeveloperModeFooterProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/**
 * Issue #379: the older quarter (W26) starts closed, with its cards not rendered. Opens it so
 * cards 1 (W26 TA) and 2 (W26 ULA) are on screen.
 */
async function openOlderQuarter(prefix = "RecruitmentsDashboard") {
  await userEvent.click(
    await screen.findByTestId(`${prefix}-quarter-W26-toggle`),
  );
}

// The queries behind the instructor and student sections of the home page. An admin action that
// changes what they show (issue #250) must refresh all of them, without a page reload.
const HOME_PAGE_KEYS = [
  "/api/instructor/recruitments",
  "/api/recruitments/applicable",
  "/api/applications/mine",
];

describe("RecruitmentsDashboard tests", () => {
  beforeEach(() => {
    localStorage.clear();
    mockToast.mockClear();
    axiosMock.reset();
    axiosMock.resetHistory();
    axiosMock
      .onGet("/api/currentUser")
      .reply(200, apiCurrentUserFixtures.adminUser);
    axiosMock
      .onGet("/api/systemInfo")
      .reply(200, systemInfoFixtures.showingNeither);
    axiosMock
      .onGet("/api/admin/recruitments/all")
      .reply(200, recruitmentsFixtures.threeRecruitments);
    axiosMock
      .onGet(/\/api\/admin\/recruitments\/\d+\/steps$/)
      .reply(200, recruitmentStepsFixtures.fresh);
    axiosMock
      .onGet("/api/admin/recruitments/applicationCounts")
      .reply(200, { 1: 15, 2: 1, 3: 0 });
    axiosMock.onPost("/api/admin/recruitments/post").reply(200, { id: 4 });
    axiosMock
      .onDelete("/api/admin/recruitments/delete")
      .reply(200, { message: "deleted" });
  });

  test("renders the heading, the explanation and the recruitments with their counts", async () => {
    renderDashboard();

    // Issue #141: an h3, since it sits under the home page's Admin h2.
    const heading = await screen.findByTestId("RecruitmentsDashboard-heading");
    expect(heading).toHaveTextContent("Recruitments");
    expect(heading.tagName).toBe("H3");
    expect(heading).toHaveClass("h4");
    // Issue #108: the new explanation, in three paragraphs.
    const intro = screen.getByTestId("RecruitmentsDashboard-intro");
    expect(
      Array.from(intro.querySelectorAll("p")).map((p) => p.textContent),
    ).toEqual([
      "Applications for new recruitments do not automatically open and close on the tentative dates listed; the admin must manually open and close the recruitments by clicking the Open or Close button.",
      "Only one recruitment of each type (TA or ULA) may be created for a given quarter.",
      "Recruitments are automatically populated with the undergraduate courses offered in the specified quarter; the list of courses can then be manually adjusted using the Courses button.",
    ]);
    // Issue #379: one card per quarter, the newest (S26) open with its TA card as card 0.
    expect(
      await screen.findByTestId("RecruitmentsDashboard-quarter-S26-title"),
    ).toHaveTextContent("S26");
    expect(
      screen.getByTestId("RecruitmentsDashboard-card-0-type"),
    ).toHaveTextContent("TA");
    // The older quarter starts closed; open it. Card 1 is W26 TA, id 1, with 15 applications.
    await openOlderQuarter();
    await waitFor(() =>
      expect(
        screen.getByTestId("RecruitmentsDashboard-card-1-applications"),
      ).toHaveTextContent("15 applications"),
    );
    // The form is behind a button, not on the page.
    expect(screen.queryByTestId("RecruitmentForm-submit")).toBeNull();
    expect(
      screen.getByTestId("RecruitmentsDashboard-create-button"),
    ).toHaveTextContent("Create New Recruitment");
  });

  test("the test id prefix names every part", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <RecruitmentsDashboard testIdPrefix="Home-admin" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(
      await screen.findByTestId("Home-admin-dashboard"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("Home-admin-heading")).toBeInTheDocument();
    expect(screen.getByTestId("Home-admin-intro")).toBeInTheDocument();
    expect(screen.getByTestId("Home-admin-create-button")).toBeInTheDocument();
    expect(
      await screen.findByTestId("Home-admin-quarter-S26-title"),
    ).toHaveTextContent("S26");
    expect(screen.getByTestId("Home-admin-card-0-type")).toHaveTextContent(
      "TA",
    );
  });

  test("creating a recruitment posts the form from its modal, toasts and closes it", async () => {
    // Monday 2026-01-05, in Winter: the form proposes Spring 2026.
    renderDashboard(new QueryClient(), new Date(2026, 0, 5));
    await userEvent.click(
      await screen.findByTestId("RecruitmentsDashboard-create-button"),
    );
    expect(
      await screen.findByTestId("RecruitmentsDashboard-create-modal"),
    ).toHaveTextContent("Create New Recruitment");
    expect(
      screen.getByRole("dialog", { name: "Create New Recruitment" }),
    ).toBeInTheDocument();
    await screen.findByTestId("RecruitmentForm-submit");

    await userEvent.selectOptions(
      screen.getByTestId("RecruitmentForm-type"),
      "ULA",
    );
    await userEvent.type(
      screen.getByTestId("RecruitmentForm-tentativeOpeningDate"),
      "2026-01-05",
    );
    await userEvent.type(
      screen.getByTestId("RecruitmentForm-primaryConsiderationDate"),
      "2026-01-20",
    );
    await userEvent.click(screen.getByTestId("RecruitmentForm-submit"));

    await waitFor(() => expect(axiosMock.history.post.length).toBe(1));
    expect(axiosMock.history.post[0].params).toEqual({
      quarter: "20262",
      type: "ULA",
      tentativeOpeningDate: "2026-01-05",
      primaryConsiderationDate: "2026-01-20",
    });
    await waitFor(() => expect(mockToast).toHaveBeenCalled());
    expect(mockToast.mock.calls[0][0]).toMatch(/Recruitment created/);
    await waitFor(() =>
      expect(
        screen.queryByTestId("RecruitmentsDashboard-create-modal"),
      ).toBeNull(),
    );
  });

  test("creating a recruitment refreshes the admin and the home page queries", async () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    renderDashboard(queryClient);
    await userEvent.click(
      await screen.findByTestId("RecruitmentsDashboard-create-button"),
    );
    await screen.findByTestId("RecruitmentForm-submit");
    await userEvent.type(
      screen.getByTestId("RecruitmentForm-tentativeOpeningDate"),
      "2026-01-05",
    );
    await userEvent.type(
      screen.getByTestId("RecruitmentForm-primaryConsiderationDate"),
      "2026-01-20",
    );
    await userEvent.click(screen.getByTestId("RecruitmentForm-submit"));

    await waitFor(() => expect(axiosMock.history.post.length).toBe(1));
    for (const key of [
      "/api/admin/recruitments/all",
      "/api/admin/recruitments/applicationCounts",
      ...HOME_PAGE_KEYS,
    ]) {
      await waitFor(() =>
        expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] }),
      );
    }
  });

  test("the create modal is centred and its close button dismisses it", async () => {
    renderDashboard();
    await userEvent.click(
      await screen.findByTestId("RecruitmentsDashboard-create-button"),
    );
    const modal = await screen.findByTestId(
      "RecruitmentsDashboard-create-modal",
    );
    // The only dialog open at this point is the create modal's.
    expect(document.querySelector(".modal-dialog")).toHaveClass(
      "modal-dialog-centered",
    );

    await userEvent.click(within(modal).getByLabelText("Close"));

    await waitFor(() =>
      expect(
        screen.queryByTestId("RecruitmentsDashboard-create-modal"),
      ).toBeNull(),
    );
    expect(axiosMock.history.post.length).toBe(0);
  });

  test("Cancel closes the create modal without posting", async () => {
    renderDashboard();
    await userEvent.click(
      await screen.findByTestId("RecruitmentsDashboard-create-button"),
    );
    await userEvent.click(await screen.findByTestId("RecruitmentForm-cancel"));

    await waitFor(() =>
      expect(
        screen.queryByTestId("RecruitmentsDashboard-create-modal"),
      ).toBeNull(),
    );
    expect(axiosMock.history.post.length).toBe(0);
  });

  test("the form will not submit without the required dates", async () => {
    renderDashboard();
    await userEvent.click(
      await screen.findByTestId("RecruitmentsDashboard-create-button"),
    );
    await screen.findByTestId("RecruitmentForm-submit");

    await userEvent.click(screen.getByTestId("RecruitmentForm-submit"));

    expect(
      await screen.findByText(/A tentative opening date is required./),
    ).toBeInTheDocument();
    expect(axiosMock.history.post.length).toBe(0);
  });

  test("Delete asks for confirmation and deletes nothing yet", async () => {
    renderDashboard();
    await screen.findByTestId("RecruitmentsDashboard-card-0-delete-button");

    await userEvent.click(
      screen.getByTestId("RecruitmentsDashboard-card-0-delete-button"),
    );

    expect(
      await screen.findByTestId("RecruitmentDeleteModal"),
    ).toHaveTextContent("Delete the TA recruitment for S26?");
    expect(
      screen.getByRole("dialog", {
        name: "Delete the TA recruitment for S26?",
      }),
    ).toBeInTheDocument();
    // Card 0 is S26 TA, id 3, with no applications.
    expect(screen.getByTestId("RecruitmentDeleteModal-body")).toHaveTextContent(
      "Are you really sure? This permanently deletes ALL data for this recruitment, including the 0 applications on file. Once they are gone, they cannot be retrieved. Please consider downloading a CSV of the data for this recruitment first if there is anything that should be saved.",
    );
    expect(
      screen.getByTestId("RecruitmentDeleteModal-confirm"),
    ).toHaveTextContent("Yes, I am really sure. Delete this recruitment");
    expect(
      screen.getByTestId("RecruitmentDeleteModal-cancel"),
    ).toHaveTextContent("No, do not delete");
    expect(axiosMock.history.delete.length).toBe(0);
  });

  test("the delete warning names how many applications are on file", async () => {
    renderDashboard();
    await openOlderQuarter();
    // Card 1 is W26 TA, id 1, with 15 applications; card 2 is W26 ULA, id 2, with 1.
    await waitFor(() =>
      expect(
        screen.getByTestId("RecruitmentsDashboard-card-1-applications"),
      ).toHaveTextContent("15 applications"),
    );
    await userEvent.click(
      screen.getByTestId("RecruitmentsDashboard-card-1-delete-button"),
    );
    expect(
      await screen.findByTestId("RecruitmentDeleteModal-body"),
    ).toHaveTextContent("including the 15 applications on file");
    await userEvent.click(screen.getByTestId("RecruitmentDeleteModal-cancel"));
    await waitFor(() =>
      expect(screen.queryByTestId("RecruitmentDeleteModal-body")).toBeNull(),
    );

    await userEvent.click(
      screen.getByTestId("RecruitmentsDashboard-card-2-delete-button"),
    );
    expect(
      await screen.findByTestId("RecruitmentDeleteModal-body"),
    ).toHaveTextContent("including the 1 application on file");
  });

  test("confirming the modal deletes that recruitment", async () => {
    renderDashboard();
    await openOlderQuarter();
    await screen.findByTestId("RecruitmentsDashboard-card-1-delete-button");

    await userEvent.click(
      screen.getByTestId("RecruitmentsDashboard-card-1-delete-button"),
    );
    await userEvent.click(
      await screen.findByTestId("RecruitmentDeleteModal-confirm"),
    );

    await waitFor(() => expect(axiosMock.history.delete.length).toBe(1));
    // The cards are sorted newest quarter first, TA before ULA: card 1 is W26 TA, id 1.
    expect(axiosMock.history.delete[0].params).toEqual({ id: 1 });
  });

  test("deleting a recruitment refreshes the admin and the home page queries", async () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    renderDashboard(queryClient);
    await openOlderQuarter();
    await screen.findByTestId("RecruitmentsDashboard-card-1-delete-button");

    await userEvent.click(
      screen.getByTestId("RecruitmentsDashboard-card-1-delete-button"),
    );
    await userEvent.click(
      await screen.findByTestId("RecruitmentDeleteModal-confirm"),
    );

    await waitFor(() => expect(axiosMock.history.delete.length).toBe(1));
    // Prefix matching means the instructor key also covers its per-user variant.
    for (const key of [
      "/api/admin/recruitments/all",
      "/api/admin/recruitments/applicationCounts",
      ...HOME_PAGE_KEYS,
    ]) {
      await waitFor(() =>
        expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] }),
      );
    }
  });

  test("cancelling the modal deletes nothing", async () => {
    renderDashboard();
    await screen.findByTestId("RecruitmentsDashboard-card-0-delete-button");

    await userEvent.click(
      screen.getByTestId("RecruitmentsDashboard-card-0-delete-button"),
    );
    await userEvent.click(
      await screen.findByTestId("RecruitmentDeleteModal-cancel"),
    );

    await waitFor(() =>
      expect(screen.queryByTestId("RecruitmentDeleteModal-confirm")).toBeNull(),
    );
    expect(axiosMock.history.delete.length).toBe(0);
  });

  // ---- Issue #256: the quarters the Create New Recruitment form offers ----

  const openCreateForm = async (today) => {
    renderDashboard(new QueryClient(), today);
    await userEvent.click(
      await screen.findByTestId("RecruitmentsDashboard-create-button"),
    );
    return await screen.findByTestId("RecruitmentForm.Quarter");
  };
  const optionValues = (select) =>
    within(select)
      .getAllByRole("option")
      .map((o) => o.value);

  test("in Fall the quarter selector runs from four quarters back to the next one, and defaults to the next one", async () => {
    // 2026-11-01 is in Fall 2026: F25 to W27, and the next quarter, W27, is the default.
    const select = await openCreateForm(new Date(2026, 10, 1));
    expect(optionValues(select)).toEqual([
      "20254",
      "20261",
      "20262",
      "20263",
      "20264",
      "20271",
    ]);
    expect(select).toHaveValue("20271");
    expect(
      within(select)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["F25", "W26", "S26", "M26", "F26", "W27"]);
  });

  test("in Winter the default is Spring, the quarter after", async () => {
    const select = await openCreateForm(new Date(2026, 0, 5));
    expect(optionValues(select)).toEqual([
      "20251",
      "20252",
      "20253",
      "20254",
      "20261",
      "20262",
    ]);
    expect(select).toHaveValue("20262");
  });

  test("in Spring the selector reaches two quarters ahead and the default skips Summer to Fall", async () => {
    const select = await openCreateForm(new Date(2026, 4, 1));
    expect(optionValues(select)).toEqual([
      "20252",
      "20253",
      "20254",
      "20261",
      "20262",
      "20263",
      "20264",
    ]);
    expect(select).toHaveValue("20264");
  });

  test("in Summer the default is Fall", async () => {
    const select = await openCreateForm(new Date(2026, 6, 15));
    expect(select).toHaveValue("20264");
  });

  test("submitting without touching the quarter creates the recruitment for the default quarter", async () => {
    await openCreateForm(new Date(2026, 10, 1));
    await userEvent.type(
      screen.getByTestId("RecruitmentForm-tentativeOpeningDate"),
      "2026-11-05",
    );
    await userEvent.type(
      screen.getByTestId("RecruitmentForm-primaryConsiderationDate"),
      "2026-11-20",
    );
    await userEvent.click(screen.getByTestId("RecruitmentForm-submit"));

    await waitFor(() =>
      expect(
        axiosMock.history.post.filter(
          (r) => r.url === "/api/admin/recruitments/post",
        ),
      ).toHaveLength(1),
    );
    expect(
      axiosMock.history.post.find(
        (r) => r.url === "/api/admin/recruitments/post",
      ).params.quarter,
    ).toBe("20271");
  });

  // ---- Issue #218: Auto Create Recruitments, developer mode only ----

  test("there is no Auto Create button while developer mode is off, or when it is unavailable", async () => {
    axiosMock
      .onGet("/api/developerMode")
      .reply(200, { available: true, on: false });
    renderDashboard();
    await screen.findByTestId("RecruitmentsDashboard-create-button");
    await waitFor(() =>
      expect(
        axiosMock.history.get.filter((r) => r.url === "/api/developerMode"),
      ).toHaveLength(1),
    );
    expect(
      screen.queryByTestId("RecruitmentsDashboard-auto-create-button"),
    ).not.toBeInTheDocument();
  });

  test("there is no Auto Create button when the status cannot be read", async () => {
    axiosMock.onGet("/api/developerMode").reply(500);
    renderDashboard();
    await screen.findByTestId("RecruitmentsDashboard-create-button");
    await waitFor(() =>
      expect(
        axiosMock.history.get.filter((r) => r.url === "/api/developerMode")
          .length,
      ).toBeGreaterThan(0),
    );
    expect(
      screen.queryByTestId("RecruitmentsDashboard-auto-create-button"),
    ).not.toBeInTheDocument();
  });

  test("with developer mode on, the button opens the plan and Cancel closes it", async () => {
    axiosMock
      .onGet("/api/developerMode")
      .reply(200, { available: true, on: true });
    renderDashboard();

    const button = await screen.findByTestId(
      "RecruitmentsDashboard-auto-create-button",
    );
    expect(button).toHaveTextContent("Auto Create Recruitments");
    // Issue #252: in the footer's developer slot, red, and just left of the badge: not among the
    // page's own buttons.
    expect(button).toHaveClass("btn-danger", "btn-sm");
    expect(
      screen.getByTestId("Footer-developer-mode-controls"),
    ).toContainElement(button);
    expect(screen.getByTestId("Footer-developer-mode-controls")).toBe(
      screen.getByTestId("Footer-developer-mode-badge").previousElementSibling,
    );
    expect(
      screen.getByTestId("RecruitmentsDashboard-dashboard"),
    ).not.toContainElement(button);
    expect(
      screen.queryByTestId("RecruitmentsDashboard-auto-create-modal"),
    ).not.toBeInTheDocument();

    await userEvent.click(button);
    expect(
      await screen.findByTestId("RecruitmentsDashboard-auto-create-modal"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("RecruitmentsDashboard-auto-create-quarter"),
    ).toBeInTheDocument();

    await userEvent.click(
      screen.getByTestId("RecruitmentsDashboard-auto-create-cancel"),
    );
    await waitFor(() =>
      expect(
        screen.queryByTestId("RecruitmentsDashboard-auto-create-modal"),
      ).not.toBeInTheDocument(),
    );
    expect(
      axiosMock.history.post.filter(
        (r) => r.url === "/api/admin/recruitments/post",
      ),
    ).toHaveLength(0);
  });

  test("the plan reads the recruitments on the page", async () => {
    axiosMock
      .onGet("/api/developerMode")
      .reply(200, { available: true, on: true });
    // Monday 2026-01-05, in Winter: the next quarter is Spring (S26). The fixtures hold a TA
    // recruitment for S26, and both a TA and a ULA recruitment for W26.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 5, 9, 0, 0));
    try {
      renderDashboard();
      await userEvent.click(
        await screen.findByTestId("RecruitmentsDashboard-auto-create-button"),
      );
      expect(
        await screen.findByTestId("RecruitmentsDashboard-auto-create-quarter"),
      ).toHaveValue("20262");
      await waitFor(() =>
        expect(
          screen.getByTestId("RecruitmentsDashboard-auto-create-ta"),
        ).toHaveTextContent(
          "A TA recruitment for S26 already exists; it will not be created.",
        ),
      );
      expect(
        screen.getByTestId("RecruitmentsDashboard-auto-create-ula"),
      ).toHaveTextContent("A ULA recruitment for S26 will be created.");
      expect(
        screen.getByTestId("RecruitmentsDashboard-auto-create-dates"),
      ).toHaveTextContent(
        "Tentative opening date: 2026-01-12. Primary consideration date: 2026-01-19.",
      );

      await userEvent.selectOptions(
        screen.getByTestId("RecruitmentsDashboard-auto-create-quarter"),
        "20261",
      );
      expect(
        screen.getByTestId("RecruitmentsDashboard-auto-create-nothing"),
      ).toHaveTextContent(
        "A TA and a ULA recruitment for W26 already exist, so there is nothing to create.",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  test("Create Recruitments from the dashboard posts the missing one and refreshes the list", async () => {
    axiosMock
      .onGet("/api/developerMode")
      .reply(200, { available: true, on: true });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 5, 9, 0, 0));
    try {
      renderDashboard();
      await userEvent.click(
        await screen.findByTestId("RecruitmentsDashboard-auto-create-button"),
      );
      await screen.findByTestId("RecruitmentsDashboard-auto-create-ula");
      const listReads = () =>
        axiosMock.history.get.filter(
          (r) => r.url === "/api/admin/recruitments/all",
        ).length;
      const before = listReads();

      await userEvent.click(
        screen.getByTestId("RecruitmentsDashboard-auto-create-create"),
      );

      await waitFor(() =>
        expect(
          screen.queryByTestId("RecruitmentsDashboard-auto-create-modal"),
        ).not.toBeInTheDocument(),
      );
      const posts = axiosMock.history.post.filter(
        (r) => r.url === "/api/admin/recruitments/post",
      );
      expect(posts).toHaveLength(1);
      expect(posts[0].params).toEqual({
        quarter: "20262",
        type: "ULA",
        tentativeOpeningDate: "2026-01-12",
        primaryConsiderationDate: "2026-01-19",
      });
      await waitFor(() => expect(listReads()).toBeGreaterThan(before));
    } finally {
      vi.useRealTimers();
    }
  });
});
