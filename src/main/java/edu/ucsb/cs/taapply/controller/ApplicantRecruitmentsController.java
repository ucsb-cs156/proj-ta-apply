package edu.ucsb.cs.taapply.controller;

import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.entity.TaMajor;
import edu.ucsb.cs.taapply.entity.TaTopic;
import edu.ucsb.cs.taapply.entity.UlaInterest;
import edu.ucsb.cs.taapply.entity.UlaMajor;
import edu.ucsb.cs.taapply.entity.UlaTopic;
import edu.ucsb.cs.taapply.enums.ApplicationStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.errors.EntityNotFoundException;
import edu.ucsb.cs.taapply.models.ApplicantRecruitmentDto;
import edu.ucsb.cs.taapply.models.CourseSections;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import edu.ucsb.cs.taapply.repository.TaMajorRepository;
import edu.ucsb.cs.taapply.repository.TaTopicRepository;
import edu.ucsb.cs.taapply.repository.UlaInterestRepository;
import edu.ucsb.cs.taapply.repository.UlaMajorRepository;
import edu.ucsb.cs.taapply.repository.UlaTopicRepository;
import edu.ucsb.cs.taapply.services.ApplicationAccessService;
import edu.ucsb.cs.taapply.services.RecruitmentVisibility;
import edu.ucsb.cs.taapply.services.UCSBCurriculumService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * What an applicant needs to know about recruitments: whether they can apply now, when a past one
 * ran, and when an upcoming one is expected to open.
 *
 * <p>Any signed-in user may apply to any recruitment, TA or ULA, so nothing here is filtered by who
 * is asking; each recruitment carries its type for the page to show.
 */
@Tag(name = "ApplicantRecruitments")
@RequestMapping("/api/recruitments")
@RestController
@Slf4j
public class ApplicantRecruitmentsController extends ApiController {

  @Autowired RecruitmentRepository recruitmentRepository;
  @Autowired RecruitmentCourseRepository recruitmentCourseRepository;
  @Autowired ApplicationAccessService applicationAccessService;
  @Autowired UCSBCurriculumService ucsbCurriculumService;
  @Autowired TaMajorRepository taMajorRepository;
  @Autowired TaTopicRepository taTopicRepository;
  @Autowired UlaMajorRepository ulaMajorRepository;
  @Autowired UlaTopicRepository ulaTopicRepository;
  @Autowired UlaInterestRepository ulaInterestRepository;

  /**
   * The admin-maintained lists the application form for one recruitment offers. The interests are a
   * ULA question only, so a TA recruitment's list is empty.
   */
  public static record ApplicationOptions(
      List<String> majors, List<String> topics, List<String> interests) {}

  /**
   * Every recruitment this user may see, most recent quarter first, TA before ULA within a quarter:
   * a recruitment the admin has hidden (issue #496) is left out for everyone but an admin, whose
   * copy is marked hidden so that the home page's Student section can leave it out (issue #582).
   */
  private List<Recruitment> all() {
    boolean admin = isAdmin();
    return recruitmentRepository.findAllByOrderByQuarterDescTypeAsc().stream()
        .filter(r -> RecruitmentVisibility.visibleTo(r, admin))
        .toList();
  }

  /** The recruitment, or empty when it does not exist or this user may not see it (issue #496). */
  private Optional<Recruitment> visible(Long recruitmentId) {
    boolean admin = isAdmin();
    return recruitmentRepository
        .findById(recruitmentId)
        .filter(r -> RecruitmentVisibility.visibleTo(r, admin));
  }

  @Operation(
      summary = "Open recruitments, of either type",
      description = "Each carries its type, so the page can say which positions it is for.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/open")
  public List<ApplicantRecruitmentDto> openRecruitments() {
    return all().stream()
        .filter(applicationAccessService::acceptingApplications)
        .map(ApplicantRecruitmentDto::from)
        .toList();
  }

  @Operation(
      summary = "Recruitments created but not yet opened",
      description = "So the home page can show when applications are expected to open.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/upcoming")
  public List<ApplicantRecruitmentDto> upcomingRecruitments() {
    // Never opened is the whole test: actualOpeningDate is stamped the first time a recruitment
    // opens and never cleared, so a null one has not opened yet and is necessarily still closed.
    return all().stream()
        .filter(r -> r.getActualOpeningDate() == null)
        .map(ApplicantRecruitmentDto::from)
        .toList();
  }

  @Operation(
      summary = "The most recently closed recruitment of each type",
      description = "So the home page can say when the last TA round and the last ULA round ran.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/recentlyClosed")
  public List<ApplicantRecruitmentDto> recentlyClosed() {
    // Both conditions matter: a reopened recruitment keeps the closing date of its earlier round,
    // so having closed once is not enough; it has to be closed now.
    // Already sorted most recent quarter first, so the first match of each type is the one to show.
    Set<RecruitmentType> seen = new HashSet<>();
    return all().stream()
        .filter(r -> r.getApplicationStatus() == ApplicationStatus.CLOSED)
        .filter(r -> r.getActualClosingDate() != null)
        .filter(r -> seen.add(r.getType()))
        .map(ApplicantRecruitmentDto::from)
        .toList();
  }

  @Operation(
      summary = "Every recruitment, past or present",
      description =
          "So a listing of a user's own applications can name the quarter and dates behind each"
              + " one.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/applicable")
  public List<ApplicantRecruitmentDto> applicableRecruitments() {
    return all().stream().map(ApplicantRecruitmentDto::from).toList();
  }

  @Operation(
      summary = "The course numbers an applicant may choose from",
      description =
          "Distinct and sorted, since a course with two lectures appears twice in the recruitment."
              + " Rows an admin removed, rows the last Populate found stale (issue #122) and"
              + " cancelled lectures (issue #123) are left out; a course is offered while any of"
              + " its lectures is. Empty for a recruitment that does not exist.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/courses")
  public List<String> courseChoices(
      @Parameter(name = "recruitmentId") @RequestParam Long recruitmentId) {

    if (visible(recruitmentId).isEmpty()) {
      return List.of();
    }

    return recruitmentCourseRepository.findByRecruitmentId(recruitmentId).stream()
        .filter(RecruitmentCourse::isOnOffer)
        .map(c -> c.getCourseId())
        .distinct()
        .sorted()
        .toList();
  }

  @Operation(
      summary = "Who teaches each course an applicant may choose from",
      description =
          "Padded course id to the instructors of its lectures in the recruitment, joined with"
              + " commas, so the form can show the name after the course number (issue #121). A"
              + " course with no instructor on record is left out; an unknown recruitment gives an"
              + " empty map.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/instructors")
  public Map<String, String> courseInstructors(
      @Parameter(name = "recruitmentId") @RequestParam Long recruitmentId) {

    if (visible(recruitmentId).isEmpty()) {
      return Map.of();
    }
    return instructorsByCourse(recruitmentCourseRepository.findByRecruitmentId(recruitmentId));
  }

  /**
   * The instructors of each course's lectures, distinct and sorted, from the rows on offer. Sorted
   * by course too, so the JSON is stable.
   */
  static Map<String, String> instructorsByCourse(List<RecruitmentCourse> rows) {
    Map<String, TreeSet<String>> names = new TreeMap<>();
    for (RecruitmentCourse row : rows) {
      String instructor = row.getInstructor() == null ? "" : row.getInstructor().strip();
      if (row.isRemoved() || instructor.isEmpty()) {
        continue;
      }
      names.computeIfAbsent(row.getCourseId(), k -> new TreeSet<>()).add(instructor);
    }
    Map<String, String> result = new TreeMap<>();
    names.forEach((courseId, set) -> result.put(courseId, String.join(", ", set)));
    return result;
  }

  @Operation(
      summary = "When a course's lectures and sections meet",
      description =
          "Looked up live from the UCSB API via the enroll code of the course's lecture in the"
              + " recruitment, so an applicant choosing the course can see whether they are free."
              + " 404 for a recruitment that does not exist. A course the recruitment does not list"
              + " comes back with no meetings rather than an error.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/sections")
  public CourseSections courseSections(
      @Parameter(name = "recruitmentId") @RequestParam Long recruitmentId,
      @Parameter(name = "courseId", description = "Padded course id, e.g. \"CMPSC   156\"")
          @RequestParam
          String courseId)
      throws Exception {

    Recruitment recruitment =
        visible(recruitmentId)
            .orElseThrow(() -> new EntityNotFoundException(Recruitment.class, recruitmentId));

    // Any one lecture's enroll code finds the whole offering, every section included, so the
    // lowest is as good as any and keeps the request the same from one call to the next.
    Optional<String> enrollCode =
        recruitmentCourseRepository.findByRecruitmentId(recruitmentId).stream()
            .filter(c -> c.isOnOffer() && courseId.equals(c.getCourseId()))
            .map(RecruitmentCourse::getEnrollCode)
            .sorted()
            .findFirst();
    if (enrollCode.isEmpty()) {
      return CourseSections.none(courseId, recruitment.getQuarter());
    }

    return CourseSections.from(
        courseId,
        recruitment.getQuarter(),
        ucsbCurriculumService.getOffering(recruitment.getQuarter(), enrollCode.get()));
  }

  private static List<String> sorted(Stream<String> names) {
    return names.sorted(String.CASE_INSENSITIVE_ORDER).toList();
  }

  @Operation(
      summary = "The majors and topics lists the application form for a recruitment offers",
      description =
          "The TA lists for a TA recruitment, the ULA lists for a ULA one, each sorted. Only a ULA"
              + " recruitment has interests. 404 for an unknown recruitment.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/options")
  public ApplicationOptions applicationOptions(
      @Parameter(name = "recruitmentId") @RequestParam Long recruitmentId) {
    Recruitment recruitment =
        visible(recruitmentId)
            .orElseThrow(() -> new EntityNotFoundException(Recruitment.class, recruitmentId));

    if (recruitment.getType() == RecruitmentType.TA) {
      return new ApplicationOptions(
          sorted(
              StreamSupport.stream(taMajorRepository.findAll().spliterator(), false)
                  .map(TaMajor::getName)),
          sorted(
              StreamSupport.stream(taTopicRepository.findAll().spliterator(), false)
                  .map(TaTopic::getName)),
          List.of());
    }
    return new ApplicationOptions(
        sorted(
            StreamSupport.stream(ulaMajorRepository.findAll().spliterator(), false)
                .map(UlaMajor::getName)),
        sorted(
            StreamSupport.stream(ulaTopicRepository.findAll().spliterator(), false)
                .map(UlaTopic::getName)),
        sorted(
            StreamSupport.stream(ulaInterestRepository.findAll().spliterator(), false)
                .map(UlaInterest::getName)));
  }
}
