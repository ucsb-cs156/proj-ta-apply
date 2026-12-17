import recruitmentsFixtures from "fixtures/recruitmentsFixtures";
import applicantResultFixtures from "fixtures/applicantResultFixtures";
import {
  AFTER_RELEASE_NOTE,
  HIDE_OUTCOMES_CANCEL,
  HIDE_OUTCOMES_LABEL,
  HIDE_OUTCOMES_TITLE,
  NO_OFFER,
  NO_OFFER_SENTENCE,
  OFFERED_INTRO,
  OUTCOME_HEADING,
  OUTCOMES_HIDDEN_TOAST,
  RELEASE_HIRING_DECISIONS_FIRST,
  RELEASE_RESULTS_CANCEL,
  RELEASE_RESULTS_LABEL,
  RELEASE_RESULTS_TITLE,
  RELEASE_SOFT_OFFERS_FIRST,
  RESULTS_HELP,
  RESULTS_MINE_URL,
  RESULTS_PREVIEW_KEY,
  RESULTS_RELEASED_TOAST,
  RESULTS_RELEASED_URL,
  ULA_OFFERED_NOTE,
  applicants,
  countsSentence,
  noticeSentence,
  releaseExplanation,
  resultFor,
  resultStatus,
  resultsPreviewUrl,
  resultsReleased,
  resultsUnmetPrerequisite,
} from "main/utils/applicantResults";

describe("applicantResults utilities (issue #609)", () => {
  test("the endpoints, the help link and the words", () => {
    expect(RESULTS_MINE_URL).toBe("/api/results/mine");
    expect(RESULTS_RELEASED_URL).toBe(
      "/api/admin/recruitments/resultsReleased",
    );
    expect(RESULTS_PREVIEW_KEY).toBe("/api/admin/recruitments/results/preview");
    expect(resultsPreviewUrl(7)).toBe(
      "/api/admin/recruitments/7/results/preview",
    );
    expect(RESULTS_HELP).toBe("/help/admins#release-results");
    expect(NO_OFFER).toBe("No offer");
    expect(OUTCOME_HEADING).toBe("Outcome");
    expect(OFFERED_INTRO).toBe(
      "You have been offered a position for the following course:",
    );
    expect(NO_OFFER_SENTENCE).toBe(
      "You were not offered a position in this recruitment. Thank you for applying.",
    );
    expect(RELEASE_RESULTS_TITLE).toBe("Release Results to Applicants");
    expect(RELEASE_RESULTS_LABEL).toBe("Release Results");
    expect(RELEASE_RESULTS_CANCEL).toBe("Cancel (do not release results)");
    expect(HIDE_OUTCOMES_TITLE).toBe("Hide Recruitment Outcomes");
    expect(HIDE_OUTCOMES_LABEL).toBe("Hide Recruitment Outcomes");
    expect(HIDE_OUTCOMES_CANCEL).toBe(
      "Cancel (keep recruitment outcomes visible to students)",
    );
    expect(RESULTS_RELEASED_TOAST).toBe("Results released to applicants.");
    expect(OUTCOMES_HIDDEN_TOAST).toBe(
      "Recruitment outcomes hidden from applicants.",
    );
    expect(AFTER_RELEASE_NOTE).toBe(
      "There is no need to hide the outcomes to keep working: while they are released, any assignment made or changed is seen by the applicant at once (and, in a ULA recruitment, shows a soft offer).",
    );
    expect(ULA_OFFERED_NOTE).toBe(
      "Applicants offered a position already see it in their soft offer; that does not change.",
    );
  });

  test("results are released once stamped", () => {
    expect(resultsReleased(recruitmentsFixtures.resultsReleasedTa)).toBe(true);
    expect(resultsReleased(recruitmentsFixtures.publishedTa)).toBe(false);
    // A recruitment read before the field existed has none.
    expect(resultsReleased({})).toBe(false);
  });

  test("the prerequisites word the backend's refusals", () => {
    expect(RELEASE_HIRING_DECISIONS_FIRST).toBe(
      "Release hiring decisions (step 9) before releasing results to applicants.",
    );
    expect(RELEASE_SOFT_OFFERS_FIRST).toBe(
      "Release soft offers before releasing results to applicants.",
    );
    // Step 9 first, whatever the type.
    expect(
      resultsUnmetPrerequisite({
        ...recruitmentsFixtures.publishedTa,
        assignmentsPublished: false,
      }),
    ).toBe(RELEASE_HIRING_DECISIONS_FIRST);
    expect(
      resultsUnmetPrerequisite({
        ...recruitmentsFixtures.releasedUla,
        assignmentsPublished: null,
      }),
    ).toBe(RELEASE_HIRING_DECISIONS_FIRST);
    // A TA recruitment needs nothing more.
    expect(resultsUnmetPrerequisite(recruitmentsFixtures.publishedTa)).toBe(
      null,
    );
    // A ULA recruitment waits for its soft offers.
    expect(resultsUnmetPrerequisite(recruitmentsFixtures.publishedUla)).toBe(
      RELEASE_SOFT_OFFERS_FIRST,
    );
    expect(resultsUnmetPrerequisite(recruitmentsFixtures.releasedUla)).toBe(
      null,
    );
  });

  test("resultFor finds the application's outcome", () => {
    const results = [
      applicantResultFixtures.offeredTa,
      applicantResultFixtures.noOfferUla,
    ];
    expect(resultFor(results, 1)).toBe(applicantResultFixtures.offeredTa);
    expect(resultFor(results, 2)).toBe(applicantResultFixtures.noOfferUla);
    expect(resultFor(results, 3)).toBeUndefined();
    expect(resultFor([], 1)).toBeUndefined();
  });

  test("applicants counts in words", () => {
    expect(applicants(0)).toBe("0 applicants");
    expect(applicants(1)).toBe("1 applicant");
    expect(applicants(2)).toBe("2 applicants");
  });

  test("the application page's status names the course, or says No offer", () => {
    expect(resultStatus(applicantResultFixtures.offeredTa)).toBe(
      "Offered a position: CMPSC 156",
    );
    expect(resultStatus(applicantResultFixtures.noOfferTa)).toBe("No offer");
    // An offer without its course is no offer the applicant can read.
    expect(
      resultStatus({ ...applicantResultFixtures.offeredTa, position: null }),
    ).toBe("No offer");
  });

  test("the modal's explanation, counts and notice sentence, releasing or hiding", () => {
    expect(releaseExplanation(false, "TA")).toBe(
      "Releasing the results tells every applicant to this TA recruitment the outcome of the recruitment for them: either the position they have been offered, or that they were not offered a position. It applies to every applicant at once, and can be undone with Hide Recruitment Outcomes.",
    );
    expect(releaseExplanation(true, "ULA")).toBe(
      "The outcomes of this ULA recruitment are visible to its applicants. Hiding them puts things back as they were before the release: each applicant's card shows their application as on file, with no outcome.",
    );
    expect(
      countsSentence({ offeredCount: 1, notOfferedCount: 30 }, false),
    ).toBe(
      '1 applicant will see the position they were offered, and 30 applicants will see "No offer".',
    );
    expect(countsSentence({ offeredCount: 12, notOfferedCount: 1 }, true)).toBe(
      '12 applicants now see the position they were offered, and 1 applicant sees "No offer".',
    );
    expect(noticeSentence(false)).toBe(
      "Releasing the results also takes this notice down from the top of the instructors' View Assignments page, since the students will have been told:",
    );
    expect(noticeSentence(true)).toBe(
      "Hiding the outcomes puts this notice back at the top of the instructors' View Assignments page:",
    );
  });
});
