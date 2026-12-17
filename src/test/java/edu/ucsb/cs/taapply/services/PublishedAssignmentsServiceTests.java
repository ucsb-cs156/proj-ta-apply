package edu.ucsb.cs.taapply.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.Instructor;
import edu.ucsb.cs.taapply.entity.InstructorReleaseNoticeVersion;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.ApplicationStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.InstructorReleaseNoticeVersionRepository;
import edu.ucsb.cs.taapply.repository.InstructorRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import edu.ucsb.cs.taapply.services.PublishedAssignmentsService.Table;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(classes = {PublishedAssignmentsService.class})
@ActiveProfiles("test")
public class PublishedAssignmentsServiceTests {

  @Autowired PublishedAssignmentsService service;
  @MockitoBean AssignmentsService assignmentsService;
  @MockitoBean RecruitmentCourseRepository recruitmentCourseRepository;
  @MockitoBean InstructorRepository instructorRepository;
  @MockitoBean InstructorReleaseNoticeVersionRepository instructorReleaseNoticeVersionRepository;

  private static Recruitment recruitment(RecruitmentType type, Boolean published) {
    return Recruitment.builder()
        .id(7L)
        .quarter("20264")
        .type(type)
        .assignmentsPublished(published)
        .build();
  }

  private static RecruitmentCourse course(
      long id, String courseId, String section, String instructor, boolean removed) {
    return RecruitmentCourse.builder()
        .id(id)
        .recruitmentId(7L)
        .courseId(courseId)
        .section(section)
        .enrollCode("EC" + id)
        .instructor(instructor)
        .removed(removed)
        .build();
  }

  private static Application person(
      long id, String first, String last, String email, Long course, Integer ulaQuarters) {
    return Application.builder()
        .id(id)
        .recruitmentId(7L)
        .firstName(first)
        .lastName(last)
        .email(email)
        .tentativeAssignmentId(course)
        .previousServiceAsUla(ulaQuarters)
        .build();
  }

  private static Instructor instructor(String email, String catalogName) {
    return Instructor.builder().email(email).catalogName(catalogName).build();
  }

  // Three live sections (given out of order), one removed with nobody, one removed with someone.
  private final RecruitmentCourse c16 = course(20L, "CMPSC    16", "0100", "SMITH J", false);
  private final RecruitmentCourse c8 = course(10L, "CMPSC     8", "0100", "CONRAD P", false);
  private final RecruitmentCourse c130a = course(30L, "CMPSC   130A", "0100", null, false);
  private final RecruitmentCourse gone = course(40L, "CMPSC    40", "0100", "CONRAD P", true);
  private final RecruitmentCourse goneButStaffed =
      course(50L, "CMPSC    24", "0200", "DOE X", true);

  @BeforeEach
  public void setUp() {
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(c16, c8, c130a, gone, goneButStaffed));
    // CONRAD P maps to one address, DOE X to two (ambiguous), one instructor has no name yet.
    when(instructorRepository.findAll())
        .thenReturn(
            List.of(
                instructor("pconrad@ucsb.edu", "CONRAD P"),
                instructor("doe1@ucsb.edu", "DOE X"),
                instructor("doe2@ucsb.edu", "DOE X"),
                instructor("nobody@ucsb.edu", null)));
    when(assignmentsService.realApplications(7L))
        .thenReturn(
            List.of(
                person(1L, "Zed", "brown", "zed@ucsb.edu", 10L, 0),
                person(2L, "Ada", "Lovelace", "ada@ucsb.edu", 20L, 2),
                person(3L, "Alan", "Turing", "alan@ucsb.edu", null, null),
                person(4L, "Grace", "Hopper", "grace@ucsb.edu", 10L, null),
                person(5L, "Bob", "Brown", "bob@ucsb.edu", 50L, 1),
                person(6L, "Lost", "Soul", "lost@ucsb.edu", 999L, 0),
                person(7L, null, null, null, 20L, 3)));
  }

  // ---- guards ----

  @Test
  public void an_unknown_layout_is_refused_before_anything_is_read() {
    IllegalArgumentException e =
        assertThrows(
            IllegalArgumentException.class,
            () -> service.table(recruitment(RecruitmentType.TA, true), "Course", false));
    assertEquals("layout must be course, student, or first-time-ula", e.getMessage());
    verify(recruitmentCourseRepository, never()).findByRecruitmentId(any());
  }

  @Test
  public void first_time_ula_layout_is_refused_for_a_TA_recruitment() {
    IllegalArgumentException e =
        assertThrows(
            IllegalArgumentException.class,
            () ->
                service.table(
                    recruitment(RecruitmentType.TA, true),
                    PublishedAssignmentsService.LAYOUT_FIRST_TIME_ULA,
                    false));
    assertEquals("layout first-time-ula is only available for ULA recruitments", e.getMessage());
    verify(recruitmentCourseRepository, never()).findByRecruitmentId(any());
  }

  @Test
  public void unpublished_assignments_are_refused_to_non_admins() {
    IllegalArgumentException e =
        assertThrows(
            IllegalArgumentException.class,
            () -> service.table(recruitment(RecruitmentType.TA, false), "course", false));
    assertEquals("Assignments not published yet", e.getMessage());
    assertEquals(PublishedAssignmentsService.NOT_PUBLISHED, e.getMessage());
    assertThrows(
        IllegalArgumentException.class,
        () -> service.table(recruitment(RecruitmentType.TA, null), "student", false));
    verify(recruitmentCourseRepository, never()).findByRecruitmentId(any());
  }

  /** Issue #471: an admin sees the assignments so far, and the table says they are unpublished. */
  @Test
  public void admins_get_unpublished_assignments_marked_as_such() {
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(course(1L, "CMPSC 8", "0100", "CONRAD P", false)));
    when(assignmentsService.realApplications(7L))
        .thenReturn(List.of(person(10L, "Ada", "Lovelace", "ada@ucsb.edu", 1L, null)));
    when(instructorRepository.findAll()).thenReturn(List.of());

    Table table = service.table(recruitment(RecruitmentType.TA, false), "course", true);
    assertFalse(table.published());
    assertEquals(List.of("Course", "Instructor", "Instructor email", "TA"), table.headers());
    assertEquals(
        List.of(List.of("CMPSC 8", "CONRAD P", "Not mapped", "Ada Lovelace (ada@ucsb.edu)")),
        table.rows());

    Table student = service.table(recruitment(RecruitmentType.TA, null), "student", true);
    assertFalse(student.published());
    assertEquals(1, student.rows().size());

    // The admin flag changes nothing once published, except that published reads true.
    assertTrue(service.table(recruitment(RecruitmentType.TA, true), "course", true).published());
    assertTrue(service.table(recruitment(RecruitmentType.TA, true), "course", false).published());
  }

  // ---- one row per course ----

  @Test
  public void course_layout_lists_every_live_section_in_order_with_its_people() {
    Table table = service.table(recruitment(RecruitmentType.TA, true), "course", false);

    assertEquals(7L, table.recruitmentId());
    assertEquals(RecruitmentType.TA, table.type());
    // Issue #581: the quarter, which with the type heads the page.
    assertEquals("20264", table.quarter());
    assertEquals("course", table.layout());
    // Two people at most in one section, so two TA columns.
    assertEquals(List.of("Course", "Instructor", "Instructor email", "TA", "TA"), table.headers());
    assertEquals(
        List.of(
            // Sorted by last name then first name, case-insensitively: brown before Hopper.
            List.of(
                "CMPSC 8",
                "CONRAD P",
                "pconrad@ucsb.edu",
                "Zed brown (zed@ucsb.edu)",
                "Grace Hopper (grace@ucsb.edu)"),
            // Null names read as blanks and sort first; SMITH J has no instructor record.
            List.of("CMPSC 16", "SMITH J", "Not mapped", "  ()", "Ada Lovelace (ada@ucsb.edu)"),
            // Removed but still staffed; DOE X maps to two addresses.
            List.of("CMPSC 24", "DOE X", "Not mapped", "Bob Brown (bob@ucsb.edu)", ""),
            // Nobody assigned, and no instructor at all.
            List.of("CMPSC 130A", "", "Not mapped", "", "")),
        table.rows());
  }

  @Test
  public void course_layout_has_no_position_columns_when_nobody_is_assigned() {
    when(assignmentsService.realApplications(7L))
        .thenReturn(List.of(person(3L, "Alan", "Turing", "alan@ucsb.edu", null, null)));

    Table table = service.table(recruitment(RecruitmentType.ULA, true), "course", false);

    assertEquals(List.of("Course", "Instructor", "Instructor email"), table.headers());
    assertEquals(
        List.of(
            List.of("CMPSC 8", "CONRAD P", "pconrad@ucsb.edu"),
            List.of("CMPSC 16", "SMITH J", "Not mapped"),
            List.of("CMPSC 130A", "", "Not mapped")),
        table.rows());
  }

  @Test
  public void course_layout_heads_the_position_columns_ULA_for_a_ULA_recruitment() {
    when(assignmentsService.realApplications(7L))
        .thenReturn(List.of(person(1L, "Zed", "Brown", "zed@ucsb.edu", 30L, 0)));

    Table table = service.table(recruitment(RecruitmentType.ULA, true), "course", false);

    assertEquals(List.of("Course", "Instructor", "Instructor email", "ULA"), table.headers());
    assertEquals(
        List.of("CMPSC 130A", "", "Not mapped", "Zed Brown (zed@ucsb.edu)"), table.rows().get(2));
  }

  // ---- one row per TA or ULA ----

  @Test
  public void student_layout_for_a_ULA_recruitment_shows_previous_service_quarters() {
    Table table = service.table(recruitment(RecruitmentType.ULA, true), "student", false);

    assertEquals("student", table.layout());
    assertEquals(
        List.of(
            "First name",
            "Last name",
            "Email",
            "Course assignment",
            "Course instructor",
            "Course instructor email",
            "Previous ULA Quarters"),
        table.headers());
    // Issue #581: in course order (8, 16, 24), as one row per course is, and by last name within
    // a course; by name alone Bob Brown of CMPSC 24 would come before everyone in CMPSC 8.
    assertEquals(
        List.of(
            List.of("Zed", "brown", "zed@ucsb.edu", "CMPSC 8", "CONRAD P", "pconrad@ucsb.edu", "0"),
            List.of(
                "Grace",
                "Hopper",
                "grace@ucsb.edu",
                "CMPSC 8",
                "CONRAD P",
                "pconrad@ucsb.edu",
                "0"),
            List.of("", "", "", "CMPSC 16", "SMITH J", "Not mapped", "3"),
            List.of("Ada", "Lovelace", "ada@ucsb.edu", "CMPSC 16", "SMITH J", "Not mapped", "2"),
            List.of("Bob", "Brown", "bob@ucsb.edu", "CMPSC 24", "DOE X", "Not mapped", "1")),
        table.rows());
  }

  @Test
  public void first_time_ula_layout_only_includes_applicants_with_no_previous_service() {
    Table table =
        service.table(
            recruitment(RecruitmentType.ULA, true),
            PublishedAssignmentsService.LAYOUT_FIRST_TIME_ULA,
            false);

    assertEquals("first-time-ula", table.layout());
    assertEquals(
        List.of(
            "First name",
            "Last name",
            "Email",
            "Course assignment",
            "Course instructor",
            "Course instructor email"),
        table.headers());
    assertEquals(
        List.of(
            List.of("Zed", "brown", "zed@ucsb.edu", "CMPSC 8", "CONRAD P", "pconrad@ucsb.edu"),
            List.of(
                "Grace", "Hopper", "grace@ucsb.edu", "CMPSC 8", "CONRAD P", "pconrad@ucsb.edu")),
        table.rows());
  }

  @Test
  public void student_layout_for_a_TA_recruitment_has_no_first_time_column() {
    Table table = service.table(recruitment(RecruitmentType.TA, true), "student", false);

    assertEquals(
        List.of(
            "First name",
            "Last name",
            "Email",
            "Course assignment",
            "Course instructor",
            "Course instructor email"),
        table.headers());
    assertEquals(5, table.rows().size());
    // Issue #581: in course order, so the first of CMPSC 8's two comes first.
    assertEquals(
        List.of("Zed", "brown", "zed@ucsb.edu", "CMPSC 8", "CONRAD P", "pconrad@ucsb.edu"),
        table.rows().get(0));
    assertEquals(
        List.of("CMPSC 8", "CMPSC 8", "CMPSC 16", "CMPSC 16", "CMPSC 24"),
        table.rows().stream().map(row -> row.get(3)).toList());
  }

  /**
   * Issue #581: sections of one course are in section order, then enrollment code, as one row per
   * course has them, and a null section reads as blank and comes first.
   */
  @Test
  public void student_layout_orders_the_sections_of_a_course_as_the_course_layout_does() {
    RecruitmentCourse second = course(2L, "CMPSC    16", "0200", "B", false);
    RecruitmentCourse firstLater = course(3L, "CMPSC    16", "0100", "A2", false);
    RecruitmentCourse first = course(1L, "CMPSC    16", "0100", "A1", false);
    RecruitmentCourse none = course(4L, "CMPSC    16", null, "N", false);
    when(recruitmentCourseRepository.findByRecruitmentId(7L))
        .thenReturn(List.of(second, firstLater, first, none));
    when(assignmentsService.realApplications(7L))
        .thenReturn(
            List.of(
                person(1L, "Al", "Able", "al@ucsb.edu", 2L, null),
                person(2L, "Bo", "Baker", "bo@ucsb.edu", 3L, null),
                person(3L, "Cy", "Cole", "cy@ucsb.edu", 1L, null),
                person(4L, "Di", "Dunn", "di@ucsb.edu", 4L, null)));

    Table table = service.table(recruitment(RecruitmentType.TA, true), "student", false);

    // By name they would be Able, Baker, Cole, Dunn; by section they are N, A1, A2, B.
    assertEquals(
        List.of("N", "A1", "A2", "B"), table.rows().stream().map(row -> row.get(4)).toList());
    assertEquals(
        List.of("Dunn", "Cole", "Baker", "Able"),
        table.rows().stream().map(row -> row.get(1)).toList());
  }

  /** Issue #581 left the first-time ULAs in name order, whatever their courses. */
  @Test
  public void first_time_ula_layout_stays_in_name_order() {
    when(assignmentsService.realApplications(7L))
        .thenReturn(
            List.of(
                person(1L, "Zed", "Brown", "zed@ucsb.edu", 10L, 0),
                person(2L, "Amy", "Adams", "amy@ucsb.edu", 30L, null),
                person(3L, "Cal", "Clark", "cal@ucsb.edu", 20L, 0)));

    Table byName =
        service.table(
            recruitment(RecruitmentType.ULA, true),
            PublishedAssignmentsService.LAYOUT_FIRST_TIME_ULA,
            false);
    assertEquals(
        List.of("Adams", "Brown", "Clark"), byName.rows().stream().map(row -> row.get(1)).toList());
    assertEquals(
        List.of("CMPSC 130A", "CMPSC 8", "CMPSC 16"),
        byName.rows().stream().map(row -> row.get(3)).toList());

    // The same people, one row per ULA: by course.
    Table byCourse = service.table(recruitment(RecruitmentType.ULA, true), "student", false);
    assertEquals(
        List.of("CMPSC 8", "CMPSC 16", "CMPSC 130A"),
        byCourse.rows().stream().map(row -> row.get(3)).toList());
  }

  // ---- csv ----

  /**
   * The CSV is the page's table but for the cell that names the course, which is in the fixed-width
   * form that sorts in course order (issue #584).
   */
  @Test
  public void csv_is_the_same_table_with_every_cell_quoted_and_the_course_in_fixed_width_form() {
    when(assignmentsService.realApplications(7L))
        .thenReturn(List.of(person(1L, "Zed", "Brown", "zed@ucsb.edu", 10L, 0)));

    String csv = service.csv(recruitment(RecruitmentType.TA, true), "student", false);

    assertEquals(
        "\"First name\",\"Last name\",\"Email\",\"Course assignment\",\"Course instructor\","
            + "\"Course instructor email\"\n"
            + "\"Zed\",\"Brown\",\"zed@ucsb.edu\",\"CMPSC     8\",\"CONRAD P\","
            + "\"pconrad@ucsb.edu\"\n",
        csv);

    String byCourse = service.csv(recruitment(RecruitmentType.TA, true), "course", false);
    assertEquals(
        "\"Course\",\"Instructor\",\"Instructor email\",\"TA\"\n"
            + "\"CMPSC     8\",\"CONRAD P\",\"pconrad@ucsb.edu\",\"Zed Brown (zed@ucsb.edu)\"\n"
            + "\"CMPSC    16\",\"SMITH J\",\"Not mapped\",\"\"\n"
            + "\"CMPSC   130A\",\"\",\"Not mapped\",\"\"\n",
        byCourse);

    // The page's own table still reads as a person would write the course.
    assertEquals(
        List.of("CMPSC 8", "CMPSC 16", "CMPSC 130A"),
        service.table(recruitment(RecruitmentType.TA, true), "course", false).rows().stream()
            .map(row -> row.get(0))
            .toList());
  }

  /** Issue #584: the first-time ULA download writes the course the same way. */
  @Test
  public void csv_of_the_first_time_ula_layout_has_the_course_in_fixed_width_form() {
    when(assignmentsService.realApplications(7L))
        .thenReturn(
            List.of(
                person(1L, "Zed", "Brown", "zed@ucsb.edu", 30L, 0),
                person(2L, "Ada", "Lovelace", "ada@ucsb.edu", 20L, null),
                person(3L, "Old", "Hand", "old@ucsb.edu", 10L, 4)));

    String csv = service.csv(recruitment(RecruitmentType.ULA, true), "first-time-ula", false);

    assertEquals(
        "\"First name\",\"Last name\",\"Email\",\"Course assignment\",\"Course instructor\","
            + "\"Course instructor email\"\n"
            + "\"Zed\",\"Brown\",\"zed@ucsb.edu\",\"CMPSC   130A\",\"\",\"Not mapped\"\n"
            + "\"Ada\",\"Lovelace\",\"ada@ucsb.edu\",\"CMPSC    16\",\"SMITH J\",\"Not mapped\"\n",
        csv);
  }

  @Test
  public void csv_of_unpublished_assignments_is_refused_to_non_admins_but_not_admins() {
    IllegalArgumentException e =
        assertThrows(
            IllegalArgumentException.class,
            () -> service.csv(recruitment(RecruitmentType.TA, false), "course", false));
    assertEquals("Assignments not published yet", e.getMessage());

    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of());
    when(assignmentsService.realApplications(7L)).thenReturn(List.of());
    when(instructorRepository.findAll()).thenReturn(List.of());
    assertEquals(
        "\"Course\",\"Instructor\",\"Instructor email\"\n",
        service.csv(recruitment(RecruitmentType.TA, false), "course", true));
  }

  // ---- helpers ----

  @Test
  public void course_numbers_collapse_the_catalog_padding() {
    assertEquals("CMPSC 8", PublishedAssignmentsService.courseNumber(c8));
    assertEquals("CMPSC 130A", PublishedAssignmentsService.courseNumber(c130a));
    assertEquals("", PublishedAssignmentsService.courseNumber(course(1L, null, null, null, false)));
    assertEquals(
        "ECE 1 A",
        PublishedAssignmentsService.courseNumber(course(1L, " ECE  1 A ", null, null, false)));
  }

  @Test
  public void a_first_time_ULA_has_no_previous_quarters() {
    assertEquals(
        "yes", PublishedAssignmentsService.firstTimeUla(person(1L, "a", "b", "c", 1L, null)));
    assertEquals("yes", PublishedAssignmentsService.firstTimeUla(person(1L, "a", "b", "c", 1L, 0)));
    assertEquals("no", PublishedAssignmentsService.firstTimeUla(person(1L, "a", "b", "c", 1L, 1)));
    assertEquals("no", PublishedAssignmentsService.firstTimeUla(person(1L, "a", "b", "c", 1L, 5)));
  }

  @Test
  public void previous_service_count_defaults_a_missing_value_to_zero() {
    assertEquals(
        "0", PublishedAssignmentsService.previousServiceAsUla(person(1L, "a", "b", "c", 1L, null)));
    assertEquals(
        "4", PublishedAssignmentsService.previousServiceAsUla(person(1L, "a", "b", "c", 1L, 4)));
  }

  @Test
  public void people_sort_by_last_name_then_first_name_ignoring_case() {
    List<Application> people =
        List.of(
            person(1L, "Bob", "Brown", "", 1L, 0),
            person(2L, "alice", "brown", "", 1L, 0),
            person(3L, "Zed", "Adams", "", 1L, 0),
            person(4L, null, "Brown", "", 1L, 0));
    List<Long> order =
        people.stream()
            .sorted(PublishedAssignmentsService.BY_NAME)
            .map(Application::getId)
            .toList();
    assertEquals(List.of(3L, 4L, 2L, 1L), order);
  }

  // ---- the Tentative note (issue #237) ----

  @Test
  public void the_table_is_tentative_while_applications_or_ranking_are_open() {
    Recruitment r = recruitment(RecruitmentType.TA, true);
    r.setApplicationStatus(ApplicationStatus.CLOSED);
    r.setReviewStatus("Closed");
    assertFalse(service.table(r, "course", false).tentative());

    r.setApplicationStatus(ApplicationStatus.OPEN);
    assertTrue(service.table(r, "student", false).tentative());

    r.setApplicationStatus(ApplicationStatus.CLOSED);
    r.setReviewStatus("Open");
    assertTrue(service.table(r, "course", false).tentative());
  }

  // ---- the instructor release notice (issue #579) ----

  private static InstructorReleaseNoticeVersion notice(RecruitmentType type, String content) {
    return InstructorReleaseNoticeVersion.builder()
        .id(1L)
        .type(type)
        .content(content)
        .createdAt(LocalDateTime.of(2026, 1, 2, 3, 4, 5))
        .build();
  }

  @Test
  public void a_published_table_carries_the_current_notice_of_its_type() {
    when(instructorReleaseNoticeVersionRepository.findFirstByTypeOrderByIdDesc(RecruitmentType.TA))
        .thenReturn(Optional.of(notice(RecruitmentType.TA, "Wait for Maritza")));
    when(instructorReleaseNoticeVersionRepository.findFirstByTypeOrderByIdDesc(RecruitmentType.ULA))
        .thenReturn(Optional.of(notice(RecruitmentType.ULA, "Wait for Phill/Ziad")));

    assertEquals(
        "Wait for Maritza",
        service.table(recruitment(RecruitmentType.TA, true), "course", false).instructorNotice());
    assertEquals(
        "Wait for Maritza",
        service.table(recruitment(RecruitmentType.TA, true), "student", true).instructorNotice());
    assertEquals(
        "Wait for Phill/Ziad",
        service.table(recruitment(RecruitmentType.ULA, true), "course", false).instructorNotice());
  }

  @Test
  public void an_unpublished_table_has_no_notice_and_does_not_ask_for_one() {
    assertNull(
        service.table(recruitment(RecruitmentType.TA, false), "course", true).instructorNotice());
    assertNull(
        service.table(recruitment(RecruitmentType.ULA, null), "course", true).instructorNotice());
    verify(instructorReleaseNoticeVersionRepository, never()).findFirstByTypeOrderByIdDesc(any());
  }

  /** For a ULA recruitment the students are told by the soft offers; after that, no notice. */
  @Test
  public void a_ula_table_loses_the_notice_once_soft_offers_are_released_but_a_ta_table_keeps_it() {
    when(instructorReleaseNoticeVersionRepository.findFirstByTypeOrderByIdDesc(any()))
        .thenReturn(Optional.of(notice(RecruitmentType.ULA, "Wait")));
    Recruitment ula = recruitment(RecruitmentType.ULA, true);
    ula.setSoftOffersReleasedAt(LocalDateTime.of(2026, 11, 20, 9, 30));
    Recruitment ta = recruitment(RecruitmentType.TA, true);
    ta.setSoftOffersReleasedAt(LocalDateTime.of(2026, 11, 20, 9, 30));

    assertNull(service.table(ula, "course", false).instructorNotice());
    assertEquals("Wait", service.table(ta, "course", false).instructorNotice());
  }

  /**
   * Issue #609: once the results are released to the applicants they have been told, so the notice
   * comes down for either type; hiding the results again brings it back.
   */
  @Test
  public void releasing_the_results_takes_the_notice_down_and_hiding_them_brings_it_back() {
    Recruitment ta = recruitment(RecruitmentType.TA, true);
    ta.setResultsReleasedAt(LocalDateTime.of(2026, 12, 1, 10, 15));
    Recruitment ula = recruitment(RecruitmentType.ULA, true);
    ula.setResultsReleasedAt(LocalDateTime.of(2026, 12, 1, 10, 15));

    assertNull(service.table(ta, "course", false).instructorNotice());
    assertNull(service.table(ula, "course", false).instructorNotice());
    verify(instructorReleaseNoticeVersionRepository, never()).findFirstByTypeOrderByIdDesc(any());

    when(instructorReleaseNoticeVersionRepository.findFirstByTypeOrderByIdDesc(RecruitmentType.TA))
        .thenReturn(Optional.of(notice(RecruitmentType.TA, "Wait for Maritza")));
    ta.setResultsReleasedAt(null);
    assertEquals("Wait for Maritza", service.table(ta, "course", false).instructorNotice());
  }

  /**
   * The text the Release Results modal shows: the notice as it is with the results not released.
   */
  @Test
  public void the_notice_until_results_ignores_the_release_of_the_results() {
    when(instructorReleaseNoticeVersionRepository.findFirstByTypeOrderByIdDesc(RecruitmentType.TA))
        .thenReturn(Optional.of(notice(RecruitmentType.TA, "Wait for Maritza")));
    Recruitment ta = recruitment(RecruitmentType.TA, true);
    ta.setResultsReleasedAt(LocalDateTime.of(2026, 12, 1, 10, 15));
    assertEquals("Wait for Maritza", service.noticeUntilResults(ta));

    Recruitment ula = recruitment(RecruitmentType.ULA, true);
    ula.setSoftOffersReleasedAt(LocalDateTime.of(2026, 11, 20, 9, 30));
    assertNull(service.noticeUntilResults(ula));
    assertNull(service.noticeUntilResults(recruitment(RecruitmentType.TA, false)));
  }

  @Test
  public void with_every_version_removed_a_published_table_has_no_notice() {
    when(instructorReleaseNoticeVersionRepository.findFirstByTypeOrderByIdDesc(RecruitmentType.TA))
        .thenReturn(Optional.empty());

    assertNull(
        service.table(recruitment(RecruitmentType.TA, true), "course", false).instructorNotice());
  }
}
