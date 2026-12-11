package edu.ucsb.cs.taapply.controller;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.JsonNode;
import edu.ucsb.cs.taapply.concurrency.ClientActivityDetector;
import edu.ucsb.cs.taapply.concurrency.ClientIdentity;
import edu.ucsb.cs.taapply.concurrency.ConcurrencyHeaders;
import edu.ucsb.cs.taapply.concurrency.Presence;
import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.CandidateRanking;
import edu.ucsb.cs.taapply.entity.Instructor;
import edu.ucsb.cs.taapply.entity.PriorCoursework;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.entity.User;
import edu.ucsb.cs.taapply.enums.AllocationVisibility;
import edu.ucsb.cs.taapply.enums.ApplicationStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.errors.EntityNotFoundException;
import edu.ucsb.cs.taapply.errors.ForbiddenException;
import edu.ucsb.cs.taapply.model.CurrentUser;
import edu.ucsb.cs.taapply.repository.ApplicationRepository;
import edu.ucsb.cs.taapply.repository.CandidateRankingRepository;
import edu.ucsb.cs.taapply.repository.InstructorRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import edu.ucsb.cs.taapply.services.AssignmentsService;
import edu.ucsb.cs.taapply.services.BudgetCourseService;
import edu.ucsb.cs.taapply.services.CourseTargetsService;
import edu.ucsb.cs.taapply.services.CourseTargetsService.CourseTargets;
import edu.ucsb.cs.taapply.services.DeveloperModeService;
import edu.ucsb.cs.taapply.services.RankingVersionService;
import edu.ucsb.cs.taapply.services.RecruitmentVisibility;
import edu.ucsb.cs.taapply.utilities.CourseMatching;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * What an instructor sees on the home page (issue #127): the recruitments that include a course
 * they teach, each with its list of their courses. The home page groups them by quarter itself
 * (issue #364); the endpoint stays one entry per recruitment.
 *
 * <p>The match goes through the catalog: an instructor's email maps to the name the course catalog
 * uses for them (issue #120, set by an admin), and each recruitment course row records the catalog
 * name of its instructor of record. An instructor with no catalog name yet matches nothing.
 */
@Tag(name = "InstructorRecruitments")
@RequestMapping("/api/instructor/recruitments")
@RestController
@Slf4j
public class InstructorRecruitmentsController extends ApiController {

  @Autowired InstructorRepository instructorRepository;
  @Autowired RecruitmentRepository recruitmentRepository;
  @Autowired RecruitmentCourseRepository recruitmentCourseRepository;
  @Autowired ApplicationRepository applicationRepository;
  @Autowired CandidateRankingRepository candidateRankingRepository;
  @Autowired CourseTargetsService courseTargetsService;
  @Autowired DeveloperModeService developerModeService;
  @Autowired RankingVersionService rankingVersionService;
  @Autowired ClientActivityDetector clientActivityDetector;
  @Autowired BudgetCourseService budgetCourseService;

  /**
   * A recruitment as the admin's and student's cards know it, plus the instructor's courses (with
   * the quarter's enrollment figures and estimate attached from {@code budget_courses}, issue
   * #363).
   *
   * <p>A course's allocation reaches its instructor only once the admin has released it, or has
   * chosen to show all allocations to all faculty (issues #178 and #224). A course not yet released
   * goes out as a copy with its allocation, enrollment estimate and unrounded allocation blanked,
   * so the numbers never leave the server, and has no entry in {@code targets}; a released course
   * goes out as stored and {@code targets} holds its {@link CourseTargets} under its course id.
   * {@code targets} is null when no course is released.
   *
   * <p>{@code allocationsReleased} says outright whether the admin has released this recruitment's
   * allocations to faculty ({@link #allocationsVisible}), so the home page (issue #364) can decide
   * which columns of a course's enrollment table to show without inferring it from the figures.
   *
   * <p>{@code assignmentsPublished} says whether the admin has released this recruitment's hiring
   * decisions to faculty (issue #581), so the home page can offer the View TA/ULA Assignments
   * button; a recruitment that has never been published, whose stored value may be null, is false.
   */
  public static record InstructorRecruitment(
      Long id,
      String quarter,
      RecruitmentType type,
      ApplicationStatus applicationStatus,
      LocalDate tentativeOpeningDate,
      LocalDate primaryConsiderationDate,
      LocalDate actualOpeningDate,
      LocalDate actualClosingDate,
      String reviewStatus,
      LocalDate facultyReviewOpeningDate,
      LocalDate facultyRankingDeadline,
      List<RecruitmentCourse> courses,
      Map<Long, CourseTargets> targets,
      boolean allocationsReleased,
      boolean assignmentsPublished) {
    /** The recruitment with its targets withheld (or not yet computed). */
    public static InstructorRecruitment of(Recruitment r, List<RecruitmentCourse> courses) {
      return of(r, courses, null);
    }

    public static InstructorRecruitment of(
        Recruitment r, List<RecruitmentCourse> courses, Map<Long, CourseTargets> targets) {
      boolean released = allocationsVisible(r);
      List<RecruitmentCourse> shown =
          courses.stream()
              .map(course -> released ? course : InstructorRecruitment.withoutAllocation(course))
              .toList();
      return new InstructorRecruitment(
          r.getId(),
          r.getQuarter(),
          r.getType(),
          r.getApplicationStatus(),
          r.getTentativeOpeningDate(),
          r.getPrimaryConsiderationDate(),
          r.getActualOpeningDate(),
          r.getActualClosingDate(),
          r.getReviewStatus(),
          r.getFacultyReviewOpeningDate(),
          r.getFacultyRankingDeadline(),
          shown,
          targets,
          released,
          Boolean.TRUE.equals(r.getAssignmentsPublished()));
    }

    /** The row with the planning figures an instructor may not see yet blanked. */
    static RecruitmentCourse withoutAllocation(RecruitmentCourse row) {
      return row.toBuilder()
          .allocation(null)
          .enrollmentEstimate(null)
          .unroundedAllocation(null)
          .build();
    }
  }

  /**
   * Whether this recruitment's allocations may reach the faculty who teach in it (issue #224):
   * every state except ADMINS_ONLY. The home page endpoints only ever return the signed-in
   * instructor's own courses, so OWN_COURSES and ALL_COURSES differ only in the Courses page (issue
   * #300), which shows every course and has the allocation figures only for ALL_COURSES.
   */
  static boolean allocationsVisible(Recruitment r) {
    return r.getAllocationVisibility() != AllocationVisibility.ADMINS_ONLY;
  }

  /**
   * The Courses page's read-only view of a recruitment (issues #300 and #301): its non-removed
   * sections, and whether the allocation columns are part of them. {@code allocationsShown} is true
   * for admins, and for instructors only while the admin shows every course's allocations to all
   * faculty.
   */
  public static record CoursesView(
      Long recruitmentId,
      String quarter,
      RecruitmentType type,
      boolean allocationsShown,
      List<CourseRow> courses) {}

  /**
   * One section on the Courses page. When the viewer may not see the allocation columns the three
   * allocation figures are null, and {@code NON_NULL} leaves them out of the JSON altogether, so
   * the numbers never leave the server (not blanked: absent). The record has no stale, manual or
   * version fields, which concern only admins.
   */
  public static record CourseRow(
      Long id,
      Long recruitmentId,
      String courseId,
      String enrollCode,
      String section,
      String title,
      String instructor,
      String days,
      String time,
      String room,
      Integer enrollment,
      Integer maxEnroll,
      String status,
      String summerSession,
      boolean removed,
      @JsonInclude(JsonInclude.Include.NON_NULL) Integer allocation,
      @JsonInclude(JsonInclude.Include.NON_NULL) Integer enrollmentEstimate,
      @JsonInclude(JsonInclude.Include.NON_NULL) Double unroundedAllocation) {
    static CourseRow of(RecruitmentCourse course, boolean withAllocations) {
      return new CourseRow(
          course.getId(),
          course.getRecruitmentId(),
          course.getCourseId(),
          course.getEnrollCode(),
          course.getSection(),
          course.getTitle(),
          course.getInstructor(),
          course.getDays(),
          course.getTime(),
          course.getRoom(),
          course.getEnrollment(),
          course.getMaxEnroll(),
          course.getStatus(),
          course.getSummerSession(),
          course.isRemoved(),
          withAllocations ? course.getAllocation() : null,
          withAllocations ? course.getEnrollmentEstimate() : null,
          withAllocations ? course.getUnroundedAllocation() : null);
    }
  }

  /**
   * Course-scoped metadata shared by rankings and the read-only application page. {@code
   * allocation} is how many TAs or ULAs the course was allocated: present for admins, and for
   * instructors only once the admin shows allocations to faculty (issue #178); otherwise null.
   * {@code canRank} is whether this user may enter rankings here: the course's instructor of record
   * while reviews are Open (issue #202), or an admin, for any course still on offer, whether
   * reviews are Open or Closed (issue #439). {@code rankingAsAdmin} is whether it is only as an
   * admin that they may: true for an admin who is not the course's instructor, or once reviews are
   * Closed, so the page can say whose rankings they are changing. {@code targets} is the course's
   * hiring figures (issue #224), present on the same terms as {@code allocation}. {@code
   * hasRankedNotInterested} is whether any real, non-cancelled applicant who did not express
   * interest in the course has a ranking for it (issue #221): the page then always shows that tier.
   * {@code requestedRankings} is how many candidates the instructor is asked, preferably, to rank
   * ({@link CourseTargetsService#requestedRankings}), present on the same terms as {@code
   * allocation} (issue #453).
   */
  public static record CandidateRankingPage(
      Long recruitmentId,
      String quarter,
      RecruitmentType type,
      LocalDate tentativeOpeningDate,
      LocalDate primaryConsiderationDate,
      LocalDate actualOpeningDate,
      LocalDate actualClosingDate,
      String reviewStatus,
      LocalDate facultyReviewOpeningDate,
      LocalDate facultyRankingDeadline,
      CourseDetails course,
      List<CourseDetails> otherCourses,
      Integer allocation,
      boolean canRank,
      boolean rankingAsAdmin,
      CourseTargets targets,
      boolean hasRankedNotInterested,
      Integer requestedRankings) {}

  /** Course identity and catalog display fields; section rows remain distinct by id. */
  public static record CourseDetails(
      Long id, String courseId, String section, String title, String instructor) {
    public static CourseDetails of(RecruitmentCourse course) {
      return new CourseDetails(
          course.getId(),
          course.getCourseId(),
          course.getSection(),
          course.getTitle(),
          course.getInstructor());
    }
  }

  /** Read-only admin metadata for the course table and faculty reminders. */
  public static record AdminCourseRankingSummary(
      Long recruitmentCourseId, long rankingCount, String instructorEmail) {}

  /** Newest quarter first, TA before ULA within a quarter: the order the other lists use. */
  private static final Comparator<Recruitment> NEWEST_FIRST =
      Comparator.comparing(Recruitment::getQuarter).reversed().thenComparing(Recruitment::getType);

  /** Course id first, then section, so a course's several lectures sit together in order. */
  private static final Comparator<RecruitmentCourse> BY_COURSE_THEN_SECTION =
      Comparator.comparing(RecruitmentCourse::getCourseId)
          .thenComparing(
              RecruitmentCourse::getSection, Comparator.nullsFirst(Comparator.naturalOrder()));

  @Operation(
      summary = "The recruitments that include a course this instructor teaches",
      description =
          "Each carries the instructor's courses in it, course id then section. The instructor is"
              + " matched by the catalog name an admin assigned to the email; an email that is not"
              + " an instructor, or has no catalog name yet, gets an empty list. Removed courses"
              + " do not count. A recruitment the admin has hidden is left out, for an admin too:"
              + " this list is the Instructor section of the home page.")
  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @GetMapping("")
  public List<InstructorRecruitment> forInstructor(
      @Parameter(name = "email") @RequestParam String email) {

    Map<Long, List<RecruitmentCourse>> byRecruitment = coursesByRecruitment(email);
    if (byRecruitment.isEmpty()) {
      return List.of();
    }

    // A recruitment the admin has hidden (issue #496) is not in the Instructor section of anyone's
    // home page, an admin's included (issue #582): an admin who also teaches sees it in the Admin
    // section, and still reaches its pages from there.
    return StreamSupport.stream(
            recruitmentRepository.findAllById(byRecruitment.keySet()).spliterator(), false)
        .filter(r -> !RecruitmentVisibility.isHidden(r))
        .sorted(NEWEST_FIRST)
        .map(
            r -> {
              List<RecruitmentCourse> courses =
                  byRecruitment.get(r.getId()).stream().sorted(BY_COURSE_THEN_SECTION).toList();
              budgetCourseService.attach(r.getQuarter(), courses);
              // The hiring figures leave the server only once the admin lets faculty see them.
              Map<Long, CourseTargets> targets =
                  allocationsVisible(r)
                      ? courseTargetsService.targetsFor(r.getId(), courses)
                      : null;
              return InstructorRecruitment.of(r, courses, targets);
            })
        .toList();
  }

  @Operation(
      summary = "How many of this instructor's recruitments the admin has hidden",
      description =
          "The recruitments that include a course this instructor teaches and are left out of the"
              + " list above because they are hidden. Only the number: the home page uses it to"
              + " tell an instructor with nothing listed because of hiding from one whose courses"
              + " are in no recruitment at all (issue #582).")
  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @GetMapping("/hiddenCount")
  public long hiddenCount(@Parameter(name = "email") @RequestParam String email) {
    Map<Long, List<RecruitmentCourse>> byRecruitment = coursesByRecruitment(email);
    if (byRecruitment.isEmpty()) {
      return 0;
    }
    return StreamSupport.stream(
            recruitmentRepository.findAllById(byRecruitment.keySet()).spliterator(), false)
        .filter(RecruitmentVisibility::isHidden)
        .count();
  }

  /**
   * The courses this instructor teaches, removed ones aside, under the id of their recruitment.
   * Empty for an email that is not an instructor's or has no catalog name yet.
   */
  private Map<Long, List<RecruitmentCourse>> coursesByRecruitment(String email) {
    String catalogName =
        instructorRepository.findByEmail(email).map(Instructor::getCatalogName).orElse(null);
    if (catalogName == null) {
      return Map.of();
    }
    return recruitmentCourseRepository.findByInstructor(catalogName).stream()
        .filter(row -> !row.isRemoved())
        .collect(Collectors.groupingBy(RecruitmentCourse::getRecruitmentId));
  }

  /**
   * Read-only candidate-ranking page metadata. Instructor access is derived from the authenticated
   * user's email and admin-managed catalog-name mapping; no caller-supplied identity is trusted.
   */
  @Operation(
      summary = "Get the course-scoped candidate ranking page",
      description =
          "Instructors may read only their own active recruitment courses. Admins may read any"
              + " course. canRank says whether this user may also change the rankings, and"
              + " rankingAsAdmin whether it is as an admin rather than as the course's instructor"
              + " that they may (issue #439).")
  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @GetMapping("/{recruitmentId}/courses/{recruitmentCourseId}/ranking")
  public CandidateRankingPage candidateRankingPage(
      @PathVariable Long recruitmentId, @PathVariable Long recruitmentCourseId) {
    RankingScope scope = rankingScope(recruitmentId, recruitmentCourseId, false);
    Recruitment recruitment = scope.recruitment();
    RecruitmentCourse course = scope.course();
    String catalogName = scope.catalogName();
    List<CourseDetails> otherCourses =
        catalogName == null
            ? List.of()
            : recruitmentCourseRepository.findByRecruitmentId(recruitmentId).stream()
                .filter(row -> !row.getId().equals(recruitmentCourseId))
                .filter(row -> catalogName.equals(row.getInstructor()))
                .filter(RecruitmentCourse::isOnOffer)
                .sorted(BY_COURSE_THEN_SECTION)
                .map(CourseDetails::of)
                .toList();

    return new CandidateRankingPage(
        recruitment.getId(),
        recruitment.getQuarter(),
        recruitment.getType(),
        recruitment.getTentativeOpeningDate(),
        recruitment.getPrimaryConsiderationDate(),
        recruitment.getActualOpeningDate(),
        recruitment.getActualClosingDate(),
        recruitment.getReviewStatus(),
        recruitment.getFacultyReviewOpeningDate(),
        recruitment.getFacultyRankingDeadline(),
        CourseDetails.of(course),
        otherCourses,
        scope.isAdmin() || allocationsVisible(recruitment) ? course.getAllocation() : null,
        scope.canRank(),
        scope.rankingAsAdmin(),
        scope.isAdmin() || allocationsVisible(recruitment)
            ? courseTargetsService.targetsFor(recruitmentId, course)
            : null,
        hasRankedNotInterested(recruitmentId, course),
        scope.isAdmin() || allocationsVisible(recruitment)
            ? CourseTargetsService.requestedRankings(course.getAllocation())
            : null);
  }

  /**
   * Whether an applicant who did not express interest in the course (and is real and not cancelled)
   * has a ranking for it, so the ranking page cannot hide that tier (issue #221).
   */
  private boolean hasRankedNotInterested(Long recruitmentId, RecruitmentCourse course) {
    Set<Long> rankedIds =
        candidateRankingRepository.findByRecruitmentCourseId(course.getId()).stream()
            .filter(ranking -> ranking.getRank() != null)
            .map(CandidateRanking::getApplicationId)
            .collect(Collectors.toSet());
    return eligible(
            applicationRepository.findByRecruitmentIdOrderByIdAsc(recruitmentId), course, true)
        .stream()
        .anyMatch(
            application ->
                preference(application, course.getCourseId()) == null
                    && rankedIds.contains(application.getId()));
  }

  @Operation(
      summary = "The recruitment's courses, read-only, for the Courses page",
      description =
          "The recruitment's non-removed sections, course id then section (issues #300 and #301)."
              + " Admins get the allocation figures (enrollment estimate, allocation, unrounded"
              + " allocation) always; instructors only while the admin shows all courses'"
              + " allocations to all faculty. Otherwise those fields are not in the response at"
              + " all.")
  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @GetMapping("/{recruitmentId}/courses")
  public CoursesView courses(@PathVariable Long recruitmentId) {
    Recruitment recruitment =
        recruitmentRepository
            .findById(recruitmentId)
            .orElseThrow(() -> new EntityNotFoundException(Recruitment.class, recruitmentId));
    boolean admin = isAdmin();
    if (!RecruitmentVisibility.visibleTo(recruitment, admin)) {
      throw new ForbiddenException(RecruitmentVisibility.HIDDEN);
    }
    boolean withAllocations =
        admin || recruitment.getAllocationVisibility() == AllocationVisibility.ALL_COURSES;
    List<RecruitmentCourse> courses =
        recruitmentCourseRepository.findByRecruitmentId(recruitmentId).stream()
            .filter(course -> !course.isRemoved())
            .sorted(BY_COURSE_THEN_SECTION)
            .toList();
    budgetCourseService.attach(recruitment.getQuarter(), courses);
    return new CoursesView(
        recruitment.getId(),
        recruitment.getQuarter(),
        recruitment.getType(),
        withAllocations,
        courses.stream().map(course -> CourseRow.of(course, withAllocations)).toList());
  }

  /**
   * Ranking counts and catalog-name email mappings for the rows visible on one recruitment's
   * Courses page. Counts use the same eligibility rules as the instructor ranking table.
   */
  @Operation(summary = "Get admin ranking counts and mapped instructor emails for a recruitment")
  @PreAuthorize("hasRole('ROLE_ADMIN')")
  @GetMapping("/{recruitmentId}/admin-course-rankings")
  public List<AdminCourseRankingSummary> adminCourseRankingSummaries(
      @PathVariable Long recruitmentId,
      @Parameter(name = "includeRemoved") @RequestParam(defaultValue = "false")
          boolean includeRemoved) {
    Recruitment recruitment =
        recruitmentRepository
            .findById(recruitmentId)
            .orElseThrow(() -> new EntityNotFoundException(Recruitment.class, recruitmentId));
    List<Application> applications =
        applicationRepository.findByRecruitmentIdOrderByIdAsc(recruitmentId).stream()
            .filter(application -> recruitmentId.equals(application.getRecruitmentId()))
            .toList();
    Map<String, List<String>> emailsByCatalogName =
        StreamSupport.stream(instructorRepository.findAll().spliterator(), false)
            .filter(instructor -> instructor.getCatalogName() != null)
            .collect(
                Collectors.groupingBy(
                    Instructor::getCatalogName,
                    Collectors.mapping(Instructor::getEmail, Collectors.toList())));

    return recruitmentCourseRepository.findByRecruitmentId(recruitmentId).stream()
        .filter(course -> recruitmentId.equals(course.getRecruitmentId()))
        .filter(course -> includeRemoved || !course.isRemoved())
        .sorted(BY_COURSE_THEN_SECTION)
        .map(
            course -> {
              Set<Long> eligibleApplicationIds =
                  eligible(applications, course, true).stream()
                      .map(Application::getId)
                      .collect(Collectors.toSet());
              long rankingCount =
                  candidateRankingRepository.findByRecruitmentCourseId(course.getId()).stream()
                      .filter(ranking -> ranking.getRank() != null)
                      .filter(
                          ranking -> eligibleApplicationIds.contains(ranking.getApplicationId()))
                      .count();
              List<String> mappedEmails = emailsByCatalogName.get(course.getInstructor());
              String instructorEmail =
                  mappedEmails != null && mappedEmails.size() == 1 ? mappedEmails.get(0) : null;
              return new AdminCourseRankingSummary(course.getId(), rankingCount, instructorEmail);
            })
        .toList();
  }

  /**
   * Who is looking at a course's rankings and what they may do. {@code isInstructor} is whether the
   * user's catalog name is the course's instructor of record; that, not the absence of the admin
   * role, is what allows an instructor to rank (issue #202). An admin may enter or change the
   * rankings of any course still on offer (issue #439), for instance one whose instructor is TBD,
   * and may do so after reviews are Closed, when the instructor no longer can; a course that has
   * been removed, or is stale or cancelled, stays read-only for everyone.
   */
  private record RankingScope(
      Recruitment recruitment,
      RecruitmentCourse course,
      String catalogName,
      boolean isAdmin,
      boolean isInstructor) {
    /** Whether the course's own instructor may rank now: only while reviews are Open. */
    boolean canRankAsInstructor() {
      return isInstructor && "Open".equals(recruitment.getReviewStatus());
    }

    /** Whether being an admin is what lets this user rank: the instructor's own right is absent. */
    boolean rankingAsAdmin() {
      return isAdmin && course.isOnOffer() && !canRankAsInstructor();
    }

    boolean canRank() {
      return canRankAsInstructor() || rankingAsAdmin();
    }
  }

  private RankingScope rankingScope(Long recruitmentId, Long recruitmentCourseId, boolean editing) {
    Recruitment recruitment =
        recruitmentRepository
            .findById(recruitmentId)
            .orElseThrow(() -> new EntityNotFoundException(Recruitment.class, recruitmentId));
    RecruitmentCourse course =
        recruitmentCourseRepository
            .findById(recruitmentCourseId)
            .orElseThrow(
                () -> new EntityNotFoundException(RecruitmentCourse.class, recruitmentCourseId));

    if (!recruitmentId.equals(course.getRecruitmentId())) {
      throw new IllegalArgumentException(
          "Recruitment course %s does not belong to recruitment %s"
              .formatted(recruitmentCourseId, recruitmentId));
    }
    CurrentUser currentUser = getCurrentUser();
    if (currentUser == null || currentUser.getUser() == null) {
      throw new ForbiddenException("The authenticated user could not be identified.");
    }
    String email = currentUser.getUser().getEmail();
    boolean isAdmin =
        currentUser.getRoles() != null
            && currentUser.getRoles().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_ADMIN"::equals);

    // A hidden recruitment (issue #496) is the admin's alone until it is shown again.
    if (!RecruitmentVisibility.visibleTo(recruitment, isAdmin)) {
      throw new ForbiddenException(RecruitmentVisibility.HIDDEN);
    }
    // Admins may inspect historical rankings for stale, cancelled, or removed rows, but those
    // rows remain unavailable to instructors and this read exception never grants edit access:
    // an admin edits only the rankings of a course still on offer (issue #439).
    if (!course.isOnOffer() && !isAdmin) {
      throw new ForbiddenException(
          "This recruitment course has been removed or is no longer available.");
    }
    if ("NotStarted".equals(recruitment.getReviewStatus())) {
      throw new ForbiddenException(
          "Candidate rankings are unavailable because faculty reviews have not started.");
    }

    String catalogName =
        instructorRepository.findByEmail(email).map(Instructor::getCatalogName).orElse(null);
    boolean isInstructor = catalogName != null && catalogName.equals(course.getInstructor());
    if (!isAdmin && !isInstructor) {
      throw new ForbiddenException(
          "This recruitment course is not assigned to the authenticated instructor.");
    }
    RankingScope scope = new RankingScope(recruitment, course, catalogName, isAdmin, isInstructor);
    if (editing && !scope.canRank()) {
      throw new ForbiddenException(
          scope.isAdmin()
              ? "Rankings of a course that has been removed or is no longer available cannot be"
                  + " changed."
              : "Only assigned instructors may rank candidates while reviews are Open.");
    }
    return scope;
  }

  public static record Candidate(
      Long applicationId,
      Integer rank,
      String preference,
      String firstName,
      String lastName,
      String email,
      String permNumber,
      String major,
      String classLevel,
      String yearInProgram,
      String graduationDate,
      Double gpaMajor,
      Double gpaOverall,
      Integer previousServiceAsUla,
      String videoLink,
      /** Issue #292: no GPAs yet, so the table says "First quarter" instead of a blank. */
      boolean firstQuarter,
      Integer rankingVersion,
      /**
       * Issue #442: whether the applicant lists this course among their UCSB prior coursework. The
       * ULA ranking table shows a warning in place of the term when they do not.
       */
      boolean tookCourse,
      /**
       * Issue #442: the term the applicant took the course, as they wrote it; null if not taken.
       */
      String courseTerm,
      /** Issue #442: the grade the applicant earned in the course; null if not taken or none. */
      String courseGrade,
      /**
       * The applicant's own comments at the end of the application, where a ULA applicant explains
       * their preparation for a course they have not taken (issue #447 review).
       */
      String comments) {}

  /** A saved rank, and the version of the course's ranking list that the save produced. */
  public static record RankEdit(Integer rank, Integer version) {}

  static String preference(Application application, String courseId) {
    return AssignmentsService.preference(application, courseId);
  }

  /**
   * The applications a section may rank: real (not test) applications the applicant has not
   * cancelled (issue #199), and, unless {@code includeNotInterested}, only those that expressed
   * some interest in the course.
   */
  private List<Application> eligible(RankingScope scope, boolean includeNotInterested) {
    return eligible(
        applicationRepository.findByRecruitmentIdOrderByIdAsc(scope.recruitment().getId()),
        scope.course(),
        includeNotInterested);
  }

  private List<Application> eligible(
      List<Application> applications, RecruitmentCourse course, boolean includeNotInterested) {
    return AssignmentsService.real(applications, developerModeService.isOn()).stream()
        .filter(
            application ->
                includeNotInterested || preference(application, course.getCourseId()) != null)
        .toList();
  }

  @Operation(
      summary = "The candidates a section may rank",
      description =
          "Real applications the applicant has not cancelled. By default only applicants who"
              + " expressed interest in the course (first or second choice, Enthusiastic or Would"
              + " Consider); includeNotInterested=true adds the rest, with the preference \"Not"
              + " Interested\" (issue #199).")
  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @GetMapping("/{recruitmentId}/courses/{recruitmentCourseId}/candidates")
  public List<Candidate> candidates(
      @PathVariable Long recruitmentId,
      @PathVariable Long recruitmentCourseId,
      @Parameter(name = "includeNotInterested") @RequestParam(defaultValue = "false")
          boolean includeNotInterested) {
    RankingScope scope = rankingScope(recruitmentId, recruitmentCourseId, false);
    // Read before the rankings, so that the version is never newer than the ranks it goes with: a
    // change in between makes the next save refused, never accepted against a list not yet seen.
    int rankingVersion = rankingVersionService.current(recruitmentCourseId);
    Map<Long, Integer> ranks = new HashMap<>();
    candidateRankingRepository
        .findByRecruitmentCourseId(recruitmentCourseId)
        .forEach(row -> ranks.put(row.getApplicationId(), row.getRank()));
    return eligible(scope, includeNotInterested).stream()
        .map(
            application -> {
              // Issue #442: the course on the applicant's UCSB transcript, by the shared rule.
              PriorCoursework taken =
                  CourseMatching.firstUcsbCourse(
                      application.getPriorCoursework(), scope.course().getCourseId());
              return new Candidate(
                  application.getId(),
                  ranks.get(application.getId()),
                  preferenceLabel(application, scope.course().getCourseId()),
                  application.getFirstName(),
                  application.getLastName(),
                  application.getEmail(),
                  application.getPermNumber(),
                  application.getMajor(),
                  application.getClassLevel() == null ? null : application.getClassLevel().name(),
                  application.getYearInProgram(),
                  application.getGraduationDate(),
                  application.getGpaMajor(),
                  application.getGpaOverall(),
                  application.getPreviousServiceAsUla(),
                  application.getVideoLink(),
                  application.isFirstQuarter(),
                  rankingVersion,
                  taken != null,
                  taken == null ? null : taken.getTerm(),
                  taken == null ? null : taken.getGrade(),
                  application.getComments());
            })
        .toList();
  }

  /**
   * The preference as shown: "Not Interested" rather than null for an applicant who marked none.
   */
  private static String preferenceLabel(Application application, String courseId) {
    String preference = preference(application, courseId);
    return preference == null ? AssignmentsService.NOT_INTERESTED : preference;
  }

  @Operation(
      summary = "The recruitment's cancelled applications, as the ranking page lists them",
      description =
          "Name, email and the applicant's reason, so faculty can see what became of an applicant"
              + " they expected among the candidates (issue #199). Same access rules as the"
              + " candidates.")
  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @GetMapping("/{recruitmentId}/courses/{recruitmentCourseId}/cancelled")
  public List<AssignmentsService.CancelledApplication> cancelled(
      @PathVariable Long recruitmentId, @PathVariable Long recruitmentCourseId) {
    RankingScope scope = rankingScope(recruitmentId, recruitmentCourseId, false);
    return AssignmentsService.cancelled(
        applicationRepository.findByRecruitmentIdOrderByIdAsc(scope.recruitment().getId()),
        developerModeService.isOn());
  }

  @Operation(
      summary = "Rank a candidate for a course",
      description =
          "Sets, or with null clears, one candidate's rank. Allowed to the course's instructor while"
              + " reviews are Open, and to an admin, for a course still on offer, while reviews are"
              + " Open or Closed (issue #439); 403 for anyone else. The version is the one the page last"
              + " saw (from the candidates or from its last save): if the course's ranking list has"
              + " changed since, by another tab, another instructor or Developer Mode, nothing is"
              + " changed and the answer is 409 Conflict with the list's current version. A save"
              + " that names its client (X-Client-Id) also tells the server this tab or window is"
              + " ranking the course, for the multi-tab warning; see the heartbeat.")
  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @PutMapping("/{recruitmentId}/courses/{recruitmentCourseId}/candidates/{applicationId}/rank")
  public ResponseEntity<Object> rank(
      @PathVariable Long recruitmentId,
      @PathVariable Long recruitmentCourseId,
      @PathVariable Long applicationId,
      @Parameter(name = "version") @RequestParam Integer version,
      @RequestHeader(value = ConcurrencyHeaders.CLIENT_ID, required = false) String clientId,
      @RequestBody JsonNode body) {
    RankingScope scope = rankingScope(recruitmentId, recruitmentCourseId, true);
    // Only someone who may rank this course is recorded as ranking it.
    clientActivityDetector.note(resourceKey(recruitmentCourseId), clientId, identity());
    // Anyone the instructor can list, with or without the not-interested box ticked, can be ranked.
    List<Application> applications = eligible(scope, true);
    requireCandidate(applications, applicationId);
    JsonNode value = body.get("rank");
    if (value == null
        || (!value.isNull() && (!value.isIntegralNumber() || !value.canConvertToInt()))) {
      throw new IllegalArgumentException("Rank must be an integer or null.");
    }
    Integer rank = value.isNull() ? null : value.intValue();
    if (rank != null && (rank < 1 || rank > applications.size())) {
      throw new IllegalArgumentException(
          "Rank must be an integer from 1 through " + applications.size() + ", or null.");
    }
    // The version moves first, and only one of several edits made from the same version can move
    // it, so only one of them goes on to change a ranking.
    if (!rankingVersionService.advance(recruitmentCourseId, version)) {
      Map<String, Object> conflict = new LinkedHashMap<>();
      conflict.put(
          "message",
          "Rankings for this course changed while you were editing; your change has not been"
              + " saved.");
      conflict.put("version", rankingVersionService.current(recruitmentCourseId));
      return ResponseEntity.status(HttpStatus.CONFLICT).body(conflict);
    }
    CandidateRanking ranking =
        candidateRankingRepository
            .findByRecruitmentCourseIdAndApplicationId(recruitmentCourseId, applicationId)
            .orElseGet(
                () ->
                    CandidateRanking.builder()
                        .recruitmentCourseId(recruitmentCourseId)
                        .applicationId(applicationId)
                        .build());
    ranking.setRank(rank);
    candidateRankingRepository.save(ranking);
    return ResponseEntity.ok(new RankEdit(rank, version + 1));
  }

  /**
   * Who the current user is to the detector (issue #279): the email address is the person, and the
   * label other people see is the email address followed by the full name in parentheses, or the
   * email address alone if there is no name.
   */
  private ClientIdentity identity() {
    User user = getCurrentUser().getUser();
    String name = user.getFullName();
    String label =
        name == null || name.isBlank()
            ? user.getEmail()
            : user.getEmail() + " (" + name.trim() + ")";
    return new ClientIdentity(user.getEmail(), label);
  }

  /** The detector's name for a course's ranking list. */
  private static String resourceKey(Long recruitmentCourseId) {
    return "ranking:" + recruitmentCourseId;
  }

  @Operation(
      summary = "Say that this tab or window still has the course's rankings open, and learn who",
      description =
          "Changes nothing about the rankings. Tells the server this client (X-Client-Id) is still"
              + " here, and answers with the other people who are ranking the same course (a label"
              + " for each, and whether it is the same person in another tab or window) and how"
              + " often to send this. Only someone who may rank the course (its instructor, while"
              + " reviews are Open, or an admin) may ask; for anyone else the answer is 403 and"
              + " nothing is recorded or told.")
  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @PostMapping("/{recruitmentId}/courses/{recruitmentCourseId}/ranking/heartbeat")
  public Presence heartbeat(
      @PathVariable Long recruitmentId,
      @PathVariable Long recruitmentCourseId,
      @RequestHeader(value = ConcurrencyHeaders.CLIENT_ID, required = false) String clientId) {
    // The check comes first and throws, so that nothing below runs for anyone else: they are
    // neither recorded nor told who is working here.
    rankingScope(recruitmentId, recruitmentCourseId, true);
    return clientActivityDetector.heartbeat(resourceKey(recruitmentCourseId), clientId, identity());
  }

  @Operation(
      summary = "Say that this tab or window has left the course's rankings",
      description =
          "Sent when a tab or window is closed or moves away from the page, so that the others stop"
              + " being warned about it at once instead of when its heartbeats stop. Allowed to"
              + " someone exactly when a heartbeat is; for anyone else nothing is recorded. The"
              + " answer is 204 whether or not the client was known.")
  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @PostMapping("/{recruitmentId}/courses/{recruitmentCourseId}/ranking/leave")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void leave(
      @PathVariable Long recruitmentId,
      @PathVariable Long recruitmentCourseId,
      @RequestHeader(value = ConcurrencyHeaders.CLIENT_ID, required = false) String clientId) {
    rankingScope(recruitmentId, recruitmentCourseId, true);
    clientActivityDetector.leave(resourceKey(recruitmentCourseId), clientId);
  }

  private Application requireCandidate(List<Application> applications, Long applicationId) {
    return applications.stream()
        .filter(application -> applicationId.equals(application.getId()))
        .findFirst()
        .orElseThrow(
            () ->
                new ForbiddenException(
                    "This application is not an eligible candidate for this recruitment course."));
  }

  /** Student answers only: never return the administrative review fields. */
  public static record CandidateApplication(
      Long id,
      Long recruitmentId,
      String email,
      LocalDateTime submittedAt,
      String postApplicationComments,
      ApplicationsController.ApplicationFields answers) {}

  @PreAuthorize("hasAnyRole('ROLE_INSTRUCTOR', 'ROLE_ADMIN')")
  @GetMapping("/{recruitmentId}/courses/{recruitmentCourseId}/candidates/{applicationId}")
  public CandidateApplication candidateApplication(
      @PathVariable Long recruitmentId,
      @PathVariable Long recruitmentCourseId,
      @PathVariable Long applicationId) {
    RankingScope scope = rankingScope(recruitmentId, recruitmentCourseId, false);
    Application a = requireCandidate(eligible(scope, true), applicationId);
    return new CandidateApplication(
        a.getId(),
        a.getRecruitmentId(),
        a.getEmail(),
        a.getSubmittedAt(),
        a.getPostApplicationComments(),
        new ApplicationsController.ApplicationFields(
            a.getFirstName(),
            a.getMiddleName(),
            a.getLastName(),
            a.getMajor(),
            a.getGpaMajor(),
            a.getGpaOverall(),
            a.getYearInProgram(),
            a.getGraduationDate(),
            a.getPriorCoursework().stream()
                .map(
                    p ->
                        new ApplicationsController.PriorCourseworkFields(
                            p.isUcsbCourse(),
                            p.getOtherSchool(),
                            p.getCourseNumber(),
                            p.getCourseTitle(),
                            p.getTerm(),
                            p.getGrade()))
                .toList(),
            a.getTopicProficiencies(),
            a.getInterests(),
            a.getPrevExperience(),
            a.getComments(),
            a.getFirstChoiceCourse(),
            a.getSecondChoiceCourse(),
            a.isAvailableForLecturesFirstChoice(),
            a.isAvailableForLecturesSecondChoice(),
            a.isAvailableForDiscussionFirstChoice(),
            a.isAvailableForDiscussionSecondChoice(),
            a.getAvailabilityCommentsFirstChoice(),
            a.getAvailabilityCommentsSecondChoice(),
            a.getCourseInterests(),
            a.getResidencyStatus(),
            a.getLanguageExam(),
            a.getLanguageExamDatePassed(),
            a.getClassLevel(),
            a.getVideoLink(),
            a.getPreviousServiceAsUla(),
            a.getPermNumber(),
            a.getBsMsStudent(),
            a.getStudentStatusNextQuarter(),
            a.getWantsTaEligibility(),
            a.getOtherCampusJob(),
            a.getPriorUcsbEmployment(),
            a.getEmployeeId(),
            a.getI9Appointment(),
            a.getTrainingCommitment(),
            a.getTrainingCommitmentExplanation(),
            a.getChangingMajor(),
            a.getNoticeVersionId(),
            a.isFirstQuarter()));
  }
}
