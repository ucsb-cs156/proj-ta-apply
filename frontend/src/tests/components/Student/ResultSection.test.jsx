import { render, screen, within } from "@testing-library/react";

import ResultSection from "main/components/Student/ResultSection";
import applicantResultFixtures from "fixtures/applicantResultFixtures";

describe("ResultSection tests (issue #609)", () => {
  test("an offered applicant sees the course, its instructor and times, and its sections", () => {
    render(
      <ResultSection
        result={applicantResultFixtures.offeredTa}
        testIdPrefix="R"
      />,
    );

    const section = screen.getByTestId("R");
    expect(section.tagName).toBe("SECTION");
    expect(screen.getByTestId("R-title")).toHaveTextContent("Outcome");
    expect(screen.getByRole("heading", { name: "Outcome" })).toBe(
      screen.getByTestId("R-title"),
    );
    expect(screen.getByTestId("R-intro")).toHaveTextContent(
      "You have been offered a position for the following course:",
    );
    expect(screen.getByTestId("R-course-number")).toHaveTextContent(
      "CMPSC 156",
    );
    expect(screen.getByTestId("R-course-instructor")).toHaveTextContent(
      "GAUCHO C",
    );
    expect(screen.getByTestId("R-course-instructor-email")).toHaveTextContent(
      "cgaucho@ucsb.edu",
    );
    expect(screen.getByTestId("R-course-days")).toHaveTextContent("T R");
    expect(screen.getByTestId("R-course-begin")).toHaveTextContent("14:00");
    expect(screen.getByTestId("R-course-end")).toHaveTextContent("15:15");
    const sections = screen.getByTestId("R-sections");
    expect(within(sections).getAllByRole("row")).toHaveLength(4);
    expect(screen.getByTestId("R-section-0")).toHaveTextContent("0101");
    // Each table scrolls in a region the keyboard can reach (axe: scrollable-region-focusable).
    const course = screen.getByRole("region", { name: "Course" });
    expect(course).toBe(screen.getByTestId("R-course-scroll"));
    expect(course).toHaveClass("table-responsive");
    expect(course).toHaveAttribute("tabindex", "0");
    expect(course).toContainElement(screen.getByTestId("R-course"));
    const scroll = screen.getByRole("region", { name: "Sections" });
    expect(scroll).toBe(screen.getByTestId("R-sections-scroll"));
    expect(scroll).toHaveClass("table-responsive");
    expect(scroll).toHaveAttribute("tabindex", "0");
    expect(scroll).toContainElement(sections);
    expect(screen.queryByTestId("R-no-offer")).toBeNull();
    expect(screen.queryByTestId("R-no-offer-sentence")).toBeNull();
  });

  test("an offer the UCSB API could not fill in still names the course", () => {
    render(
      <ResultSection
        result={applicantResultFixtures.offeredBare}
        testIdPrefix="R"
      />,
    );

    expect(screen.getByTestId("R-course-number")).toHaveTextContent(
      "CMPSC 156",
    );
    expect(screen.getByTestId("R-sections-unavailable")).toBeInTheDocument();
    expect(screen.queryByTestId("R-sections")).toBeNull();
  });

  test("an applicant not offered a position sees No offer and nothing of a course", () => {
    render(
      <ResultSection
        result={applicantResultFixtures.noOfferTa}
        testIdPrefix="R"
      />,
    );

    expect(screen.getByTestId("R-title")).toHaveTextContent("Outcome");
    expect(screen.getByTestId("R-no-offer")).toHaveTextContent(/^No offer$/);
    expect(screen.getByTestId("R-no-offer")).toHaveClass("fw-bold");
    expect(screen.getByTestId("R-no-offer-sentence")).toHaveTextContent(
      "You were not offered a position in this recruitment. Thank you for applying.",
    );
    expect(screen.queryByTestId("R-intro")).toBeNull();
    expect(screen.queryByTestId("R-course")).toBeNull();
  });

  test("an offer whose course is missing reads as No offer", () => {
    render(
      <ResultSection
        result={{ ...applicantResultFixtures.offeredTa, position: null }}
        testIdPrefix="R"
      />,
    );

    expect(screen.getByTestId("R-no-offer")).toBeInTheDocument();
    expect(screen.queryByTestId("R-intro")).toBeNull();
  });

  test("the default prefix", () => {
    render(<ResultSection result={applicantResultFixtures.noOfferTa} />);

    expect(screen.getByTestId("ResultSection-no-offer")).toBeInTheDocument();
  });
});
