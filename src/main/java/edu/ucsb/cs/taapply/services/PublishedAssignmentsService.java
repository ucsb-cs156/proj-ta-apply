package edu.ucsb.cs.taapply.services;

import com.opencsv.CSVWriter;
import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.Instructor;
import edu.ucsb.cs.taapply.entity.InstructorReleaseNoticeVersion;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.InstructorReleaseNoticeVersionRepository;
import edu.ucsb.cs.taapply.repository.InstructorRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import java.io.StringWriter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * The published assignments of a recruitment (issue #180), as the read-only page and its CSV
 * downloads show them: one row per course with the people assigned to it, one row per TA or ULA
 * with their course, or one row per first-time ULA. Both come as a header row and text rows, so the
 * page and the CSV are the same table, but for how the course is written: "CMPSC 8" on the page,
 * the fixed-width form that sorts in course order in the CSV (issue #584). The rows of the first
 * two are in course order (course id, section, enrollment code; issue #581), the people of a course
 * by name; the first-time ULAs are by name. Only real, uncancelled applications with a tentative
 * assignment take part. Until the admin publishes, only admins get the table (issue #471); everyone
 * else is told it is not published yet.
 */
@Service
public class PublishedAssignmentsService {
  @Autowired AssignmentsService assignmentsService;
  @Autowired RecruitmentCourseRepository recruitmentCourseRepository;
  @Autowired InstructorRepository instructorRepository;
  @Autowired InstructorReleaseNoticeVersionRepository instructorReleaseNoticeVersionRepository;

  public static final String LAYOUT_COURSE = "course";
  public static final String LAYOUT_STUDENT = "student";
  public static final String LAYOUT_FIRST_TIME_ULA = "first-time-ula";

  /** What an instructor's email reads when the catalog name maps to no, or several, instructors. */
  public static final String NOT_MAPPED = "Not mapped";

  /** What everyone but an admin is told while the assignments are not published (issue #471). */
  public static final String NOT_PUBLISHED = "Assignments not published yet";

  /**
   * A table: the headers, then one list of cells per row, every cell text. {@code published} is
   * false only on the table an admin sees before publishing (issue #471). {@code instructorNotice}
   * is the Markdown the page shows at its top while the assignments are published but the students
   * have not yet been told (issue #579; see {@link #instructorNotice}), null otherwise. {@code
   * quarter} is the recruitment's, as yyyyq, which with the type heads the page (issue #581).
   */
  public record Table(
      Long recruitmentId,
      RecruitmentType type,
      String quarter,
      String layout,
      List<String> headers,
      List<List<String>> rows,
      boolean tentative,
      boolean published,
      String instructorNotice) {}

  /** Last name, then first name, case-insensitively, a null reading as "". */
  static final Comparator<Application> BY_NAME =
      Comparator.comparing(
              (Application a) -> ApplicationCsvService.text(a.getLastName()),
              String.CASE_INSENSITIVE_ORDER)
          .thenComparing(
              a -> ApplicationCsvService.text(a.getFirstName()), String.CASE_INSENSITIVE_ORDER);

  /**
   * The table for one layout.
   *
   * @param admin whether the caller is an admin, who sees the assignments so far even before they
   *     are published (issue #471)
   * @throws IllegalArgumentException for an unsupported layout, or when the recruitment's
   *     assignments are not published and the caller is not an admin
   */
  public Table table(Recruitment recruitment, String layout, boolean admin) {
    return table(recruitment, layout, admin, PublishedAssignmentsService::courseNumber);
  }

  /**
   * {@link #table(Recruitment, String, boolean)} with the cell that names a course written by
   * {@code courseCell}: the page's reads "CMPSC 8", the CSV's is in the fixed-width form that sorts
   * in course order (issue #584).
   */
  private Table table(
      Recruitment recruitment,
      String layout,
      boolean admin,
      Function<RecruitmentCourse, String> courseCell) {
    boolean firstTimeUlaLayout = LAYOUT_FIRST_TIME_ULA.equals(layout);
    if (!LAYOUT_COURSE.equals(layout) && !LAYOUT_STUDENT.equals(layout) && !firstTimeUlaLayout) {
      throw new IllegalArgumentException("layout must be course, student, or first-time-ula");
    }
    if (firstTimeUlaLayout && recruitment.getType() != RecruitmentType.ULA) {
      throw new IllegalArgumentException(
          "layout first-time-ula is only available for ULA recruitments");
    }
    boolean published = Boolean.TRUE.equals(recruitment.getAssignmentsPublished());
    if (!published && !admin) {
      throw new IllegalArgumentException(NOT_PUBLISHED);
    }
    List<RecruitmentCourse> courses =
        new ArrayList<>(recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()));
    courses.sort(AssignmentsService.BY_COURSE_SECTION_ENROLL);
    Map<Long, RecruitmentCourse> byId = new HashMap<>();
    for (RecruitmentCourse course : courses) {
      byId.put(course.getId(), course);
    }
    List<Application> assigned =
        assignmentsService.realApplications(recruitment.getId()).stream()
            .filter(a -> byId.containsKey(a.getTentativeAssignmentId()))
            .filter(
                a ->
                    !firstTimeUlaLayout
                        || a.getPreviousServiceAsUla() == null
                        || a.getPreviousServiceAsUla() == 0)
            .sorted(BY_NAME)
            .toList();
    Map<String, String> emails = emailsByCatalogName();

    List<String> headers;
    List<List<String>> rows = new ArrayList<>();
    if (LAYOUT_COURSE.equals(layout)) {
      Map<Long, List<Application>> byCourse =
          assigned.stream().collect(Collectors.groupingBy(Application::getTentativeAssignmentId));
      int width = 0;
      for (RecruitmentCourse course : courses) {
        List<Application> people = byCourse.getOrDefault(course.getId(), List.of());
        // A removed section only while someone is still assigned to it.
        if (course.isRemoved() && people.isEmpty()) {
          continue;
        }
        width = Math.max(width, people.size());
        List<String> row = new ArrayList<>();
        row.add(courseCell.apply(course));
        row.add(ApplicationCsvService.text(course.getInstructor()));
        row.add(emailFor(course, emails));
        for (Application person : people) {
          row.add(
              "%s %s (%s)"
                  .formatted(
                      ApplicationCsvService.text(person.getFirstName()),
                      ApplicationCsvService.text(person.getLastName()),
                      ApplicationCsvService.text(person.getEmail())));
        }
        rows.add(row);
      }
      headers = new ArrayList<>(List.of("Course", "Instructor", "Instructor email"));
      for (int i = 0; i < width; i++) {
        headers.add(recruitment.getType().name());
      }
      for (List<String> row : rows) {
        while (row.size() < headers.size()) {
          row.add("");
        }
      }
    } else {
      boolean ula = recruitment.getType() == RecruitmentType.ULA;
      headers =
          new ArrayList<>(
              List.of(
                  "First name",
                  "Last name",
                  "Email",
                  "Course assignment",
                  "Course instructor",
                  "Course instructor email"));
      if (ula && !firstTimeUlaLayout) {
        headers.add("Previous ULA Quarters");
      }
      // Issue #581: one row per TA or ULA is in course order, as one row per course is. The sort
      // is stable, so the people of a course stay in name order. The first-time ULAs stay by name.
      List<Application> people =
          firstTimeUlaLayout
              ? assigned
              : assigned.stream()
                  .sorted(
                      Comparator.comparing(
                          (Application a) -> byId.get(a.getTentativeAssignmentId()),
                          AssignmentsService.BY_COURSE_SECTION_ENROLL))
                  .toList();
      for (Application person : people) {
        RecruitmentCourse course = byId.get(person.getTentativeAssignmentId());
        List<String> row = new ArrayList<>();
        row.add(ApplicationCsvService.text(person.getFirstName()));
        row.add(ApplicationCsvService.text(person.getLastName()));
        row.add(ApplicationCsvService.text(person.getEmail()));
        row.add(courseCell.apply(course));
        row.add(ApplicationCsvService.text(course.getInstructor()));
        row.add(emailFor(course, emails));
        if (ula && !firstTimeUlaLayout) {
          row.add(previousServiceAsUla(person));
        }
        rows.add(row);
      }
    }
    return new Table(
        recruitment.getId(),
        recruitment.getType(),
        recruitment.getQuarter(),
        layout,
        headers,
        rows,
        HiringDecisions.isTentative(recruitment),
        published,
        instructorNotice(recruitment));
  }

  /**
   * The current "Notices for releasing TA/ULA Assignments to Instructors" text (issue #579) while
   * it applies to the recruitment, else null. It applies from the release of the hiring decisions
   * to instructors (publishing) until the students are told: for a ULA recruitment, the release of
   * soft offers or of the results; for a TA recruitment, the release of the results to applicants
   * (issue #609). Hiding the results again brings it back. Null too if every version has been
   * removed by hand.
   */
  public String instructorNotice(Recruitment recruitment) {
    return ApplicantResults.isReleased(recruitment) ? null : noticeUntilResults(recruitment);
  }

  /**
   * The notice as {@link #instructorNotice} has it with the results not released: the text that
   * releasing the results takes down, or that hiding them again brings back (issue #609), for the
   * Release Results modal to show. Null when the notice would not apply anyway.
   */
  public String noticeUntilResults(Recruitment recruitment) {
    if (!Boolean.TRUE.equals(recruitment.getAssignmentsPublished())) {
      return null;
    }
    if (recruitment.getType() == RecruitmentType.ULA
        && recruitment.getSoftOffersReleasedAt() != null) {
      return null;
    }
    return instructorReleaseNoticeVersionRepository
        .findFirstByTypeOrderByIdDesc(recruitment.getType())
        .map(InstructorReleaseNoticeVersion::getContent)
        .orElse(null);
  }

  /**
   * The table as CSV: the header row, then the rows, every cell quoted; see {@link #table}. The
   * rows are the page's except for the cell that names the course, which is in the downloads'
   * fixed-width form ({@link ApplicationCsvService#courseId}, issue #584), so that sorting the
   * column in a spreadsheet puts the courses in order.
   */
  public String csv(Recruitment recruitment, String layout, boolean admin) {
    Table table =
        table(
            recruitment,
            layout,
            admin,
            course -> ApplicationCsvService.courseId(course.getCourseId()));
    StringWriter out = new StringWriter();
    CSVWriter writer = new CSVWriter(out);
    writer.writeNext(table.headers().toArray(String[]::new));
    for (List<String> row : table.rows()) {
      writer.writeNext(row.toArray(String[]::new));
    }
    return out.toString();
  }

  /** "CMPSC 8" as the catalog pads it reads "CMPSC 8". */
  static String courseNumber(RecruitmentCourse course) {
    return ApplicationCsvService.text(course.getCourseId()).trim().replaceAll("\\s+", " ");
  }

  /** "yes" for someone who reports no previous quarters as a ULA, "no" otherwise. */
  static String firstTimeUla(Application application) {
    Integer quarters = application.getPreviousServiceAsUla();
    return quarters == null || quarters == 0 ? "yes" : "no";
  }

  /** The number of previous ULA quarters, with an unanswered value reading as zero. */
  static String previousServiceAsUla(Application application) {
    Integer quarters = application.getPreviousServiceAsUla();
    return String.valueOf(quarters == null ? 0 : quarters);
  }

  /**
   * Each catalog name that exactly one instructor goes by, with that instructor's email. Public
   * since issue #486, for the applicant's soft offer, which names the lecture's instructor too.
   */
  public Map<String, String> emailsByCatalogName() {
    Map<String, List<String>> all =
        StreamSupport.stream(instructorRepository.findAll().spliterator(), false)
            .filter(instructor -> instructor.getCatalogName() != null)
            .collect(
                Collectors.groupingBy(
                    Instructor::getCatalogName,
                    Collectors.mapping(Instructor::getEmail, Collectors.toList())));
    Map<String, String> unique = new HashMap<>();
    all.forEach(
        (name, emails) -> {
          if (emails.size() == 1) {
            unique.put(name, emails.get(0));
          }
        });
    return unique;
  }

  private static String emailFor(RecruitmentCourse course, Map<String, String> emails) {
    // A null instructor is simply absent from the map.
    String email = emails.get(course.getInstructor());
    return email == null ? NOT_MAPPED : email;
  }
}
