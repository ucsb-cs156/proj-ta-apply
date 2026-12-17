package edu.ucsb.cs.taapply.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.ApplicationOrigin;
import edu.ucsb.cs.taapply.enums.ApplicationReviewStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.models.ApplicantResultDto;
import edu.ucsb.cs.taapply.models.SoftOfferDto;
import edu.ucsb.cs.taapply.repository.ApplicationRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import edu.ucsb.cs.taapply.services.ApplicantResultsService.Example;
import edu.ucsb.cs.taapply.services.ApplicantResultsService.Preview;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/** Each applicant's outcome, and the Release Results modal's preview (issue #609). */
@ExtendWith(MockitoExtension.class)
class ApplicantResultsServiceTests {

  private static final String EMAIL = "cgaucho@ucsb.edu";
  private static final LocalDateTime RELEASED = LocalDateTime.of(2026, 12, 1, 10, 15);
  private static final Map<String, String> EMAILS = Map.of("CONRAD P", "pconrad@ucsb.edu");
  private static final List<SoftOfferDto.Meeting> SECTIONS =
      List.of(new SoftOfferDto.Meeting("0101", "M", "14:00", "14:50"));

  @Mock ApplicationRepository applicationRepository;
  @Mock RecruitmentRepository recruitmentRepository;
  @Mock RecruitmentCourseRepository recruitmentCourseRepository;
  @Mock PublishedAssignmentsService publishedAssignmentsService;
  @Mock SoftOffersService softOffersService;
  @Mock DeveloperModeService developerModeService;
  @InjectMocks ApplicantResultsService service;

  /** A TA recruitment whose results are released and visible. */
  private static Recruitment released(long id) {
    return Recruitment.builder()
        .id(id)
        .quarter("20264")
        .type(RecruitmentType.TA)
        .assignmentsPublished(true)
        .resultsReleasedAt(RELEASED)
        .build();
  }

  private static RecruitmentCourse lecture(long id, long recruitmentId) {
    return RecruitmentCourse.builder()
        .id(id)
        .recruitmentId(recruitmentId)
        .courseId("CMPSC   156")
        .section("0100")
        .title("ADV APP PROGRAM")
        .instructor("CONRAD P")
        .days("T R")
        .time("09:30 - 10:45")
        .build();
  }

  private static Application application(long id, long recruitmentId, Long assignedTo) {
    return Application.builder()
        .id(id)
        .recruitmentId(recruitmentId)
        .email(EMAIL)
        .firstName("Chris")
        .lastName("Gaucho")
        .tentativeAssignmentId(assignedTo)
        .build();
  }

  private static final SoftOfferDto.Course POSITION =
      new SoftOfferDto.Course(
          10L,
          "CMPSC 156",
          "0100",
          "ADV APP PROGRAM",
          "CONRAD P",
          "pconrad@ucsb.edu",
          "T R",
          "09:30",
          "10:45");

  // ---- mine ----

  @Test
  void with_no_applications_there_are_no_results() {
    when(applicationRepository.findByEmailOrderByIdDesc(EMAIL)).thenReturn(List.of());

    assertEquals(List.of(), service.mine(EMAIL));
    verify(publishedAssignmentsService, never()).emailsByCatalogName();
  }

  @Test
  void an_offered_applicant_sees_the_lecture_its_instructor_and_its_sections() {
    Recruitment recruitment = released(7L);
    RecruitmentCourse course = lecture(10L, 7L);
    when(applicationRepository.findByEmailOrderByIdDesc(EMAIL))
        .thenReturn(List.of(application(1L, 7L, 10L)));
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.of(recruitment));
    when(recruitmentCourseRepository.findById(10L)).thenReturn(Optional.of(course));
    when(publishedAssignmentsService.emailsByCatalogName()).thenReturn(EMAILS);
    when(softOffersService.sectionsOf("20264", course)).thenReturn(SECTIONS);

    assertEquals(
        List.of(
            new ApplicantResultDto(
                7L, "20264", RecruitmentType.TA, 1L, RELEASED, true, POSITION, SECTIONS)),
        service.mine(EMAIL));
  }

  @Test
  void an_applicant_not_assigned_sees_no_offer_and_no_emails_are_looked_up() {
    when(applicationRepository.findByEmailOrderByIdDesc(EMAIL))
        .thenReturn(List.of(application(1L, 7L, null)));
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.of(released(7L)));

    assertEquals(
        List.of(
            new ApplicantResultDto(
                7L, "20264", RecruitmentType.TA, 1L, RELEASED, false, null, null)),
        service.mine(EMAIL));
    verify(publishedAssignmentsService, never()).emailsByCatalogName();
    verify(softOffersService, never()).sectionsOf(any(), any());
  }

  @Test
  void a_hidden_application_is_not_an_offer_even_with_an_assignment() {
    Application hidden = application(1L, 7L, 10L);
    hidden.setHidden(true);
    when(applicationRepository.findByEmailOrderByIdDesc(EMAIL)).thenReturn(List.of(hidden));
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.of(released(7L)));

    assertFalse(service.mine(EMAIL).get(0).offered());
    verify(recruitmentCourseRepository, never()).findById(anyLong());
  }

  @Test
  void an_assignment_to_another_recruitments_lecture_or_to_none_on_file_is_not_an_offer() {
    when(applicationRepository.findByEmailOrderByIdDesc(EMAIL))
        .thenReturn(List.of(application(2L, 7L, 11L), application(1L, 7L, 12L)));
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.of(released(7L)));
    when(recruitmentCourseRepository.findById(11L)).thenReturn(Optional.of(lecture(11L, 8L)));
    when(recruitmentCourseRepository.findById(12L)).thenReturn(Optional.empty());

    List<ApplicantResultDto> results = service.mine(EMAIL);

    assertEquals(List.of(false, false), results.stream().map(ApplicantResultDto::offered).toList());
    verify(publishedAssignmentsService, never()).emailsByCatalogName();
  }

  @Test
  void cancelled_applications_and_recruitments_whose_results_are_not_shown_are_left_out() {
    Application cancelled = application(5L, 7L, null);
    cancelled.setStatus(ApplicationReviewStatus.CANCELLED);
    Recruitment notReleased = released(8L);
    notReleased.setResultsReleasedAt(null);
    Recruitment unpublished = released(9L);
    unpublished.setAssignmentsPublished(false);
    Recruitment hidden = released(10L);
    hidden.setHidden(true);
    when(applicationRepository.findByEmailOrderByIdDesc(EMAIL))
        .thenReturn(
            List.of(
                cancelled,
                application(4L, 8L, null),
                application(3L, 9L, null),
                application(2L, 10L, null),
                application(1L, 11L, null)));
    when(recruitmentRepository.findById(8L)).thenReturn(Optional.of(notReleased));
    when(recruitmentRepository.findById(9L)).thenReturn(Optional.of(unpublished));
    when(recruitmentRepository.findById(10L)).thenReturn(Optional.of(hidden));
    when(recruitmentRepository.findById(11L)).thenReturn(Optional.empty());

    assertEquals(List.of(), service.mine(EMAIL));
    verify(recruitmentRepository, never()).findById(7L);
  }

  @Test
  void results_keep_the_newest_first_order_and_look_each_thing_up_once() {
    RecruitmentCourse course = lecture(10L, 7L);
    when(applicationRepository.findByEmailOrderByIdDesc(EMAIL))
        .thenReturn(
            List.of(application(3L, 7L, 10L), application(2L, 7L, null), application(1L, 7L, 10L)));
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.of(released(7L)));
    when(recruitmentCourseRepository.findById(10L)).thenReturn(Optional.of(course));
    when(publishedAssignmentsService.emailsByCatalogName()).thenReturn(EMAILS);

    List<ApplicantResultDto> results = service.mine(EMAIL);

    assertEquals(
        List.of(3L, 2L, 1L), results.stream().map(ApplicantResultDto::applicationId).toList());
    assertEquals(
        List.of(true, false, true), results.stream().map(ApplicantResultDto::offered).toList());
    verify(recruitmentRepository, times(1)).findById(7L);
    verify(publishedAssignmentsService, times(1)).emailsByCatalogName();
  }

  // ---- preview ----

  private Application applicant(long id, String first, String last, Long assignedTo) {
    return Application.builder()
        .id(id)
        .recruitmentId(7L)
        .email(first.toLowerCase() + "@ucsb.edu")
        .firstName(first)
        .lastName(last)
        .tentativeAssignmentId(assignedTo)
        .build();
  }

  @Test
  void the_preview_counts_each_outcome_and_gives_a_real_example_of_each() {
    Recruitment recruitment = released(7L);
    recruitment.setResultsReleasedAt(null);
    RecruitmentCourse course = lecture(10L, 7L);
    Application offered = applicant(1L, "Alex", "Gaucho", 10L);
    Application hidden = applicant(2L, "Hana", "Hidden", null);
    hidden.setHidden(true);
    Application unassigned = applicant(3L, "Uma", "Nassigned", null);
    Application cancelled = applicant(4L, "Cal", "Cancelled", 10L);
    cancelled.setStatus(ApplicationReviewStatus.CANCELLED);
    Application test = applicant(5L, "Tess", "Test", null);
    test.setOrigin(ApplicationOrigin.ADMIN_TEST);
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of(course));
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L))
        .thenReturn(List.of(offered, hidden, unassigned, cancelled, test));
    when(developerModeService.isOn()).thenReturn(false);
    when(publishedAssignmentsService.emailsByCatalogName()).thenReturn(EMAILS);
    when(softOffersService.sectionsOf("20264", course)).thenReturn(SECTIONS);
    when(publishedAssignmentsService.noticeUntilResults(recruitment)).thenReturn("Wait");

    Preview preview = service.preview(recruitment);

    assertEquals(
        new Preview(
            7L,
            RecruitmentType.TA,
            false,
            null,
            1,
            2,
            new Example(
                "Alex Gaucho",
                "alex@ucsb.edu",
                new ApplicantResultDto(
                    7L, "20264", RecruitmentType.TA, 1L, null, true, POSITION, SECTIONS)),
            new Example(
                "Uma Nassigned",
                "uma@ucsb.edu",
                new ApplicantResultDto(
                    7L, "20264", RecruitmentType.TA, 3L, null, false, null, null)),
            "Wait",
            null),
        preview);
  }

  @Test
  void with_only_hidden_applicants_unassigned_one_of_them_is_the_example_of_no_offer() {
    Recruitment recruitment = released(7L);
    Application hidden = applicant(2L, "Hana", "Hidden", null);
    hidden.setHidden(true);
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of());
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L)).thenReturn(List.of(hidden));

    Preview preview = service.preview(recruitment);

    assertEquals("Hana Hidden", preview.notOffered().name());
    assertNull(preview.offered());
    assertEquals(0, preview.offeredCount());
    assertEquals(1, preview.notOfferedCount());
    verify(publishedAssignmentsService, never()).emailsByCatalogName();
  }

  @Test
  void with_no_applicants_there_are_no_examples() {
    Recruitment recruitment = released(7L);
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of());
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L)).thenReturn(List.of());

    Preview preview = service.preview(recruitment);

    assertNull(preview.offered());
    assertNull(preview.notOffered());
    assertEquals(0, preview.offeredCount() + preview.notOfferedCount());
    assertTrue(preview.released());
    assertEquals(RELEASED, preview.releasedAt());
  }

  @Test
  void developer_mode_counts_test_and_fake_applicants() {
    Recruitment recruitment = released(7L);
    Application fake = applicant(5L, "Fay", "Fake", null);
    fake.setOrigin(ApplicationOrigin.DEVELOPER_MODE);
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of());
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L)).thenReturn(List.of(fake));
    when(developerModeService.isOn()).thenReturn(true);

    assertEquals(1, service.preview(recruitment).notOfferedCount());
  }

  @Test
  void the_preview_names_what_stands_in_the_way_only_while_not_released() {
    Recruitment ula = released(7L);
    ula.setType(RecruitmentType.ULA);
    when(recruitmentCourseRepository.findByRecruitmentId(7L)).thenReturn(List.of());
    when(applicationRepository.findByRecruitmentIdOrderByIdAsc(7L)).thenReturn(List.of());

    // Released, so nothing stands in the way of hiding them, soft offers or not.
    assertNull(service.preview(ula).blockedReason());

    ula.setResultsReleasedAt(null);
    assertEquals(ApplicantResults.RELEASE_SOFT_OFFERS_FIRST, service.preview(ula).blockedReason());
  }

  // ---- helpers ----

  @Test
  void an_applicant_is_named_as_they_gave_their_name_or_by_their_email() {
    assertEquals("Chris Gaucho", ApplicantResultsService.nameOf(application(1L, 7L, null)));
    Application lastOnly = application(1L, 7L, null);
    lastOnly.setFirstName(null);
    assertEquals("Gaucho", ApplicantResultsService.nameOf(lastOnly));
    Application firstOnly = application(1L, 7L, null);
    firstOnly.setLastName(null);
    assertEquals("Chris", ApplicantResultsService.nameOf(firstOnly));
    Application nameless = application(1L, 7L, null);
    nameless.setFirstName(null);
    nameless.setLastName(null);
    assertEquals(EMAIL, ApplicantResultsService.nameOf(nameless));
  }

  @Test
  void the_offered_lecture_is_the_assignment_when_it_belongs_to_the_recruitment() {
    RecruitmentCourse course = lecture(10L, 7L);
    assertEquals(
        course, ApplicantResultsService.offeredCourse(application(1L, 7L, 10L), id -> course));
    assertNull(ApplicantResultsService.offeredCourse(application(1L, 8L, 10L), id -> course));
    assertNull(ApplicantResultsService.offeredCourse(application(1L, 7L, 10L), id -> null));
    assertNull(ApplicantResultsService.offeredCourse(application(1L, 7L, null), id -> course));
  }
}
