import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";

import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import HomePageLoggedIn from "main/pages/Home/HomePageLoggedIn";
import { apiCurrentUserFixtures } from "fixtures/currentUserFixtures";
import { systemInfoFixtures } from "fixtures/systemInfoFixtures";
import applicationsFixtures from "fixtures/applicationsFixtures";
import draftApplicationsFixtures from "fixtures/draftApplicationsFixtures";
import recruitmentsFixtures from "fixtures/recruitmentsFixtures";
import recruitmentStepsFixtures from "fixtures/recruitmentStepsFixtures";
import instructorRecruitmentsFixtures from "fixtures/instructorRecruitmentsFixtures";
import softOfferFixtures from "fixtures/softOfferFixtures";
import applicantResultFixtures from "fixtures/applicantResultFixtures";

const mockToast = vi.fn();
vi.mock("react-toastify", async (importOriginal) => ({
  ...(await importOriginal()),
  toast: (x) => mockToast(x),
}));

const axiosMock = new AxiosMockAdapter(axios);

// S26 TA CLOSED never opened (id 3); W26 ULA OPEN (id 2); W26 TA CLOSED on 2026-02-01 (id 1).
const [upcomingTa, openUla, closedTa] = recruitmentsFixtures.threeRecruitments;

function renderHome(currentUserFixture, backend = {}) {
  const queryClient = new QueryClient();
  axiosMock.reset();
  axiosMock.resetHistory();
  axiosMock.onGet("/api/currentUser").reply(200, currentUserFixture);
  axiosMock
    .onGet("/api/systemInfo")
    .reply(200, systemInfoFixtures.showingNeither);
  axiosMock
    .onGet(/\/api\/admin\/recruitments\/\d+\/steps$/)
    .reply(200, recruitmentStepsFixtures.fresh)
    .onGet("/api/admin/recruitments/all")
    .reply(200, backend.adminRecruitments ?? []);
  axiosMock
    .onGet("/api/admin/recruitments/applicationCounts")
    .reply(200, backend.applicationCounts ?? {});
  axiosMock
    .onGet("/api/recruitments/applicable")
    .reply(200, backend.recruitments ?? []);
  axiosMock
    .onGet("/api/applications/mine")
    .reply(200, backend.applications ?? []);
  axiosMock
    .onGet("/api/draftApplications/mine")
    .reply(200, backend.drafts ?? []);
  // Issue #486: the student's soft offers.
  axiosMock.onGet("/api/softOffers/mine").reply(200, backend.softOffers ?? []);
  // Issue #609: the student's released results.
  axiosMock.onGet("/api/results/mine").reply(200, backend.results ?? []);
  axiosMock.onGet("/api/quarters/one").reply(404, {});
  axiosMock
    .onGet("/api/instructor/recruitments")
    .reply(200, backend.instructorRecruitments ?? []);
  // Issue #582: how many of the instructor's recruitments are hidden; asked when none is listed.
  axiosMock
    .onGet("/api/instructor/recruitments/hiddenCount")
    .reply(backend.hiddenCountReply ?? (() => [200, backend.hiddenCount ?? 0]));
  // Issue #505: the hiring staff's recruitments.
  axiosMock
    .onGet("/api/hiringStaff/recruitments")
    .reply(200, backend.hiringStaffRecruitments ?? []);

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HomePageLoggedIn />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The requests so far for the instructor's recruitments. */
const instructorListRequests = () =>
  axiosMock.history.get.filter((r) => r.url === "/api/instructor/recruitments");

/** The requests so far for how many of the instructor's recruitments are hidden (issue #582). */
const hiddenCountRequests = () =>
  axiosMock.history.get.filter(
    (r) => r.url === "/api/instructor/recruitments/hiddenCount",
  );

describe("HomePageLoggedIn tests", () => {
  beforeEach(() => {
    mockToast.mockClear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 2, 1, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Issue #118: no page title or greeting; the navbar already carries both. */
  test("has no TA Apply heading and no greeting", async () => {
    renderHome(apiCurrentUserFixtures.userOnly);
    await screen.findByTestId("HomePageLoggedIn-student");
    expect(screen.queryByTestId("HomePageLoggedIn-greeting")).toBeNull();
    expect(screen.queryByText("Welcome, Gaucho.")).toBeNull();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  // ---- the sections per role (issue #107) ----

  test("a plain user gets only the Student section, without its heading", async () => {
    renderHome(apiCurrentUserFixtures.userOnly);

    expect(
      await screen.findByTestId("HomePageLoggedIn-student"),
    ).toBeInTheDocument();
    // Issue #118: with nothing to tell it from, the section needs no heading.
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(screen.queryByText("Student")).toBeNull();
    expect(screen.queryByTestId("HomePageLoggedIn-admin")).toBeNull();
    expect(screen.queryByTestId("HomePageLoggedIn-instructor")).toBeNull();
    expect(
      await screen.findByTestId("HomePageLoggedIn-dashboard-none-open"),
    ).toHaveTextContent("Applications are not currently being accepted.");
    // The admin's list is not asked for.
    expect(
      axiosMock.history.get.filter(
        (r) => r.url === "/api/admin/recruitments/all",
      ),
    ).toHaveLength(0);
  });

  test("an admin gets the Admin section with the whole recruitments dashboard, then Student", async () => {
    renderHome(apiCurrentUserFixtures.adminUser, {
      adminRecruitments: recruitmentsFixtures.threeRecruitments,
      applicationCounts: { 1: 15, 2: 1, 3: 0 },
    });

    expect(
      await screen.findByTestId("HomePageLoggedIn-admin"),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Admin", "Student"]);
    expect(screen.queryByTestId("HomePageLoggedIn-instructor")).toBeNull();
    // Issue #141: exactly what the Admin > Recruitments page used to show.
    expect(
      screen.getByTestId("HomePageLoggedIn-admin-dashboard"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("HomePageLoggedIn-admin-heading"),
    ).toHaveTextContent("Recruitments");
    expect(screen.getByTestId("HomePageLoggedIn-admin-heading").tagName).toBe(
      "H3",
    );
    expect(
      screen.getByTestId("HomePageLoggedIn-admin-intro").querySelectorAll("p"),
    ).toHaveLength(3);
    expect(
      screen.getByTestId("HomePageLoggedIn-admin-create-button"),
    ).toHaveTextContent("Create New Recruitment");
    // Issue #379: one card per quarter, the newest open; its TA card is card 0.
    expect(
      await screen.findByTestId("HomePageLoggedIn-admin-quarter-S26-title"),
    ).toHaveTextContent("S26");
    expect(
      screen.getByTestId("HomePageLoggedIn-admin-card-0-type"),
    ).toHaveTextContent("TA");
    // The older quarter starts closed; opening it shows its cards, TA before ULA: card 1 is W26
    // TA, closed 2026-02-01.
    await userEvent.click(
      screen.getByTestId("HomePageLoggedIn-admin-quarter-W26-toggle"),
    );
    expect(
      screen.getByTestId("HomePageLoggedIn-admin-card-1-actualClosingDate"),
    ).toHaveTextContent("2026-02-01");
    await waitFor(() =>
      expect(
        screen.getByTestId("HomePageLoggedIn-admin-card-1-applications"),
      ).toHaveTextContent("15 applications"),
    );
    expect(
      screen.getByTestId("HomePageLoggedIn-admin-card-0-applications-button"),
    ).toHaveAttribute("href", "/admin/recruitments/3/applications");
    // Admins are students too, as far as applying goes.
    expect(screen.getByTestId("HomePageLoggedIn-student")).toBeInTheDocument();
  });

  test("an instructor gets the Instructor section, then Student", async () => {
    renderHome(apiCurrentUserFixtures.instructorUser);

    expect(
      await screen.findByTestId("HomePageLoggedIn-instructor-none"),
    ).toHaveTextContent(
      "No recruitment includes a course you are listed as teaching. Courses are matched by the catalog name an admin has assigned to you.",
    );
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "Recruitments for Courses You Teach",
      }),
    ).toBeInTheDocument();
    // Asked by the instructor's own email.
    await waitFor(() =>
      expect(
        axiosMock.history.get.filter(
          (r) => r.url === "/api/instructor/recruitments",
        ),
      ).toHaveLength(1),
    );
    expect(
      axiosMock.history.get.find(
        (r) => r.url === "/api/instructor/recruitments",
      ).params,
    ).toEqual({ email: "diba@ucsb.edu" });
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Instructor", "Student"]);
    expect(screen.queryByTestId("HomePageLoggedIn-admin")).toBeNull();
  });

  test("a user who is both admin and instructor gets all three sections in order", async () => {
    renderHome(apiCurrentUserFixtures.adminAndInstructorUser);

    await screen.findByTestId("HomePageLoggedIn-admin");
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Admin", "Instructor", "Student"]);
  });

  /**
   * Issue #127: the recruitments with the instructor's courses, as cards with nested accordions;
   * since issue #364 one card per quarter, with a TA and/or ULA card inside each course.
   */
  test("an instructor with courses gets a card per quarter", async () => {
    renderHome(apiCurrentUserFixtures.instructorUser, {
      instructorRecruitments: instructorRecruitmentsFixtures.twoRecruitments,
    });

    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-instructor-recruitments-quarter-20261-quarter",
      ),
    ).toHaveTextContent("W26");
    expect(
      screen.getByTestId(
        "HomePageLoggedIn-instructor-recruitments-quarter-20261-course-2-header",
      ).textContent,
    ).toContain("CMPSC   156");
    expect(
      screen.getByTestId(
        "HomePageLoggedIn-instructor-recruitments-quarter-20261-course-2-body",
      ),
    ).toHaveTextContent("View Candidate Rankings");
    expect(
      screen.getByTestId(
        "HomePageLoggedIn-instructor-recruitments-quarter-20261-course-2-TA-view-rankings",
      ),
    ).toHaveAttribute("href", "/recruitments/1/courses/2/ranking");
    expect(screen.queryByTestId("HomePageLoggedIn-instructor-none")).toBeNull();
    expect(
      screen.queryByTestId("HomePageLoggedIn-instructor-unavailable"),
    ).toBeNull();
    // With something to list, nobody asks how many are hidden.
    expect(hiddenCountRequests()).toHaveLength(0);
  });

  // ---- an instructor whose recruitments are all hidden (issue #582) ----

  test("an instructor whose recruitments are all hidden is not told that none includes a course of theirs", async () => {
    renderHome(apiCurrentUserFixtures.instructorUser, { hiddenCount: 2 });

    expect(
      await screen.findByTestId("HomePageLoggedIn-instructor-unavailable"),
    ).toHaveTextContent(
      /^The recruitments for the courses you teach are not currently available\.$/,
    );
    expect(screen.queryByTestId("HomePageLoggedIn-instructor-none")).toBeNull();
    expect(screen.queryByText(/No recruitment includes a course/)).toBeNull();
    // No card either: a hidden quarter is simply not there.
    expect(
      screen
        .getByTestId("HomePageLoggedIn-instructor")
        .querySelector(
          "[data-testid^='HomePageLoggedIn-instructor-recruitments']",
        ),
    ).toBeNull();
    // Asked once, by the instructor's own email.
    expect(hiddenCountRequests()).toHaveLength(1);
    expect(hiddenCountRequests()[0].params).toEqual({ email: "diba@ucsb.edu" });
  });

  test("one hidden recruitment is enough for that sentence", async () => {
    renderHome(apiCurrentUserFixtures.instructorUser, { hiddenCount: 1 });

    expect(
      await screen.findByTestId("HomePageLoggedIn-instructor-unavailable"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("HomePageLoggedIn-instructor-none")).toBeNull();
  });

  test("an instructor with nothing at all, hidden or not, asks how many are hidden and is told none includes a course", async () => {
    renderHome(apiCurrentUserFixtures.instructorUser, { hiddenCount: 0 });

    expect(
      await screen.findByTestId("HomePageLoggedIn-instructor-none"),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("HomePageLoggedIn-instructor-unavailable"),
    ).toBeNull();
    expect(hiddenCountRequests()).toHaveLength(1);
  });

  test("the Instructor section says neither sentence until it knows how many are hidden", async () => {
    let answer;
    renderHome(apiCurrentUserFixtures.instructorUser, {
      hiddenCountReply: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    });

    // The list has come back empty and the count has been asked for, but not answered.
    await waitFor(() => expect(hiddenCountRequests()).toHaveLength(1));
    expect(
      screen.getByTestId("HomePageLoggedIn-instructor"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("HomePageLoggedIn-instructor-none")).toBeNull();
    expect(
      screen.queryByTestId("HomePageLoggedIn-instructor-unavailable"),
    ).toBeNull();

    answer([200, 1]);
    expect(
      await screen.findByTestId("HomePageLoggedIn-instructor-unavailable"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("HomePageLoggedIn-instructor-none")).toBeNull();
  });

  test("the Instructor section says neither sentence while its list is still on the way", async () => {
    let answer;
    renderHome(apiCurrentUserFixtures.instructorUser);
    axiosMock.onGet("/api/instructor/recruitments").reply(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );

    await waitFor(() =>
      expect(
        axiosMock.history.get.filter(
          (r) => r.url === "/api/instructor/recruitments",
        ),
      ).toHaveLength(1),
    );
    expect(
      screen.getByTestId("HomePageLoggedIn-instructor"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("HomePageLoggedIn-instructor-none")).toBeNull();
    expect(
      screen.queryByTestId("HomePageLoggedIn-instructor-unavailable"),
    ).toBeNull();
    // An empty list that has not been read yet is no reason to ask how many are hidden.
    expect(hiddenCountRequests()).toHaveLength(0);

    answer([200, []]);
    expect(
      await screen.findByTestId("HomePageLoggedIn-instructor-none"),
    ).toBeInTheDocument();
    expect(hiddenCountRequests()).toHaveLength(1);
  });

  test("the eye re-reads the instructor's list and the hidden count at once, not at the next refresh", async () => {
    // An admin who teaches in a hidden recruitment, and has another recruitment's card to click.
    renderHome(apiCurrentUserFixtures.adminAndInstructorUser, {
      adminRecruitments: [openUla],
      hiddenCount: 1,
    });
    axiosMock.onPut("/api/admin/recruitments/hidden").reply(200, {});
    await screen.findByTestId("HomePageLoggedIn-instructor-unavailable");
    const eye = await screen.findByTestId(
      "HomePageLoggedIn-admin-card-0-hidden-button",
    );
    expect(instructorListRequests()).toHaveLength(1);
    expect(hiddenCountRequests()).toHaveLength(1);

    await userEvent.click(eye);
    // The background refresh is seconds away; these come with the eye's own refresh.
    await waitFor(() => expect(instructorListRequests()).toHaveLength(2));
    await waitFor(() => expect(hiddenCountRequests()).toHaveLength(2));
    expect(
      screen.getByTestId("HomePageLoggedIn-instructor-unavailable"),
    ).toBeInTheDocument();
  });

  test("a failed read of the instructor's list is toasted", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    renderHome(apiCurrentUserFixtures.instructorUser);
    axiosMock.onGet("/api/instructor/recruitments").reply(500, {});

    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        "Error communicating with backend via GET on /api/instructor/recruitments",
      ),
    );
    consoleError.mockRestore();
  });

  test("a failed read of the hidden count is toasted too", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    renderHome(apiCurrentUserFixtures.instructorUser, {
      hiddenCountReply: () => [500, {}],
    });

    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        "Error communicating with backend via GET on /api/instructor/recruitments/hiddenCount",
      ),
    );
    consoleError.mockRestore();
  });

  test("a page with no Instructor section never asks how many are hidden", async () => {
    renderHome(apiCurrentUserFixtures.adminUser);

    await screen.findByTestId("HomePageLoggedIn-admin");
    await screen.findByTestId("HomePageLoggedIn-dashboard-none-open");
    expect(screen.queryByTestId("HomePageLoggedIn-instructor")).toBeNull();
    expect(hiddenCountRequests()).toHaveLength(0);
  });

  // ---- the Hiring Staff section (issue #505) ----

  test("hiring staff get the Hiring Staff section with a card per released ULA recruitment, then Student", async () => {
    renderHome(apiCurrentUserFixtures.hiringStaffUser, {
      hiringStaffRecruitments: [recruitmentsFixtures.releasedUla],
    });

    const card = "HomePageLoggedIn-hiring-staff-recruitments-card-5";
    expect(await screen.findByTestId(`${card}-name`)).toHaveTextContent(
      "F25 ULA",
    );
    expect(screen.getByTestId(`${card}-release`)).toHaveTextContent(
      "Soft offers released 10/20/2025, 9:30:00 AM. Deadline: 10/25/2025, 5:00:00 PM.",
    );
    const button = screen.getByTestId(`${card}-soft-offer-results-button`);
    expect(button).toHaveTextContent("Soft Offer Results");
    expect(button).toHaveAttribute("href", "/admin/recruitments/5/softOffers");
    // The one button: none of the admin card's.
    expect(
      screen.getByTestId(`${card}-card`).querySelectorAll("a, button"),
    ).toHaveLength(1);
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "ULA Recruitments with Soft Offers Released",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Hiring Staff", "Student"]);
    expect(screen.queryByTestId("HomePageLoggedIn-admin")).toBeNull();
    expect(screen.queryByTestId("HomePageLoggedIn-instructor")).toBeNull();
    expect(
      screen.queryByTestId("HomePageLoggedIn-hiring-staff-recruitments-none"),
    ).toBeNull();
  });

  test("hiring staff with no released ULA recruitment are told so", async () => {
    renderHome(apiCurrentUserFixtures.hiringStaffUser);

    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-hiring-staff-recruitments-none",
      ),
    ).toHaveTextContent("No ULA recruitment has released soft offers yet.");
    expect(
      axiosMock.history.get.filter(
        (r) => r.url === "/api/hiringStaff/recruitments",
      ),
    ).toHaveLength(1);
  });

  /** Issue #582: an admin's list has a hidden recruitment, marked; it is in the Admin section only. */
  test("a hidden ULA recruitment is in an admin's Admin section and not in their Hiring Staff section", async () => {
    const hidden = { ...recruitmentsFixtures.releasedUla, hidden: true };
    renderHome(apiCurrentUserFixtures.adminAndHiringStaffUser, {
      adminRecruitments: [hidden],
      hiringStaffRecruitments: [hidden],
    });

    expect(
      await screen.findByTestId("HomePageLoggedIn-admin-card-0-hidden"),
    ).toBeInTheDocument();
    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-hiring-staff-recruitments-none",
      ),
    ).toHaveTextContent("No ULA recruitment has released soft offers yet.");
    expect(
      screen.queryByTestId(
        "HomePageLoggedIn-hiring-staff-recruitments-card-5-card",
      ),
    ).toBeNull();
  });

  test("the same recruitment, shown, is in both sections", async () => {
    const shown = { ...recruitmentsFixtures.releasedUla, hidden: false };
    renderHome(apiCurrentUserFixtures.adminAndHiringStaffUser, {
      adminRecruitments: [shown],
      hiringStaffRecruitments: [shown],
    });

    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-hiring-staff-recruitments-card-5-card",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("HomePageLoggedIn-admin-card-0-hidden"),
    ).toBeNull();
    expect(
      screen.queryByTestId("HomePageLoggedIn-hiring-staff-recruitments-none"),
    ).toBeNull();
  });

  test("an admin who is also hiring staff gets Admin, Hiring Staff, then Student", async () => {
    renderHome(apiCurrentUserFixtures.adminAndHiringStaffUser);

    await screen.findByTestId("HomePageLoggedIn-admin");
    await screen.findByTestId("HomePageLoggedIn-hiring-staff");
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Admin", "Hiring Staff", "Student"]);
  });

  test("a plain user's page never asks for the hiring staff's recruitments", async () => {
    renderHome(apiCurrentUserFixtures.userOnly);

    await screen.findByTestId("HomePageLoggedIn-dashboard-none-open");
    expect(screen.queryByTestId("HomePageLoggedIn-hiring-staff")).toBeNull();
    expect(
      axiosMock.history.get.filter(
        (r) => r.url === "/api/hiringStaff/recruitments",
      ),
    ).toHaveLength(0);
  });

  test("a plain user's page never asks for instructor recruitments", async () => {
    renderHome(apiCurrentUserFixtures.userOnly);

    await screen.findByTestId("HomePageLoggedIn-dashboard-none-open");
    expect(
      axiosMock.history.get.filter(
        (r) => r.url === "/api/instructor/recruitments",
      ),
    ).toHaveLength(0);
  });

  // ---- hidden recruitments in the student section (issues #503 and #582) ----

  test("a hidden upcoming recruitment fed to a student's page is not listed", async () => {
    // The backend leaves it out already; this is the client-side guard.
    renderHome(apiCurrentUserFixtures.userOnly, {
      recruitments: [{ ...upcomingTa, hidden: true }, closedTa],
    });

    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-dashboard-current-card-1-card",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("HomePageLoggedIn-dashboard-upcoming"),
    ).toBeNull();
    expect(screen.queryByText("Upcoming Recruitments")).toBeNull();
  });

  test("an admin sees a hidden recruitment in the Admin section, and not in their own Student section", async () => {
    // Issue #582: the backend gives an admin the hidden ones, marked; the section leaves them out.
    renderHome(apiCurrentUserFixtures.adminUser, {
      adminRecruitments: [
        { ...upcomingTa, hidden: true },
        { ...openUla, hidden: true },
        closedTa,
      ],
      recruitments: [
        { ...upcomingTa, hidden: true },
        { ...openUla, hidden: true },
        closedTa,
      ],
    });

    // Admin: all three cards, the two hidden ones marked.
    const admin = await screen.findByTestId("HomePageLoggedIn-admin");
    await screen.findByTestId("HomePageLoggedIn-admin-card-0-hidden");
    expect(within(admin).getAllByText("Hidden")).toHaveLength(2);

    // Student: only the one that is shown; no Upcoming Recruitments, no card for the open ULA.
    const student = screen.getByTestId("HomePageLoggedIn-student");
    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-dashboard-current-card-1-card",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("HomePageLoggedIn-dashboard-upcoming"),
    ).toBeNull();
    expect(
      screen.queryByTestId("HomePageLoggedIn-dashboard-current-card-2-card"),
    ).toBeNull();
    expect(within(student).queryByText("Hidden")).toBeNull();
    expect(within(student).queryByText("Upcoming Recruitments")).toBeNull();
  });

  // ---- the student section is fed from the backend ----

  test("the recruitments and applications feed the student section", async () => {
    renderHome(apiCurrentUserFixtures.userOnly, {
      recruitments: recruitmentsFixtures.threeRecruitments,
      applications: [applicationsFixtures.oneUlaApplication],
    });

    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-dashboard-upcoming-cell-row-0-col-quarter",
      ),
    ).toHaveTextContent("S26");
    expect(
      screen.getByTestId("HomePageLoggedIn-dashboard-current-card-2-applied"),
    ).toHaveTextContent("Application on File");
    expect(
      screen.getByTestId("HomePageLoggedIn-dashboard-current-card-1-apply"),
    ).toBeDisabled();
    expect(upcomingTa.id).toBe(3);
    expect(openUla.id).toBe(2);
    expect(closedTa.id).toBe(1);
  });

  test("the drafts feed the student section: a card offers to continue one", async () => {
    renderHome(apiCurrentUserFixtures.userOnly, {
      recruitments: recruitmentsFixtures.threeRecruitments,
      drafts: [draftApplicationsFixtures.savedUlaDraft],
    });

    const draft = await screen.findByTestId(
      "HomePageLoggedIn-dashboard-current-card-2-draft",
    );
    expect(draft).toHaveTextContent("Continue editing draft application");
    expect(draft).toHaveAttribute("href", "/apply/2");
    expect(
      screen.getByTestId(
        "HomePageLoggedIn-dashboard-current-card-2-draft-warning",
      ),
    ).toHaveTextContent("Your application is not yet complete");
    expect(
      axiosMock.history.get.filter(
        (r) => r.url === "/api/draftApplications/mine",
      ),
    ).toHaveLength(1);
  });

  test("a past application is listed under Past Recruitments", async () => {
    vi.setSystemTime(new Date(2026, 9, 1, 12, 0, 0));
    renderHome(apiCurrentUserFixtures.userOnly, {
      recruitments: recruitmentsFixtures.threeRecruitments,
      applications: [applicationsFixtures.oneTaApplication],
    });

    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-dashboard-past-cell-row-0-col-view-link",
      ),
    ).toHaveAttribute("href", "/applications/1");
  });

  test("nothing is asked of the backend while nobody is signed in", async () => {
    // A 403 from currentUser is how the hook learns nobody is signed in.
    axiosMock.reset();
    axiosMock.onGet("/api/currentUser").reply(403);
    axiosMock
      .onGet("/api/systemInfo")
      .reply(200, systemInfoFixtures.showingNeither);
    axiosMock.onGet("/api/applications/mine").reply(200, []);
    axiosMock.onGet("/api/recruitments/applicable").reply(200, []);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <HomePageLoggedIn />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await screen.findByTestId("HomePageLoggedIn-student");
    await waitFor(() =>
      expect(
        axiosMock.history.get.some((r) => r.url === "/api/currentUser"),
      ).toBe(true),
    );
    expect(
      axiosMock.history.get.filter(
        (r) =>
          r.url === "/api/applications/mine" ||
          r.url === "/api/draftApplications/mine" ||
          r.url === "/api/recruitments/applicable",
      ),
    ).toHaveLength(0);
  });

  // ---- Issue #486: soft offers ----

  test("a student's open soft offer reaches the card of its recruitment", async () => {
    renderHome(apiCurrentUserFixtures.userOnly, {
      recruitments: [openUla],
      applications: [applicationsFixtures.oneUlaApplication],
      softOffers: [softOfferFixtures.pending],
    });

    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-dashboard-current-card-2-soft-offer",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(
        "HomePageLoggedIn-dashboard-current-card-2-soft-offer-course-number",
      ),
    ).toHaveTextContent("CMPSC 156");
    await waitFor(() =>
      expect(
        axiosMock.history.get.filter((r) => r.url === "/api/softOffers/mine"),
      ).toHaveLength(1),
    );
  });

  test("with no soft offers the card has no Soft Offer section", async () => {
    renderHome(apiCurrentUserFixtures.userOnly, {
      recruitments: [openUla],
      applications: [applicationsFixtures.oneUlaApplication],
    });

    await screen.findByTestId("HomePageLoggedIn-dashboard-current-card-2-card");
    expect(
      screen.queryByTestId(
        "HomePageLoggedIn-dashboard-current-card-2-soft-offer",
      ),
    ).toBeNull();
  });

  // ---- Issue #609: released results ----

  test("a student's released outcome reaches the card of its recruitment", async () => {
    renderHome(apiCurrentUserFixtures.userOnly, {
      recruitments: [openUla],
      applications: [applicationsFixtures.oneUlaApplication],
      results: [applicantResultFixtures.noOfferUla],
    });

    expect(
      await screen.findByTestId(
        "HomePageLoggedIn-dashboard-current-card-2-result-no-offer",
      ),
    ).toHaveTextContent("No offer");
    await waitFor(() =>
      expect(
        axiosMock.history.get.filter((r) => r.url === "/api/results/mine"),
      ).toHaveLength(1),
    );
  });

  test("with no released results the card has no Outcome section", async () => {
    renderHome(apiCurrentUserFixtures.userOnly, {
      recruitments: [openUla],
      applications: [applicationsFixtures.oneUlaApplication],
    });

    await screen.findByTestId("HomePageLoggedIn-dashboard-current-card-2-card");
    expect(
      screen.queryByTestId("HomePageLoggedIn-dashboard-current-card-2-result"),
    ).toBeNull();
  });
});
