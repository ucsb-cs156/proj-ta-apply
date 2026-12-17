package edu.ucsb.cs.taapply.services;

import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.enums.RecruitmentType;

/**
 * The rules about releasing results to applicants (issue #609, step 10 of the Recruitment Steps):
 * once released, each applicant sees either the position they were offered or "No offer", in place
 * of an application that seemed pending for ever. One place, like {@link HiringDecisions} and
 * {@link SoftOffers}, so the release endpoint, the steps endpoint, the applicant's own results and
 * the notice to instructors agree.
 *
 * <p>Either every applicant of a recruitment sees their outcome or none does. The release can be
 * taken back (the outcomes hidden again), which puts everything back as it was.
 */
public final class ApplicantResults {

  private ApplicantResults() {}

  public static final String RELEASE_HIRING_DECISIONS_FIRST =
      "Release hiring decisions (step 9) before releasing results to applicants.";
  public static final String RELEASE_SOFT_OFFERS_FIRST =
      "Release soft offers before releasing results to applicants.";

  /** Whether the results have been released (and not hidden again since). */
  public static boolean isReleased(Recruitment recruitment) {
    return recruitment.getResultsReleasedAt() != null;
  }

  /**
   * Whether the applicants see their outcome now: the results are released, the hiring decisions
   * they rest on are still published, and the admin has not hidden the recruitment (issue #496).
   */
  public static boolean areVisible(Recruitment recruitment) {
    return isReleased(recruitment)
        && Boolean.TRUE.equals(recruitment.getAssignmentsPublished())
        && !RecruitmentVisibility.isHidden(recruitment);
  }

  /**
   * The first prerequisite of releasing the results that is not met, as the message to show, or
   * null when all are: hiring decisions are released (step 9) and, for a ULA recruitment, soft
   * offers are released too, since those are how its offered applicants are told.
   */
  public static String unmetPrerequisite(Recruitment recruitment) {
    if (!Boolean.TRUE.equals(recruitment.getAssignmentsPublished())) {
      return RELEASE_HIRING_DECISIONS_FIRST;
    }
    if (recruitment.getType() == RecruitmentType.ULA && !SoftOffers.isReleased(recruitment)) {
      return RELEASE_SOFT_OFFERS_FIRST;
    }
    return null;
  }
}
