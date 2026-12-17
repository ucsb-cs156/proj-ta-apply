import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import { vi } from "vitest";

import RecruitmentCards from "main/components/Recruitments/RecruitmentCards";
import { DELETE_TOOLTIP } from "main/components/Recruitments/RecruitmentCardLayout";
import { applicationsText } from "main/utils/adminApplications";
import { sortRecruitments } from "main/utils/recruitmentSort";
import recruitmentsFixtures from "fixtures/recruitmentsFixtures";
import { resultsPreviewFixtures } from "fixtures/applicantResultFixtures";
import { STALE_CONFIRMATION_MESSAGE } from "main/utils/recruitmentActions";

const mockToast = vi.fn();
vi.mock("react-toastify", async (importOriginal) => ({
  ...(await importOriginal()),
  toast: (x) => mockToast(x),
}));

const axiosMock = new AxiosMockAdapter(axios);

// Fixture order: S26 TA CLOSED (id 3), W26 ULA OPEN (id 2), W26 TA CLOSED (id 1).
const three = recruitmentsFixtures.threeRecruitments;

// The recruitments on screen, so the mocked steps endpoint can answer for any of them.
let rendered = three;

/** Every step that has a control, so a test can click any of them (issue #233). */
const stepsFor = (recruitment) => ({
  recruitmentId: recruitment.id,
  type: recruitment.type,
  steps: [
    {
      number: 1,
      done: true,
      label: `Created #${recruitment.id}`,
      detail: "4 courses",
      links: [
        {
          text: "(see courses)",
          href: `/admin/recruitments/${recruitment.id}/courses`,
        },
      ],
    },
    {
      number: 2,
      done: false,
      label: "Tentative: 2026-01-05",
      action: "openApplications",
      detail: "12 applications",
      links: [
        {
          text: "(see applications)",
          href: `/admin/recruitments/${recruitment.id}/applications`,
        },
      ],
    },
    {
      number: 3,
      done: false,
      label: "Hiring Target: 1",
      titleLinks: [
        { text: "Budget", href: "/admin/budget/W26" },
        {
          text: "Allocations",
          href: "/admin/allocations/W26",
        },
      ],
    },
    {
      number: 4,
      done: false,
      label: "Prim. Consid: 2026-01-20",
      action: "closeApplications",
      detail: "12 applications",
      links: [
        {
          text: "(see applications)",
          href: `/admin/recruitments/${recruitment.id}/applications`,
        },
      ],
    },
    {
      number: 5,
      done: false,
      label: "Not released yet",
      action: "allocationVisibility",
      links: [
        {
          text: "(see allocations)",
          href: "/admin/allocations/W26",
        },
      ],
    },
    {
      number: 6,
      done: false,
      label: "Not opened yet",
      action: "openReviews",
      links: [
        {
          text: "(see rankings)",
          href: `/admin/recruitments/${recruitment.id}/courses`,
        },
      ],
    },
    {
      number: 7,
      done: false,
      label: "Not closed yet",
      action: "closeReviews",
      links: [
        {
          text: "(see rankings)",
          href: `/admin/recruitments/${recruitment.id}/courses`,
        },
      ],
    },
    {
      number: 8,
      done: false,
      label: "Still to assign: 1",
      href: `/admin/recruitments/${recruitment.id}/assignments`,
      links: [
        {
          text: "Make Assignments",
          href: `/admin/recruitments/${recruitment.id}/assignments`,
        },
      ],
    },
    {
      number: 9,
      done: false,
      label: "Not released yet",
      action: "publishAssignments",
      links: [
        {
          text: "View Assignments",
          href: `/recruitments/${recruitment.id}/assignments`,
        },
      ],
    },
    {
      number: 10,
      done: false,
      label: "Not released yet",
      action: "releaseResults",
    },
  ],
});

const stepsUrl = /\/api\/admin\/recruitments\/(\d+)\/steps$/;
const stepsGets = (id) =>
  axiosMock.history.get.filter(
    (r) => r.url === `/api/admin/recruitments/${id}/steps`,
  );

/** The pathname the router is at, for the navigation tests. */
function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}

/**
 * Issue #379: every quarter but the newest starts closed, with its recruitment cards not rendered.
 * Opens each closed quarter card so every recruitment's card is on screen.
 */
function openClosedQuarters(prefix = "Cards") {
  screen
    .queryAllByTestId(new RegExp(`^${prefix}-quarter-[WSMF]\\d\\d-toggle$`))
    .filter((toggle) => toggle.getAttribute("aria-expanded") === "false")
    .forEach((toggle) => fireEvent.click(toggle));
}

function renderCards(
  recruitments = three,
  onDeleteRequested = vi.fn(),
  applicationCounts = undefined,
  openAll = true,
) {
  rendered = Array.isArray(recruitments) ? recruitments : [];
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <RecruitmentCards
          recruitments={recruitments}
          applicationCounts={applicationCounts}
          onDeleteRequested={onDeleteRequested}
          testIdPrefix="Cards"
        />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  if (openAll) openClosedQuarters();
  return onDeleteRequested;
}

/**
 * The clickable title of one step of one card's diagram, once the steps have loaded, expanding
 * the card's panel first if it starts collapsed.
 */
async function stepButton(index, number) {
  const toggle = await screen.findByTestId(`Cards-card-${index}-steps-toggle`);
  if (toggle.getAttribute("aria-expanded") === "false") {
    await userEvent.click(toggle);
  }
  return screen.findByTestId(
    `Cards-card-${index}-steps-steps-step-${number}-action`,
  );
}

/** The quarter (from the quarter card around it) and type of each recruitment card, top to bottom. */
const order = () =>
  screen
    .getAllByTestId(/^Cards-quarter-[WSMF]\d\d-card$/)
    .flatMap((quarterCard) => {
      const quarter = within(quarterCard).getByTestId(
        /^Cards-quarter-[WSMF]\d\d-title$/,
      ).textContent;
      return within(quarterCard)
        .queryAllByTestId(/^Cards-card-\d+-type$/)
        .map((type) => `${quarter} ${type.textContent}`);
    });

describe("RecruitmentCards tests", () => {
  beforeEach(() => {
    localStorage.clear();
    mockToast.mockClear();
    axiosMock.reset();
    axiosMock.resetHistory();
    axiosMock.onGet(stepsUrl).reply((config) => {
      const id = Number(config.url.match(stepsUrl)[1]);
      const recruitment = rendered.find((r) => r.id === id);
      return recruitment === undefined
        ? [404, {}]
        : [200, stepsFor(recruitment)];
    });
    axiosMock.onPut("/api/admin/recruitments/status").reply(200, {});
    axiosMock.onPut("/api/admin/recruitments/reviewStatus").reply(200, {});
    axiosMock
      .onPut("/api/admin/recruitments/facultyRankingDeadline")
      .reply(200, {});
  });

  test("shows one card per recruitment inside its quarter's card, newest quarter first, TA before ULA", () => {
    renderCards();
    expect(order()).toEqual(["S26 TA", "W26 TA", "W26 ULA"]);
    expect(screen.queryByTestId("Cards-empty")).toBeNull();
    // Issue #379: the recruitment cards are nested in the body of their quarter's card.
    expect(screen.getByTestId("Cards-quarter-W26-body")).toContainElement(
      screen.getByTestId("Cards-card-1-card"),
    );
    expect(screen.getByTestId("Cards-quarter-W26-body")).toContainElement(
      screen.getByTestId("Cards-card-2-card"),
    );
    expect(screen.getByTestId("Cards-quarter-S26-body")).toContainElement(
      screen.getByTestId("Cards-card-0-card"),
    );
    expect(screen.getByTestId("Cards-quarter-S26-body")).not.toContainElement(
      screen.getByTestId("Cards-card-1-card"),
    );
  });

  // ---- Issue #379: one card per quarter, the recruitment cards nested in it ----

  test("each quarter card is headed by the quarter alone with the Budget Planning and Allocate buttons on the row; the nested cards are headed TA and ULA without the quarter", () => {
    renderCards();
    expect(screen.getByTestId("Cards-quarter-S26-title")).toHaveTextContent(
      /^S26$/,
    );
    expect(screen.getByTestId("Cards-quarter-W26-title")).toHaveTextContent(
      /^W26$/,
    );
    expect(screen.queryByText(/Budget$/)).toBeNull();
    const header = screen
      .getByTestId("Cards-quarter-W26-card")
      .querySelector(".card-header");
    expect(header).toContainElement(
      screen.getByTestId("Cards-quarter-W26-budget"),
    );
    expect(screen.getByTestId("Cards-quarter-W26-budget")).toHaveTextContent(
      "Budget Planning",
    );
    expect(header).toContainElement(
      screen.getByTestId("Cards-quarter-W26-allocate"),
    );
    expect(screen.getByTestId("Cards-quarter-W26-allocate")).toHaveTextContent(
      "Allocate TA and ULA slots to Courses",
    );
    expect(screen.getByTestId("Cards-quarter-S26-allocate")).toHaveTextContent(
      "Allocate TA slots to Courses",
    );
    // The nested cards: type in the large font, no quarter.
    for (const [index, type] of [
      [0, "TA"],
      [1, "TA"],
      [2, "ULA"],
    ]) {
      const heading = screen.getByTestId(`Cards-card-${index}-type`);
      expect(heading).toHaveTextContent(new RegExp(`^${type}$`));
      expect(heading).toHaveClass("fs-5");
      expect(screen.queryByTestId(`Cards-card-${index}-quarter`)).toBeNull();
      expect(
        screen
          .getByTestId(`Cards-card-${index}-card`)
          .querySelector(".card-header"),
      ).not.toHaveTextContent(/[WSMF]\d\d/);
    }
  });

  test("by default the newest quarter is open with both nested cards open, and the older quarters are closed", () => {
    renderCards(three, vi.fn(), undefined, false);
    const s26 = screen.getByTestId("Cards-quarter-S26-toggle");
    const w26 = screen.getByTestId("Cards-quarter-W26-toggle");
    expect(s26).toHaveAttribute("aria-expanded", "true");
    expect(w26).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("Cards-quarter-S26-caret")).toHaveTextContent(
      "▾",
    );
    expect(screen.getByTestId("Cards-quarter-W26-caret")).toHaveTextContent(
      "▸",
    );
    // The newest quarter's nested card is open: its dates and buttons show.
    expect(screen.getByTestId("Cards-card-0-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByTestId("Cards-card-0-dates")).toBeInTheDocument();
    expect(screen.getByTestId("Cards-card-0-courses-button")).toBeVisible();
    // The closed quarter's recruitment cards are not rendered at all.
    expect(screen.queryByTestId("Cards-quarter-W26-body")).toBeNull();
    expect(screen.queryByTestId("Cards-card-1-card")).toBeNull();
    expect(screen.queryByTestId("Cards-card-2-card")).toBeNull();
    expect(order()).toEqual(["S26 TA"]);
    // Its buttons are still on the row.
    expect(screen.getByTestId("Cards-quarter-W26-budget")).toBeVisible();
    expect(screen.getByTestId("Cards-quarter-W26-allocate")).toBeVisible();
    // Only the newest quarter's steps are fetched while the others are closed.
    expect(stepsGets(3)).toHaveLength(1);
    expect(stepsGets(1)).toHaveLength(0);
    expect(stepsGets(2)).toHaveLength(0);
    expect(localStorage.length).toBe(0);
  });

  test("the newest quarter is the newest whichever order the quarters are shown in", async () => {
    const make = (id, quarter, type) => ({ ...three[0], id, quarter, type });
    renderCards(
      [
        make(10, "20254", "TA"),
        make(11, "20262", "ULA"),
        make(12, "20261", "TA"),
      ],
      vi.fn(),
      undefined,
      false,
    );
    expect(screen.getByTestId("Cards-quarter-S26-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByTestId("Cards-quarter-W26-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByTestId("Cards-quarter-F25-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await userEvent.click(screen.getByTestId("Cards-order-oldest"));
    expect(screen.getByTestId("Cards-quarter-S26-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByTestId("Cards-quarter-F25-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  test("clicking a quarter's row opens it, showing its nested cards open, and clicking again closes it", async () => {
    renderCards(three, vi.fn(), undefined, false);
    const w26 = screen.getByTestId("Cards-quarter-W26-toggle");

    await userEvent.click(w26);
    expect(w26).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("Cards-quarter-W26-caret")).toHaveTextContent(
      "▾",
    );
    expect(order()).toEqual(["S26 TA", "W26 TA", "W26 ULA"]);
    // Both nested cards open, with their dates, and their steps now fetched.
    expect(screen.getByTestId("Cards-card-1-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByTestId("Cards-card-2-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByTestId("Cards-card-1-dates")).toBeInTheDocument();
    expect(screen.getByTestId("Cards-card-2-dates")).toBeInTheDocument();
    await waitFor(() => expect(stepsGets(1)).toHaveLength(1));
    await waitFor(() => expect(stepsGets(2)).toHaveLength(1));
    // The newest quarter is untouched.
    expect(screen.getByTestId("Cards-quarter-S26-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    // Clicking the title (part of the row) closes it again.
    await userEvent.click(screen.getByTestId("Cards-quarter-W26-title"));
    expect(w26).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("Cards-card-1-card")).toBeNull();
    expect(screen.queryByTestId("Cards-card-2-card")).toBeNull();
    expect(screen.getByTestId("Cards-card-0-card")).toBeInTheDocument();

    // The newest quarter closes the same way, taking its card with it.
    await userEvent.click(screen.getByTestId("Cards-quarter-S26-toggle"));
    expect(screen.queryByTestId("Cards-card-0-card")).toBeNull();
    expect(order()).toEqual([]);
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("clicking a nested card's row closes or opens only that card", async () => {
    renderCards();
    const ta = screen.getByTestId("Cards-card-1-toggle");
    const ula = screen.getByTestId("Cards-card-2-toggle");

    await userEvent.click(ta);
    expect(ta).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("Cards-card-1-caret")).toHaveTextContent("▸");
    expect(screen.queryByTestId("Cards-card-1-dates")).toBeNull();
    expect(screen.queryByTestId("Cards-card-1-courses-button")).toBeNull();
    // Its row stays: heading, badges, count and trash icon.
    expect(screen.getByTestId("Cards-card-1-type")).toHaveTextContent("TA");
    expect(screen.getByTestId("Cards-card-1-applicationStatus")).toBeVisible();
    expect(screen.getByTestId("Cards-card-1-delete-button")).toBeVisible();
    // The ULA card beside it, and the quarter card around it, are untouched.
    expect(ula).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("Cards-card-2-dates")).toBeInTheDocument();
    expect(screen.getByTestId("Cards-quarter-W26-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    await userEvent.click(screen.getByTestId("Cards-card-2-applicationStatus"));
    expect(ula).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("Cards-card-2-dates")).toBeNull();
    expect(ta).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(ta);
    expect(ta).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("Cards-card-1-dates")).toBeInTheDocument();
    expect(ula).toHaveAttribute("aria-expanded", "false");
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("clicking a button on a quarter's row navigates and does not toggle the quarter", async () => {
    renderCards(three, vi.fn(), undefined, false);
    const w26 = screen.getByTestId("Cards-quarter-W26-toggle");
    const s26 = screen.getByTestId("Cards-quarter-S26-toggle");

    await userEvent.click(screen.getByTestId("Cards-quarter-W26-budget"));
    expect(screen.getByTestId("where")).toHaveTextContent("/admin/budget/W26");
    expect(w26).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("Cards-card-1-card")).toBeNull();

    await userEvent.click(screen.getByTestId("Cards-quarter-S26-allocate"));
    expect(screen.getByTestId("where")).toHaveTextContent(
      "/admin/allocations/S26",
    );
    expect(s26).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("Cards-card-0-card")).toBeInTheDocument();

    // Nor does the trash icon on a nested card's row toggle that card.
    await userEvent.click(screen.getByTestId("Cards-card-0-delete-button"));
    expect(screen.getByTestId("Cards-card-0-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(localStorage.length).toBe(0);
  });

  test("each card's open or closed state is remembered in this browser, per quarter and per recruitment card", async () => {
    renderCards(three, vi.fn(), undefined, false);
    await userEvent.click(screen.getByTestId("Cards-quarter-W26-toggle"));
    await userEvent.click(screen.getByTestId("Cards-card-2-toggle"));
    await userEvent.click(screen.getByTestId("Cards-quarter-S26-toggle"));
    expect(localStorage.getItem("adminQuarterCard.W26")).toBe("open");
    expect(localStorage.getItem("adminQuarterCard.S26")).toBe("closed");
    expect(localStorage.getItem("adminRecruitmentCard.20261.ULA")).toBe(
      "closed",
    );
    expect(localStorage.getItem("adminRecruitmentCard.20261.TA")).toBeNull();

    // Shown again: as left, whatever the defaults say.
    cleanup();
    renderCards(three, vi.fn(), undefined, false);
    expect(screen.getByTestId("Cards-quarter-W26-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByTestId("Cards-quarter-S26-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByTestId("Cards-card-1-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByTestId("Cards-card-2-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  test("a card has both statuses in its header and the dates in its body", () => {
    renderCards();
    // Card 2 is W26 ULA, OPEN (id 2).
    expect(screen.getByTestId("Cards-card-2-type")).toHaveTextContent("ULA");
    const status = screen.getByTestId("Cards-card-2-applicationStatus");
    expect(status).toHaveTextContent("OPEN");
    expect(status).toHaveClass("badge", "bg-success");
    expect(screen.getByTestId("Cards-card-0-applicationStatus")).toHaveClass(
      "bg-secondary",
    );
    expect(
      screen.getByTestId("Cards-card-0-applicationStatus"),
    ).toHaveTextContent("CLOSED");

    expect(
      screen.getByTestId("Cards-card-2-tentativeOpeningDate"),
    ).toHaveTextContent("2026-01-05");
    expect(
      screen.getByTestId("Cards-card-2-primaryConsiderationDate"),
    ).toHaveTextContent("2026-01-20");
    expect(
      screen.getByTestId("Cards-card-2-actualOpeningDate"),
    ).toHaveTextContent("2026-01-07");
    expect(
      screen.getByTestId("Cards-card-2-actualClosingDate").textContent,
    ).toBe("");
    expect(screen.getByTestId("Cards-card-2-reviewStatus")).toHaveTextContent(
      "Faculty Reviews: Open",
    );
    expect(
      screen.getByTestId("Cards-card-2-facultyReviewOpeningDate"),
    ).toHaveTextContent("2026-01-08");
    expect(
      screen.getByTestId("Cards-card-2-facultyRankingDeadline"),
    ).toHaveTextContent("2026-02-15");
    // The labels sit beside the dates.
    const body = screen.getByTestId("Cards-card-2-card").querySelector("dl");
    expect(
      Array.from(body.querySelectorAll("dt")).map((dt) => dt.textContent),
    ).toEqual([
      "Tentative Opening:",
      "Primary Consideration:",
      "Actually Opened:",
      "Actually Closed:",
      "Faculty Reviews Opened:",
      "Faculty Ranking Deadline:",
    ]);
    expect(screen.getByTestId("Cards-card-2-card")).toHaveClass("card", "mb-3");
    // Wide enough for the diagram (issue #233): the full width, not capped at 48rem.
    expect(screen.getByTestId("Cards-card-2-card")).toHaveClass("w-100");
    expect(screen.getByTestId("Cards-card-2-card").style.maxWidth).toBe("");
  });

  test("the Quarters control above the cards offers Newest first (selected at first) and Oldest first, and the Sort by bar is gone (issue #379)", () => {
    renderCards();
    expect(screen.queryByText("Sort by")).toBeNull();
    expect(screen.queryByTestId("Cards-sort-bar")).toBeNull();
    expect(screen.queryByTestId("Cards-sort-quarter")).toBeNull();
    expect(screen.queryByTestId("Cards-sort-type")).toBeNull();

    const label = screen.getByText("Quarters");
    expect(label).toHaveAttribute("id", "Cards-order-label");
    const bar = screen.getByTestId("Cards-order-bar");
    expect(bar).toHaveAttribute("aria-labelledby", "Cards-order-label");
    expect(bar).toHaveClass("btn-group", "btn-group-sm");
    expect(label.parentElement).toBe(bar.parentElement);
    // The control comes before the cards.
    expect(
      bar.compareDocumentPosition(
        screen.getByTestId("Cards-quarter-S26-card"),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const newest = screen.getByTestId("Cards-order-newest");
    const oldest = screen.getByTestId("Cards-order-oldest");
    expect(within(bar).getAllByRole("button")).toEqual([newest, oldest]);
    expect(newest).toHaveTextContent(/^Newest first$/);
    expect(newest).toHaveAttribute("aria-pressed", "true");
    expect(newest).toHaveClass("btn-primary");
    expect(newest).not.toHaveClass("btn-outline-primary");
    expect(oldest).toHaveTextContent(/^Oldest first$/);
    expect(oldest).toHaveAttribute("aria-pressed", "false");
    expect(oldest).toHaveClass("btn-outline-primary");
  });

  test("Oldest first reverses the quarters, keeping TA before ULA within a quarter; Newest first puts them back", async () => {
    renderCards();
    expect(order()).toEqual(["S26 TA", "W26 TA", "W26 ULA"]);

    await userEvent.click(screen.getByTestId("Cards-order-oldest"));
    expect(order()).toEqual(["W26 TA", "W26 ULA", "S26 TA"]);
    expect(screen.getByTestId("Cards-order-oldest")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByTestId("Cards-order-oldest")).toHaveClass("btn-primary");
    expect(screen.getByTestId("Cards-order-newest")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByTestId("Cards-order-newest")).toHaveClass(
      "btn-outline-primary",
    );
    // The quarter cards moved with their recruitments, and stayed open.
    const quarters = screen
      .getAllByTestId(/^Cards-quarter-[WSMF]\d\d-title$/)
      .map((title) => title.textContent);
    expect(quarters).toEqual(["W26", "S26"]);
    expect(screen.getByTestId("Cards-quarter-W26-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    // Clicking the selected one again changes nothing.
    await userEvent.click(screen.getByTestId("Cards-order-oldest"));
    expect(order()).toEqual(["W26 TA", "W26 ULA", "S26 TA"]);

    await userEvent.click(screen.getByTestId("Cards-order-newest"));
    expect(order()).toEqual(["S26 TA", "W26 TA", "W26 ULA"]);
    expect(screen.getByTestId("Cards-order-newest")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("sortRecruitments orders by the key, blanks first ascending, ties newest quarter then TA first", () => {
    const ids = (list) => list.map((r) => r.id);
    expect(ids(sortRecruitments(three, "quarter", true))).toEqual([3, 1, 2]);
    expect(ids(sortRecruitments(three, "quarter", false))).toEqual([1, 2, 3]);
    expect(ids(sortRecruitments(three, "applicationStatus", false))).toEqual([
      3, 1, 2,
    ]);
    expect(ids(sortRecruitments(three, "applicationStatus", true))).toEqual([
      2, 3, 1,
    ]);
    expect(ids(sortRecruitments(three, "actualOpeningDate", false))).toEqual([
      3, 1, 2,
    ]);
    expect(ids(sortRecruitments(three, "actualOpeningDate", true))).toEqual([
      2, 1, 3,
    ]);
    // The input is left alone.
    expect(ids(three)).toEqual([3, 2, 1]);
  });

  // ---- Issue #496: the show/hide eye ----

  test("the eye hides a shown recruitment: one PUT, a toast, and the lists re-read", async () => {
    axiosMock.onPut("/api/admin/recruitments/hidden").reply(200, {});
    const queryClient = new QueryClient();
    const invalidateQueriesSpy = vi.spyOn(queryClient, "invalidateQueries");
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <RecruitmentCards recruitments={three} testIdPrefix="Cards" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    openClosedQuarters();

    // Card 0 is S26 TA (id 3), shown.
    const eye = screen.getByTestId("Cards-card-0-hidden-button");
    expect(eye).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(eye);

    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    expect(axiosMock.history.put[0].url).toBe("/api/admin/recruitments/hidden");
    expect(axiosMock.history.put[0].params).toEqual({ id: 3, hidden: true });
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        "Recruitment hidden from students and instructors.",
      ),
    );
    expect(mockToast).toHaveBeenCalledTimes(1);
    // No confirmation dialog on the way.
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(invalidateQueriesSpy).toHaveBeenCalledTimes(7));
    for (const key of [
      "/api/admin/recruitments/all",
      "/api/admin/recruitments/steps",
      "/api/instructor/recruitments",
      "/api/recruitments/applicable",
      "/api/applications/mine",
      "/api/hiringStaff/recruitments",
      "/api/results/mine",
    ]) {
      expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey: [key] });
    }
  });

  test("the eye shows a hidden recruitment again, with the other toast", async () => {
    axiosMock.onPut("/api/admin/recruitments/hidden").reply(200, {});
    renderCards([recruitmentsFixtures.hiddenTa]);

    const eye = screen.getByTestId("Cards-card-0-hidden-button");
    expect(eye).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("Cards-card-0-hidden")).toHaveTextContent(
      "Hidden",
    );
    await userEvent.click(eye);

    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    expect(axiosMock.history.put[0].params).toEqual({ id: 1, hidden: false });
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        "Recruitment shown to students and instructors.",
      ),
    );
  });

  test("a failed hide toasts the error and nothing else", async () => {
    axiosMock
      .onPut("/api/admin/recruitments/hidden")
      .reply(500, { message: "no" });
    renderCards();

    await userEvent.click(screen.getByTestId("Cards-card-0-hidden-button"));

    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    await waitFor(() => expect(mockToast).toHaveBeenCalledTimes(1));
    expect(mockToast.mock.calls[0][0]).not.toMatch(
      /Recruitment (hidden|shown)/,
    );
  });

  test("Open Applications and Close Applications ask the backend to flip the status", async () => {
    const queryClient = new QueryClient();
    const invalidateQueriesSpy = vi.spyOn(queryClient, "invalidateQueries");
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <RecruitmentCards recruitments={three} testIdPrefix="Cards" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    openClosedQuarters();
    // Card 0 is S26 TA, CLOSED (id 3); card 2 is W26 ULA, OPEN (id 2).
    const openButton = await stepButton(0, 2);
    const closeButton = await stepButton(2, 4);

    // Issue #186: the button asks first; nothing is sent until Yes.
    await userEvent.click(openButton);
    const openDialog = await screen.findByRole("dialog");
    expect(screen.getByTestId("Cards-status-modal")).toContainElement(
      screen.getByTestId("Cards-status-modal-yes"),
    );
    expect(openDialog).toHaveTextContent("Open Applications: S26 TA");
    expect(
      screen.getByTestId("Cards-status-modal-explanation"),
    ).toHaveTextContent(
      "Applicants will be able to submit applications for this recruitment, and to edit them until the primary consideration date. The first opening stamps the actual opening date, which is kept even if the recruitment is closed and reopened. More about this action",
    );
    const help = screen.getByTestId("Cards-status-modal-help");
    expect(help).toHaveAttribute(
      "href",
      "/help/admins#open-close-applications",
    );
    expect(help).toHaveAttribute("target", "_blank");
    expect(help).toHaveAttribute("rel", "noreferrer");
    expect(within(openDialog).getByText("Are you sure?")).toHaveClass(
      "fw-bold",
    );
    expect(axiosMock.history.put).toHaveLength(0);
    const yes = screen.getByTestId("Cards-status-modal-yes");
    expect(yes).toHaveTextContent("Yes, Open Applications Now");
    expect(yes).toHaveClass("btn-success");
    expect(screen.getByTestId("Cards-status-modal-no")).toHaveTextContent(
      "No, don't open applications now",
    );

    await userEvent.click(yes);
    await waitFor(() => expect(axiosMock.history.put.length).toBe(1));
    expect(axiosMock.history.put[0].url).toBe("/api/admin/recruitments/status");
    expect(axiosMock.history.put[0].params).toEqual({ id: 3, status: "OPEN" });
    // The list is refreshed from the backend afterwards, and the modal closes.
    await waitFor(() => expect(invalidateQueriesSpy).toHaveBeenCalledTimes(7));
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({
      queryKey: ["/api/admin/recruitments/all"],
    });
    // Issue #233: every recruitment's steps are re-read too.
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({
      queryKey: ["/api/admin/recruitments/steps"],
    });
    // Issue #250: the instructor and student sections of the home page are re-read too.
    for (const key of [
      "/api/instructor/recruitments",
      "/api/recruitments/applicable",
      "/api/applications/mine",
      "/api/hiringStaff/recruitments",
      "/api/results/mine",
    ]) {
      expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey: [key] });
    }
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await userEvent.click(closeButton);
    const closeDialog = await screen.findByRole("dialog");
    expect(closeDialog).toHaveTextContent("Close Applications: W26 ULA");
    expect(
      screen.getByRole("dialog", { name: "Close Applications: W26 ULA" }),
    ).toBe(closeDialog);
    expect(
      screen.getByTestId("Cards-status-modal-explanation"),
    ).toHaveTextContent(
      "Applicants will no longer be able to submit or edit applications for this recruitment. The actual closing date is stamped with today's date. Every application already on file is kept, and the recruitment can be opened again later.",
    );
    const yesClose = screen.getByTestId("Cards-status-modal-yes");
    expect(yesClose).toHaveTextContent("Yes, Close Applications Now");
    expect(yesClose).toHaveClass("btn-warning");
    expect(screen.getByTestId("Cards-status-modal-no")).toHaveTextContent(
      "No, don't close applications now",
    );
    await userEvent.click(yesClose);
    await waitFor(() => expect(axiosMock.history.put.length).toBe(2));
    expect(axiosMock.history.put[1].params).toEqual({
      id: 2,
      status: "CLOSED",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  test("No, and the modal's close control, change nothing", async () => {
    renderCards();

    await userEvent.click(await stepButton(0, 2));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("Cards-status-modal-no"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(axiosMock.history.put).toHaveLength(0);

    await userEvent.click(await stepButton(2, 2));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("the status modal stays open on failure and disables Yes while pending", async () => {
    let resolveRequest;
    axiosMock.onPut("/api/admin/recruitments/status").reply(
      () =>
        new Promise((resolve) => {
          resolveRequest = () => resolve([200, {}]);
        }),
    );
    renderCards();

    await userEvent.click(await stepButton(0, 2));
    const yes = await screen.findByTestId("Cards-status-modal-yes");
    expect(yes).not.toBeDisabled();
    await userEvent.click(yes);
    await waitFor(() => expect(yes).toBeDisabled());
    resolveRequest();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    axiosMock.onPut("/api/admin/recruitments/status").reply(500, "no");
    await userEvent.click(await stepButton(0, 2));
    await userEvent.click(await screen.findByTestId("Cards-status-modal-yes"));
    await waitFor(() => expect(axiosMock.history.put).toHaveLength(2));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId("Cards-status-modal-yes")).not.toBeDisabled(),
    );
  });

  test("the Open Faculty Reviews modal explains itself, links to help, and asks Yes or No", async () => {
    renderCards();

    await userEvent.click(await stepButton(0, 6));
    expect(
      screen.getByRole("dialog", { name: "Open Faculty Reviews" }),
    ).toBeInTheDocument();
    const explanation = screen.getByTestId("Cards-faculty-review-explanation");
    expect(explanation).toHaveTextContent(
      "Faculty will be able to see the candidates for their courses and enter rankings until the deadline you give here. The first opening stamps the faculty review opening date, which is kept if reviews are reopened; the deadline can be changed later. The change is recorded in the recruitment's change history. More about this action",
    );
    const help = screen.getByTestId("Cards-faculty-review-help");
    expect(help).toHaveAttribute("href", "/help/admins#faculty-reviews");
    expect(help).toHaveAttribute("target", "_blank");
    expect(help).toHaveAttribute("rel", "noreferrer");
    // The explanation comes before the deadline box.
    expect(
      explanation.compareDocumentPosition(
        screen.getByTestId("Cards-faculty-ranking-deadline-input"),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const save = screen.getByTestId("Cards-faculty-review-save");
    expect(save).toHaveTextContent("Yes, Open Faculty Reviews Now");
    expect(save).toHaveClass("btn-success");
    expect(screen.getByTestId("Cards-faculty-review-cancel")).toHaveTextContent(
      "No, don't open faculty reviews now",
    );
    await userEvent.click(screen.getByTestId("Cards-faculty-review-cancel"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    // Changing the deadline is not a lifecycle change: no explanation, plain buttons.
    await userEvent.click(
      screen.getByTestId("Cards-card-2-edit-faculty-ranking-deadline"),
    );
    expect(
      screen.queryByTestId("Cards-faculty-review-explanation"),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("Cards-faculty-review-save")).toHaveTextContent(
      "Save Deadline",
    );
    expect(screen.getByTestId("Cards-faculty-review-save")).toHaveClass(
      "btn-primary",
    );
    expect(screen.getByTestId("Cards-faculty-review-cancel")).toHaveTextContent(
      "Cancel",
    );
  });

  test("the footer has the Courses, Draft Applications, Applications, Make Assignments, View Assignments and Change History buttons, in that order, leading to that recruitment's pages", () => {
    renderCards(three.map((r) => ({ ...r, reviewStatus: "NotStarted" })));
    // Card 2 is id 2.
    const courses = screen.getByTestId("Cards-card-2-courses-button");
    expect(courses).toHaveTextContent("Courses");
    expect(courses).toHaveAttribute("href", "/admin/recruitments/2/courses");
    expect(courses).toHaveClass("btn", "btn-primary");

    const drafts = screen.getByTestId("Cards-card-2-draft-applications-button");
    expect(drafts).toHaveTextContent("Draft Applications");
    expect(drafts).toHaveAttribute(
      "href",
      "/admin/recruitments/2/draft-applications",
    );
    expect(drafts).toHaveClass("btn", "btn-outline-info");

    const applications = screen.getByTestId("Cards-card-2-applications-button");
    expect(applications).toHaveTextContent("Applications");
    expect(applications).toHaveAttribute(
      "href",
      "/admin/recruitments/2/applications",
    );
    expect(applications).toHaveClass("btn", "btn-info");

    // Issue #317: the page where assignments are made, and the read-only one where they are seen.
    const make = screen.getByTestId("Cards-card-2-make-assignments-button");
    expect(make).toHaveTextContent("Make Assignments");
    expect(make).toHaveAttribute("href", "/admin/recruitments/2/assignments");
    expect(make).toHaveClass("btn", "btn-outline-success");
    const view = screen.getByTestId("Cards-card-2-view-assignments-button");
    expect(view).toHaveTextContent("View Assignments");
    expect(view).toHaveAttribute("href", "/recruitments/2/assignments");
    expect(view).toHaveClass("btn", "btn-success");

    // Issue #390: the recruitment's own change history, at the right edge of the row.
    const history = screen.getByTestId("Cards-card-2-change-history-button");
    expect(history).toHaveTextContent("Change History");
    expect(history).toHaveAttribute("href", "/admin/recruitments/2/history");
    expect(history).toHaveClass("btn", "btn-outline-secondary", "ms-auto");

    // Everything else the footer once held is reached through the diagram or has moved (#234).
    const footer = screen
      .getByTestId("Cards-card-2-card")
      .querySelector(".card-footer");
    expect(footer).toHaveClass("d-flex", "flex-wrap", "gap-2");
    expect(Array.from(footer.children)).toEqual([
      courses,
      drafts,
      applications,
      make,
      view,
      history,
    ]);
    expect(footer).not.toContainElement(
      screen.getByTestId("Cards-card-2-delete-button"),
    );
    [
      "status-button",
      "review-status-button",
      "test-button",
      "csv-button",
      "review-button",
      "assignments-button",
      "published-assignments-button",
    ].forEach((suffix) =>
      expect(
        screen.queryByTestId(`Cards-card-2-${suffix}`),
      ).not.toBeInTheDocument(),
    );
  });

  test("only the cards of recruitments whose faculty reviews have started have Download Rankings CSV, for that recruitment", () => {
    renderCards();

    // Card 0 is id 3 (reviews not started), card 1 is id 1 (closed), card 2 is id 2 (open).
    expect(
      screen.queryByTestId("Cards-card-0-rankings-csv-button"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("Cards-card-1-rankings-csv-button"),
    ).toHaveAttribute("href", "/api/admin/rankings/csv?recruitmentId=1");
    expect(
      screen.getByTestId("Cards-card-2-rankings-csv-button"),
    ).toHaveAttribute("href", "/api/admin/rankings/csv?recruitmentId=2");
  });

  test("opening reviews requires and submits a deadline; canceling does not save", async () => {
    renderCards();

    await userEvent.click(await stepButton(0, 6));
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Open Faculty Reviews",
    );
    const dateInput = screen.getByTestId(
      "Cards-faculty-ranking-deadline-input",
    );
    expect(dateInput).toBeRequired();

    const formClosingWithModal = dateInput.closest("form");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    if (formClosingWithModal.isConnected) {
      fireEvent.submit(formClosingWithModal);
    }
    expect(axiosMock.history.put).toHaveLength(0);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(await stepButton(0, 6));
    const reopenedDateInput = screen.getByTestId(
      "Cards-faculty-ranking-deadline-input",
    );
    // The box proposes a deadline (issue #211); clear it to submit nothing.
    await userEvent.clear(reopenedDateInput);
    fireEvent.submit(reopenedDateInput.closest("form"));
    expect(axiosMock.history.put).toHaveLength(0);
    expect(screen.getByText("Enter a valid deadline.")).toBeInTheDocument();

    await userEvent.type(reopenedDateInput, "2026-03-01");
    await userEvent.click(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
    );
    await userEvent.click(screen.getByTestId("Cards-faculty-review-cancel"));
    expect(axiosMock.history.put).toHaveLength(0);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await userEvent.click(await stepButton(0, 6));
    await userEvent.clear(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
    );
    await userEvent.type(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
      "2026-03-01",
    );
    await userEvent.click(screen.getByTestId("Cards-faculty-review-save"));
    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    expect(axiosMock.history.put[0].url).toBe(
      "/api/admin/recruitments/reviewStatus",
    );
    expect(axiosMock.history.put[0].params).toEqual({
      id: 3,
      status: "Open",
      facultyRankingDeadline: "2026-03-01",
    });
  });

  test("the deadline box is labelled, flags a missing date until it is fixed, and each mode has its own title", async () => {
    renderCards();
    expect(screen.getByTestId("Cards-cards")).toBeInTheDocument();

    await userEvent.click(await stepButton(0, 6));
    expect(
      screen
        .getByTestId("Cards-faculty-review-modal")
        .querySelector(".modal-title"),
    ).toHaveTextContent(/^Open Faculty Reviews$/);
    const input = screen.getByLabelText("Faculty ranking deadline");
    expect(input).toBe(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
    );
    expect(input).not.toHaveClass("is-invalid");
    expect(screen.getByText("Enter a deadline.")).toBeInTheDocument();

    await userEvent.clear(input);
    fireEvent.submit(input.closest("form"));
    expect(input).toHaveClass("is-invalid");
    expect(screen.getByText("Enter a valid deadline.")).toBeInTheDocument();

    // Typing a date clears the complaint.
    fireEvent.change(input, { target: { value: "2026-03-01" } });
    expect(input).not.toHaveClass("is-invalid");

    fireEvent.change(input, { target: { value: "" } });
    await userEvent.clear(input);
    fireEvent.submit(input.closest("form"));
    await waitFor(() => expect(input).toHaveClass("is-invalid"));
    await userEvent.click(screen.getByTestId("Cards-faculty-review-cancel"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(await stepButton(0, 6));
    expect(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
    ).not.toHaveClass("is-invalid");
    await userEvent.click(screen.getByTestId("Cards-faculty-review-cancel"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await userEvent.click(
      screen.getByTestId("Cards-card-2-edit-faculty-ranking-deadline"),
    );
    expect(
      screen
        .getByTestId("Cards-faculty-review-modal")
        .querySelector(".modal-title"),
    ).toHaveTextContent(/^Change Faculty Ranking Deadline$/);
  });

  test("admins can close reviews and edit the deadline beside its date", async () => {
    renderCards();

    await userEvent.click(await stepButton(2, 6));
    // Issue #211: closing asks first.
    await userEvent.click(screen.getByTestId("Cards-close-reviews-yes"));
    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    expect(axiosMock.history.put[0].url).toBe(
      "/api/admin/recruitments/reviewStatus",
    );
    expect(axiosMock.history.put[0].params).toEqual({
      id: 2,
      status: "Closed",
    });

    await userEvent.click(
      screen.getByTestId("Cards-card-2-edit-faculty-ranking-deadline"),
    );
    const dateInput = screen.getByTestId(
      "Cards-faculty-ranking-deadline-input",
    );
    expect(dateInput).toHaveValue("2026-02-15");
    await userEvent.clear(dateInput);
    await userEvent.type(dateInput, "2026-02-20");
    await userEvent.click(screen.getByTestId("Cards-faculty-review-save"));
    await waitFor(() => expect(axiosMock.history.put).toHaveLength(2));
    expect(axiosMock.history.put[1].url).toBe(
      "/api/admin/recruitments/facultyRankingDeadline",
    );
    expect(axiosMock.history.put[1].params).toEqual({
      id: 2,
      facultyRankingDeadline: "2026-02-20",
    });

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(
      screen.getByTestId("Cards-card-0-edit-faculty-ranking-deadline"),
    );
    expect(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
    ).toHaveValue("");
    await userEvent.click(screen.getByTestId("Cards-faculty-review-cancel"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  test("the review modal stays open on save failure and disables duplicate saves while pending", async () => {
    let resolveRequest;
    axiosMock.onPut("/api/admin/recruitments/reviewStatus").reply(
      () =>
        new Promise((resolve) => {
          resolveRequest = () => resolve([200, {}]);
        }),
    );
    renderCards();

    await userEvent.click(await stepButton(0, 6));
    fireEvent.change(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
      {
        target: { value: "2026-03-01" },
      },
    );
    const saveButton = screen.getByTestId("Cards-faculty-review-save");
    await userEvent.click(saveButton);
    await waitFor(() => expect(saveButton).toBeDisabled());
    resolveRequest();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    axiosMock
      .onPut("/api/admin/recruitments/reviewStatus")
      .reply(500, "unable to save");
    await userEvent.click(await stepButton(0, 6));
    fireEvent.change(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
      {
        target: { value: "2026-03-02" },
      },
    );
    await userEvent.click(screen.getByTestId("Cards-faculty-review-save"));
    await waitFor(() => expect(axiosMock.history.put).toHaveLength(2));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  /** Issue #108: the count beside the status badge, and a trash icon at the right. */
  test("the header shows how many applications are on file", () => {
    renderCards(three, vi.fn(), { 2: 15, 1: 1 });

    expect(screen.getByTestId("Cards-card-2-applications")).toHaveTextContent(
      "15 applications",
    );
    expect(screen.getByTestId("Cards-card-1-applications")).toHaveTextContent(
      "1 application",
    );
    // Not in the map: none.
    expect(screen.getByTestId("Cards-card-0-applications")).toHaveTextContent(
      "0 applications",
    );
    expect(applicationsText(0)).toBe("0 applications");
    expect(applicationsText(1)).toBe("1 application");
    expect(applicationsText(2)).toBe("2 applications");
    // The count follows the status badge in the header.
    const header = screen
      .getByTestId("Cards-card-2-card")
      .querySelector(".card-header");
    expect(header).toContainElement(
      screen.getByTestId("Cards-card-2-applications"),
    );
    expect(
      screen
        .getByTestId("Cards-card-2-applicationStatus")
        .compareDocumentPosition(
          screen.getByTestId("Cards-card-2-applications"),
        ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("without counts every card says 0 applications", () => {
    renderCards();
    expect(screen.getByTestId("Cards-card-2-applications")).toHaveTextContent(
      "0 applications",
    );
  });

  test("the trash icon sits at the right of the header, outside the toggle, with a tooltip", async () => {
    renderCards();

    const button = screen.getByTestId("Cards-card-2-delete-button");
    expect(button).toHaveClass("btn-outline-danger", "btn-sm", "me-3");
    expect(button).toHaveAttribute("aria-label", "Delete this Recruitment");
    expect(button.querySelector("svg")).not.toBeNull();
    expect(button.textContent).toBe("");
    const header = screen
      .getByTestId("Cards-card-2-card")
      .querySelector(".card-header");
    expect(header).toContainElement(button);
    expect(header.lastElementChild).toBe(button);
    expect(screen.getByTestId("Cards-card-2-toggle")).not.toContainElement(
      button,
    );
    expect(DELETE_TOOLTIP).toBe("Delete this Recruitment");

    fireEvent.mouseOver(button);
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("Delete this Recruitment");
    expect(tooltip).toHaveAttribute("id", "Cards-card-2-delete-tooltip");
  });

  /** Delete is confirmed by the page, so the card only reports the request. */
  test("Delete asks the page rather than deleting directly", async () => {
    const onDeleteRequested = renderCards();

    await userEvent.click(screen.getByTestId("Cards-card-1-delete-button"));

    expect(onDeleteRequested).toHaveBeenCalledTimes(1);
    expect(onDeleteRequested.mock.calls[0][0]).toEqual(three[2]);
    expect(axiosMock.history.delete.length).toBe(0);
  });

  test("with no recruitments it says so, and the Quarters control is still there", () => {
    renderCards([]);
    expect(screen.getByTestId("Cards-empty")).toHaveTextContent(
      "No recruitments yet.",
    );
    expect(screen.getByTestId("Cards-empty")).toHaveClass("text-muted");
    expect(screen.queryByTestId("Cards-card-0-card")).toBeNull();
    expect(screen.queryByTestId(/^Cards-quarter-/)).toBeNull();
    expect(screen.getByTestId("Cards-order-newest")).toBeInTheDocument();
  });

  test("tolerates a non-array recruitments prop", () => {
    renderCards(null);
    expect(screen.getByTestId("Cards-empty")).toBeInTheDocument();
  });

  test("the default test id prefix is RecruitmentCards and Delete has a default no-op", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <RecruitmentCards recruitments={three} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(
      screen.getByTestId("RecruitmentCards-quarter-S26-title"),
    ).toHaveTextContent("S26");
    expect(
      screen.getByTestId("RecruitmentCards-card-0-type"),
    ).toHaveTextContent("TA");
    await userEvent.click(
      screen.getByTestId("RecruitmentCards-card-0-delete-button"),
    );
    expect(axiosMock.history.delete.length).toBe(0);
  });

  // Issue #180: published assignments.
  test("an unpublished recruitment has no Assignments Published badge or button", () => {
    renderCards();

    expect(
      screen.queryByTestId("Cards-card-0-assignmentsPublished"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("Cards-card-0-published-assignments-button"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Assignments Published")).not.toBeInTheDocument();
    expect(screen.queryByText("Published Assignments")).not.toBeInTheDocument();
  });

  test("a published recruitment shows the Assignments Published badge", () => {
    renderCards([
      { ...three[2], assignmentsPublished: true },
      { ...three[1], assignmentsPublished: false },
    ]);

    const badge = screen.getByTestId("Cards-card-0-assignmentsPublished");
    expect(badge).toHaveTextContent("Assignments Published");
    expect(badge).toHaveClass("badge", "bg-info");
    expect(badge.closest(".card-header")).not.toBeNull();
    // Right after the faculty reviews badge, before the application count.
    expect(badge.previousElementSibling).toBe(
      screen.getByTestId("Cards-card-0-reviewStatus"),
    );
    expect(badge.nextElementSibling).toBe(
      screen.getByTestId("Cards-card-0-applications"),
    );

    // The Published Assignments and Assignments buttons left the footer (issue #233): step 9 of
    // the diagram links to the published page instead.
    expect(
      screen.queryByTestId("Cards-card-0-published-assignments-button"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("Cards-card-0-assignments-button"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByTestId("Cards-card-1-assignmentsPublished"),
    ).not.toBeInTheDocument();
  });

  // ---- Issue #211: closing faculty reviews asks first; the deadline defaults ahead ----

  test("Close Faculty Reviews opens a confirmation that explains, links to help and asks Yes or No", async () => {
    renderCards();
    // Card 2 is the open ULA recruitment (W26) whose deadline, 2026-02-15, has passed.
    await userEvent.click(await stepButton(2, 6));

    const modal = await screen.findByTestId("Cards-close-reviews-modal");
    expect(
      screen.getByRole("dialog", { name: "Close Faculty Reviews: W26 ULA" }),
    ).toBeInTheDocument();
    expect(
      within(modal).getByText("Close Faculty Reviews: W26 ULA"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("Cards-close-reviews-explanation"),
    ).toHaveTextContent(
      "Faculty will no longer be able to enter or change rankings; what they have ranked so far is kept, and so are the review opening date and the deadline. Reviews can be opened again later. The change is recorded in the recruitment's change history. More about this action",
    );
    const help = screen.getByTestId("Cards-close-reviews-help");
    expect(help).toHaveAttribute("href", "/help/admins#faculty-reviews");
    expect(help).toHaveAttribute("target", "_blank");
    expect(help).toHaveAttribute("rel", "noreferrer");
    expect(within(modal).getByText("Are you sure?")).toBeInTheDocument();
    expect(screen.getByTestId("Cards-close-reviews-no")).toHaveTextContent(
      "No, don't close faculty reviews now",
    );
    const yes = screen.getByTestId("Cards-close-reviews-yes");
    expect(yes).toHaveTextContent("Yes, Close Faculty Reviews Now");
    expect(yes).toHaveClass("btn-warning");
    // The deadline has passed, so there is no early-closing warning.
    expect(
      screen.queryByTestId("Cards-close-reviews-early"),
    ).not.toBeInTheDocument();
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("No, or the close control, closes the confirmation without saving", async () => {
    renderCards();
    await userEvent.click(await stepButton(2, 6));
    await screen.findByTestId("Cards-close-reviews-modal");

    await userEvent.click(screen.getByTestId("Cards-close-reviews-no"));
    await waitFor(() =>
      expect(
        screen.queryByTestId("Cards-close-reviews-modal"),
      ).not.toBeInTheDocument(),
    );
    await userEvent.click(await stepButton(2, 6));
    await screen.findByTestId("Cards-close-reviews-modal");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(
        screen.queryByTestId("Cards-close-reviews-modal"),
      ).not.toBeInTheDocument(),
    );
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("Yes closes reviews, the modal closes on success, and Yes is disabled while saving", async () => {
    let release;
    axiosMock
      .onPut("/api/admin/recruitments/reviewStatus")
      .reply(
        () => new Promise((resolve) => (release = () => resolve([200, {}]))),
      );
    renderCards();
    await userEvent.click(await stepButton(2, 6));
    await userEvent.click(await screen.findByTestId("Cards-close-reviews-yes"));

    await waitFor(() =>
      expect(screen.getByTestId("Cards-close-reviews-yes")).toBeDisabled(),
    );
    expect(axiosMock.history.put[0].params).toEqual({
      id: 2,
      status: "Closed",
    });
    release();
    await waitFor(() =>
      expect(
        screen.queryByTestId("Cards-close-reviews-modal"),
      ).not.toBeInTheDocument(),
    );
  });

  test("closing before the stated deadline shows a warning that names the deadline", async () => {
    renderCards(
      recruitmentsFixtures.threeRecruitments.map((r) =>
        r.id === 2 ? { ...r, facultyRankingDeadline: "2999-12-31" } : r,
      ),
    );
    await userEvent.click(await stepButton(2, 6));

    const warning = await screen.findByTestId("Cards-close-reviews-early");
    expect(warning).toHaveTextContent(
      "The faculty ranking deadline is 2999-12-31, which has not passed yet. Faculty who have not finished ranking will be cut off before the deadline they were given.",
    );
    expect(warning).toHaveClass("text-danger", "fw-bold");
    expect(warning).toHaveAttribute("role", "alert");
    expect(warning.querySelector("span[aria-hidden='true']")).toHaveTextContent(
      "⚠",
    );
  });

  test("no warning when the recruitment has no deadline on file", async () => {
    renderCards(
      recruitmentsFixtures.threeRecruitments.map((r) =>
        r.id === 2 ? { ...r, facultyRankingDeadline: null } : r,
      ),
    );
    await userEvent.click(await stepButton(2, 6));
    await screen.findByTestId("Cards-close-reviews-modal");
    expect(
      screen.queryByTestId("Cards-close-reviews-early"),
    ).not.toBeInTheDocument();
  });

  test("Open Faculty Reviews proposes a deadline five working days ahead", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // Monday 2026-11-02: five working days later is Monday 2026-11-09.
    vi.setSystemTime(new Date(2026, 10, 2, 9, 0, 0));
    try {
      renderCards();
      await userEvent.click(await stepButton(0, 6));
      expect(
        screen.getByTestId("Cards-faculty-ranking-deadline-input"),
      ).toHaveValue("2026-11-09");
    } finally {
      vi.useRealTimers();
    }
  });

  test("on a Friday the proposed deadline skips the weekend", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 6, 17, 0, 0));
    try {
      renderCards();
      await userEvent.click(await stepButton(0, 6));
      expect(
        screen.getByTestId("Cards-faculty-ranking-deadline-input"),
      ).toHaveValue("2026-11-13");
    } finally {
      vi.useRealTimers();
    }
  });

  // ---- Issue #233: the live Recruitment Steps diagram on each card ----

  const expandedByIndex = (count) =>
    Array.from({ length: count }, (_, i) =>
      screen
        .getByTestId(`Cards-card-${i}-steps-toggle`)
        .getAttribute("aria-expanded"),
    );

  test("each card fetches its recruitment's steps and shows where it is in one line", async () => {
    renderCards();

    // Every box but step 1 is not done in the mocked steps, so each is at step 2 (TA or ULA).
    expect(
      await screen.findByTestId("Cards-card-0-steps-summary"),
    ).toHaveTextContent("Step 2 of 10: Open TA Applications");
    expect(screen.getByTestId("Cards-card-1-steps-summary")).toHaveTextContent(
      "Step 2 of 10: Open TA Applications",
    );
    expect(screen.getByTestId("Cards-card-2-steps-summary")).toHaveTextContent(
      "Step 2 of 10: Open ULA Applications",
    );
    for (const id of [3, 1, 2]) {
      expect(stepsGets(id)).toHaveLength(1);
    }
  });

  test("the most recent TA and the most recent ULA recruitment start expanded, the rest collapsed", async () => {
    renderCards();
    await screen.findByTestId("Cards-card-2-steps-toggle");

    // S26 TA (id 3) and W26 ULA (id 2) are the latest of their types; W26 TA (id 1) is older.
    expect(expandedByIndex(3)).toEqual(["true", "false", "true"]);
    expect(
      screen.getByTestId("Cards-card-0-steps-diagram"),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("Cards-card-1-steps-diagram"),
    ).not.toBeInTheDocument();

    // The admin can open the collapsed one and close an open one; nothing is saved.
    await userEvent.click(screen.getByTestId("Cards-card-1-steps-toggle"));
    expect(
      screen.getByTestId("Cards-card-1-steps-diagram"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("Cards-card-0-steps-toggle"));
    expect(
      screen.queryByTestId("Cards-card-0-steps-diagram"),
    ).not.toBeInTheDocument();
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("of two recruitments of one type, the later quarter is expanded, and on a tie the newer id", async () => {
    const make = (id, quarter, type) => ({ ...three[0], id, quarter, type });
    renderCards([
      make(10, "20262", "TA"),
      make(11, "20262", "TA"),
      make(12, "20254", "TA"),
      make(13, "20261", "ULA"),
      make(14, "20254", "ULA"),
    ]);
    await screen.findByTestId("Cards-card-4-steps-toggle");

    // The mocked step 1 label carries its recruitment's id, so the expanded panels name themselves.
    const expandedIds = [];
    for (let i = 0; i < 5; i += 1) {
      if (
        screen
          .getByTestId(`Cards-card-${i}-steps-toggle`)
          .getAttribute("aria-expanded") === "true"
      ) {
        const label = screen.getByTestId(
          `Cards-card-${i}-steps-steps-step-1-label`,
        );
        expandedIds.push(Number(label.textContent.match(/#(\d+)/)[1]));
      }
    }
    // Ids 10 and 11 tie on quarter (11 is newer); 13 is the latest ULA quarter.
    expect(expandedIds.sort()).toEqual([11, 13]);
  });

  test("a card whose steps cannot be loaded still shows, without the diagram panel", async () => {
    axiosMock.onGet(stepsUrl).reply(500, { message: "boom" });
    renderCards();

    expect(await screen.findByTestId("Cards-card-0-type")).toHaveTextContent(
      "TA",
    );
    await waitFor(() => expect(stepsGets(3)).toHaveLength(1));
    expect(
      screen.queryByTestId("Cards-card-0-steps-summary"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("Cards-card-0-courses-button"),
    ).toBeInTheDocument();
  });

  test("the applications and review steps open the same modal either way, going by the current status", async () => {
    renderCards();

    // Card 2 (W26 ULA) is open for applications and for faculty reviews; card 0 is neither.
    await userEvent.click(await stepButton(2, 2));
    expect(
      await screen.findByTestId("Cards-status-modal-yes"),
    ).toHaveTextContent("Yes, Close Applications Now");
    await userEvent.click(screen.getByTestId("Cards-status-modal-no"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await userEvent.click(await stepButton(0, 4));
    expect(
      await screen.findByTestId("Cards-status-modal-yes"),
    ).toHaveTextContent("Yes, Open Applications Now");
    await userEvent.click(screen.getByTestId("Cards-status-modal-no"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await userEvent.click(await stepButton(2, 6));
    expect(
      await screen.findByTestId("Cards-close-reviews-yes"),
    ).toHaveTextContent("Yes, Close Faculty Reviews Now");
    await userEvent.click(screen.getByTestId("Cards-close-reviews-no"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await userEvent.click(await stepButton(0, 7));
    expect(
      await screen.findByTestId("Cards-faculty-review-save"),
    ).toHaveTextContent("Yes, Open Faculty Reviews Now");
    await userEvent.click(screen.getByTestId("Cards-faculty-review-cancel"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("step 5 opens the Allocation Visibility modal, and Save sends the choice and re-reads the steps", async () => {
    axiosMock
      .onPut("/api/admin/recruitments/allocationVisibility")
      .reply(200, {});
    renderCards();

    await userEvent.click(await stepButton(0, 5));
    expect(await screen.findByTestId("Cards-visibility")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Allocation Visibility",
    );
    await userEvent.click(screen.getByTestId("Cards-visibility-OWN_COURSES"));
    const getsBefore = stepsGets(3).length;
    await userEvent.click(screen.getByTestId("Cards-visibility-save"));

    await waitFor(() =>
      expect(
        axiosMock.history.put.filter((r) =>
          r.url.endsWith("/allocationVisibility"),
        ),
      ).toHaveLength(1),
    );
    expect(
      axiosMock.history.put.find((r) => r.url.endsWith("/allocationVisibility"))
        .params,
    ).toEqual({ id: 3, visibility: "OWN_COURSES" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(stepsGets(3).length).toBeGreaterThan(getsBefore),
    );
  });

  test("Cancel in the Allocation Visibility modal sends nothing", async () => {
    renderCards();

    await userEvent.click(await stepButton(2, 5));
    await userEvent.click(await screen.findByTestId("Cards-visibility-cancel"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("step 9 opens the Publish Assignments modal, Yes publishes, and No does nothing", async () => {
    axiosMock
      .onPut("/api/admin/recruitments/assignmentsPublished")
      .reply(200, {});
    renderCards();

    // W26 TA (id 1) has applications and ranking closed, so nothing stands in the way.
    await userEvent.click(await stepButton(1, 9));
    const modal = await screen.findByTestId("Cards-publish-modal");
    expect(modal).toHaveTextContent("Publish Assignments");
    expect(screen.queryByTestId("Cards-publish-refusal")).toBeNull();
    await userEvent.click(screen.getByTestId("Cards-publish-cancel"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(axiosMock.history.put).toHaveLength(0);

    await userEvent.click(await stepButton(1, 9));
    await userEvent.click(await screen.findByTestId("Cards-publish-confirm"));
    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    expect(axiosMock.history.put[0].url).toBe(
      "/api/admin/recruitments/assignmentsPublished",
    );
    expect(axiosMock.history.put[0].params).toEqual({ id: 1, published: true });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  test("step 9 on a card whose ranking or applications are still open shows why and disables Yes (issue #237)", async () => {
    renderCards();

    // S26 TA (id 3): faculty ranking has not even started.
    await userEvent.click(await stepButton(0, 9));
    expect(
      await screen.findByTestId("Cards-publish-refusal"),
    ).toHaveTextContent(
      "Close Faculty Ranking before releasing hiring decisions.",
    );
    expect(screen.getByTestId("Cards-publish-confirm")).toBeDisabled();
    await userEvent.click(screen.getByTestId("Cards-publish-cancel"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("a refusal from the backend stays in the modal opened from the card", async () => {
    axiosMock.onPut("/api/admin/recruitments/assignmentsPublished").reply(400, {
      message: "Assign candidates to slots before releasing hiring decisions.",
    });
    renderCards();

    await userEvent.click(await stepButton(1, 9));
    await userEvent.click(await screen.findByTestId("Cards-publish-confirm"));
    expect(
      await screen.findByTestId("Cards-publish-refusal"),
    ).toHaveTextContent(
      "Assign candidates to slots before releasing hiring decisions.",
    );
    expect(screen.getByTestId("Cards-publish-modal")).toBeInTheDocument();
  });

  // ---- Issue #485: Release Soft Offers ----

  test("Release Soft Offers on a ULA card opens its modal; Cancel closes it; releasing puts and closes", async () => {
    axiosMock.onGet("/api/softOfferNotices/current").reply(200, []);
    axiosMock
      .onPut("/api/admin/recruitments/softOffers")
      .reply(200, recruitmentsFixtures.releasedUla);
    renderCards([recruitmentsFixtures.publishedUla]);

    const button = screen.getByTestId(
      "Cards-card-0-release-soft-offers-button",
    );
    await userEvent.click(button);
    const modal = await screen.findByTestId("Cards-release-soft-offers-modal");
    expect(modal).toHaveTextContent("Release Soft Offers: F25 ULA");
    // No notice text saved: the warning shows, from the mocked endpoint.
    expect(
      await screen.findByTestId("Cards-release-soft-offers-warning-notice"),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByTestId("Cards-release-soft-offers-cancel"),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(axiosMock.history.put).toHaveLength(0);

    await userEvent.click(button);
    fireEvent.change(
      await screen.findByTestId("Cards-release-soft-offers-deadline-input"),
      { target: { value: "2999-12-01T17:00" } },
    );
    await userEvent.click(
      screen.getByTestId("Cards-release-soft-offers-confirm"),
    );
    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    expect(axiosMock.history.put[0].url).toBe(
      "/api/admin/recruitments/softOffers",
    );
    expect(axiosMock.history.put[0].params).toEqual({
      id: 5,
      deadline: "2999-12-01T17:00",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(mockToast).toHaveBeenCalledWith("Soft offers released.");
  });

  // ---- Issue #609: Release Results to Applicants ----

  test("step 10 opens the Release Results modal; Cancel closes it; releasing puts and closes", async () => {
    axiosMock
      .onGet("/api/admin/recruitments/6/results/preview")
      .reply(200, resultsPreviewFixtures.taToRelease);
    axiosMock
      .onPut("/api/admin/recruitments/resultsReleased")
      .reply(200, recruitmentsFixtures.resultsReleasedTa);
    renderCards([recruitmentsFixtures.publishedTa]);

    await userEvent.click(await stepButton(0, 10));
    const modal = await screen.findByTestId("Cards-release-results-modal");
    expect(modal).toHaveTextContent("Release Results to Applicants: F25 TA");
    expect(
      await screen.findByTestId("Cards-release-results-counts"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("Cards-release-results-cancel"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(axiosMock.history.put).toHaveLength(0);

    await userEvent.click(await stepButton(0, 10));
    await userEvent.click(
      await screen.findByTestId("Cards-release-results-confirm"),
    );
    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    expect(axiosMock.history.put[0].url).toBe(
      "/api/admin/recruitments/resultsReleased",
    );
    expect(axiosMock.history.put[0].params).toEqual({ id: 6, released: true });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(mockToast).toHaveBeenCalledWith("Results released to applicants.");
  });

  test("step 10 of a recruitment whose results are released offers Hide Recruitment Outcomes", async () => {
    axiosMock
      .onGet("/api/admin/recruitments/6/results/preview")
      .reply(200, resultsPreviewFixtures.taReleased);
    renderCards([recruitmentsFixtures.resultsReleasedTa]);

    await userEvent.click(await stepButton(0, 10));
    expect(
      await screen.findByTestId("Cards-release-results-modal"),
    ).toHaveTextContent("Hide Recruitment Outcomes: F25 TA");
    expect(
      screen.getByTestId("Cards-release-results-confirm"),
    ).toHaveTextContent("Hide Recruitment Outcomes");
  });

  test("a TA card and an unpublished ULA card have no Release Soft Offers button", () => {
    renderCards();
    expect(screen.queryByText("Release Soft Offers")).not.toBeInTheDocument();
  });

  test("the diagram's page links go to the budget, courses and assignments pages without a reload", async () => {
    renderCards();
    // Open the collapsed card 1 (W26 TA, id 1) so every kind of link is on screen.
    await stepButton(1, 2);

    await userEvent.click(
      screen.getByTestId("Cards-card-1-steps-steps-step-3-link-Budget"),
    );
    expect(screen.getByTestId("where")).toHaveTextContent("/admin/budget/W26");

    // Issue #358: Allocations opens the quarter's Combined Allocation page.
    await userEvent.click(
      screen.getByTestId("Cards-card-1-steps-steps-step-3-link-Allocations"),
    );
    expect(screen.getByTestId("where")).toHaveTextContent(
      "/admin/allocations/W26",
    );

    await userEvent.click(
      screen.getByTestId("Cards-card-1-steps-steps-step-8-link"),
    );
    expect(screen.getByTestId("where")).toHaveTextContent(
      "/admin/recruitments/1/assignments",
    );

    for (const [step, path] of [
      [1, "/admin/recruitments/1/courses"],
      [2, "/admin/recruitments/1/applications"],
      [4, "/admin/recruitments/1/applications"],
      [5, "/admin/allocations/W26"],
      [6, "/admin/recruitments/1/courses"],
      [7, "/admin/recruitments/1/courses"],
      [8, "/recruitments/1/assignments"],
      [9, "/recruitments/1/assignments"],
    ]) {
      // Back to a different page first, so each click is seen to move.
      await userEvent.click(
        screen.getByTestId("Cards-card-1-steps-steps-step-8-link"),
      );
      expect(screen.getByTestId("where")).toHaveTextContent(
        "/admin/recruitments/1/assignments",
      );
      await userEvent.click(
        screen.getByTestId(`Cards-card-1-steps-steps-step-${step}-link-0`),
      );
      expect(screen.getByTestId("where")).toHaveTextContent(path);
    }
    // Following links changes nothing on the backend.
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("a successful change re-reads the steps of the recruitments", async () => {
    renderCards();

    await userEvent.click(await stepButton(0, 2));
    await userEvent.click(await screen.findByTestId("Cards-status-modal-yes"));
    await waitFor(() => expect(stepsGets(3).length).toBeGreaterThan(1));
    // Steps of the other cards are refreshed too: one list of steps, one query key.
    await waitFor(() => expect(stepsGets(2).length).toBeGreaterThan(1));
  });

  test("the deadline Change button still opens the deadline modal from the new layout", async () => {
    renderCards();

    await userEvent.click(
      screen.getByTestId("Cards-card-2-edit-faculty-ranking-deadline"),
    );
    expect(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
    ).toHaveValue("2026-02-15");
    expect(screen.getByTestId("Cards-faculty-review-save")).toHaveTextContent(
      "Save Deadline",
    );
  });
});

/**
 * Issue #281: the list behind the cards refreshes by itself, so a confirmation can outlive the
 * state it asked about. These tests give the cards a new list while a window is open.
 */
describe("RecruitmentCards confirmations when the list refreshes", () => {
  const [s26Ta, w26Ula, w26Ta] = three;

  beforeEach(() => {
    localStorage.clear();
    mockToast.mockClear();
    axiosMock.reset();
    axiosMock.resetHistory();
    axiosMock.onGet(stepsUrl).reply((config) => {
      const id = Number(config.url.match(stepsUrl)[1]);
      const recruitment = rendered.find((r) => r.id === id);
      return recruitment === undefined
        ? [404, {}]
        : [200, stepsFor(recruitment)];
    });
    axiosMock.onPut(/.*/).reply(200, {});
  });

  function renderRefreshable() {
    rendered = three;
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const ui = (recruitments) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <RecruitmentCards recruitments={recruitments} testIdPrefix="Cards" />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const view = render(ui(three));
    openClosedQuarters();
    return {
      /** What the page would show after a background refresh. */
      refreshTo: (recruitments) => {
        rendered = recruitments;
        view.rerender(ui(recruitments));
      },
    };
  }

  test("Close Applications closes, and says why, when someone else already closed them", async () => {
    const { refreshTo } = renderRefreshable();
    // Card 2 is the open ULA recruitment (id 2).
    await userEvent.click(await stepButton(2, 4));
    expect(await screen.findByTestId("Cards-status-modal")).toBeVisible();
    expect(mockToast).not.toHaveBeenCalled();

    refreshTo([s26Ta, { ...w26Ula, applicationStatus: "CLOSED" }, w26Ta]);

    await waitFor(() =>
      expect(screen.queryByTestId("Cards-status-modal-yes")).toBeNull(),
    );
    expect(mockToast).toHaveBeenCalledTimes(1);
    expect(mockToast).toHaveBeenCalledWith(STALE_CONFIRMATION_MESSAGE);
    expect(STALE_CONFIRMATION_MESSAGE).toMatch(/nothing was changed/);
    // Nothing was sent.
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("Open Applications closes when someone else already opened them", async () => {
    const { refreshTo } = renderRefreshable();
    // Card 0 is the closed S26 TA recruitment (id 3).
    await userEvent.click(await stepButton(0, 2));
    expect(await screen.findByTestId("Cards-status-modal")).toBeVisible();

    refreshTo([{ ...s26Ta, applicationStatus: "OPEN" }, w26Ula, w26Ta]);

    await waitFor(() =>
      expect(screen.queryByTestId("Cards-status-modal-yes")).toBeNull(),
    );
    expect(mockToast).toHaveBeenCalledWith(STALE_CONFIRMATION_MESSAGE);
  });

  test("a confirmation stays open when the refresh changes nothing it is about", async () => {
    const { refreshTo } = renderRefreshable();
    await userEvent.click(await stepButton(2, 4));
    expect(await screen.findByTestId("Cards-status-modal-yes")).toBeVisible();

    // Another recruitment changes, and so does an unrelated field of this one.
    refreshTo([
      { ...s26Ta, applicationStatus: "OPEN" },
      { ...w26Ula, totalHiringTarget: 7 },
      w26Ta,
    ]);

    expect(screen.getByTestId("Cards-status-modal-yes")).toBeVisible();
    expect(mockToast).not.toHaveBeenCalled();
  });

  test("the Open/Close Applications confirmation closes when its recruitment goes away", async () => {
    const { refreshTo } = renderRefreshable();
    await userEvent.click(await stepButton(2, 4));
    expect(await screen.findByTestId("Cards-status-modal-yes")).toBeVisible();

    refreshTo([s26Ta, w26Ta]);

    await waitFor(() =>
      expect(screen.queryByTestId("Cards-status-modal-yes")).toBeNull(),
    );
    expect(mockToast).toHaveBeenCalledWith(STALE_CONFIRMATION_MESSAGE);
  });

  test("the Close Faculty Reviews confirmation closes when its recruitment goes away", async () => {
    const { refreshTo } = renderRefreshable();
    await userEvent.click(await stepButton(2, 6));
    expect(await screen.findByTestId("Cards-close-reviews-yes")).toBeVisible();

    refreshTo([s26Ta, w26Ta]);

    await waitFor(() =>
      expect(screen.queryByTestId("Cards-close-reviews-yes")).toBeNull(),
    );
    expect(mockToast).toHaveBeenCalledWith(STALE_CONFIRMATION_MESSAGE);
  });

  test("Close Faculty Reviews closes when reviews were already closed", async () => {
    const { refreshTo } = renderRefreshable();
    await userEvent.click(await stepButton(2, 6));
    expect(await screen.findByTestId("Cards-close-reviews-yes")).toBeVisible();

    refreshTo([s26Ta, { ...w26Ula, reviewStatus: "Closed" }, w26Ta]);

    await waitFor(() =>
      expect(screen.queryByTestId("Cards-close-reviews-yes")).toBeNull(),
    );
    expect(mockToast).toHaveBeenCalledWith(STALE_CONFIRMATION_MESSAGE);
    expect(axiosMock.history.put).toHaveLength(0);
  });

  test("a deadline being typed is kept when the list refreshes, until reviews were opened elsewhere", async () => {
    const { refreshTo } = renderRefreshable();
    await userEvent.click(await stepButton(0, 6));
    const input = await screen.findByTestId(
      "Cards-faculty-ranking-deadline-input",
    );
    await userEvent.clear(input);
    await userEvent.type(input, "2026-03-09");

    // A refresh that does not concern this window leaves what was typed alone.
    refreshTo([{ ...s26Ta, totalHiringTarget: 9 }, w26Ula, w26Ta]);
    expect(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
    ).toHaveValue("2026-03-09");
    expect(mockToast).not.toHaveBeenCalled();

    // Another admin opens the reviews: this window no longer applies.
    refreshTo([{ ...s26Ta, reviewStatus: "Open" }, w26Ula, w26Ta]);
    await waitFor(() =>
      expect(
        screen.queryByTestId("Cards-faculty-ranking-deadline-input"),
      ).toBeNull(),
    );
    expect(mockToast).toHaveBeenCalledWith(STALE_CONFIRMATION_MESSAGE);
  });

  test("the Change Deadline window survives a status change but not the recruitment going away", async () => {
    const { refreshTo } = renderRefreshable();
    await userEvent.click(
      await screen.findByTestId("Cards-card-2-edit-faculty-ranking-deadline"),
    );
    const input = await screen.findByTestId(
      "Cards-faculty-ranking-deadline-input",
    );
    await userEvent.clear(input);
    await userEvent.type(input, "2026-04-01");

    refreshTo([s26Ta, { ...w26Ula, reviewStatus: "Closed" }, w26Ta]);
    expect(
      screen.getByTestId("Cards-faculty-ranking-deadline-input"),
    ).toHaveValue("2026-04-01");
    expect(mockToast).not.toHaveBeenCalled();

    refreshTo([s26Ta, w26Ta]);
    await waitFor(() =>
      expect(
        screen.queryByTestId("Cards-faculty-ranking-deadline-input"),
      ).toBeNull(),
    );
    expect(mockToast).toHaveBeenCalledTimes(1);
  });
});
