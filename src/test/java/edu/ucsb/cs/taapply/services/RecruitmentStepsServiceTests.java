package edu.ucsb.cs.taapply.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.AllocationVisibility;
import edu.ucsb.cs.taapply.enums.ApplicationStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.DraftApplicationRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import edu.ucsb.cs.taapply.services.CourseTargetsService.CourseTargets;
import edu.ucsb.cs.taapply.services.RecruitmentStepsService.Link;
import edu.ucsb.cs.taapply.services.RecruitmentStepsService.RankingProgress;
import edu.ucsb.cs.taapply.services.RecruitmentStepsService.Step;
import edu.ucsb.cs.taapply.services.RecruitmentStepsService.Steps;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(classes = {RecruitmentStepsService.class})
@ActiveProfiles("test")
public class RecruitmentStepsServiceTests {

  @Autowired RecruitmentStepsService service;
  @MockitoBean RecruitmentCourseRepository recruitmentCourseRepository;
  @MockitoBean AssignmentsService assignmentsService;
  @MockitoBean DraftApplicationRepository draftApplicationRepository;
  @MockitoBean CourseTargetsService courseTargetsService;

  private static final String COURSES = "/admin/recruitments/7/courses";
  private static final List<Link> SEE_APPLICATIONS =
      List.of(new Link("(see applications)", "/admin/recruitments/7/applications"));
  private static final List<Link> SEE_DRAFTS =
      List.of(new Link("(see draft applications)", "/admin/recruitments/7/draft-applications"));
  private static final List<Link> SEE_RANKINGS = List.of(new Link("(see rankings)", COURSES));

  /**
   * Issue #358: the allocation links go to the quarter's Combined Allocation page (fresh() is F26).
   */
  private static final String ALLOCATIONS = "/admin/allocations/F26";

  private static final List<Link> SEE_ALLOCATIONS =
      List.of(new Link("(see allocations)", ALLOCATIONS));

  /**
   * Issue #317: step 8's link is to the admin page where assignments are made, step 9's to the
   * read-only page where they are seen, each named like the card's button.
   */
  private static final List<Link> MAKE_ASSIGNMENTS =
      List.of(new Link("Make Assignments", "/admin/recruitments/7/assignments"));

  private static final List<Link> VIEW_ASSIGNMENTS =
      List.of(new Link("View Assignments", "/recruitments/7/assignments"));

  /** A recruitment that has only just been created: nothing done but step 1. */
  private static Recruitment fresh() {
    return Recruitment.builder()
        .id(7L)
        .quarter("20264")
        .type(RecruitmentType.TA)
        .tentativeOpeningDate(LocalDate.of(2026, 9, 1))
        .primaryConsiderationDate(LocalDate.of(2026, 9, 15))
        .createdAt(LocalDateTime.of(2026, 8, 20, 14, 30))
        .build();
  }

  @BeforeEach
  public void nothingAllocatedOrAssigned() {
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of());
    when(assignmentsService.realApplications(7L)).thenReturn(List.of());
    when(draftApplicationRepository.countByRecruitmentId(7L)).thenReturn(0L);
  }

  private Step step(Recruitment recruitment, int number) {
    return service.stepsFor(recruitment).steps().get(number - 1);
  }

  private static RecruitmentCourse course(long id, int allocation, boolean removed) {
    return RecruitmentCourse.builder()
        .id(id)
        .recruitmentId(7L)
        .courseId("CMPSC   " + id)
        .enrollCode("EC" + id)
        .allocation(allocation)
        .removed(removed)
        .build();
  }

  private static Application assignedTo(long id, Long courseId) {
    return Application.builder().id(id).tentativeAssignmentId(courseId).build();
  }

  // ---- issue #453: the ranking progress thermometer ----

  /** One course's figures as CourseTargetsService gives them; only these two matter here. */
  private static CourseTargets ranked(long courseId, int allocation, int rankedCount) {
    return new CourseTargets(courseId, allocation, 0, 0, rankedCount, 0);
  }

  @Test
  public void there_is_no_ranking_progress_until_faculty_ranking_has_been_opened()
      throws Exception {
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(course(1, 2, false)));

    Steps steps = service.stepsFor(fresh());

    assertNull(steps.rankingProgress());
    assertFalse(new ObjectMapper().valueToTree(steps).has("rankingProgress"));
    verify(courseTargetsService, never()).targetsFor(any(), any(List.class));
  }

  @Test
  public void ranking_progress_counts_courses_with_the_minimum_and_with_the_requested_rankings()
      throws Exception {
    // allocation, ranked: minimum (>= allocation)? requested (>= 2 x allocation)?
    RecruitmentCourse belowMinimum = course(1, 2, false); // 1: no, no
    RecruitmentCourse exactlyMinimum = course(2, 2, false); // 2: yes, no
    RecruitmentCourse oneShortOfRequested = course(3, 2, false); // 3: yes, no
    RecruitmentCourse exactlyRequested = course(6, 2, false); // 4: yes, yes
    RecruitmentCourse beyondRequested = course(7, 1, false); // 5: yes, yes
    List<RecruitmentCourse> counted =
        List.of(
            belowMinimum, exactlyMinimum, oneShortOfRequested, exactlyRequested, beyondRequested);
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(
            List.of(
                belowMinimum,
                exactlyMinimum,
                course(4, 0, false), // allocated no one: not counted
                oneShortOfRequested,
                exactlyRequested,
                beyondRequested,
                course(5, 2, true))); // removed: not counted
    when(courseTargetsService.targetsFor(7L, counted))
        .thenReturn(
            Map.of(
                1L, ranked(1, 2, 1),
                2L, ranked(2, 2, 2),
                3L, ranked(3, 2, 3),
                6L, ranked(6, 2, 4),
                7L, ranked(7, 1, 5)));
    Recruitment recruitment = fresh();
    // Opened once and closed since: still shown.
    recruitment.setFacultyReviewOpeningDate(LocalDate.of(2026, 10, 1));
    recruitment.setReviewStatus("Closed");

    Steps steps = service.stepsFor(recruitment);

    assertEquals(new RankingProgress(5, 4, 2, 2), steps.rankingProgress());
    JsonNode json = new ObjectMapper().valueToTree(steps).get("rankingProgress");
    assertEquals(5, json.get("courses").asInt());
    assertEquals(4, json.get("coursesWithMinimum").asInt());
    assertEquals(2, json.get("coursesWithRequested").asInt());
    assertEquals(2, json.get("requestedRankingsPerPosition").asInt());
  }

  @Test
  public void ranking_progress_with_no_allocated_courses_is_all_zeros() {
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(course(1, 0, false)));
    when(courseTargetsService.targetsFor(7L, List.of())).thenReturn(Map.of());
    Recruitment recruitment = fresh();
    recruitment.setFacultyReviewOpeningDate(LocalDate.of(2026, 10, 1));
    recruitment.setReviewStatus("Open");

    assertEquals(new RankingProgress(0, 0, 0, 2), service.stepsFor(recruitment).rankingProgress());
  }

  // ---- the whole thing ----

  @Test
  public void a_fresh_recruitment_has_ten_steps_and_only_the_first_is_done() {
    Steps steps = service.stepsFor(fresh());

    assertEquals(7L, steps.recruitmentId());
    assertEquals(RecruitmentType.TA, steps.type());
    assertEquals(10, steps.steps().size());
    for (int i = 0; i < 10; i++) {
      assertEquals(i + 1, steps.steps().get(i).number());
    }
    assertEquals(
        List.of(true, false, false, false, false, false, false, false, false, false),
        steps.steps().stream().map(Step::done).toList());
    assertEquals(
        List.of(
            "Created: 2026-08-20",
            "Tentative: 2026-09-01",
            "Hiring Target: 1",
            "Prim. Consid: 2026-09-15",
            "Not released yet",
            "Not opened yet",
            "Not closed yet",
            "Still to assign: 1",
            "Not released yet",
            "Not released yet"),
        steps.steps().stream().map(Step::label).toList());
  }

  @Test
  public void the_response_keeps_the_type_and_leaves_out_what_does_not_apply() throws Exception {
    Recruitment ula = fresh();
    ula.setType(RecruitmentType.ULA);
    Steps steps = service.stepsFor(ula);
    assertEquals(RecruitmentType.ULA, steps.type());

    JsonNode json = new ObjectMapper().valueToTree(steps);
    JsonNode first = json.get("steps").get(0);
    // Step 1 has a number, flag, label, the course count and the (see courses) link.
    assertEquals(
        List.of("number", "done", "label", "detail", "links"), List.copyOf(fieldNames(first)));
    assertEquals("ULA", json.get("type").asText());
    // Step 9 is the only one with a tentative flag.
    assertTrue(json.get("steps").get(8).has("tentative"));
    assertFalse(json.get("steps").get(7).has("tentative"));
    assertEquals("publishAssignments", json.get("steps").get(8).get("action").asText());
    assertFalse(json.get("steps").get(8).has("href"));
  }

  private static List<String> fieldNames(JsonNode node) {
    java.util.ArrayList<String> names = new java.util.ArrayList<>();
    node.fieldNames().forEachRemaining(names::add);
    return names;
  }

  // ---- step 1 ----

  @Test
  public void step_1_is_always_done_and_says_when_when_it_is_known() {
    assertEquals(
        new Step(
            1,
            true,
            "Created: 2026-08-20",
            "0 courses",
            null,
            null,
            null,
            List.of(new Link("(see courses)", COURSES)),
            null,
            null),
        step(fresh(), 1));

    Recruitment legacy = fresh();
    legacy.setCreatedAt(null);
    assertEquals(
        new Step(
            1,
            true,
            "Created",
            "0 courses",
            null,
            null,
            null,
            List.of(new Link("(see courses)", COURSES)),
            null,
            null),
        step(legacy, 1));
  }

  // ---- steps 2 and 4: applications ----

  @Test
  public void step_2_offers_to_open_until_applications_have_opened() {
    assertEquals(
        new Step(
            2,
            false,
            "Tentative: 2026-09-01",
            "0 draft applications",
            null,
            "openApplications",
            null,
            SEE_DRAFTS,
            null,
            null),
        step(fresh(), 2));

    Recruitment noDate = fresh();
    noDate.setTentativeOpeningDate(null);
    assertEquals("Tentative: not set", step(noDate, 2).label());
  }

  @Test
  public void step_2_is_done_once_opened_and_then_offers_to_close() {
    Recruitment open = fresh();
    open.setApplicationStatus(ApplicationStatus.OPEN);
    open.setActualOpeningDate(LocalDate.of(2026, 9, 2));

    assertEquals(
        new Step(
            2,
            true,
            "Opened: 2026-09-02",
            "0 draft applications",
            null,
            "closeApplications",
            null,
            SEE_DRAFTS,
            null,
            null),
        step(open, 2));
    // Closing again later does not make step 2 undone, and the modal turns back to opening.
    open.setApplicationStatus(ApplicationStatus.CLOSED);
    assertTrue(step(open, 2).done());
    assertEquals("openApplications", step(open, 2).action());
  }

  @Test
  public void step_4_shows_the_primary_consideration_date_until_applications_are_closed() {
    assertEquals(
        new Step(
            4,
            false,
            "Prim. Consid: 2026-09-15",
            "0 applications",
            null,
            "openApplications",
            null,
            SEE_APPLICATIONS,
            null,
            null),
        step(fresh(), 4));

    Recruitment noDate = fresh();
    noDate.setPrimaryConsiderationDate(null);
    assertEquals("Prim. Consid: not set", step(noDate, 4).label());

    Recruitment open = fresh();
    open.setApplicationStatus(ApplicationStatus.OPEN);
    open.setActualOpeningDate(LocalDate.of(2026, 9, 2));
    assertFalse(step(open, 4).done());
    assertEquals("closeApplications", step(open, 4).action());
  }

  @Test
  public void step_4_is_done_when_closed_after_having_been_closed_once() {
    Recruitment closed = fresh();
    closed.setActualOpeningDate(LocalDate.of(2026, 9, 2));
    closed.setActualClosingDate(LocalDate.of(2026, 9, 20));

    assertEquals(
        new Step(
            4,
            true,
            "Closed: 2026-09-20",
            "0 applications",
            null,
            "openApplications",
            null,
            SEE_APPLICATIONS,
            null,
            null),
        step(closed, 4));
  }

  @Test
  public void step_4_is_not_done_when_applications_were_reopened_after_closing() {
    Recruitment reopened = fresh();
    reopened.setActualOpeningDate(LocalDate.of(2026, 9, 2));
    reopened.setActualClosingDate(LocalDate.of(2026, 9, 20));
    reopened.setApplicationStatus(ApplicationStatus.OPEN);

    Step step = step(reopened, 4);
    assertFalse(step.done());
    assertEquals("Prim. Consid: 2026-09-15", step.label());
  }

  // ---- step 3: budget / allocations ----

  @Test
  public void step_3_is_done_when_the_allocations_add_up_to_the_target() {
    Recruitment r = fresh();
    r.setTotalHiringTarget(8);
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(course(1, 5, false), course(2, 3, false)));

    Step step = step(r, 3);
    assertTrue(step.done());
    assertEquals("Hiring Target: 8", step.label());
    assertNull(step.href());
    assertNull(step.action());
    assertEquals(
        List.of(new Link("Budget", "/admin/budget/F26"), new Link("Allocations", ALLOCATIONS)),
        step.titleLinks());
  }

  @Test
  public void step_3_is_not_done_when_the_allocations_fall_short_or_overshoot() {
    Recruitment r = fresh();
    r.setTotalHiringTarget(8);
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(course(1, 5, false), course(2, 2, false)));
    assertFalse(step(r, 3).done());

    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(course(1, 5, false), course(2, 4, false)));
    assertFalse(step(r, 3).done());
  }

  @Test
  public void removed_courses_do_not_count_toward_the_allocations() {
    Recruitment r = fresh();
    r.setTotalHiringTarget(8);
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(course(1, 8, false), course(2, 6, true)));

    assertTrue(step(r, 3).done());
  }

  @Test
  public void the_budget_link_writes_the_quarter_as_admins_do() {
    for (String[] pair :
        new String[][] {
          {"20261", "W26"}, {"20262", "S26"}, {"20263", "M26"}, {"20264", "F26"}, {"20311", "W31"}
        }) {
      Recruitment r = fresh();
      r.setQuarter(pair[0]);
      assertEquals("/admin/budget/" + pair[1], step(r, 3).titleLinks().get(0).href());
      // Issue #358: so does the Allocations link, and step 5's (see allocations).
      assertEquals("/admin/allocations/" + pair[1], step(r, 3).titleLinks().get(1).href());
      assertEquals("/admin/allocations/" + pair[1], step(r, 5).links().get(0).href());
    }
  }

  // ---- step 5: release allocations ----

  @Test
  public void step_5_is_done_when_the_visibility_is_not_admins_only() {
    Recruitment r = fresh();
    r.setAllocationVisibility(AllocationVisibility.OWN_COURSES);
    r.setAllocationsReleasedAt(LocalDateTime.of(2026, 10, 3, 9, 0));
    assertEquals(
        new Step(
            5,
            true,
            "Released: 2026-10-03",
            null,
            null,
            "allocationVisibility",
            null,
            SEE_ALLOCATIONS,
            null,
            null),
        step(r, 5));

    r.setAllocationVisibility(AllocationVisibility.ALL_COURSES);
    assertTrue(step(r, 5).done());

    assertEquals(
        new Step(
            5,
            false,
            "Not released yet",
            null,
            null,
            "allocationVisibility",
            null,
            SEE_ALLOCATIONS,
            null,
            null),
        step(fresh(), 5));
  }

  @Test
  public void step_5_without_a_stamp_just_says_released() {
    Recruitment r = fresh();
    r.setAllocationVisibility(AllocationVisibility.OWN_COURSES);
    assertEquals("Released", step(r, 5).label());
  }

  @Test
  public void step_5_after_withdrawing_is_not_done_even_though_a_release_was_stamped() {
    Recruitment r = fresh();
    r.setAllocationsReleasedAt(LocalDateTime.of(2026, 10, 3, 9, 0));
    Step step = step(r, 5);
    assertFalse(step.done());
    assertEquals("Not released yet", step.label());
  }

  // ---- steps 6 and 7: faculty ranking ----

  @Test
  public void step_6_offers_to_open_until_reviews_have_opened() {
    assertEquals(
        new Step(
            6, false, "Not opened yet", null, null, "openReviews", null, SEE_RANKINGS, null, null),
        step(fresh(), 6));

    Recruitment open = fresh();
    open.setReviewStatus("Open");
    open.setFacultyReviewOpeningDate(LocalDate.of(2026, 10, 5));
    assertEquals(
        new Step(
            6,
            true,
            "Opened: 2026-10-05",
            null,
            null,
            "closeReviews",
            null,
            SEE_RANKINGS,
            null,
            null),
        step(open, 6));
  }

  @Test
  public void step_7_shows_the_deadline_while_reviews_are_open_and_not_closed_yet_without_one() {
    assertEquals(
        new Step(
            7, false, "Not closed yet", null, null, "openReviews", null, SEE_RANKINGS, null, null),
        step(fresh(), 7));

    Recruitment open = fresh();
    open.setReviewStatus("Open");
    open.setFacultyReviewOpeningDate(LocalDate.of(2026, 10, 5));
    open.setFacultyRankingDeadline(LocalDate.of(2026, 10, 15));
    assertEquals(
        new Step(
            7,
            false,
            "Deadline: 2026-10-15",
            null,
            null,
            "closeReviews",
            null,
            SEE_RANKINGS,
            null,
            null),
        step(open, 7));
  }

  @Test
  public void step_7_is_done_when_closed_and_says_when_if_it_is_known() {
    Recruitment closed = fresh();
    closed.setReviewStatus("Closed");
    closed.setFacultyReviewOpeningDate(LocalDate.of(2026, 10, 5));
    closed.setFacultyRankingDeadline(LocalDate.of(2026, 10, 15));
    closed.setFacultyReviewClosedAt(LocalDateTime.of(2026, 10, 16, 8, 0));
    assertEquals(
        new Step(
            7,
            true,
            "Closed: 2026-10-16",
            null,
            null,
            "openReviews",
            null,
            SEE_RANKINGS,
            null,
            null),
        step(closed, 7));

    closed.setFacultyReviewClosedAt(null);
    assertEquals("Closed", step(closed, 7).label());
  }

  // ---- step 8: assignments ----

  @Test
  public void step_8_counts_what_is_still_to_assign() {
    Recruitment r = fresh();
    r.setTotalHiringTarget(5);
    when(assignmentsService.realApplications(7L))
        .thenReturn(List.of(assignedTo(1, 10L), assignedTo(2, 10L), assignedTo(3, 11L)));

    assertEquals(
        new Step(
            8,
            false,
            "Still to assign: 2",
            null,
            "/admin/recruitments/7/assignments",
            null,
            null,
            MAKE_ASSIGNMENTS,
            null,
            null),
        step(r, 8));
  }

  @Test
  public void step_8_is_complete_at_or_above_the_target_and_unassigned_applications_do_not_count() {
    Recruitment r = fresh();
    r.setTotalHiringTarget(2);
    when(assignmentsService.realApplications(7L))
        .thenReturn(List.of(assignedTo(1, 10L), assignedTo(2, 11L), assignedTo(3, null)));
    Step atTarget = step(r, 8);
    assertTrue(atTarget.done());
    assertEquals("Assignment complete", atTarget.label());

    r.setTotalHiringTarget(1);
    assertTrue(step(r, 8).done());
    assertEquals("Assignment complete", step(r, 8).label());

    r.setTotalHiringTarget(3);
    assertFalse(step(r, 8).done());
    assertEquals("Still to assign: 1", step(r, 8).label());
  }

  // ---- step 9: release hiring decisions ----

  @Test
  public void step_9_before_publishing_opens_the_publish_modal() {
    assertEquals(
        new Step(
            9,
            false,
            "Not released yet",
            null,
            null,
            "publishAssignments",
            null,
            VIEW_ASSIGNMENTS,
            false,
            "Close Faculty Ranking before releasing hiring decisions."),
        step(fresh(), 9));
  }

  @Test
  public void step_9_once_published_links_to_the_published_page_and_says_when() {
    Recruitment r = fresh();
    r.setAssignmentsPublished(true);
    r.setAssignmentsPublishedAt(LocalDateTime.of(2026, 11, 1, 16, 45));
    r.setApplicationStatus(ApplicationStatus.CLOSED);
    r.setReviewStatus("Closed");

    assertEquals(
        new Step(
            9,
            true,
            "Released: 2026-11-01",
            null,
            "/recruitments/7/assignments",
            null,
            null,
            VIEW_ASSIGNMENTS,
            false,
            null),
        step(r, 9));

    r.setAssignmentsPublishedAt(null);
    assertEquals("Released", step(r, 9).label());
  }

  @Test
  public void published_decisions_are_tentative_while_applications_or_ranking_are_open() {
    Recruitment r = fresh();
    r.setAssignmentsPublished(true);
    r.setApplicationStatus(ApplicationStatus.CLOSED);
    r.setReviewStatus("Closed");
    assertFalse(step(r, 9).tentative());

    r.setApplicationStatus(ApplicationStatus.OPEN);
    assertTrue(step(r, 9).tentative());

    r.setApplicationStatus(ApplicationStatus.CLOSED);
    r.setReviewStatus("Open");
    assertTrue(step(r, 9).tentative());

    r.setApplicationStatus(ApplicationStatus.OPEN);
    assertTrue(step(r, 9).tentative());
  }

  @Test
  public void unpublished_decisions_are_never_tentative() {
    Recruitment r = fresh();
    r.setApplicationStatus(ApplicationStatus.OPEN);
    r.setReviewStatus("Open");
    assertFalse(step(r, 9).tentative());

    r.setAssignmentsPublished(null);
    assertFalse(step(r, 9).done());
    assertFalse(step(r, 9).tentative());
  }

  // ---- step 9: what stands in the way of releasing (issue #237) ----

  @Test
  public void step_9_names_the_first_unmet_prerequisite_in_order() {
    Recruitment r = fresh();
    r.setReviewStatus("Open");
    r.setApplicationStatus(ApplicationStatus.OPEN);
    assertEquals(
        "Close Faculty Ranking before releasing hiring decisions.", step(r, 9).blockedReason());

    r.setReviewStatus("Closed");
    assertEquals(
        "Close Applications before releasing hiring decisions.", step(r, 9).blockedReason());

    r.setApplicationStatus(ApplicationStatus.CLOSED);
    assertEquals(
        "Assign candidates to slots before releasing hiring decisions.",
        step(r, 9).blockedReason());
  }

  @Test
  public void step_9_has_no_blocked_reason_when_every_prerequisite_is_met() {
    Recruitment r = fresh();
    r.setReviewStatus("Closed");
    r.setApplicationStatus(ApplicationStatus.CLOSED);
    when(assignmentsService.realApplications(7L)).thenReturn(List.of(assignedTo(1L, 10L)));

    assertNull(step(r, 9).blockedReason());
  }

  @Test
  public void step_9_has_no_blocked_reason_once_released_and_no_other_step_ever_has_one() {
    Recruitment r = fresh();
    r.setAssignmentsPublished(true);
    assertNull(step(r, 9).blockedReason());

    for (int number = 1; number <= 8; number++) {
      assertNull(step(fresh(), number).blockedReason());
    }
  }

  // ---- step 10: release results to applicants (issue #609) ----

  @Test
  public void step_10_before_release_opens_the_release_results_modal_and_waits_for_step_9() {
    assertEquals(
        new Step(
            10,
            false,
            "Not released yet",
            null,
            null,
            "releaseResults",
            null,
            null,
            null,
            "Release hiring decisions (step 9) before releasing results to applicants."),
        step(fresh(), 10));
  }

  @Test
  public void step_10_of_a_ta_recruitment_may_be_released_once_hiring_decisions_are() {
    Recruitment r = fresh();
    r.setAssignmentsPublished(true);
    assertNull(step(r, 10).blockedReason());
    assertFalse(step(r, 10).done());
  }

  @Test
  public void step_10_of_a_ula_recruitment_waits_for_soft_offers_too() {
    Recruitment r = fresh();
    r.setType(RecruitmentType.ULA);
    r.setAssignmentsPublished(true);
    assertEquals(
        "Release soft offers before releasing results to applicants.", step(r, 10).blockedReason());

    r.setSoftOffersReleasedAt(LocalDateTime.of(2026, 11, 30, 9, 0));
    assertNull(step(r, 10).blockedReason());
  }

  @Test
  public void step_10_once_released_is_done_says_when_and_opens_the_modal_to_hide_them() {
    Recruitment r = fresh();
    r.setAssignmentsPublished(true);
    r.setResultsReleasedAt(LocalDateTime.of(2026, 12, 1, 10, 15));
    assertEquals(
        new Step(
            10, true, "Released: 2026-12-01", null, null, "releaseResults", null, null, null, null),
        step(r, 10));
  }

  // ---- the counts and links under the boxes (issue #249) ----

  @Test
  public void step_1_counts_the_courses_that_have_not_been_removed() {
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(course(1, 1, false), course(2, 1, false), course(3, 1, true)));
    assertEquals("2 courses", step(fresh(), 1).detail());

    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(course(1, 1, false), course(3, 1, true)));
    assertEquals("1 course", step(fresh(), 1).detail());
  }

  @Test
  public void step_4_counts_the_real_applications_and_links_to_them() {
    when(assignmentsService.realApplications(7L))
        .thenReturn(List.of(assignedTo(1, 10L), assignedTo(2, null), assignedTo(3, null)));
    assertEquals("3 applications", step(fresh(), 4).detail());
    assertEquals(SEE_APPLICATIONS, step(fresh(), 4).links());

    when(assignmentsService.realApplications(7L)).thenReturn(List.of(assignedTo(1, null)));
    assertEquals("1 application", step(fresh(), 4).detail());
  }

  @Test
  public void step_2_counts_the_drafts_not_the_applications_and_links_to_them() {
    when(assignmentsService.realApplications(7L)).thenReturn(List.of(assignedTo(1, null)));
    when(draftApplicationRepository.countByRecruitmentId(7L)).thenReturn(3L);
    assertEquals("3 draft applications", step(fresh(), 2).detail());
    assertEquals(SEE_DRAFTS, step(fresh(), 2).links());

    when(draftApplicationRepository.countByRecruitmentId(7L)).thenReturn(1L);
    assertEquals("1 draft application", step(fresh(), 2).detail());
  }

  @Test
  public void only_steps_1_2_and_4_have_a_detail_line() {
    for (int number : new int[] {3, 5, 6, 7, 8, 9}) {
      assertNull(step(fresh(), number).detail());
    }
  }

  @Test
  public void every_step_but_3_has_its_links_and_3_keeps_its_two_title_links() {
    assertNull(step(fresh(), 3).links());
    assertEquals(2, step(fresh(), 3).titleLinks().size());
    assertEquals(SEE_ALLOCATIONS, step(fresh(), 5).links());
    assertEquals(SEE_RANKINGS, step(fresh(), 6).links());
    assertEquals(SEE_RANKINGS, step(fresh(), 7).links());
    assertEquals(MAKE_ASSIGNMENTS, step(fresh(), 8).links());
    assertEquals(VIEW_ASSIGNMENTS, step(fresh(), 9).links());
  }

  /**
   * Issue #317: the two steps are told apart by their links' words and destinations, whether or not
   * the assignments are published; step 9's title joins its link once they are.
   */
  @Test
  public void steps_8_and_9_say_make_and_view_assignments_before_and_after_publishing() {
    Recruitment r = fresh();
    for (boolean published : new boolean[] {false, true}) {
      r.setAssignmentsPublished(published);
      Step make = step(r, 8);
      Step view = step(r, 9);
      assertEquals("Make Assignments", make.links().get(0).text());
      assertEquals("/admin/recruitments/7/assignments", make.links().get(0).href());
      assertEquals(make.href(), make.links().get(0).href());
      assertEquals("View Assignments", view.links().get(0).text());
      assertEquals("/recruitments/7/assignments", view.links().get(0).href());
      assertEquals(published ? "/recruitments/7/assignments" : null, view.href());
      assertEquals(published ? null : "publishAssignments", view.action());
    }
  }
}
