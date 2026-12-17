import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import { vi } from "vitest";

import ReleaseResultsModal from "main/components/Recruitments/ReleaseResultsModal";
import recruitmentsFixtures from "fixtures/recruitmentsFixtures";
import { resultsPreviewFixtures } from "fixtures/applicantResultFixtures";
import { STEPS_QUERY_KEY } from "main/utils/recruitmentSteps";

const mockToast = vi.fn();
vi.mock("react-toastify", async (importOriginal) => ({
  ...(await importOriginal()),
  toast: (x) => mockToast(x),
}));

const axiosMock = new AxiosMockAdapter(axios);
const URL = "/api/admin/recruitments/resultsReleased";
const previewUrl = (id) => `/api/admin/recruitments/${id}/results/preview`;
const ta = recruitmentsFixtures.publishedTa;

function renderModal(props = {}) {
  const onHide = vi.fn();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const invalidateQueriesSpy = vi.spyOn(queryClient, "invalidateQueries");
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ReleaseResultsModal
          recruitment={ta}
          show
          onHide={onHide}
          testIdPrefix="R"
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { onHide, invalidateQueriesSpy, queryClient };
}

describe("ReleaseResultsModal tests (issue #609)", () => {
  beforeEach(() => {
    mockToast.mockClear();
    axiosMock.reset();
    axiosMock.resetHistory();
    axiosMock
      .onGet(previewUrl(6))
      .reply(200, resultsPreviewFixtures.taToRelease);
  });

  test("releasing: explains, counts, shows each kind of applicant's card before and after, and the notice it takes down", async () => {
    renderModal();

    expect(screen.getByTestId("R-modal")).toBeInTheDocument();
    expect(
      screen.getByRole("dialog", {
        name: "Release Results to Applicants: F25 TA",
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("R-explanation")).toHaveTextContent(
      "Releasing the results tells every applicant to this TA recruitment the outcome of the recruitment for them: either the position they have been offered, or that they were not offered a position. It applies to every applicant at once, and can be undone with Hide Recruitment Outcomes. More about this action",
    );
    const help = screen.getByTestId("R-help");
    expect(help).toHaveAttribute("href", "/help/admins#release-results");
    expect(help).toHaveAttribute("target", "_blank");
    expect(help).toHaveAttribute("rel", "noreferrer");
    expect(screen.getByTestId("R-after-release")).toHaveTextContent(
      "There is no need to hide the outcomes to keep working",
    );

    expect(await screen.findByTestId("R-counts")).toHaveTextContent(
      '12 applicants will see the position they were offered, and 30 applicants will see "No offer".',
    );
    expect(screen.queryByTestId("R-loading")).toBeNull();

    // The offered applicant: no outcome before, the course after.
    expect(screen.getByTestId("R-offered-heading")).toHaveTextContent(
      "An applicant offered a position: Chris Gaucho (cgaucho@umail.ucsb.edu)",
    );
    const offeredBefore = screen.getByTestId("R-offered-before-card-6-card");
    expect(
      within(offeredBefore).getByTestId("R-offered-before-card-6-applied"),
    ).toHaveTextContent("Application on File");
    expect(screen.queryByTestId("R-offered-before-card-6-result")).toBeNull();
    expect(
      screen.getByTestId("R-offered-after-card-6-result-course-number"),
    ).toHaveTextContent("CMPSC 156");
    // A picture of the card: no buttons along its bottom.
    expect(screen.queryByTestId("R-offered-before-card-6-view")).toBeNull();
    expect(screen.queryByTestId("R-offered-after-card-6-cancel")).toBeNull();

    // The applicant not offered one: no outcome before, No offer after.
    expect(screen.getByTestId("R-not-offered-heading")).toHaveTextContent(
      "An applicant not offered a position: Pat Storke (pstorke@umail.ucsb.edu)",
    );
    expect(
      screen.queryByTestId("R-not-offered-before-card-6-result"),
    ).toBeNull();
    expect(
      screen.getByTestId("R-not-offered-after-card-6-result-no-offer"),
    ).toHaveTextContent("No offer");
    expect(screen.queryByTestId("R-ula-offered")).toBeNull();

    // The notice on the instructors' page, which releasing takes down.
    expect(screen.getByTestId("R-notice-sentence")).toHaveTextContent(
      "Releasing the results also takes this notice down from the top of the instructors' View Assignments page, since the students will have been told:",
    );
    const notice = screen.getByTestId("R-notice-text");
    expect(screen.getByTestId("R-notice")).toContainElement(notice);
    expect(notice).toHaveClass("alert-warning");
    // GitHub-flavoured Markdown, as on the instructors' page: a bare address becomes a link.
    expect(
      within(notice).getByRole("link", { name: "ta-hiring@example.edu" }),
    ).toHaveAttribute("href", "mailto:ta-hiring@example.edu");
    expect(
      within(notice).getByText("Please do not contact the students yet.")
        .tagName,
    ).toBe("STRONG");

    expect(screen.queryByTestId("R-refusal")).toBeNull();
    const confirm = screen.getByTestId("R-confirm");
    expect(confirm).toHaveTextContent(/^Release Results$/);
    expect(confirm).toHaveClass("btn-primary");
    expect(confirm).toBeEnabled();
    expect(screen.getByTestId("R-cancel")).toHaveTextContent(
      "Cancel (do not release results)",
    );
  });

  test("each recruitment's preview is kept under its own key", async () => {
    const { queryClient } = renderModal();

    await screen.findByTestId("R-counts");
    expect(
      queryClient.getQueryData(["/api/admin/recruitments/results/preview", 6]),
    ).toEqual(resultsPreviewFixtures.taToRelease);
  });

  test("Release Results puts the id and released=true, toasts, re-reads what changes, and hides", async () => {
    axiosMock.onPut(URL).reply(200, recruitmentsFixtures.resultsReleasedTa);
    const { onHide, invalidateQueriesSpy } = renderModal();

    await userEvent.click(screen.getByTestId("R-confirm"));

    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    expect(axiosMock.history.put[0].params).toEqual({ id: 6, released: true });
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith("Results released to applicants."),
    );
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(
      invalidateQueriesSpy.mock.calls.map(([{ queryKey }]) => queryKey[0]),
    ).toEqual([
      "/api/admin/recruitments/all",
      STEPS_QUERY_KEY,
      "/api/admin/recruitments/results/preview",
      "/api/instructor/recruitments",
      "/api/recruitments/applicable",
      "/api/applications/mine",
      "/api/hiringStaff/recruitments",
      "/api/results/mine",
    ]);
  });

  test("hiding: the outcome shows before and goes after, the button is red, and it puts released=false", async () => {
    axiosMock
      .onGet(previewUrl(6))
      .reply(200, resultsPreviewFixtures.taReleased);
    axiosMock.onPut(URL).reply(200, ta);
    const { onHide } = renderModal({
      recruitment: recruitmentsFixtures.resultsReleasedTa,
    });

    expect(
      screen.getByRole("dialog", { name: "Hide Recruitment Outcomes: F25 TA" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("R-explanation")).toHaveTextContent(
      "The outcomes of this TA recruitment are visible to its applicants.",
    );
    expect(await screen.findByTestId("R-counts")).toHaveTextContent(
      '12 applicants now see the position they were offered, and 30 applicants see "No offer".',
    );
    expect(
      screen.getByTestId("R-offered-before-card-6-result-course-number"),
    ).toHaveTextContent("CMPSC 156");
    expect(screen.queryByTestId("R-offered-after-card-6-result")).toBeNull();
    expect(
      screen.getByTestId("R-not-offered-before-card-6-result-no-offer"),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("R-not-offered-after-card-6-result"),
    ).toBeNull();
    expect(screen.getByTestId("R-notice-sentence")).toHaveTextContent(
      "Hiding the outcomes puts this notice back at the top of the instructors' View Assignments page:",
    );
    const confirm = screen.getByTestId("R-confirm");
    expect(confirm).toHaveTextContent("Hide Recruitment Outcomes");
    expect(confirm).toHaveClass("btn-danger");
    expect(screen.getByTestId("R-cancel")).toHaveTextContent(
      "Cancel (keep recruitment outcomes visible to students)",
    );

    await userEvent.click(confirm);

    await waitFor(() => expect(axiosMock.history.put).toHaveLength(1));
    expect(axiosMock.history.put[0].params).toEqual({
      id: 6,
      released: false,
    });
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        "Recruitment outcomes hidden from applicants.",
      ),
    );
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  test("a ULA recruitment: the offered applicants keep their soft offer, so only No offer is shown", async () => {
    axiosMock
      .onGet(previewUrl(5))
      .reply(200, resultsPreviewFixtures.ulaToRelease);
    renderModal({ recruitment: recruitmentsFixtures.releasedUla });

    expect(
      screen.getByRole("dialog", {
        name: "Release Results to Applicants: F25 ULA",
      }),
    ).toBeInTheDocument();
    expect(await screen.findByTestId("R-ula-offered")).toHaveTextContent(
      "Applicants offered a position already see it in their soft offer; that does not change.",
    );
    expect(screen.queryByTestId("R-offered")).toBeNull();
    expect(
      screen.getByTestId("R-not-offered-after-card-5-result-no-offer"),
    ).toBeInTheDocument();
    // Its notice came down with the soft offers.
    expect(screen.queryByTestId("R-notice")).toBeNull();
    expect(screen.getByTestId("R-confirm")).toBeEnabled();
  });

  test("a ULA recruitment whose soft offers are not released yet cannot release its results", async () => {
    axiosMock.onGet(previewUrl(5)).reply(200, {
      ...resultsPreviewFixtures.ulaToRelease,
      blockedReason:
        "Release soft offers before releasing results to applicants.",
    });
    renderModal({ recruitment: recruitmentsFixtures.publishedUla });

    const refusal = screen.getByTestId("R-refusal");
    expect(refusal).toHaveTextContent(
      "Release soft offers before releasing results to applicants.",
    );
    expect(refusal).toHaveClass("alert-danger");
    expect(screen.getByTestId("R-confirm")).toBeDisabled();
    await screen.findByTestId("R-counts");
  });

  test("before hiring decisions are released, the button says why it is greyed out", () => {
    renderModal({
      recruitment: { ...ta, assignmentsPublished: false },
    });

    expect(screen.getByTestId("R-refusal")).toHaveTextContent(
      "Release hiring decisions (step 9) before releasing results to applicants.",
    );
    expect(screen.getByTestId("R-confirm")).toBeDisabled();
  });

  test("hiding is never greyed out", () => {
    renderModal({
      recruitment: {
        ...recruitmentsFixtures.publishedUla,
        assignmentsPublished: false,
        resultsReleasedAt: "2025-10-28T10:00:00",
      },
    });

    expect(screen.queryByTestId("R-refusal")).toBeNull();
    expect(screen.getByTestId("R-confirm")).toBeEnabled();
  });

  test("a refusal from the backend stays in the modal until the next try, and Cancel clears it", async () => {
    let release;
    axiosMock
      .onPut(URL)
      .replyOnce(400, {
        message:
          "Release hiring decisions (step 9) before releasing results to applicants.",
      })
      .onPut(URL)
      .reply(
        () =>
          new Promise((resolve) => {
            release = () =>
              resolve([200, recruitmentsFixtures.resultsReleasedTa]);
          }),
      );
    const { onHide } = renderModal();

    await userEvent.click(screen.getByTestId("R-confirm"));

    expect(await screen.findByTestId("R-refusal")).toHaveTextContent(
      "Release hiring decisions (step 9) before releasing results to applicants.",
    );
    expect(onHide).not.toHaveBeenCalled();
    expect(mockToast).not.toHaveBeenCalled();

    // The next try drops the old refusal at once, and the button waits for the answer.
    await userEvent.click(screen.getByTestId("R-confirm"));
    await waitFor(() => expect(axiosMock.history.put).toHaveLength(2));
    expect(screen.queryByTestId("R-refusal")).toBeNull();
    await waitFor(() => expect(screen.getByTestId("R-confirm")).toBeDisabled());
    release();
    await waitFor(() => expect(onHide).toHaveBeenCalledTimes(1));
  });

  test("Cancel hides the modal and forgets a refusal", async () => {
    axiosMock.onPut(URL).reply(400, { message: "No." });
    const { onHide } = renderModal();

    await userEvent.click(screen.getByTestId("R-confirm"));
    expect(await screen.findByTestId("R-refusal")).toHaveTextContent("No.");

    await userEvent.click(screen.getByTestId("R-cancel"));

    expect(onHide).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("R-refusal")).toBeNull();
    expect(axiosMock.history.put).toHaveLength(1);
  });

  test("while the preview loads, it says so", async () => {
    axiosMock.onGet(previewUrl(6)).reply(() => new Promise(() => {}));
    renderModal();

    expect(screen.getByTestId("R-loading")).toHaveTextContent(
      "Loading what applicants will see…",
    );
    expect(screen.queryByTestId("R-counts")).toBeNull();
    expect(screen.queryByTestId("R-notice")).toBeNull();
    await waitFor(() =>
      expect(
        axiosMock.history.get.filter((r) => r.url === previewUrl(6)),
      ).toHaveLength(1),
    );
  });

  test("with everyone offered there is no No offer example", async () => {
    axiosMock
      .onGet(previewUrl(6))
      .reply(200, resultsPreviewFixtures.allOffered);
    renderModal();

    expect(await screen.findByTestId("R-counts")).toHaveTextContent(
      '3 applicants will see the position they were offered, and 0 applicants will see "No offer".',
    );
    expect(screen.getByTestId("R-offered")).toBeInTheDocument();
    expect(screen.queryByTestId("R-not-offered")).toBeNull();
  });

  test("with nobody offered and no notice text, only the No offer example shows", async () => {
    axiosMock
      .onGet(previewUrl(6))
      .reply(200, resultsPreviewFixtures.noneOffered);
    renderModal();

    expect(await screen.findByTestId("R-not-offered")).toBeInTheDocument();
    expect(screen.queryByTestId("R-offered")).toBeNull();
    expect(screen.queryByTestId("R-notice")).toBeNull();
  });

  test("a notice of only spaces is not shown", async () => {
    axiosMock.onGet(previewUrl(6)).reply(200, {
      ...resultsPreviewFixtures.taToRelease,
      instructorNotice: "  \n ",
    });
    renderModal();

    await screen.findByTestId("R-counts");
    expect(screen.queryByTestId("R-notice")).toBeNull();
  });

  test("uses ReleaseResultsModal as the default test id prefix", async () => {
    renderModal({ testIdPrefix: undefined });

    expect(screen.getByTestId("ReleaseResultsModal-modal")).toBeInTheDocument();
    await screen.findByTestId("ReleaseResultsModal-counts");
  });
});
