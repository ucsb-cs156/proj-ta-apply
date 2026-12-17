package edu.ucsb.cs.taapply.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;

/** The rules of releasing results to applicants (issue #609). */
class ApplicantResultsTests {

  private static final LocalDateTime RELEASED = LocalDateTime.of(2026, 12, 1, 10, 0);

  private static Recruitment recruitment(RecruitmentType type) {
    return Recruitment.builder().id(7L).quarter("20264").type(type).build();
  }

  @Test
  void results_are_released_once_stamped() {
    Recruitment r = recruitment(RecruitmentType.TA);
    assertFalse(ApplicantResults.isReleased(r));
    r.setResultsReleasedAt(RELEASED);
    assertTrue(ApplicantResults.isReleased(r));
  }

  @Test
  void applicants_see_released_results_while_the_hiring_decisions_stay_published() {
    Recruitment r = recruitment(RecruitmentType.TA);
    r.setAssignmentsPublished(true);
    assertFalse(ApplicantResults.areVisible(r));

    r.setResultsReleasedAt(RELEASED);
    assertTrue(ApplicantResults.areVisible(r));

    // Taking the hiring decisions back takes the outcomes with them.
    r.setAssignmentsPublished(false);
    assertFalse(ApplicantResults.areVisible(r));
    r.setAssignmentsPublished(null);
    assertFalse(ApplicantResults.areVisible(r));
  }

  @Test
  void applicants_see_nothing_of_a_hidden_recruitment() {
    Recruitment r = recruitment(RecruitmentType.TA);
    r.setAssignmentsPublished(true);
    r.setResultsReleasedAt(RELEASED);
    r.setHidden(true);
    assertFalse(ApplicantResults.areVisible(r));
  }

  @Test
  void a_ta_recruitment_needs_only_its_hiring_decisions_released() {
    Recruitment r = recruitment(RecruitmentType.TA);
    assertEquals(
        ApplicantResults.RELEASE_HIRING_DECISIONS_FIRST, ApplicantResults.unmetPrerequisite(r));
    r.setAssignmentsPublished(true);
    assertNull(ApplicantResults.unmetPrerequisite(r));
  }

  @Test
  void a_ula_recruitment_needs_its_soft_offers_released_too() {
    Recruitment r = recruitment(RecruitmentType.ULA);
    assertEquals(
        ApplicantResults.RELEASE_HIRING_DECISIONS_FIRST, ApplicantResults.unmetPrerequisite(r));
    r.setAssignmentsPublished(true);
    assertEquals(ApplicantResults.RELEASE_SOFT_OFFERS_FIRST, ApplicantResults.unmetPrerequisite(r));
    r.setSoftOffersReleasedAt(RELEASED);
    assertNull(ApplicantResults.unmetPrerequisite(r));
  }

  @Test
  void the_messages_name_the_step_to_do_first() {
    assertEquals(
        "Release hiring decisions (step 9) before releasing results to applicants.",
        ApplicantResults.RELEASE_HIRING_DECISIONS_FIRST);
    assertEquals(
        "Release soft offers before releasing results to applicants.",
        ApplicantResults.RELEASE_SOFT_OFFERS_FIRST);
  }
}
