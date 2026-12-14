package edu.ucsb.cs.taapply.services;

import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.CandidateRanking;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.CourseInterest;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.ApplicationRepository;
import edu.ucsb.cs.taapply.repository.CandidateRankingRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * What the admin Assignments page and the rankings CSV have in common (issue #179): which
 * applicants count, how they are identified, which sections appear in which order, and how many
 * applicants are tentatively assigned to each section.
 */
@Service
public class AssignmentsService {
  @Autowired ApplicationRepository applicationRepository;
  @Autowired RecruitmentCourseRepository recruitmentCourseRepository;
  @Autowired CandidateRankingRepository candidateRankingRepository;
  @Autowired DeveloperModeService developerModeService;

  /** One column identifying an applicant: its header and how to read it off an application. */
  public record IdentityColumn(String header, Function<Application, Object> value) {}

  private static final List<IdentityColumn> COMMON_IDENTITY =
      List.of(
          new IdentityColumn("firstName", Application::getFirstName),
          new IdentityColumn("lastName", Application::getLastName),
          new IdentityColumn("email", Application::getEmail),
          new IdentityColumn("major", Application::getMajor));

  /**
   * The identity columns for a recruitment's type: the common four, class level for TAs, year in
   * program and graduation date, then GPAs and previous ULA service for ULAs. No video links,
   * middle names or admin comments.
   */
  public static List<IdentityColumn> identityColumns(RecruitmentType type) {
    List<IdentityColumn> columns = new ArrayList<>(COMMON_IDENTITY);
    if (type == RecruitmentType.TA) {
      columns.add(new IdentityColumn("classLevel", Application::getClassLevel));
    }
    columns.add(new IdentityColumn("yearInProgram", Application::getYearInProgram));
    columns.add(new IdentityColumn("graduationDate", Application::getGraduationDate));
    if (type == RecruitmentType.ULA) {
      columns.add(new IdentityColumn("gpaMajor", a -> gpa(a, a.getGpaMajor())));
      columns.add(new IdentityColumn("gpaOverall", a -> gpa(a, a.getGpaOverall())));
      columns.add(new IdentityColumn("previousServiceAsUla", Application::getPreviousServiceAsUla));
    }
    return columns;
  }

  /** What a GPA column shows in the exports: the marker for a first quarter applicant (#292). */
  public static final String FIRST_QUARTER = "First quarter";

  private static Object gpa(Application application, Double value) {
    return application.isFirstQuarter() ? FIRST_QUARTER : value;
  }

  /** Course id, then section, then enrollment code, a null reading as "" in each. */
  public static final Comparator<RecruitmentCourse> BY_COURSE_SECTION_ENROLL =
      Comparator.comparing((RecruitmentCourse c) -> ApplicationCsvService.text(c.getCourseId()))
          .thenComparing(c -> ApplicationCsvService.text(c.getSection()))
          .thenComparing(c -> ApplicationCsvService.text(c.getEnrollCode()));

  /**
   * The course number without its subject: everything after the first run of whitespace in the
   * stored course id, so "CMPSC 5A" is "5A" and "CMPSC 16" is "16" (issue #188). A null id, or one
   * with no whitespace at all, gives "".
   */
  public static String courseNumber(String courseId) {
    String[] parts = ApplicationCsvService.text(courseId).trim().split("\\s+", 2);
    return parts.length == 2 ? parts[1] : "";
  }

  /**
   * How each section is headed in the Rankings CSV (issue #188), keyed by recruitment course id:
   * the bare course number, plus " (section S)" only when the export has more than one section of
   * that course, and ", enroll E" inside the parentheses only in the odd case of two rows with the
   * same course and section.
   */
  public static Map<Long, String> headings(List<RecruitmentCourse> courses) {
    return labels(courses, course -> courseNumber(course.getCourseId()));
  }

  /**
   * What the Tentative Assignment column of the rankings CSV and of the Assignments page's CSV
   * holds for each section (issue #584), keyed by recruitment course id: as {@link #headings}, but
   * starting with the whole course id in the downloads' fixed-width form ({@link
   * ApplicationCsvService#courseId}) in place of the bare number, so that sorting the column puts
   * the courses in order. The section, and the enrollment code, follow under the same rule as in a
   * heading.
   */
  public static Map<Long, String> assignmentCells(List<RecruitmentCourse> courses) {
    return labels(courses, course -> ApplicationCsvService.courseId(course.getCourseId()));
  }

  /** {@link #headings}, with each section's course named by {@code name}. */
  private static Map<Long, String> labels(
      List<RecruitmentCourse> courses, Function<RecruitmentCourse, String> name) {
    Map<String, Integer> byNumber = new HashMap<>();
    Map<String, Integer> byNumberAndSection = new HashMap<>();
    for (RecruitmentCourse course : courses) {
      byNumber.merge(courseNumber(course.getCourseId()), 1, Integer::sum);
      byNumberAndSection.merge(numberAndSection(course), 1, Integer::sum);
    }
    Map<Long, String> headings = new HashMap<>();
    for (RecruitmentCourse course : courses) {
      String number = courseNumber(course.getCourseId());
      String heading = name.apply(course);
      if (byNumber.get(number) > 1) {
        String enroll =
            byNumberAndSection.get(numberAndSection(course)) > 1
                ? ", enroll " + ApplicationCsvService.text(course.getEnrollCode())
                : "";
        heading =
            "%s (section %s%s)"
                .formatted(heading, ApplicationCsvService.text(course.getSection()), enroll);
      }
      headings.put(course.getId(), heading);
    }
    return headings;
  }

  private static String numberAndSection(RecruitmentCourse course) {
    return courseNumber(course.getCourseId())
        + "\u0000"
        + ApplicationCsvService.text(course.getSection());
  }

  /**
   * One section as the page shows it: the stored allocation, how many applicants are tentatively
   * assigned to it, and how many places are left (negative when over-assigned). {@code historical}
   * marks a section no longer on offer (removed, stale or cancelled) that is kept for its rankings.
   */
  public record CourseSummary(
      Long id,
      String courseId,
      String section,
      String enrollCode,
      Integer allocation,
      int assigned,
      int left,
      boolean historical) {}

  /**
   * One applicant as the page shows them: the identity columns as text, keyed by header; the
   * tentatively assigned recruitment course id, or null; and each section's rank, keyed by
   * recruitment course id, only for sections that ranked them.
   */
  public record AssignmentRow(
      Long applicationId,
      Map<String, String> identity,
      Long tentativeAssignment,
      Map<Long, Integer> rankings,
      Map<Long, String> preferences) {}

  /**
   * An application the applicant cancelled (issue #199): just enough for faculty and admins to see
   * what became of someone they expected to find among the candidates. Test applications are left
   * out.
   */
  public record CancelledApplication(
      Long applicationId,
      String firstName,
      String lastName,
      String email,
      String cancellationReason) {}

  /** The labels of the interest an applicant expressed in a course, strongest first. */
  public static final String FIRST_CHOICE = "1st Choice";

  public static final String SECOND_CHOICE = "2nd Choice";
  public static final String ENTHUSIASTIC = "Enthusiastic";
  public static final String WOULD_CONSIDER = "Would Consider";
  public static final String NOT_INTERESTED = "Not Interested";

  /**
   * How interested an applicant is in a course: their first or second choice, or the interest they
   * marked for it, or null when they marked nothing or "Not Interested/Not Applicable" (the default
   * answer, never stored).
   */
  public static String preference(Application application, String courseId) {
    if (courseId.equals(application.getFirstChoiceCourse())) return FIRST_CHOICE;
    if (courseId.equals(application.getSecondChoiceCourse())) return SECOND_CHOICE;
    CourseInterest interest = application.getCourseInterests().get(courseId);
    if (interest == CourseInterest.ENTHUSIASTIC) return ENTHUSIASTIC;
    if (interest == CourseInterest.WOULD_CONSIDER) return WOULD_CONSIDER;
    return null;
  }

  /**
   * Everything the admin Assignments page needs for one recruitment. {@code version} is the
   * recruitment's assignments version (issue #280), which a tentative assignment sends back.
   */
  public record Assignments(
      Long recruitmentId,
      RecruitmentType type,
      List<String> identityHeaders,
      List<CourseSummary> courses,
      List<AssignmentRow> rows,
      Integer version) {}

  /**
   * The applications that take part in assignments: every application to the recruitment that
   * counts (see {@link ApplicationVisibility}) and was not cancelled by the applicant, in the order
   * they were created.
   */
  public List<Application> realApplications(Long recruitmentId) {
    return real(
        applicationRepository.findByRecruitmentIdOrderByIdAsc(recruitmentId),
        developerModeService.isOn());
  }

  /** Whether any real application of the recruitment has been tentatively assigned (issue #237). */
  public boolean anyAssigned(Long recruitmentId) {
    return realApplications(recruitmentId).stream()
        .anyMatch(a -> a.getTentativeAssignmentId() != null);
  }

  /**
   * The given applications that count and were not cancelled; see {@link ApplicationVisibility}.
   */
  public static List<Application> real(List<Application> applications, boolean developerModeOn) {
    return ApplicationVisibility.real(applications, developerModeOn);
  }

  /** The applications to a recruitment that the applicant cancelled, oldest first. */
  public List<CancelledApplication> cancelledApplications(Long recruitmentId) {
    return cancelled(
        applicationRepository.findByRecruitmentIdOrderByIdAsc(recruitmentId),
        developerModeService.isOn());
  }

  /** The cancelled ones among the given applications that count. */
  public static List<CancelledApplication> cancelled(
      List<Application> applications, boolean developerModeOn) {
    return ApplicationVisibility.cancelled(applications, developerModeOn).stream()
        .map(
            a ->
                new CancelledApplication(
                    a.getId(),
                    a.getFirstName(),
                    a.getLastName(),
                    a.getEmail(),
                    a.getCancellationReason()))
        .toList();
  }

  /** How many of the given applications are tentatively assigned to each recruitment course. */
  public static Map<Long, Integer> assignedCounts(List<Application> applications) {
    Map<Long, Integer> counts = new HashMap<>();
    for (Application application : applications) {
      if (application.getTentativeAssignmentId() != null) {
        counts.merge(application.getTentativeAssignmentId(), 1, Integer::sum);
      }
    }
    return counts;
  }

  /** The ranks one section gave, keyed by application id. */
  public Map<Long, Integer> ranksFor(RecruitmentCourse course) {
    Map<Long, Integer> ranks = new HashMap<>();
    for (CandidateRanking ranking :
        candidateRankingRepository.findByRecruitmentCourseId(course.getId())) {
      ranks.put(ranking.getApplicationId(), ranking.getRank());
    }
    return ranks;
  }

  /**
   * The sections and applicants of the Assignments page. Every section not removed is a column; a
   * removed section is kept only while it still has rankings or a tentative assignee, so nothing
   * faculty entered disappears from view.
   */
  public Assignments assignments(Recruitment recruitment) {
    List<IdentityColumn> identity = identityColumns(recruitment.getType());
    List<Application> applications = realApplications(recruitment.getId());
    Map<Long, Integer> assigned = assignedCounts(applications);

    List<RecruitmentCourse> courses =
        new ArrayList<>(recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()));
    courses.sort(BY_COURSE_SECTION_ENROLL);

    List<CourseSummary> summaries = new ArrayList<>();
    Map<Long, Map<Long, Integer>> ranksByCourse = new LinkedHashMap<>();
    Map<Long, String> courseIds = new LinkedHashMap<>();
    for (RecruitmentCourse course : courses) {
      Map<Long, Integer> ranks = ranksFor(course);
      int count = assigned.getOrDefault(course.getId(), 0);
      if (course.isRemoved() && ranks.isEmpty() && count == 0) {
        continue;
      }
      ranksByCourse.put(course.getId(), ranks);
      courseIds.put(course.getId(), course.getCourseId());
      summaries.add(
          new CourseSummary(
              course.getId(),
              course.getCourseId(),
              course.getSection(),
              course.getEnrollCode(),
              course.getAllocation(),
              count,
              course.getAllocation() - count,
              !course.isOnOffer()));
    }

    List<AssignmentRow> rows = new ArrayList<>();
    for (Application application : applications) {
      Map<String, String> fields = new LinkedHashMap<>();
      for (IdentityColumn column : identity) {
        fields.put(column.header(), ApplicationCsvService.text(column.value().apply(application)));
      }
      Map<Long, Integer> rankings = new LinkedHashMap<>();
      ranksByCourse.forEach(
          (courseId, ranks) -> {
            if (ranks.containsKey(application.getId())) {
              rankings.put(courseId, ranks.get(application.getId()));
            }
          });
      // The applicant's interest in each listed section, for the colour of its cell (issue #199);
      // a section they marked nothing for is absent, meaning not interested.
      Map<Long, String> preferences = new LinkedHashMap<>();
      courseIds.forEach(
          (id, courseId) -> {
            String preference = preference(application, courseId);
            if (preference != null) {
              preferences.put(id, preference);
            }
          });
      rows.add(
          new AssignmentRow(
              application.getId(),
              fields,
              application.getTentativeAssignmentId(),
              rankings,
              preferences));
    }

    return new Assignments(
        recruitment.getId(),
        recruitment.getType(),
        identity.stream().map(IdentityColumn::header).toList(),
        summaries,
        rows,
        recruitment.getAssignmentsVersion());
  }
}
