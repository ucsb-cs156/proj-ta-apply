package edu.ucsb.cs.taapply.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.CandidateRanking;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.ApplicationOrigin;
import edu.ucsb.cs.taapply.enums.ApplicationReviewStatus;
import edu.ucsb.cs.taapply.enums.ClassLevel;
import edu.ucsb.cs.taapply.enums.CourseInterest;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.ApplicationRepository;
import edu.ucsb.cs.taapply.repository.CandidateRankingRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import edu.ucsb.cs.taapply.services.AssignmentsService.AssignmentRow;
import edu.ucsb.cs.taapply.services.AssignmentsService.Assignments;
import edu.ucsb.cs.taapply.services.AssignmentsService.CourseSummary;
import edu.ucsb.cs.taapply.services.AssignmentsService.IdentityColumn;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AssignmentsServiceTests {
  @Mock ApplicationRepository applicationRepository;
  @Mock RecruitmentCourseRepository recruitmentCourseRepository;
  @Mock CandidateRankingRepository candidateRankingRepository;
  @Mock DeveloperModeService developerModeService;
  @InjectMocks AssignmentsService service;

  private static Recruitment recruitment(RecruitmentType type) {
    return Recruitment.builder().id(7L).type(type).build();
  }

  private static RecruitmentCourse course(
      long id, String name, String section, String enroll, int allocation) {
    return RecruitmentCourse.builder()
        .id(id)
        .recruitmentId(7L)
        .courseId(name)
        .section(section)
        .enrollCode(enroll)
        .allocation(allocation)
        .build();
  }

  private static CandidateRanking rank(long courseId, long applicationId, Integer rank) {
    return CandidateRanking.builder()
        .recruitmentCourseId(courseId)
        .applicationId(applicationId)
        .rank(rank)
        .build();
  }

  private static Application applicant(long id, Long tentative) {
    return Application.builder()
        .id(id)
        .recruitmentId(7L)
        .firstName("Ada")
        .lastName("Lovelace")
        .email("a" + id + "@ucsb.edu")
        .major("Computer Science")
        .classLevel(ClassLevel.PHD)
        .yearInProgram("2")
        .graduationDate("Spring 2027")
        .gpaMajor(3.75)
        .gpaOverall(3.5)
        .previousServiceAsUla(2)
        .videoLink("PRIVATE VIDEO")
        .adminComments("PRIVATE ADMIN COMMENTS")
        .middleName("PRIVATE MIDDLE NAME")
        .tentativeAssignmentId(tentative)
        .build();
  }

  private static List<String> headers(List<IdentityColumn> columns) {
    return columns.stream().map(IdentityColumn::header).toList();
  }

  private static List<Object> values(List<IdentityColumn> columns, Application application) {
    return columns.stream().map(c -> c.value().apply(application)).toList();
  }

  // ---- identity columns ----

  @Test
  void ta_identity_columns_in_csv_order_with_class_level_and_no_private_fields() {
    List<IdentityColumn> columns = AssignmentsService.identityColumns(RecruitmentType.TA);
    assertEquals(
        List.of(
            "firstName",
            "lastName",
            "email",
            "major",
            "classLevel",
            "yearInProgram",
            "graduationDate"),
        headers(columns));
    assertEquals(
        List.of(
            "Ada",
            "Lovelace",
            "a1@ucsb.edu",
            "Computer Science",
            ClassLevel.PHD,
            "2",
            "Spring 2027"),
        values(columns, applicant(1, null)));
  }

  @Test
  void ula_identity_columns_in_csv_order_with_gpas_and_service() {
    List<IdentityColumn> columns = AssignmentsService.identityColumns(RecruitmentType.ULA);
    assertEquals(
        List.of(
            "firstName",
            "lastName",
            "email",
            "major",
            "yearInProgram",
            "graduationDate",
            "gpaMajor",
            "gpaOverall",
            "previousServiceAsUla"),
        headers(columns));
    assertEquals(
        List.of(
            "Ada", "Lovelace", "a1@ucsb.edu", "Computer Science", "2", "Spring 2027", 3.75, 3.5, 2),
        values(columns, applicant(1, null)));
  }

  /**
   * Issue #292: a first quarter applicant has no GPAs, and the exports say so instead of a blank.
   */
  @Test
  void a_first_quarter_applicant_has_the_marker_in_place_of_both_gpas() {
    List<IdentityColumn> columns = AssignmentsService.identityColumns(RecruitmentType.ULA);
    Application first = applicant(1, null);
    first.setFirstQuarter(true);
    first.setGpaMajor(null);
    first.setGpaOverall(null);

    assertEquals(
        List.of(
            "Ada",
            "Lovelace",
            "a1@ucsb.edu",
            "Computer Science",
            "2",
            "Spring 2027",
            "First quarter",
            "First quarter",
            2),
        values(columns, first));
  }

  @Test
  void identity_columns_are_a_fresh_list_each_time() {
    List<IdentityColumn> first = AssignmentsService.identityColumns(RecruitmentType.TA);
    first.clear();
    assertEquals(7, AssignmentsService.identityColumns(RecruitmentType.TA).size());
  }

  // ---- ordering and labels ----

  @Test
  void courses_sort_by_course_id_then_section_then_enrollment_code_with_nulls_first() {
    RecruitmentCourse a = course(1, "CMPSC 16", "0100", "900", 0);
    RecruitmentCourse b = course(2, "CMPSC 16", "0200", "100", 0);
    RecruitmentCourse c = course(3, "CMPSC 16", "0100", "100", 0);
    RecruitmentCourse d = course(4, "CMPSC 8", null, null, 0);
    RecruitmentCourse e = course(5, null, null, null, 0);
    List<RecruitmentCourse> sorted = new ArrayList<>(List.of(a, b, c, d, e));
    sorted.sort(AssignmentsService.BY_COURSE_SECTION_ENROLL);
    assertEquals(List.of(e, c, a, b, d), sorted);
  }

  // ---- course numbers and CSV headings (issue #188) ----

  @Test
  void course_number_is_everything_after_the_subject() {
    assertEquals("5A", AssignmentsService.courseNumber("CMPSC     5A"));
    assertEquals("16", AssignmentsService.courseNumber("CMPSC    16"));
    assertEquals("130A", AssignmentsService.courseNumber("CMPSC   130A"));
    assertEquals("16", AssignmentsService.courseNumber("CMPSC 16"));
    assertEquals("16", AssignmentsService.courseNumber("  CMPSC 16  "));
    assertEquals("154A", AssignmentsService.courseNumber("ECE     154A"));
    // Odd ids: whatever follows the first whitespace, kept as is.
    assertEquals("\"8\",\n星", AssignmentsService.courseNumber("CMPSC \"8\",\n星"));
    assertEquals("", AssignmentsService.courseNumber("CMPSC"));
    assertEquals("", AssignmentsService.courseNumber("   "));
    assertEquals("", AssignmentsService.courseNumber(""));
    assertEquals("", AssignmentsService.courseNumber(null));
  }

  @Test
  void a_course_with_one_section_is_headed_by_its_bare_number() {
    Map<Long, String> headings =
        AssignmentsService.headings(
            List.of(
                course(1, "CMPSC    16", "0100", "100", 0),
                course(2, "CMPSC     5A", "0100", "200", 0),
                course(3, "CMPSC   130A", null, null, 0)));
    assertEquals(Map.of(1L, "16", 2L, "5A", 3L, "130A"), headings);
  }

  @Test
  void a_course_with_several_sections_names_the_section_in_each_heading() {
    Map<Long, String> headings =
        AssignmentsService.headings(
            List.of(
                course(1, "CMPSC    16", "0100", "100", 0),
                course(2, "CMPSC    16", "0200", "200", 0),
                course(3, "CMPSC    24", "0100", "300", 0),
                course(4, "CMPSC    16", null, "400", 0)));
    assertEquals(
        Map.of(1L, "16 (section 0100)", 2L, "16 (section 0200)", 3L, "24", 4L, "16 (section )"),
        headings);
  }

  @Test
  void two_rows_with_the_same_course_and_section_fall_back_to_the_enroll_code() {
    Map<Long, String> headings =
        AssignmentsService.headings(
            List.of(
                course(1, "CMPSC    16", "0100", "100", 0),
                course(2, "CMPSC    16", "0100", "101", 0),
                course(3, "CMPSC    16", "0200", "200", 0),
                course(4, "CMPSC     8", "0100", "300", 0),
                course(5, "CMPSC     8", "0100", null, 0)));
    assertEquals(
        Map.of(
            1L, "16 (section 0100, enroll 100)",
            2L, "16 (section 0100, enroll 101)",
            3L, "16 (section 0200)",
            4L, "8 (section 0100, enroll 300)",
            5L, "8 (section 0100, enroll )"),
        headings);
  }

  @Test
  void courses_without_an_id_share_the_blank_heading() {
    assertEquals(Map.of(), AssignmentsService.headings(List.of()));
    assertEquals(
        Map.of(1L, ""), AssignmentsService.headings(List.of(course(1, null, null, null, 0))));
    assertEquals(
        Map.of(1L, " (section 0100)", 2L, " (section 0200)"),
        AssignmentsService.headings(
            List.of(course(1, null, "0100", "1", 0), course(2, "CMPSC", "0200", "2", 0))));
  }

  // ---- what the CSVs' Tentative Assignment column holds (issue #584) ----

  @Test
  void an_assignment_cell_is_the_whole_course_id_in_the_fixed_width_form() {
    // Ids as the course tables pad them and as a person would type them read alike.
    Map<Long, String> cells =
        AssignmentsService.assignmentCells(
            List.of(
                course(1, "CMPSC    16", "0100", "100", 0),
                course(2, "CMPSC 5A", "0100", "200", 0),
                course(3, "  CMPSC   130A ", null, null, 0),
                course(4, "CMPSC 8", "0100", "300", 0)));
    assertEquals(
        Map.of(1L, "CMPSC    16", 2L, "CMPSC     5A", 3L, "CMPSC   130A", 4L, "CMPSC     8"),
        cells);
    // Sorted as text, the cells are in course order, which the bare numbers are not.
    assertEquals(
        List.of("CMPSC     5A", "CMPSC     8", "CMPSC    16", "CMPSC   130A"),
        cells.values().stream().sorted().toList());
  }

  @Test
  void an_assignment_cell_names_the_section_under_the_headings_rule() {
    Map<Long, String> cells =
        AssignmentsService.assignmentCells(
            List.of(
                course(1, "CMPSC    16", "0100", "100", 0),
                course(2, "CMPSC    16", "0100", "101", 0),
                course(3, "CMPSC    16", "0200", "200", 0),
                course(4, "CMPSC    24", "0100", "300", 0)));
    assertEquals(
        Map.of(
            1L, "CMPSC    16 (section 0100, enroll 100)",
            2L, "CMPSC    16 (section 0100, enroll 101)",
            3L, "CMPSC    16 (section 0200)",
            4L, "CMPSC    24"),
        cells);
  }

  @Test
  void an_assignment_cell_of_an_odd_or_missing_course_id_is_the_id_as_it_is() {
    assertEquals(Map.of(), AssignmentsService.assignmentCells(List.of()));
    assertEquals(
        Map.of(1L, "", 2L, "CMPSC \"8\",\n星"),
        AssignmentsService.assignmentCells(
            List.of(course(1, null, null, null, 0), course(2, "CMPSC \"8\",\n星", "0100", "2", 0))));
    // Neither has a number, so they count as two sections of one course, as their headings do.
    assertEquals(
        Map.of(1L, " (section 0100)", 2L, "CMPSC (section 0200)"),
        AssignmentsService.assignmentCells(
            List.of(course(1, null, "0100", "1", 0), course(2, "CMPSC", "0200", "2", 0))));
  }

  // ---- real applications and counts ----

  @Test
  void real_applications_leave_out_test_and_cancelled_in_creation_order() {
    Application real = applicant(1, 10L);
    Application test = applicant(2, 10L);
    test.setOrigin(ApplicationOrigin.ADMIN_TEST);
    Application cancelled = applicant(3, 10L);
    cancelled.setStatus(ApplicationReviewStatus.CANCELLED);
    Application hired = applicant(4, null);
    hired.setStatus(ApplicationReviewStatus.HIRED);
    Application notHired = applicant(5, null);
    notHired.setStatus(ApplicationReviewStatus.NOT_HIRED);
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L))
        .thenReturn(List.of(real, test, cancelled, hired, notHired));
    assertEquals(List.of(real, hired, notHired), service.realApplications(7L));
  }

  @Test
  void assigned_counts_per_course_ignore_unassigned() {
    Map<Long, Integer> counts =
        AssignmentsService.assignedCounts(
            List.of(applicant(1, 10L), applicant(2, null), applicant(3, 10L), applicant(4, 20L)));
    assertEquals(Map.of(10L, 2, 20L, 1), counts);
    assertEquals(Map.of(), AssignmentsService.assignedCounts(List.of()));
  }

  @Test
  void ranks_for_a_section_are_keyed_by_application_and_keep_null_ranks() {
    when(candidateRankingRepository.findByRecruitmentCourseId(10L))
        .thenReturn(List.of(rank(10, 1, 2), rank(10, 3, null)));
    Map<Long, Integer> ranks = service.ranksFor(course(10, "CMPSC 16", "0100", "100", 0));
    Map<Long, Integer> expected = new HashMap<>();
    expected.put(1L, 2);
    expected.put(3L, null);
    assertEquals(expected, ranks);
    assertTrue(ranks.containsKey(3L));
  }

  // ---- the page ----

  @Test
  void assignments_list_sections_applicants_counts_and_rankings_exactly() {
    RecruitmentCourse offered = course(10, "CMPSC 16", "0100", "100", 3);
    RecruitmentCourse stale = course(20, "CMPSC 16", "0200", "200", 0);
    stale.setStale(true);
    RecruitmentCourse removedRanked = course(30, "CMPSC 24", "0100", "300", 2);
    removedRanked.setRemoved(true);
    RecruitmentCourse removedForgotten = course(40, "CMPSC 24", "0200", "400", 1);
    removedForgotten.setRemoved(true);
    RecruitmentCourse removedAssigned = course(50, "CMPSC 8", "0100", "500", 1);
    removedAssigned.setRemoved(true);
    RecruitmentCourse cancelled = course(60, "CMPSC 9", "0100", "600", 0);
    cancelled.setStatus(RecruitmentCourse.CANCELLED);
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(
            List.of(cancelled, removedForgotten, stale, removedAssigned, offered, removedRanked));

    Application first = applicant(1, 10L);
    Application test = applicant(2, 10L);
    test.setOrigin(ApplicationOrigin.ADMIN_TEST);
    Application third = applicant(3, 50L);
    Application cancelledApplicant = applicant(4, 10L);
    cancelledApplicant.setStatus(ApplicationReviewStatus.CANCELLED);
    Application blank = Application.builder().id(5L).recruitmentId(7L).build();
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L))
        .thenReturn(List.of(first, test, third, cancelledApplicant, blank));

    when(candidateRankingRepository.findByRecruitmentCourseId(10L))
        .thenReturn(List.of(rank(10, 1, 2), rank(10, 3, null), rank(10, 2, 1), rank(10, 999, 7)));
    when(candidateRankingRepository.findByRecruitmentCourseId(20L)).thenReturn(List.of());
    when(candidateRankingRepository.findByRecruitmentCourseId(30L))
        .thenReturn(List.of(rank(30, 1, 4)));
    when(candidateRankingRepository.findByRecruitmentCourseId(40L)).thenReturn(List.of());
    when(candidateRankingRepository.findByRecruitmentCourseId(50L)).thenReturn(List.of());
    when(candidateRankingRepository.findByRecruitmentCourseId(60L)).thenReturn(List.of());

    Assignments result = service.assignments(recruitment(RecruitmentType.TA));

    assertEquals(7L, result.recruitmentId());
    assertEquals(RecruitmentType.TA, result.type());
    assertEquals(
        List.of(
            "firstName",
            "lastName",
            "email",
            "major",
            "classLevel",
            "yearInProgram",
            "graduationDate"),
        result.identityHeaders());
    assertEquals(
        List.of(
            new CourseSummary(10L, "CMPSC 16", "0100", "100", 3, 1, 2, false),
            new CourseSummary(20L, "CMPSC 16", "0200", "200", 0, 0, 0, true),
            new CourseSummary(30L, "CMPSC 24", "0100", "300", 2, 0, 2, true),
            new CourseSummary(50L, "CMPSC 8", "0100", "500", 1, 1, 0, true),
            new CourseSummary(60L, "CMPSC 9", "0100", "600", 0, 0, 0, true)),
        result.courses());

    Map<String, String> identity = new LinkedHashMap<>();
    identity.put("firstName", "Ada");
    identity.put("lastName", "Lovelace");
    identity.put("email", "a1@ucsb.edu");
    identity.put("major", "Computer Science");
    identity.put("classLevel", "PHD");
    identity.put("yearInProgram", "2");
    identity.put("graduationDate", "Spring 2027");
    Map<Long, Integer> firstRanks = new LinkedHashMap<>();
    firstRanks.put(10L, 2);
    firstRanks.put(30L, 4);
    Map<String, String> thirdIdentity = new LinkedHashMap<>(identity);
    thirdIdentity.put("email", "a3@ucsb.edu");
    Map<Long, Integer> thirdRanks = new LinkedHashMap<>();
    thirdRanks.put(10L, null);
    Map<String, String> blankIdentity = new LinkedHashMap<>();
    for (String header : result.identityHeaders()) {
      blankIdentity.put(header, "");
    }
    assertEquals(
        List.of(
            new AssignmentRow(1L, identity, 10L, firstRanks, Map.of()),
            new AssignmentRow(3L, thirdIdentity, 50L, thirdRanks, Map.of()),
            new AssignmentRow(5L, blankIdentity, null, Map.of(), Map.of())),
        result.rows());
    // Column order is preserved, not just membership.
    assertEquals(List.of(10L, 30L), new ArrayList<>(result.rows().get(0).rankings().keySet()));
    assertEquals(
        List.of(
            "firstName",
            "lastName",
            "email",
            "major",
            "classLevel",
            "yearInProgram",
            "graduationDate"),
        new ArrayList<>(result.rows().get(0).identity().keySet()));
    assertTrue(result.rows().get(1).rankings().containsKey(10L));
    assertNull(result.rows().get(1).rankings().get(10L));
    assertFalse(result.rows().get(2).rankings().containsKey(10L));
    verify(candidateRankingRepository, never()).findByRecruitmentCourseId(999L);
  }

  @Test
  void ula_assignments_use_ula_identity_and_text_values() {
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of());
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L))
        .thenReturn(List.of(applicant(1, null)));
    Assignments result = service.assignments(recruitment(RecruitmentType.ULA));
    assertEquals(RecruitmentType.ULA, result.type());
    assertEquals(List.of(), result.courses());
    Map<String, String> identity = new LinkedHashMap<>();
    identity.put("firstName", "Ada");
    identity.put("lastName", "Lovelace");
    identity.put("email", "a1@ucsb.edu");
    identity.put("major", "Computer Science");
    identity.put("yearInProgram", "2");
    identity.put("graduationDate", "Spring 2027");
    identity.put("gpaMajor", "3.75");
    identity.put("gpaOverall", "3.5");
    identity.put("previousServiceAsUla", "2");
    assertEquals(List.of(new AssignmentRow(1L, identity, null, Map.of(), Map.of())), result.rows());
    assertEquals(new ArrayList<>(identity.keySet()), result.identityHeaders());
  }

  @Test
  void empty_recruitment_has_headers_and_nothing_else() {
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of());
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L)).thenReturn(List.of());
    Assignments result = service.assignments(recruitment(RecruitmentType.TA));
    assertEquals(
        new Assignments(
            7L,
            RecruitmentType.TA,
            List.of(
                "firstName",
                "lastName",
                "email",
                "major",
                "classLevel",
                "yearInProgram",
                "graduationDate"),
            List.of(),
            List.of(),
            1),
        result);
  }

  @Test
  void the_page_carries_the_recruitments_assignments_version() {
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of());
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L)).thenReturn(List.of());
    Recruitment moved =
        Recruitment.builder().id(7L).type(RecruitmentType.TA).assignmentsVersion(4).build();
    assertEquals(4, service.assignments(moved).version());
  }

  @Test
  void over_assigned_section_has_negative_places_left() {
    RecruitmentCourse offered = course(10, "CMPSC 16", "0100", "100", 1);
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of(offered));
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L))
        .thenReturn(List.of(applicant(1, 10L), applicant(2, 10L), applicant(3, 10L)));
    when(candidateRankingRepository.findByRecruitmentCourseId(10L)).thenReturn(List.of());
    Assignments result = service.assignments(recruitment(RecruitmentType.TA));
    assertEquals(
        List.of(new CourseSummary(10L, "CMPSC 16", "0100", "100", 1, 3, -2, false)),
        result.courses());
  }

  // ---- issue #199: preferences and cancelled applications ----

  @Test
  void preference_is_the_choice_or_the_marked_interest_or_null() {
    Application a =
        applicant(1, null).toBuilder()
            .firstChoiceCourse("CMPSC 16")
            .secondChoiceCourse("CMPSC 24")
            .courseInterests(
                Map.of(
                    "CMPSC 8", CourseInterest.ENTHUSIASTIC,
                    "CMPSC 9", CourseInterest.WOULD_CONSIDER,
                    "CMPSC 5A", CourseInterest.NOT_INTERESTED))
            .build();
    assertEquals("1st Choice", AssignmentsService.preference(a, "CMPSC 16"));
    assertEquals("2nd Choice", AssignmentsService.preference(a, "CMPSC 24"));
    assertEquals("Enthusiastic", AssignmentsService.preference(a, "CMPSC 8"));
    assertEquals("Would Consider", AssignmentsService.preference(a, "CMPSC 9"));
    assertNull(AssignmentsService.preference(a, "CMPSC 5A"));
    assertNull(AssignmentsService.preference(a, "CMPSC 130A"));
    assertEquals(AssignmentsService.FIRST_CHOICE, "1st Choice");
    assertEquals(AssignmentsService.SECOND_CHOICE, "2nd Choice");
    assertEquals(AssignmentsService.ENTHUSIASTIC, "Enthusiastic");
    assertEquals(AssignmentsService.WOULD_CONSIDER, "Would Consider");
    assertEquals(AssignmentsService.NOT_INTERESTED, "Not Interested");
  }

  @Test
  void a_first_choice_outranks_a_marked_interest_and_a_second_choice() {
    Application a =
        applicant(1, null).toBuilder()
            .firstChoiceCourse("CMPSC 16")
            .secondChoiceCourse("CMPSC 16")
            .courseInterests(Map.of("CMPSC 16", CourseInterest.NOT_INTERESTED))
            .build();
    assertEquals("1st Choice", AssignmentsService.preference(a, "CMPSC 16"));
    Application b =
        applicant(2, null).toBuilder()
            .secondChoiceCourse("CMPSC 16")
            .courseInterests(Map.of("CMPSC 16", CourseInterest.ENTHUSIASTIC))
            .build();
    assertEquals("2nd Choice", AssignmentsService.preference(b, "CMPSC 16"));
  }

  @Test
  void cancelled_keeps_only_real_cancelled_applications_in_order_with_the_reason() {
    Application kept = applicant(1, null);
    Application cancelledTest = applicant(2, null);
    cancelledTest.setOrigin(ApplicationOrigin.ADMIN_TEST);
    cancelledTest.setStatus(ApplicationReviewStatus.CANCELLED);
    Application cancelledLater = applicant(4, null);
    cancelledLater.setStatus(ApplicationReviewStatus.CANCELLED);
    cancelledLater.setCancellationReason("Took another job");
    Application cancelledFirst = applicant(3, null);
    cancelledFirst.setStatus(ApplicationReviewStatus.CANCELLED);
    cancelledFirst.setFirstName("Grace");
    cancelledFirst.setLastName("Hopper");

    assertEquals(
        List.of(
            new AssignmentsService.CancelledApplication(3L, "Grace", "Hopper", "a3@ucsb.edu", null),
            new AssignmentsService.CancelledApplication(
                4L, "Ada", "Lovelace", "a4@ucsb.edu", "Took another job")),
        AssignmentsService.cancelled(
            List.of(kept, cancelledTest, cancelledFirst, cancelledLater), false));
    assertEquals(List.of(), AssignmentsService.cancelled(List.of(kept, cancelledTest), false));
  }

  /** With Developer Mode on, a cancelled test application is as real as any other (issue #219). */
  @Test
  void cancelled_includes_test_and_fake_applications_in_developer_mode() {
    Application cancelledTest = applicant(2, null);
    cancelledTest.setOrigin(ApplicationOrigin.ADMIN_TEST);
    cancelledTest.setStatus(ApplicationReviewStatus.CANCELLED);
    Application cancelledFake = applicant(3, null);
    cancelledFake.setOrigin(ApplicationOrigin.DEVELOPER_MODE);
    cancelledFake.setStatus(ApplicationReviewStatus.CANCELLED);

    assertEquals(
        List.of(2L, 3L),
        AssignmentsService.cancelled(List.of(cancelledTest, cancelledFake), true).stream()
            .map(AssignmentsService.CancelledApplication::applicationId)
            .toList());
    assertEquals(
        List.of(), AssignmentsService.cancelled(List.of(cancelledTest, cancelledFake), false));
  }

  @Test
  void cancelled_applications_of_a_recruitment_come_from_the_repository() {
    Application cancelled = applicant(9, null);
    cancelled.setStatus(ApplicationReviewStatus.CANCELLED);
    cancelled.setCancellationReason("Moved away");
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L))
        .thenReturn(List.of(applicant(8, null), cancelled));

    assertEquals(
        List.of(
            new AssignmentsService.CancelledApplication(
                9L, "Ada", "Lovelace", "a9@ucsb.edu", "Moved away")),
        service.cancelledApplications(7L));
    verify(applicationRepository).findByRecruitmentIdOrderByIdAsc(7L);
  }

  @Test
  void assignments_carry_each_applicants_interest_in_every_listed_section() {
    RecruitmentCourse sixteenA = course(10, "CMPSC 16", "0100", "100", 1);
    RecruitmentCourse sixteenB = course(20, "CMPSC 16", "0200", "200", 1);
    RecruitmentCourse twentyFour = course(30, "CMPSC 24", "0100", "300", 1);
    twentyFour.setRemoved(true);
    RecruitmentCourse unlisted = course(40, "CMPSC 24", "0200", "400", 1);
    unlisted.setRemoved(true);
    RecruitmentCourse eight = course(50, "CMPSC 8", "0100", "500", 1);
    RecruitmentCourse nine = course(60, "CMPSC 9", "0100", "600", 1);
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(sixteenA, sixteenB, twentyFour, unlisted, eight, nine));
    for (long id : List.of(10L, 20L, 40L, 50L, 60L)) {
      when(candidateRankingRepository.findByRecruitmentCourseId(id)).thenReturn(List.of());
    }
    when(candidateRankingRepository.findByRecruitmentCourseId(30L))
        .thenReturn(List.of(rank(30, 1, 1)));
    Application a =
        applicant(1, null).toBuilder()
            .firstChoiceCourse("CMPSC 16")
            .secondChoiceCourse("CMPSC 24")
            .courseInterests(
                Map.of(
                    "CMPSC 8",
                    CourseInterest.ENTHUSIASTIC,
                    "CMPSC 9",
                    CourseInterest.NOT_INTERESTED))
            .build();
    Application b = applicant(2, null);
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L)).thenReturn(List.of(a, b));

    Assignments result = service.assignments(recruitment(RecruitmentType.TA));

    Map<Long, String> expected = new LinkedHashMap<>();
    expected.put(10L, "1st Choice");
    expected.put(20L, "1st Choice");
    expected.put(30L, "2nd Choice");
    expected.put(50L, "Enthusiastic");
    assertEquals(expected, result.rows().get(0).preferences());
    // Listed sections in page order; the unlisted removed section and the one marked Not
    // Interested are absent.
    assertEquals(
        List.of(10L, 20L, 30L, 50L), new ArrayList<>(result.rows().get(0).preferences().keySet()));
    assertEquals(Map.of(), result.rows().get(1).preferences());
  }

  @Test
  void anyAssigned_is_true_when_a_real_application_has_a_tentative_assignment() {
    Application assigned = Application.builder().id(1L).tentativeAssignmentId(10L).build();
    Application unassigned = Application.builder().id(2L).build();
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L))
        .thenReturn(List.of(unassigned, assigned));
    assertTrue(service.anyAssigned(7L));
  }

  @Test
  void anyAssigned_is_false_when_nobody_or_only_test_and_cancelled_applications_are_assigned() {
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L)).thenReturn(List.of());
    assertFalse(service.anyAssigned(7L));

    Application test =
        Application.builder()
            .id(1L)
            .tentativeAssignmentId(10L)
            .origin(ApplicationOrigin.ADMIN_TEST)
            .build();
    Application cancelled =
        Application.builder()
            .id(2L)
            .tentativeAssignmentId(10L)
            .status(ApplicationReviewStatus.CANCELLED)
            .build();
    Application unassigned = Application.builder().id(3L).build();
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L))
        .thenReturn(List.of(test, cancelled, unassigned));
    assertFalse(service.anyAssigned(7L));
  }
}
