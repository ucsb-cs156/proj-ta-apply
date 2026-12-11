import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";

import TaAppSettingsPage from "main/pages/Admin/TaAppSettingsPage";
import appSettingsFixtures from "fixtures/appSettingsFixtures";
import { apiCurrentUserFixtures } from "fixtures/currentUserFixtures";
import { systemInfoFixtures } from "fixtures/systemInfoFixtures";
import recruitmentsFixtures from "fixtures/recruitmentsFixtures";

const axiosMock = new AxiosMockAdapter(axios);

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TaAppSettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("TaAppSettingsPage tests", () => {
  beforeEach(() => {
    axiosMock.reset();
    axiosMock.resetHistory();
    axiosMock
      .onGet("/api/currentUser")
      .reply(200, apiCurrentUserFixtures.adminUser);
    axiosMock
      .onGet("/api/systemInfo")
      .reply(200, systemInfoFixtures.showingNeither);
    axiosMock
      .onGet("/api/admin/settings/ta-majors/all")
      .reply(200, appSettingsFixtures.threeMajors);
    axiosMock
      .onGet("/api/admin/settings/ta-topics/all")
      .reply(200, appSettingsFixtures.twoTopics);
    axiosMock.onGet("/api/admin/notices/all").reply(200, []);
    axiosMock.onGet("/api/admin/instructorReleaseNotices/all").reply(200, []);
    axiosMock.onGet("/api/admin/quarters/all").reply(200, []);
    axiosMock.onGet("/api/admin/recruitments/all").reply(200, []);
    axiosMock
      .onGet("/api/admin/recruitments/all")
      .reply(200, recruitmentsFixtures.threeRecruitments);
  });

  test("has a Notices, Terms and Conditions card for the TA form", async () => {
    renderPage();

    expect(screen.getByTestId("TaAppSettingsPage-notices")).toHaveClass("card");
    expect(
      screen.getByRole("heading", { name: "Notices, Terms and Conditions" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        axiosMock.history.get.filter(
          (r) => r.url === "/api/admin/notices/all",
        )[0].params,
      ).toEqual({ type: "TA" }),
    );
  });

  /** Issue #528: the Markdown editor has a name for a screen reader to announce. */
  test("the Markdown editor is named after its card", async () => {
    renderPage();

    expect(screen.getByTestId("TaAppSettingsPage-notices")).toContainElement(
      await screen.findByRole("textbox", {
        name: "Notices, Terms and Conditions",
      }),
    );
    expect(
      screen.getByTestId("TaAppSettingsPage-instructorReleaseNotices"),
    ).toContainElement(
      await screen.findByRole("textbox", {
        name: "Notices for releasing TA Assignments to Instructors",
      }),
    );
  });

  /** Issue #579: the instructor release notices card, for the TA type, below the notices card. */
  test("has a Notices for releasing TA Assignments to Instructors card after the notices card", async () => {
    renderPage();

    const card = screen.getByTestId(
      "TaAppSettingsPage-instructorReleaseNotices",
    );
    expect(card).toHaveClass("card");
    expect(
      screen.getByRole("heading", {
        name: "Notices for releasing TA Assignments to Instructors",
      }),
    ).toBeInTheDocument();
    expect(
      screen
        .getByTestId("TaAppSettingsPage-notices")
        .compareDocumentPosition(card),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await waitFor(() =>
      expect(
        axiosMock.history.get.filter(
          (r) => r.url === "/api/admin/instructorReleaseNotices/all",
        )[0].params,
      ).toEqual({ type: "TA" }),
    );
  });

  test("is headed TA App Settings and holds a card per list", async () => {
    renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "TA App Settings" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Majors List for TAs")).toBeInTheDocument();
    expect(screen.getByText("Topics List for TAs")).toBeInTheDocument();
    // Both are React Bootstrap cards.
    expect(screen.getByTestId("TaAppSettingsPage-majors")).toHaveClass("card");
    expect(screen.getByTestId("TaAppSettingsPage-topics")).toHaveClass("card");
  });

  /** Each card is wired to the TA list, not the other type's. */
  test("the cards load the TA lists", async () => {
    renderPage();

    expect(
      await screen.findByTestId(
        "TaAppSettingsPage-majors-table-cell-row-0-col-name",
      ),
    ).toHaveTextContent("Computer Engineering");
    expect(
      await screen.findByTestId(
        "TaAppSettingsPage-topics-table-cell-row-1-col-name",
      ),
    ).toHaveTextContent("Web Development");

    await waitFor(() =>
      expect(
        axiosMock.history.get
          .map((r) => r.url)
          .filter((u) => u.includes("settings")),
      ).toEqual(
        expect.arrayContaining([
          "/api/admin/settings/ta-majors/all",
          "/api/admin/settings/ta-topics/all",
        ]),
      ),
    );
  });

  /** Issue #65: the legacy export is imported from here, into one TA recruitment. */
  test("has an Import Legacy TA Applications card offering the TA quarters", async () => {
    renderPage();

    expect(screen.getByTestId("TaAppSettingsPage-legacy")).toHaveClass("card");
    expect(
      screen.getByRole("heading", { name: "Import Legacy TA Applications" }),
    ).toBeInTheDocument();
    const select = await screen.findByTestId(
      "TaAppSettingsPage-legacy-quarter",
    );
    await waitFor(() => expect(select.options.length).toBe(3));
    expect(select.options[1].textContent).toBe("S26");
  });
});
