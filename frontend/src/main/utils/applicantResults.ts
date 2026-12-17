import type { Recruitment } from "main/components/Recruitments/RecruitmentTable";
import type { SoftOfferCourse, SoftOfferMeeting } from "main/utils/softOffers";
import { softOffersReleased } from "main/utils/softOffers";

// Release Results to Applicants (issue #609), step 10 of the Recruitment Steps: once released,
// each applicant sees the position they were offered, or "No offer", in place of an application
// that seemed to stay pending. Either every applicant of a recruitment sees their outcome or none
// does, and an admin can hide the outcomes again.

/** One application's outcome, as GET /api/results/mine answers. */
export type ApplicantResult = {
  recruitmentId: number;
  quarter: string;
  type: "TA" | "ULA";
  applicationId: number;
  /** When the results were released, Pacific wall-clock time. */
  releasedAt: string | null;
  /** False means "No offer". */
  offered: boolean;
  /** The lecture offered, with its instructor and times; null with no offer. */
  position: SoftOfferCourse | null;
  /** The lecture's sections; null with no offer, or when the UCSB API could not be reached. */
  sections: SoftOfferMeeting[] | null;
};

/** A real applicant the Release Results modal shows as an example. */
export type ResultExample = {
  name: string;
  email: string;
  result: ApplicantResult;
};

/** What the Release Results modal shows, as GET .../results/preview answers. */
export type ResultsPreview = {
  recruitmentId: number;
  type: "TA" | "ULA";
  released: boolean;
  releasedAt: string | null;
  offeredCount: number;
  notOfferedCount: number;
  offered: ResultExample | null;
  notOffered: ResultExample | null;
  /** The notice on the instructors' assignments page that releasing takes down (or hiding restores). */
  instructorNotice: string | null;
  blockedReason: string | null;
};

export const RESULTS_MINE_URL = "/api/results/mine";

/** PUT here with id and released (true or false) releases the results or hides them again. */
export const RESULTS_RELEASED_URL = "/api/admin/recruitments/resultsReleased";

/** The first part of each recruitment's preview query key. */
export const RESULTS_PREVIEW_KEY = "/api/admin/recruitments/results/preview";

export const resultsPreviewUrl = (recruitmentId: number): string =>
  `/api/admin/recruitments/${recruitmentId}/results/preview`;

export const RESULTS_HELP = "/help/admins#release-results";

/** What an applicant who was not offered a position is told. */
export const NO_OFFER = "No offer";

export const OUTCOME_HEADING = "Outcome";
export const OFFERED_INTRO =
  "You have been offered a position for the following course:";
export const NO_OFFER_SENTENCE =
  "You were not offered a position in this recruitment. Thank you for applying.";

export const RELEASE_RESULTS_TITLE = "Release Results to Applicants";
export const RELEASE_RESULTS_LABEL = "Release Results";
export const RELEASE_RESULTS_CANCEL = "Cancel (do not release results)";
export const HIDE_OUTCOMES_TITLE = "Hide Recruitment Outcomes";
export const HIDE_OUTCOMES_LABEL = "Hide Recruitment Outcomes";
export const HIDE_OUTCOMES_CANCEL =
  "Cancel (keep recruitment outcomes visible to students)";
export const RESULTS_RELEASED_TOAST = "Results released to applicants.";
export const OUTCOMES_HIDDEN_TOAST =
  "Recruitment outcomes hidden from applicants.";

export const RELEASE_SOFT_OFFERS_FIRST =
  "Release soft offers before releasing results to applicants.";
export const RELEASE_HIRING_DECISIONS_FIRST =
  "Release hiring decisions (step 9) before releasing results to applicants.";

/** Whether the recruitment's results are released now. */
export const resultsReleased = (
  recruitment: Pick<Recruitment, "resultsReleasedAt">,
): boolean =>
  recruitment.resultsReleasedAt !== null &&
  recruitment.resultsReleasedAt !== undefined;

/**
 * The first prerequisite of releasing the results that is not met, as the backend words it, or
 * null when all are: hiring decisions released and, for a ULA recruitment, soft offers too.
 */
export const resultsUnmetPrerequisite = (
  recruitment: Pick<
    Recruitment,
    "type" | "assignmentsPublished" | "softOffersReleasedAt"
  >,
): string | null => {
  if (recruitment.assignmentsPublished !== true) {
    return RELEASE_HIRING_DECISIONS_FIRST;
  }
  if (recruitment.type === "ULA" && !softOffersReleased(recruitment)) {
    return RELEASE_SOFT_OFFERS_FIRST;
  }
  return null;
};

/** The released outcome of one application, if any. */
export const resultFor = (
  results: readonly ApplicantResult[],
  applicationId: number,
): ApplicantResult | undefined =>
  results.find((result) => result.applicationId === applicationId);

/** "1 applicant" or "3 applicants". */
export const applicants = (n: number): string =>
  `${n} applicant${n === 1 ? "" : "s"}`;

/** The status line of the application page once the outcome is released. */
export const resultStatus = (result: ApplicantResult): string =>
  result.offered && result.position !== null
    ? `Offered a position: ${result.position.courseNumber}`
    : NO_OFFER;

/** What releasing (or hiding) does, for the modal's first paragraph. */
export const releaseExplanation = (
  released: boolean,
  type: "TA" | "ULA",
): string =>
  released
    ? `The outcomes of this ${type} recruitment are visible to its applicants. Hiding them puts things back as they were before the release: each applicant's card shows their application as on file, with no outcome.`
    : `Releasing the results tells every applicant to this ${type} recruitment the outcome of the recruitment for them: either the position they have been offered, or that they were not offered a position. It applies to every applicant at once, and can be undone with Hide Recruitment Outcomes.`;

/** The paragraph on what happens after the release, while it stands. */
export const AFTER_RELEASE_NOTE =
  "There is no need to hide the outcomes to keep working: while they are released, any assignment made or changed is seen by the applicant at once (and, in a ULA recruitment, shows a soft offer).";

/** The sentence on the offered ULA applicants, who already see their soft offer. */
export const ULA_OFFERED_NOTE =
  "Applicants offered a position already see it in their soft offer; that does not change.";

const see = (n: number): string => (n === 1 ? "sees" : "see");

/** The counts sentence of the modal. */
export const countsSentence = (
  preview: Pick<ResultsPreview, "offeredCount" | "notOfferedCount">,
  released: boolean,
): string =>
  released
    ? `${applicants(preview.offeredCount)} now ${see(preview.offeredCount)} the position they were offered, and ${applicants(preview.notOfferedCount)} ${see(preview.notOfferedCount)} "${NO_OFFER}".`
    : `${applicants(preview.offeredCount)} will see the position they were offered, and ${applicants(preview.notOfferedCount)} will see "${NO_OFFER}".`;

/** The words above the notice text: what this button does to it. */
export const noticeSentence = (released: boolean): string =>
  released
    ? "Hiding the outcomes puts this notice back at the top of the instructors' View Assignments page:"
    : "Releasing the results also takes this notice down from the top of the instructors' View Assignments page, since the students will have been told:";
