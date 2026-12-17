import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";

import StudentRecruitmentCards, {
  NOT_OPEN_TOOLTIP,
} from "main/components/Student/StudentRecruitmentCards";
import recruitmentsFixtures from "fixtures/recruitmentsFixtures";
import applicationsFixtures from "fixtures/applicationsFixtures";
import draftApplicationsFixtures from "fixtures/draftApplicationsFixtures";
import softOfferFixtures from "fixtures/softOfferFixtures";
import applicantResultFixtures from "fixtures/applicantResultFixtures";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";

// W26 ULA OPEN (id 2); W26 TA CLOSED on 2026-02-01 (id 1).
const [, openUla, closedTa] = recruitmentsFixtures.threeRecruitments;
// The ULA application (id 2) is to recruitment 2; the TA one (id 1) to recruitment 1.
const { oneUlaApplication: ulaApp, oneTaApplication: taApp } =
  applicationsFixtures;

function renderCards(
  recruitments = [openUla, closedTa],
  applications = [],
  onCancelRequested = vi.fn(),
  drafts = undefined,
) {
  render(
    <MemoryRouter>
      <StudentRecruitmentCards
        recruitments={recruitments}
        applications={applications}
        drafts={drafts}
        onCancelRequested={onCancelRequested}
        testIdPrefix="S"
      />
    </MemoryRouter>,
  );
  return onCancelRequested;
}

describe("StudentRecruitmentCards tests", () => {
  test("a card has the quarter, type, status and dates like the admin's", () => {
    renderCards();

    expect(screen.getByTestId("S-card-2-quarter")).toHaveTextContent("W26");
    expect(screen.getByTestId("S-card-2-type")).toHaveTextContent("ULA");
    const status = screen.getByTestId("S-card-2-applicationStatus");
    expect(status).toHaveTextContent("OPEN");
    expect(status).toHaveClass("badge", "bg-success");
    expect(screen.getByTestId("S-card-1-applicationStatus")).toHaveClass(
      "bg-secondary",
    );
    expect(
      screen.getByTestId("S-card-2-tentativeOpeningDate"),
    ).toHaveTextContent("2026-01-05");
    expect(
      screen.getByTestId("S-card-2-primaryConsiderationDate"),
    ).toHaveTextContent("2026-01-20");
    expect(screen.getByTestId("S-card-2-actualOpeningDate")).toHaveTextContent(
      "2026-01-07",
    );
    expect(screen.getByTestId("S-card-2-actualClosingDate").textContent).toBe(
      "",
    );
    expect(screen.getByTestId("S-card-1-actualClosingDate")).toHaveTextContent(
      "2026-02-01",
    );
    const body = screen.getByTestId("S-card-2-card").querySelector("dl");
    expect(
      Array.from(body.querySelectorAll("dt")).map((dt) => dt.textContent),
    ).toEqual([
      "Tentative Opening:",
      "Primary Consideration:",
      "Actually Opened:",
      "Actually Closed:",
    ]);
    expect(screen.getByTestId("S-card-2-card").style.maxWidth).toBe("48rem");
    expect(screen.queryByTestId("S-card-2-reviewStatus")).toBeNull();
    expect(screen.queryByText(/Faculty Review/)).toBeNull();
    expect(screen.queryByText(/Faculty Ranking Deadline/)).toBeNull();
  });

  test("without an application: a grey badge, and Apply live only when open", async () => {
    renderCards();

    const badge = screen.getByTestId("S-card-2-applied");
    expect(badge).toHaveTextContent("No application submitted yet");
    expect(badge).toHaveClass("badge", "bg-secondary", "ms-auto");
    expect(badge).not.toHaveClass("text-dark");

    const apply = screen.getByTestId("S-card-2-apply");
    expect(apply).toHaveTextContent("Apply to be a ULA");
    expect(apply).toHaveAttribute("href", "/apply/2");
    expect(apply).toHaveClass("btn", "btn-success");
    expect(screen.queryByTestId("S-card-2-view")).toBeNull();
    expect(screen.queryByTestId("S-card-2-cancel")).toBeNull();
    // With no draft there is nothing to continue.
    expect(screen.queryByTestId("S-card-2-draft")).toBeNull();
    expect(screen.queryByTestId("S-card-2-draft-warning")).toBeNull();

    // Closed: greyed out, with a tooltip on its wrapper.
    const closedApply = screen.getByTestId("S-card-1-apply");
    expect(closedApply).toBeDisabled();
    expect(closedApply).toHaveTextContent("Apply to be a TA");
    expect(closedApply).toHaveClass("btn-secondary");
    expect(closedApply).toHaveStyle({ pointerEvents: "none" });
    expect(closedApply).not.toHaveAttribute("href");
    fireEvent.mouseOver(screen.getByTestId("S-card-1-apply-wrapper"));
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("Applications are not open yet");
    expect(tooltip).toHaveAttribute("id", "S-card-1-apply-tooltip");
    expect(NOT_OPEN_TOOLTIP).toBe("Applications are not open yet");
  });

  test("with an application: a green badge, View submitted application while open, View/Comment once closed, and Cancel", async () => {
    const onCancelRequested = renderCards([openUla, closedTa], [ulaApp, taApp]);

    expect(screen.getByTestId("S-card-2-applied")).toHaveTextContent(
      "Application on File",
    );
    expect(screen.getByTestId("S-card-2-applied")).toHaveClass("bg-success");
    expect(screen.getByTestId("S-card-2-applied")).not.toHaveClass("text-dark");
    expect(screen.queryByTestId("S-card-2-apply")).toBeNull();

    const edit = screen.getByTestId("S-card-2-view");
    expect(edit).toHaveTextContent("View submitted application");
    expect(edit).toHaveAttribute("href", "/applications/2");
    expect(edit).toHaveClass("btn", "btn-success");

    const comment = screen.getByTestId("S-card-1-view");
    expect(comment).toHaveTextContent("View/Comment on My Application");
    expect(comment).toHaveAttribute("href", "/applications/1");
    expect(comment).toHaveClass("btn", "btn-success");

    // Cancel on both, open or closed; it asks the parent rather than acting.
    const cancel = screen.getByTestId("S-card-1-cancel");
    expect(cancel).toHaveTextContent("Cancel my Application");
    expect(cancel).toHaveClass("btn-danger", "ms-auto");
    await userEvent.click(cancel);
    expect(onCancelRequested).toHaveBeenCalledTimes(1);
    expect(onCancelRequested).toHaveBeenCalledWith(taApp, closedTa);
    await userEvent.click(screen.getByTestId("S-card-2-cancel"));
    expect(onCancelRequested).toHaveBeenLastCalledWith(ulaApp, openUla);
  });

  test("with a draft and applications open: Continue editing, with a red warning, instead of Apply", () => {
    renderCards([openUla, closedTa], [], vi.fn(), [
      draftApplicationsFixtures.savedUlaDraft,
    ]);

    const badge = screen.getByTestId("S-card-2-applied");
    expect(badge).toHaveTextContent("Draft application, not submitted");
    expect(badge).toHaveClass("badge", "bg-warning", "text-dark", "ms-auto");
    const draft = screen.getByTestId("S-card-2-draft");
    expect(draft).toHaveTextContent("Continue editing draft application");
    expect(draft).toHaveAttribute("href", "/apply/2");
    expect(draft).toHaveClass("btn", "btn-success");
    const warning = screen.getByTestId("S-card-2-draft-warning");
    expect(warning).toHaveTextContent(
      "Your application is not yet complete; incomplete applications are not considered.",
    );
    expect(warning).toHaveClass("text-danger");
    expect(screen.queryByTestId("S-card-2-apply")).toBeNull();
    expect(screen.queryByTestId("S-card-2-view")).toBeNull();
    expect(screen.queryByTestId("S-card-2-cancel")).toBeNull();

    // Another recruitment, with no draft, is as before.
    expect(screen.getByTestId("S-card-1-applied")).toHaveTextContent(
      "No application submitted yet",
    );
    expect(screen.queryByTestId("S-card-1-draft")).toBeNull();
    expect(screen.queryByTestId("S-card-1-draft-warning")).toBeNull();
  });

  test("a draft for a recruitment that has closed offers nothing to continue", () => {
    renderCards([closedTa], [], vi.fn(), [
      { ...draftApplicationsFixtures.savedUlaDraft, recruitmentId: 1 },
    ]);

    expect(screen.queryByTestId("S-card-1-draft")).toBeNull();
    expect(screen.queryByTestId("S-card-1-draft-warning")).toBeNull();
    expect(screen.getByTestId("S-card-1-apply")).toBeDisabled();
  });

  test("a submitted application wins over a draft left behind", () => {
    renderCards([openUla], [ulaApp], vi.fn(), [
      draftApplicationsFixtures.savedUlaDraft,
    ]);

    expect(screen.getByTestId("S-card-2-applied")).toHaveTextContent(
      "Application on File",
    );
    expect(screen.queryByTestId("S-card-2-draft")).toBeNull();
    expect(screen.getByTestId("S-card-2-view")).toBeInTheDocument();
  });

  test("a cancelled application: a grey badge, a plain View link and no Cancel", () => {
    renderCards([openUla], [applicationsFixtures.oneCancelledApplication]);

    const badge = screen.getByTestId("S-card-2-applied");
    expect(badge).toHaveTextContent("Application cancelled");
    expect(badge).toHaveClass("bg-secondary");
    const view = screen.getByTestId("S-card-2-view");
    expect(view).toHaveTextContent("View my Application");
    expect(view).toHaveAttribute("href", "/applications/4");
    expect(view).toHaveClass("btn-outline-secondary");
    expect(screen.queryByTestId("S-card-2-cancel")).toBeNull();
    expect(screen.queryByTestId("S-card-2-apply")).toBeNull();
  });

  // ---- starting again after a cancellation (issue #318) ----

  test("a cancelled application, while applications are open, offers Create a new application", () => {
    const onRestartRequested = vi.fn();
    render(
      <MemoryRouter>
        <StudentRecruitmentCards
          recruitments={[openUla]}
          applications={[applicationsFixtures.oneCancelledApplication]}
          onRestartRequested={onRestartRequested}
          testIdPrefix="S"
        />
      </MemoryRouter>,
    );

    const restart = screen.getByTestId("S-card-2-restart");
    expect(restart).toHaveTextContent("Create a new application");
    expect(restart.tagName).toBe("BUTTON");
    expect(restart).toHaveClass("btn", "btn-success");
    expect(restart).toBeEnabled();
    fireEvent.click(restart);
    // Issue #420: the cancelled application itself is what becomes the draft.
    expect(onRestartRequested).toHaveBeenCalledTimes(1);
    expect(onRestartRequested).toHaveBeenCalledWith(
      applicationsFixtures.oneCancelledApplication,
    );
    // The cancelled one is still there to look at.
    expect(screen.getByTestId("S-card-2-view")).toHaveAttribute(
      "href",
      "/applications/4",
    );
    expect(screen.queryByTestId("S-card-2-draft")).toBeNull();
  });

  test("Create a new application is disabled while one is under way", () => {
    render(
      <MemoryRouter>
        <StudentRecruitmentCards
          recruitments={[openUla]}
          applications={[applicationsFixtures.oneCancelledApplication]}
          restarting
          testIdPrefix="S"
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("S-card-2-restart")).toBeDisabled();
  });

  test("with no handler, Create a new application can still be clicked harmlessly", () => {
    renderCards([openUla], [applicationsFixtures.oneCancelledApplication]);
    const restart = screen.getByTestId("S-card-2-restart");
    expect(restart).toBeEnabled();
    fireEvent.click(restart);
  });

  test("once applications have closed a cancelled applicant is offered nothing", () => {
    renderCards(
      [{ ...openUla, applicationStatus: "CLOSED" }],
      [applicationsFixtures.oneCancelledApplication],
    );

    expect(screen.queryByTestId("S-card-2-restart")).toBeNull();
    expect(screen.queryByTestId("S-card-2-apply")).toBeNull();
    expect(screen.queryByTestId("S-card-2-draft")).toBeNull();
    expect(screen.getByTestId("S-card-2-view")).toBeInTheDocument();
  });

  test("a cancelled applicant who began a new draft is offered it, not a second button", () => {
    renderCards(
      [openUla],
      [applicationsFixtures.oneCancelledApplication],
      vi.fn(),
      [draftApplicationsFixtures.savedUlaDraft],
    );

    expect(screen.getByTestId("S-card-2-applied")).toHaveTextContent(
      "Application cancelled",
    );
    expect(screen.getByTestId("S-card-2-draft")).toHaveAttribute(
      "href",
      "/apply/2",
    );
    expect(screen.getByTestId("S-card-2-draft-warning")).toBeInTheDocument();
    expect(screen.queryByTestId("S-card-2-restart")).toBeNull();
  });

  test("a new application after a cancelled one is the application on file", () => {
    // /api/applications/mine is newest first, but the card does not depend on it.
    renderCards(
      [openUla],
      [applicationsFixtures.oneCancelledApplication, ulaApp],
    );

    expect(screen.getByTestId("S-card-2-applied")).toHaveTextContent(
      "Application on File",
    );
    expect(screen.getByTestId("S-card-2-view")).toHaveAttribute(
      "href",
      `/applications/${ulaApp.id}`,
    );
    expect(screen.getByTestId("S-card-2-cancel")).toBeInTheDocument();
    expect(screen.queryByTestId("S-card-2-restart")).toBeNull();
  });

  test("tolerates non-array props and has defaults", async () => {
    render(
      <MemoryRouter>
        <StudentRecruitmentCards
          recruitments={null}
          applications={null}
          drafts={null}
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("StudentRecruitmentCards")).toBeEmptyDOMElement();

    render(
      <MemoryRouter>
        <StudentRecruitmentCards recruitments={[openUla]} applications={null} />
      </MemoryRouter>,
    );
    expect(
      screen.getByTestId("StudentRecruitmentCards-card-2-apply"),
    ).toBeInTheDocument();
  });

  test("the default cancel handler is a no-op", async () => {
    render(
      <MemoryRouter>
        <StudentRecruitmentCards
          recruitments={[openUla]}
          applications={[ulaApp]}
        />
      </MemoryRouter>,
    );
    await userEvent.click(
      screen.getByTestId("StudentRecruitmentCards-card-2-cancel"),
    );
    expect(
      screen.getByTestId("StudentRecruitmentCards-card-2-cancel"),
    ).toBeInTheDocument();
  });

  // ---- Issue #486: the Soft Offer section ----

  describe("soft offers", () => {
    const axiosMock = new AxiosMockAdapter(axios);

    function renderWithOffers(softOffers, props = {}) {
      axiosMock.reset();
      axiosMock.onGet("/api/quarters/one").reply(404, {});
      const onRespondToOffer = vi.fn();
      render(
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <StudentRecruitmentCards
              recruitments={[openUla, closedTa]}
              applications={[ulaApp, taApp]}
              softOffers={softOffers}
              onRespondToOffer={onRespondToOffer}
              testIdPrefix="S"
              {...props}
            />
          </MemoryRouter>
        </QueryClientProvider>,
      );
      return onRespondToOffer;
    }

    test("a recruitment with an open soft offer shows the section in its card body; the others do not", () => {
      renderWithOffers([softOfferFixtures.pending]);

      const section = screen.getByTestId("S-card-2-soft-offer");
      expect(
        screen.getByTestId("S-card-2-card").querySelector(".card-body"),
      ).toContainElement(section);
      // After the dates.
      expect(
        screen
          .getByTestId("S-card-2-tentativeOpeningDate")
          .compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        screen.getByTestId("S-card-2-soft-offer-course-number"),
      ).toHaveTextContent("CMPSC 156");
      expect(screen.queryByTestId("S-card-1-soft-offer")).toBeNull();
    });

    test("answering passes the offer, the choice and the comments up, and the sending state disables the button", async () => {
      const onRespondToOffer = renderWithOffers([softOfferFixtures.pending]);

      await userEvent.click(
        screen.getByTestId("S-card-2-soft-offer-choice-PROCEED"),
      );
      await userEvent.type(
        screen.getByTestId("S-card-2-soft-offer-comments"),
        "Yes",
      );
      await userEvent.click(screen.getByTestId("S-card-2-soft-offer-submit"));

      expect(onRespondToOffer).toHaveBeenCalledWith(
        softOfferFixtures.pending,
        "PROCEED",
        "Yes",
      );
    });

    test("while an answer is being sent the submit button is disabled", async () => {
      renderWithOffers([softOfferFixtures.pending], { responding: true });
      await userEvent.click(
        screen.getByTestId("S-card-2-soft-offer-choice-PROCEED"),
      );
      expect(screen.getByTestId("S-card-2-soft-offer-submit")).toBeDisabled();
    });

    test("without soft offers no card has the section", () => {
      renderCards([openUla, closedTa], [ulaApp, taApp]);
      expect(screen.queryByTestId(/soft-offer$/)).toBeNull();
    });
  });

  // ---- Issue #609: the outcome, once the results are released ----

  describe("results", () => {
    const axiosMock = new AxiosMockAdapter(axios);
    const { offeredTa, noOfferTa, offeredUla, noOfferUla } =
      applicantResultFixtures;

    function renderWithResults(results, props = {}) {
      axiosMock.reset();
      axiosMock.onGet("/api/quarters/one").reply(404, {});
      render(
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <StudentRecruitmentCards
              recruitments={[openUla, closedTa]}
              applications={[ulaApp, taApp]}
              results={results}
              testIdPrefix="S"
              {...props}
            />
          </MemoryRouter>
        </QueryClientProvider>,
      );
    }

    test("an offered applicant sees the position in the card body, after the dates; the other card has no outcome", () => {
      renderWithResults([offeredTa]);

      const section = screen.getByTestId("S-card-1-result");
      expect(
        screen.getByTestId("S-card-1-card").querySelector(".card-body"),
      ).toContainElement(section);
      expect(
        screen
          .getByTestId("S-card-1-tentativeOpeningDate")
          .compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        screen.getByTestId("S-card-1-result-course-number"),
      ).toHaveTextContent("CMPSC 156");
      expect(screen.queryByTestId("S-card-2-result")).toBeNull();
      // The buttons along the bottom stay.
      expect(screen.getByTestId("S-card-1-view")).toBeInTheDocument();
      expect(screen.getByTestId("S-card-1-cancel")).toBeInTheDocument();
    });

    test("an applicant not offered a position sees No offer", () => {
      renderWithResults([noOfferTa, noOfferUla]);

      expect(screen.getByTestId("S-card-1-result-no-offer")).toHaveTextContent(
        "No offer",
      );
      expect(screen.getByTestId("S-card-2-result-no-offer")).toHaveTextContent(
        "No offer",
      );
    });

    test("an offered ULA's soft offer says it all, so the outcome is not repeated", () => {
      renderWithResults([offeredUla], {
        softOffers: [softOfferFixtures.pending],
      });

      expect(screen.getByTestId("S-card-2-soft-offer")).toBeInTheDocument();
      expect(screen.queryByTestId("S-card-2-result")).toBeNull();
    });

    test("an offered ULA with no soft offer to show still sees the position", () => {
      renderWithResults([offeredUla]);

      expect(
        screen.getByTestId("S-card-2-result-course-number"),
      ).toHaveTextContent("CMPSC 156");
    });

    test("a soft offer does not hide No offer", () => {
      renderWithResults([noOfferUla], {
        softOffers: [softOfferFixtures.pending],
      });

      expect(screen.getByTestId("S-card-2-soft-offer")).toBeInTheDocument();
      expect(
        screen.getByTestId("S-card-2-result-no-offer"),
      ).toBeInTheDocument();
    });

    test("a cancelled application, or no application, is told nothing", () => {
      renderWithResults([offeredTa, noOfferUla], {
        applications: [{ ...taApp, status: "CANCELLED" }],
      });

      expect(screen.queryByTestId("S-card-1-result")).toBeNull();
      expect(screen.queryByTestId("S-card-2-result")).toBeNull();
    });

    test("an outcome for another application of the same recruitment is not this one's", () => {
      renderWithResults([{ ...offeredTa, applicationId: 99 }]);

      expect(screen.queryByTestId("S-card-1-result")).toBeNull();
    });

    test("as a preview, the card has no buttons along its bottom", () => {
      renderWithResults([offeredTa], { preview: true });

      expect(screen.getByTestId("S-card-1-result")).toBeInTheDocument();
      expect(
        screen.getByTestId("S-card-1-card").querySelector(".card-footer"),
      ).toBeNull();
      expect(screen.queryByTestId("S-card-1-view")).toBeNull();
      expect(screen.queryByTestId("S-card-2-apply")).toBeNull();
    });

    test("without results no card has an outcome, and the footer is there", () => {
      renderCards([openUla, closedTa], [ulaApp, taApp]);

      expect(screen.queryByTestId(/-result$/)).toBeNull();
      expect(
        screen.getByTestId("S-card-1-card").querySelector(".card-footer"),
      ).not.toBeNull();
    });
  });
});
