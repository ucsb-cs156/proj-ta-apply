package edu.ucsb.cs.taapply.services;

import com.opencsv.CSVWriter;
import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.PriorCoursework;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import java.io.StringWriter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * The applications to one recruitment as a CSV document, one row per application, for an admin to
 * open in a spreadsheet.
 *
 * <p>Every answer is a column. The one-to-many answers are folded into a single column each: the
 * prior courses as the course fields separated by commas and the courses by semicolons; the topic
 * ratings, interests and course interests as {@code name:value} pairs separated by commas (e.g.
 * {@code C++:5,Java:4}), in name order. The first and second choice courses, and the courses of the
 * course interests, are written in the fixed-width form of {@link #courseId} (issue #584); the
 * course numbers of the prior courses are the applicant's own text and are left as typed. The
 * columns differ by form type: a TA file has the residency, language exam and class level columns,
 * a ULA file the video link, previous service, availability and interests columns.
 */
@Service
public class ApplicationCsvService {

  /** One column: its header and how to read it off an application. */
  private record Column(String header, Function<Application, Object> value) {}

  private static final List<Column> BEFORE_TYPE =
      List.of(
          new Column("id", Application::getId),
          new Column("submittedAt", Application::getSubmittedAt),
          new Column("email", Application::getEmail),
          new Column("status", Application::getStatus),
          new Column("origin", Application::getOrigin),
          new Column("firstName", Application::getFirstName),
          new Column("middleName", Application::getMiddleName),
          new Column("lastName", Application::getLastName),
          new Column("major", Application::getMajor),
          new Column("gpaMajor", Application::getGpaMajor),
          new Column("gpaOverall", Application::getGpaOverall),
          new Column("firstQuarter", Application::isFirstQuarter),
          new Column("yearInProgram", Application::getYearInProgram),
          new Column("graduationDate", Application::getGraduationDate));

  private static final List<Column> TA_ONLY =
      List.of(
          new Column("classLevel", Application::getClassLevel),
          new Column("residencyStatus", Application::getResidencyStatus),
          new Column("languageExam", Application::getLanguageExam),
          new Column("languageExamDatePassed", Application::getLanguageExamDatePassed));

  private static final List<Column> ULA_ONLY =
      List.of(
          new Column("previousServiceAsUla", Application::getPreviousServiceAsUla),
          new Column("videoLink", Application::getVideoLink),
          new Column("permNumber", Application::getPermNumber),
          new Column("bsMsStudent", Application::getBsMsStudent),
          new Column("studentStatusNextQuarter", Application::getStudentStatusNextQuarter),
          new Column("wantsTaEligibility", Application::getWantsTaEligibility),
          new Column("otherCampusJob", Application::getOtherCampusJob),
          new Column("priorUcsbEmployment", Application::getPriorUcsbEmployment),
          new Column("employeeId", Application::getEmployeeId),
          new Column("i9Appointment", Application::getI9Appointment),
          new Column("trainingCommitment", Application::getTrainingCommitment),
          new Column(
              "trainingCommitmentExplanation", Application::getTrainingCommitmentExplanation),
          new Column("changingMajor", Application::getChangingMajor));

  private static final List<Column> CHOICES =
      List.of(
          new Column("priorCoursework", a -> courses(a.getPriorCoursework())),
          new Column("topicProficiencies", a -> pairs(a.getTopicProficiencies())),
          new Column("prevExperience", Application::getPrevExperience),
          new Column("firstChoiceCourse", a -> courseId(a.getFirstChoiceCourse())),
          new Column("secondChoiceCourse", a -> courseId(a.getSecondChoiceCourse())));

  /** Only the ULA form asks about availability (issue #76), so only a ULA file has the columns. */
  private static final List<Column> AVAILABILITY =
      List.of(
          new Column(
              "availableForLecturesFirstChoice", Application::isAvailableForLecturesFirstChoice),
          new Column(
              "availableForDiscussionFirstChoice",
              Application::isAvailableForDiscussionFirstChoice),
          new Column(
              "availabilityCommentsFirstChoice", Application::getAvailabilityCommentsFirstChoice),
          new Column(
              "availableForLecturesSecondChoice", Application::isAvailableForLecturesSecondChoice),
          new Column(
              "availableForDiscussionSecondChoice",
              Application::isAvailableForDiscussionSecondChoice),
          new Column(
              "availabilityCommentsSecondChoice",
              Application::getAvailabilityCommentsSecondChoice));

  private static final List<Column> AFTER_TYPE =
      List.of(
          new Column("courseInterests", a -> courseInterests(a.getCourseInterests())),
          new Column("comments", Application::getComments),
          new Column("postApplicationComments", Application::getPostApplicationComments),
          new Column("adminComments", Application::getAdminComments),
          new Column("hidden", Application::isHidden),
          new Column("noticeVersionId", Application::getNoticeVersionId),
          new Column("cancellationReason", Application::getCancellationReason),
          new Column("cancelledAt", Application::getCancelledAt));

  /** The ULA interests sit with the other ULA answers, after the topics. */
  private static final Column INTERESTS = new Column("interests", a -> pairs(a.getInterests()));

  /** The columns of a file for the given form type, in order. */
  static List<Column> columns(RecruitmentType type) {
    List<Column> columns = new ArrayList<>(BEFORE_TYPE);
    columns.addAll(type == RecruitmentType.TA ? TA_ONLY : ULA_ONLY);
    columns.addAll(CHOICES);
    if (type == RecruitmentType.ULA) {
      columns.addAll(AVAILABILITY);
    }
    columns.addAll(AFTER_TYPE);
    if (type == RecruitmentType.ULA) {
      columns.add(INTERESTS);
    }
    return columns;
  }

  /** The document: a header row, then one row per application, every field quoted. */
  public String write(RecruitmentType type, List<Application> applications) {
    List<Column> columns = columns(type);
    StringWriter out = new StringWriter();
    // Neither flushed nor closed: CSVWriter writes each row straight through to the StringWriter.
    CSVWriter writer = new CSVWriter(out);
    writer.writeNext(columns.stream().map(Column::header).toArray(String[]::new));
    for (Application application : applications) {
      writer.writeNext(
          columns.stream().map(c -> text(c.value().apply(application))).toArray(String[]::new));
    }
    return out.toString();
  }

  /** Null reads as an empty cell; everything else as its usual string form. */
  static String text(Object value) {
    return value == null ? "" : String.valueOf(value);
  }

  /**
   * A course id as every CSV download writes it (issue #584): the subject left-aligned in seven
   * characters, a space, the number's digits right-aligned in three, then any suffix letters, with
   * no trailing spaces. Both "CMPSC 8" and the course table's own padded form come out as the first
   * line below:
   *
   * <pre>
   * CMPSC     8
   * CMPSC    16
   * CMPSC   130A
   * </pre>
   *
   * <p>Written this way, a spreadsheet's ordinary text sort of the column is course order: 8, then
   * 16, then 130A. The form is {@link UCSBCurriculumService#normalizeCourseId}'s, the one the
   * course tables store. Text that is not a subject and a number is left as it is, and null is an
   * empty cell.
   */
  public static String courseId(String courseId) {
    return UCSBCurriculumService.normalizeCourseId(text(courseId));
  }

  /**
   * The course interests as {@code courseId:interest} pairs separated by commas, each course id in
   * the form of {@link #courseId} and the pairs in the order of those ids, which is course order.
   */
  static String courseInterests(Map<String, ?> interests) {
    if (interests == null) {
      return "";
    }
    return interests.entrySet().stream()
        .map(e -> Map.entry(courseId(e.getKey()), text(e.getValue())))
        .sorted(Map.Entry.comparingByKey())
        .map(e -> e.getKey() + ":" + e.getValue())
        .collect(Collectors.joining(","));
  }

  /**
   * One course as its fields separated by commas: UCSB or the other school's name, the course
   * number, title, term and grade; the courses separated by semicolons, in the order given.
   */
  static String courses(List<PriorCoursework> courses) {
    if (courses == null) {
      return "";
    }
    return courses.stream()
        .map(
            c ->
                String.join(
                    ",",
                    c.isUcsbCourse() ? "UCSB" : text(c.getOtherSchool()),
                    text(c.getCourseNumber()),
                    text(c.getCourseTitle()),
                    text(c.getTerm()),
                    text(c.getGrade())))
        .collect(Collectors.joining(";"));
  }

  /** {@code name:value} pairs separated by commas, in name order, e.g. {@code C++:5,Java:4}. */
  static String pairs(Map<String, ?> values) {
    if (values == null) {
      return "";
    }
    return new TreeMap<>(values)
        .entrySet().stream()
            .map(e -> e.getKey() + ":" + text(e.getValue()))
            .collect(Collectors.joining(","));
  }
}
