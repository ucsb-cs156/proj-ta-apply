package edu.ucsb.cs.taapply.services;

import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.ApplicationReviewStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.models.ApplicantResultDto;
import edu.ucsb.cs.taapply.repository.ApplicationRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * The outcomes applicants see once a recruitment's results are released (issue #609): for each live
 * application, the position its applicant was offered or "No offer"; and, for the admin's Release
 * Results modal, how many applicants will see each and one real example of each.
 *
 * <p>An application is offered a position when it is not hidden by an admin and its tentative
 * assignment is a lecture of its recruitment: the same rule as the published assignments and soft
 * offers, so what an applicant is told matches what instructors were shown. A cancelled application
 * is told nothing; its card already says it was cancelled.
 */
@Service
public class ApplicantResultsService {

  @Autowired ApplicationRepository applicationRepository;
  @Autowired RecruitmentRepository recruitmentRepository;
  @Autowired RecruitmentCourseRepository recruitmentCourseRepository;
  @Autowired PublishedAssignmentsService publishedAssignmentsService;
  @Autowired SoftOffersService softOffersService;
  @Autowired DeveloperModeService developerModeService;

  /** One real applicant whose outcome the Release Results modal shows as an example. */
  public record Example(String name, String email, ApplicantResultDto result) {}

  /**
   * What the Release Results modal shows (issue #609).
   *
   * @param released whether the results are released now, which decides whether the modal offers to
   *     release them or to hide them again
   * @param offeredCount the applicants who see the position they were offered
   * @param notOfferedCount the applicants who see "No offer"
   * @param offered an applicant who was offered a position, or null when none was
   * @param notOffered an applicant who was not, or null when every applicant was
   * @param instructorNotice the notice on the instructors' assignments page that releasing the
   *     results takes down (or that hiding them brings back); null when it would not be shown
   * @param blockedReason while not released, the first prerequisite of releasing that is not met;
   *     null when there is none
   */
  public record Preview(
      Long recruitmentId,
      RecruitmentType type,
      boolean released,
      LocalDateTime releasedAt,
      int offeredCount,
      int notOfferedCount,
      Example offered,
      Example notOffered,
      String instructorNotice,
      String blockedReason) {}

  /**
   * The signed-in applicant's outcomes, newest application first: one for each of their live
   * applications whose recruitment's results are released and visible ({@link
   * ApplicantResults#areVisible}).
   */
  public List<ApplicantResultDto> mine(String email) {
    List<ApplicantResultDto> results = new ArrayList<>();
    Map<Long, Optional<Recruitment>> recruitments = new HashMap<>();
    Map<String, String> emails = null;
    for (Application application : applicationRepository.findByEmailOrderByIdDesc(email)) {
      if (application.getStatus() == ApplicationReviewStatus.CANCELLED) {
        continue;
      }
      Optional<Recruitment> recruitment =
          recruitments.computeIfAbsent(
              application.getRecruitmentId(), recruitmentRepository::findById);
      if (recruitment.isEmpty() || !ApplicantResults.areVisible(recruitment.get())) {
        continue;
      }
      RecruitmentCourse course = offeredCourse(application, this::courseById);
      if (course != null && emails == null) {
        // Asked for once, and only when there is a position to describe.
        emails = publishedAssignmentsService.emailsByCatalogName();
      }
      results.add(resultOf(application, recruitment.get(), course, emails));
    }
    return results;
  }

  /** What the Release Results modal shows for the recruitment. */
  public Preview preview(Recruitment recruitment) {
    Map<Long, RecruitmentCourse> courses =
        recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()).stream()
            .collect(Collectors.toMap(RecruitmentCourse::getId, Function.identity()));
    boolean developerMode = developerModeService.isOn();
    List<Application> live =
        applicationRepository.findByRecruitmentIdOrderByIdAsc(recruitment.getId()).stream()
            .filter(a -> ApplicationVisibility.isReal(a, developerMode))
            .filter(a -> a.getStatus() != ApplicationReviewStatus.CANCELLED)
            .toList();
    List<Application> offered = new ArrayList<>();
    List<Application> notOffered = new ArrayList<>();
    for (Application application : live) {
      (offeredCourse(application, courses::get) == null ? notOffered : offered).add(application);
    }
    // The example of "No offer" is someone the admin will recognise from the Applications page:
    // one not hidden, when there is such an applicant.
    Application notOfferedExample =
        notOffered.stream()
            .filter(a -> !a.isHidden())
            .findFirst()
            .orElse(notOffered.isEmpty() ? null : notOffered.get(0));
    Map<String, String> emails =
        offered.isEmpty() ? Map.of() : publishedAssignmentsService.emailsByCatalogName();
    boolean released = ApplicantResults.isReleased(recruitment);
    return new Preview(
        recruitment.getId(),
        recruitment.getType(),
        released,
        recruitment.getResultsReleasedAt(),
        offered.size(),
        notOffered.size(),
        offered.isEmpty()
            ? null
            : example(
                offered.get(0),
                recruitment,
                courses.get(offered.get(0).getTentativeAssignmentId()),
                emails),
        notOfferedExample == null ? null : example(notOfferedExample, recruitment, null, emails),
        publishedAssignmentsService.noticeUntilResults(recruitment),
        released ? null : ApplicantResults.unmetPrerequisite(recruitment));
  }

  private Example example(
      Application application,
      Recruitment recruitment,
      RecruitmentCourse course,
      Map<String, String> emails) {
    return new Example(
        nameOf(application),
        application.getEmail(),
        resultOf(application, recruitment, course, emails));
  }

  /** "First Last" as the applicant gave it, or their email when they gave no name. */
  static String nameOf(Application application) {
    String name =
        ((application.getFirstName() == null ? "" : application.getFirstName())
                + " "
                + (application.getLastName() == null ? "" : application.getLastName()))
            .strip();
    return name.isEmpty() ? application.getEmail() : name;
  }

  /**
   * The lecture the application was offered, or null for no offer: a hidden application takes no
   * part in assignments, and an assignment to a lecture of another recruitment (or to one no longer
   * on file) is not an offer.
   */
  static RecruitmentCourse offeredCourse(
      Application application, Function<Long, RecruitmentCourse> courseById) {
    if (application.isHidden() || application.getTentativeAssignmentId() == null) {
      return null;
    }
    RecruitmentCourse course = courseById.apply(application.getTentativeAssignmentId());
    return course != null && application.getRecruitmentId().equals(course.getRecruitmentId())
        ? course
        : null;
  }

  private RecruitmentCourse courseById(Long id) {
    return recruitmentCourseRepository.findById(id).orElse(null);
  }

  private ApplicantResultDto resultOf(
      Application application,
      Recruitment recruitment,
      RecruitmentCourse course,
      Map<String, String> emails) {
    return new ApplicantResultDto(
        recruitment.getId(),
        recruitment.getQuarter(),
        recruitment.getType(),
        application.getId(),
        recruitment.getResultsReleasedAt(),
        course != null,
        course == null ? null : SoftOffersService.courseOf(course, emails),
        course == null ? null : softOffersService.sectionsOf(recruitment.getQuarter(), course));
  }
}
