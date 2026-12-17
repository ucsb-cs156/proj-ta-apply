const recruitmentsFixtures = {
  threeRecruitments: [
    {
      id: 3,
      quarter: "20262",
      type: "TA",
      applicationStatus: "CLOSED",
      reviewStatus: "NotStarted",
      tentativeOpeningDate: "2026-03-30",
      primaryConsiderationDate: "2026-04-15",
      actualOpeningDate: null,
      actualClosingDate: null,
      facultyReviewOpeningDate: null,
      facultyRankingDeadline: null,
      courseDataLastUpdated: null,
      totalHiringTarget: 1,
      allocationVisibility: "ADMINS_ONLY",
      assignmentsPublished: false,
    },
    {
      id: 2,
      quarter: "20261",
      type: "ULA",
      applicationStatus: "OPEN",
      reviewStatus: "Open",
      tentativeOpeningDate: "2026-01-05",
      primaryConsiderationDate: "2026-01-20",
      actualOpeningDate: "2026-01-07",
      actualClosingDate: null,
      facultyReviewOpeningDate: "2026-01-08",
      facultyRankingDeadline: "2026-02-15",
      courseDataLastUpdated: null,
      totalHiringTarget: 6,
      allocationVisibility: "ADMINS_ONLY",
      assignmentsPublished: false,
    },
    {
      // Opened, closed, and re-opened: the original opening date is preserved.
      id: 1,
      quarter: "20261",
      type: "TA",
      applicationStatus: "CLOSED",
      reviewStatus: "Closed",
      tentativeOpeningDate: "2026-01-05",
      primaryConsiderationDate: "2026-01-20",
      actualOpeningDate: "2026-01-06",
      actualClosingDate: "2026-02-01",
      facultyReviewOpeningDate: "2026-01-10",
      facultyRankingDeadline: "2026-02-01",
      courseDataLastUpdated: null,
      totalHiringTarget: 10,
      allocationVisibility: "ADMINS_ONLY",
      assignmentsPublished: false,
    },
  ],
};

/**
 * Issue #485: a ULA recruitment (F25) whose hiring decisions are released and whose soft offers
 * are not: the card offers Release Soft Offers.
 */
recruitmentsFixtures.publishedUla = {
  ...recruitmentsFixtures.threeRecruitments[1],
  id: 5,
  quarter: "20254",
  applicationStatus: "CLOSED",
  reviewStatus: "Closed",
  tentativeOpeningDate: "2025-09-01",
  primaryConsiderationDate: "2025-09-20",
  actualOpeningDate: "2025-09-01",
  actualClosingDate: "2025-10-01",
  facultyReviewOpeningDate: "2025-10-02",
  facultyRankingDeadline: "2025-10-15",
  assignmentsPublished: true,
  softOffersReleasedAt: null,
  softOfferDeadline: null,
};

/** The same recruitment once its soft offers are released. */
recruitmentsFixtures.releasedUla = {
  ...recruitmentsFixtures.publishedUla,
  softOffersReleasedAt: "2025-10-20T09:30:00",
  softOfferDeadline: "2025-10-25T17:00:00",
};

/**
 * Issue #609: the same ULA recruitment once its results are released to applicants (step 10), the
 * TA recruitment of the same quarter (id 6) with its hiring decisions released and its results not
 * yet, and that TA recruitment once they are.
 */
recruitmentsFixtures.resultsReleasedUla = {
  ...recruitmentsFixtures.releasedUla,
  resultsReleasedAt: "2025-10-28T10:00:00",
};
recruitmentsFixtures.publishedTa = {
  ...recruitmentsFixtures.publishedUla,
  id: 6,
  type: "TA",
  resultsReleasedAt: null,
};
recruitmentsFixtures.resultsReleasedTa = {
  ...recruitmentsFixtures.publishedTa,
  resultsReleasedAt: "2025-10-28T10:00:00",
};

/** The W26 TA recruitment (id 1) once the admin has hidden it from students and instructors (issue #496). */
recruitmentsFixtures.hiddenTa = {
  ...recruitmentsFixtures.threeRecruitments[2],
  hidden: true,
};

/**
 * Issue #599: the moment threeRecruitments describes, noon Pacific on Monday, February 9, 2026. S26
 * TA has not opened yet (49 days to go), W26 ULA is open with faculty ranking until February 15, and
 * W26 TA closed on February 1, so it is still current. Stories that show these recruitments to a
 * student run at this moment rather than at the one every other story runs at (issue #596).
 */
export const THREE_RECRUITMENTS_NOW = "2026-02-09T12:00:00-08:00";

export default recruitmentsFixtures;
