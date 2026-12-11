package edu.ucsb.cs.taapply.web;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.AriaRole;
import edu.ucsb.cs.taapply.WebTestCase;
import edu.ucsb.cs.taapply.entity.Admin;
import edu.ucsb.cs.taapply.entity.Budget;
import edu.ucsb.cs.taapply.entity.CatalogName;
import edu.ucsb.cs.taapply.entity.Instructor;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.AllocationVisibility;
import edu.ucsb.cs.taapply.enums.ApplicationStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.AdminRepository;
import edu.ucsb.cs.taapply.repository.BudgetRepository;
import edu.ucsb.cs.taapply.repository.CatalogNameRepository;
import edu.ucsb.cs.taapply.repository.InstructorRepository;
import edu.ucsb.cs.taapply.testconfig.IntegrationConfig;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.parallel.ResourceLock;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.junit.jupiter.SpringExtension;

/**
 * Verifies that a logged-in user sees the home page, and that it reflects the roles they actually
 * hold.
 *
 * <p>Prerequisites: the frontend must be built ({@code npm run build} inside {@code frontend/}) so
 * that {@code target/classes/public/index.html} exists. Run with:
 *
 * <pre>
 * INTEGRATION=true mvn -ntp -B test-compile failsafe:integration-test failsafe:verify
 * </pre>
 */
@ExtendWith(SpringExtension.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
@ActiveProfiles("integration")
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
@ResourceLock("port-8080")
@Import(IntegrationConfig.class)
public class HomePageWebIT extends WebTestCase {

  @Autowired CatalogNameRepository catalogNameRepository;
  @Autowired InstructorRepository instructors;
  @Autowired AdminRepository admins;
  @Autowired BudgetRepository budgets;

  @Test
  public void logged_in_regular_user_sees_only_the_student_section() throws Exception {
    setupRegularUser();

    // Everyone signed in is a student as far as applying goes (issue #107); only that section,
    // and with no other section to tell it from, no Student heading either (issue #118).
    assertThat(page.getByTestId("HomePageLoggedIn-student")).isVisible();
    assertThat(page.getByTestId("HomePageLoggedIn-student").locator("h2")).hasCount(0);
    assertThat(page.getByTestId("HomePageLoggedIn-greeting")).hasCount(0);
    assertThat(page.locator("h1")).hasCount(0);
    assertThat(page.getByTestId("HomePageLoggedIn-dashboard-none-open"))
        .containsText("Applications are not currently being accepted.");
    assertThat(page.getByTestId("HomePageLoggedIn-admin")).not().isVisible();
    assertThat(page.getByTestId("HomePageLoggedIn-instructor")).not().isVisible();
  }

  @Test
  public void logged_in_admin_sees_the_admin_section_and_the_student_one() throws Exception {
    setupAdminUser();

    assertThat(page.getByTestId("HomePageLoggedIn-admin")).isVisible();
    assertThat(page.getByTestId("HomePageLoggedIn-admin")).containsText("Admin");
    // The recruitments table, empty here: just its headings.
    // Issue #141: the whole recruitments dashboard, create button and all.
    assertThat(page.getByTestId("HomePageLoggedIn-admin-heading")).hasText("Recruitments");
    assertThat(page.getByTestId("HomePageLoggedIn-admin-create-button")).isVisible();
    assertThat(page.getByTestId("HomePageLoggedIn-student")).isVisible();
    assertThat(page.getByTestId("HomePageLoggedIn-student").locator("h2")).hasText("Student");
    assertThat(page.getByTestId("HomePageLoggedIn-instructor")).not().isVisible();
  }

  @Test
  public void logged_in_instructor_sees_the_instructor_section_and_the_student_one()
      throws Exception {
    setupInstructorUser();

    // No catalog name yet, so nothing to list (issue #127).
    assertThat(page.getByTestId("HomePageLoggedIn-instructor-none"))
        .containsText("No recruitment includes a course you are listed as teaching.");
    assertThat(page.getByTestId("HomePageLoggedIn-student")).isVisible();
    assertThat(page.getByTestId("HomePageLoggedIn-admin")).not().isVisible();
  }

  /**
   * Issue #581: once the hiring decisions of a quarter's TA recruitment are released, the top row
   * of that quarter's card on the instructor's home page has a View TA Assignments button, which
   * opens the read-only assignments page, headed with the type and the quarter. A quarter whose
   * hiring decisions are not released has no such button.
   */
  @Test
  public void an_instructor_gets_view_ta_assignments_once_hiring_decisions_are_released()
      throws Exception {
    Recruitment released =
        recruitmentRepository.save(
            Recruitment.builder()
                .quarter("20271")
                .type(RecruitmentType.TA)
                .applicationStatus(ApplicationStatus.CLOSED)
                .reviewStatus("Closed")
                .tentativeOpeningDate(LocalDate.of(2026, 10, 5))
                .primaryConsiderationDate(LocalDate.of(2026, 10, 20))
                .assignmentsPublished(true)
                .assignmentsPublishedAt(LocalDateTime.of(2026, 12, 1, 9, 0))
                .build());
    Recruitment notReleased =
        recruitmentRepository.save(
            Recruitment.builder()
                .quarter("20264")
                .type(RecruitmentType.TA)
                .applicationStatus(ApplicationStatus.CLOSED)
                .reviewStatus("Closed")
                .tentativeOpeningDate(LocalDate.of(2026, 7, 5))
                .primaryConsiderationDate(LocalDate.of(2026, 7, 20))
                .build());
    for (Recruitment recruitment : java.util.List.of(released, notReleased)) {
      recruitmentCourseRepository.save(
          RecruitmentCourse.builder()
              .recruitmentId(recruitment.getId())
              .courseId("CMPSC   156")
              .enrollCode("0749" + recruitment.getId())
              .section("0100")
              .title("ADV APP PROGRAM")
              .instructor("CONRAD P")
              .build());
    }
    catalogNameRepository.save(CatalogName.builder().name("CONRAD P").build());

    setupInstructorUser();
    instructors.save(
        Instructor.builder().email("instructor@ucsb.edu").catalogName("CONRAD P").build());
    reloadPage(page);

    // W27: the button is in the quarter card's own top row, after the quarter.
    String w27 = "HomePageLoggedIn-instructor-recruitments-quarter-20271";
    Locator button = page.getByTestId(w27 + "-view-TA-assignments");
    assertThat(button).hasText("View TA Assignments");
    assertThat(button).hasAttribute("href", "/recruitments/" + released.getId() + "/assignments");
    assertThat(
            page.getByTestId(w27 + "-card")
                .locator(":scope > .card-header")
                .getByRole(AriaRole.LINK))
        .hasText(new String[] {"View TA Assignments"});
    assertThat(page.getByTestId(w27 + "-quarter")).hasText("W27");
    // F26: hiring decisions not released, so its top row is the quarter alone.
    String f26 = "HomePageLoggedIn-instructor-recruitments-quarter-20264";
    assertThat(page.getByTestId(f26 + "-card").locator(":scope > .card-header")).hasText("F26");
    assertThat(page.getByTestId(f26 + "-view-TA-assignments")).hasCount(0);

    button.click();
    assertThat(page.getByTestId("PublishedAssignmentsPage-heading"))
        .hasText("Tentative TA Assignments for W27");
    org.junit.jupiter.api.Assertions.assertTrue(
        page.url().endsWith("/recruitments/" + released.getId() + "/assignments"), page.url());
    // The line that used to say the type under the heading is gone, and the table is served.
    assertThat(page.getByTestId("PublishedAssignmentsPage-type")).hasCount(0);
    assertThat(page.getByTestId("PublishedAssignmentsPage-table")).isVisible();
    assertThat(page.getByTestId("PublishedAssignmentsPage-error")).hasCount(0);
  }

  /**
   * Issue #582: a recruitment the admin has hidden is in nobody's Instructor or Student section,
   * not even those of an admin who teaches in it; that admin sees it in the Admin section alone.
   * Showing it with the eye on its card brings it back to both sections, and hiding it again takes
   * it away again, each time without leaving the page.
   */
  @Test
  public void a_hidden_recruitment_is_only_in_the_admin_section_of_an_admin_who_teaches_in_it()
      throws Exception {
    Recruitment ta =
        recruitmentRepository.save(
            Recruitment.builder()
                .quarter("20261")
                .type(RecruitmentType.TA)
                .applicationStatus(ApplicationStatus.OPEN)
                .reviewStatus("NotStarted")
                .tentativeOpeningDate(LocalDate.of(2026, 1, 5))
                .primaryConsiderationDate(LocalDate.of(2026, 1, 20))
                .actualOpeningDate(LocalDate.of(2026, 1, 6))
                .hidden(true)
                .build());
    recruitmentCourseRepository.save(
        RecruitmentCourse.builder()
            .recruitmentId(ta.getId())
            .courseId("CMPSC   156")
            .enrollCode("07492")
            .section("0100")
            .title("ADV APP PROGRAM")
            .instructor("CONRAD P")
            .build());
    catalogNameRepository.save(CatalogName.builder().name("CONRAD P").build());
    // The admin is an instructor too, and teaches the recruitment's course.
    instructors.save(Instructor.builder().email("admin@ucsb.edu").catalogName("CONRAD P").build());
    setupAdminUser();

    String eye = "HomePageLoggedIn-admin-card-0-hidden-button";
    Locator badge = page.getByTestId("HomePageLoggedIn-admin-card-0-hidden");
    Locator instructorNone = page.getByTestId("HomePageLoggedIn-instructor-none");
    Locator instructorUnavailable = page.getByTestId("HomePageLoggedIn-instructor-unavailable");
    Locator instructorQuarter =
        page.getByTestId("HomePageLoggedIn-instructor-recruitments-quarter-20261-quarter");
    Locator studentNone = page.getByTestId("HomePageLoggedIn-dashboard-none-open");
    Locator studentCard =
        page.getByTestId("HomePageLoggedIn-dashboard-current-card-" + ta.getId() + "-card");

    // Hidden: all three sections are there, and the recruitment is in the Admin one alone.
    assertThat(page.locator("h2")).hasText(new String[] {"Admin", "Instructor", "Student"});
    assertThat(page.getByTestId("HomePageLoggedIn-admin-card-0-type")).hasText("TA");
    assertThat(badge).hasText("Hidden");
    // The Instructor section does not claim that no recruitment includes a course of theirs.
    assertThat(instructorUnavailable)
        .hasText("The recruitments for the courses you teach are not currently available.");
    assertThat(instructorNone).hasCount(0);
    assertThat(instructorQuarter).hasCount(0);
    assertThat(studentNone).containsText("Applications are not currently being accepted.");
    assertThat(studentCard).hasCount(0);
    assertThat(page.getByTestId("HomePageLoggedIn-instructor")).not().containsText("W26");
    assertThat(page.getByTestId("HomePageLoggedIn-student")).not().containsText("W26");

    // Shown: it is in the Instructor and Student sections as well.
    page.getByTestId(eye).click();
    assertThat(page.getByText("Recruitment shown to students and instructors.")).isVisible();
    assertThat(badge).hasCount(0);
    assertThat(instructorQuarter).hasText("W26");
    assertThat(instructorNone).hasCount(0);
    assertThat(instructorUnavailable).hasCount(0);
    assertThat(studentCard).isVisible();
    assertThat(studentNone).hasCount(0);
    org.junit.jupiter.api.Assertions.assertEquals(
        false, recruitmentRepository.findById(ta.getId()).orElseThrow().getHidden());

    // Hidden again: gone from both, still in the Admin section.
    page.getByTestId(eye).click();
    assertThat(page.getByText("Recruitment hidden from students and instructors.")).isVisible();
    assertThat(badge).hasText("Hidden");
    assertThat(instructorUnavailable).isVisible();
    assertThat(instructorNone).hasCount(0);
    assertThat(instructorQuarter).hasCount(0);
    assertThat(studentNone).isVisible();
    assertThat(studentCard).hasCount(0);
    org.junit.jupiter.api.Assertions.assertEquals(
        true, recruitmentRepository.findById(ta.getId()).orElseThrow().getHidden());

    // And it stays that way on a fresh load of the page.
    reloadPage(page);
    assertThat(badge).hasText("Hidden");
    assertThat(instructorUnavailable).isVisible();
    assertThat(instructorNone).hasCount(0);
    assertThat(studentNone).isVisible();
    assertThat(studentCard).hasCount(0);
  }

  /**
   * Issue #582: a quarter whose recruitments are all hidden has no card on the instructor's home
   * page, and the other quarters keep theirs. Showing one of the quarter's recruitments brings the
   * card back with that recruitment alone; with every recruitment hidden there is no card, and the
   * section says they are not currently available, not that no recruitment includes a course of the
   * instructor's.
   */
  @Test
  public void an_instructor_has_no_card_for_a_quarter_whose_recruitments_are_all_hidden()
      throws Exception {
    Recruitment w26Ta = recruitmentRepository.save(taught("20261", RecruitmentType.TA, true));
    Recruitment w26Ula = recruitmentRepository.save(taught("20261", RecruitmentType.ULA, true));
    Recruitment s26Ta = recruitmentRepository.save(taught("20262", RecruitmentType.TA, false));
    for (Recruitment recruitment : java.util.List.of(w26Ta, w26Ula, s26Ta)) {
      recruitmentCourseRepository.save(
          RecruitmentCourse.builder()
              .recruitmentId(recruitment.getId())
              .courseId("CMPSC   156")
              .enrollCode("0749" + recruitment.getId())
              .section("0100")
              .title("ADV APP PROGRAM")
              .instructor("CONRAD P")
              .build());
    }
    catalogNameRepository.save(CatalogName.builder().name("CONRAD P").build());
    setupInstructorUser();
    instructors.save(
        Instructor.builder().email("instructor@ucsb.edu").catalogName("CONRAD P").build());
    reloadPage(page);

    String cards = "HomePageLoggedIn-instructor-recruitments-quarter-";
    Locator section = page.getByTestId("HomePageLoggedIn-instructor");
    Locator w26 = page.getByTestId(cards + "20261-card");
    Locator s26 = page.getByTestId(cards + "20262-card");
    Locator none = page.getByTestId("HomePageLoggedIn-instructor-none");
    Locator unavailable = page.getByTestId("HomePageLoggedIn-instructor-unavailable");

    // W26 is hidden altogether: S26 has the only card, and nothing is said about W26.
    assertThat(page.getByTestId(cards + "20262-quarter")).hasText("S26");
    assertThat(w26).hasCount(0);
    assertThat(section).not().containsText("W26");
    assertThat(none).hasCount(0);
    assertThat(unavailable).hasCount(0);

    // The admin shows the W26 ULA recruitment: W26 has a card again, without the hidden TA one.
    w26Ula.setHidden(false);
    recruitmentRepository.save(w26Ula);
    reloadPage(page);
    assertThat(page.getByTestId(cards + "20261-quarter")).hasText("W26");
    assertThat(s26).isVisible();
    assertThat(w26.locator("a[href^='/recruitments/" + w26Ula.getId() + "/']")).not().hasCount(0);
    assertThat(w26.locator("a[href^='/recruitments/" + w26Ta.getId() + "/']")).hasCount(0);

    // Every one hidden: no card at all, and the section does not say that nothing was matched.
    for (Recruitment recruitment : java.util.List.of(w26Ula, s26Ta)) {
      recruitment.setHidden(true);
      recruitmentRepository.save(recruitment);
    }
    reloadPage(page);
    assertThat(unavailable)
        .hasText("The recruitments for the courses you teach are not currently available.");
    assertThat(none).hasCount(0);
    assertThat(w26).hasCount(0);
    assertThat(s26).hasCount(0);
    assertThat(section).not().containsText("No recruitment includes a course");
  }

  /** A recruitment with open applications and open faculty reviews, hidden or not. */
  private static Recruitment taught(String quarter, RecruitmentType type, boolean hidden) {
    return Recruitment.builder()
        .quarter(quarter)
        .type(type)
        .applicationStatus(ApplicationStatus.OPEN)
        .reviewStatus("Open")
        .tentativeOpeningDate(LocalDate.of(2026, 1, 5))
        .primaryConsiderationDate(LocalDate.of(2026, 1, 20))
        .actualOpeningDate(LocalDate.of(2026, 1, 6))
        .hidden(hidden)
        .build();
  }

  /**
   * Issue #127: once an admin has assigned the catalog name, the instructor's courses show. Since
   * issue #364 the card is the quarter's, and the course holds a TA card with the recruitment's
   * status.
   */
  @Test
  public void an_instructor_with_a_catalog_name_sees_a_card_per_quarter_with_their_courses()
      throws Exception {
    Recruitment recruitment =
        recruitmentRepository.save(
            Recruitment.builder()
                .quarter("20261")
                .type(RecruitmentType.TA)
                .applicationStatus(ApplicationStatus.OPEN)
                .tentativeOpeningDate(LocalDate.of(2026, 1, 5))
                .primaryConsiderationDate(LocalDate.of(2026, 1, 20))
                .actualOpeningDate(LocalDate.of(2026, 1, 6))
                .build());
    RecruitmentCourse mine =
        recruitmentCourseRepository.save(
            RecruitmentCourse.builder()
                .recruitmentId(recruitment.getId())
                .courseId("CMPSC   156")
                .enrollCode("07492")
                .section("0100")
                .title("ADV APP PROGRAM")
                .instructor("CONRAD P")
                .build());
    recruitmentCourseRepository.save(
        RecruitmentCourse.builder()
            .recruitmentId(recruitment.getId())
            .courseId("CMPSC   130A")
            .enrollCode("07600")
            .section("0100")
            .title("DATA STRUCT")
            .instructor("SOMEONE ELSE")
            .build());
    catalogNameRepository.save(CatalogName.builder().name("CONRAD P").build());

    setupInstructorUser();
    // setupInstructorUser inserts the instructor row without a catalog name; assign one now.
    instructors.save(
        Instructor.builder().email("instructor@ucsb.edu").catalogName("CONRAD P").build());
    reloadPage(page);

    // Issue #364: the card is the quarter's, and its header is the quarter alone.
    String card = "HomePageLoggedIn-instructor-recruitments-quarter-20261";
    assertThat(page.getByTestId(card + "-quarter")).hasText("W26");
    // The quarter card's own header (the nested TA card has one too).
    assertThat(page.getByTestId(card + "-card").locator(":scope > .card-header")).hasText("W26");
    String course = card + "-course-" + mine.getId();
    String header = course + "-header";
    assertThat(page.getByTestId(header)).containsText("CMPSC   156");
    assertThat(page.getByTestId(header)).containsText("(0100) ADV APP PROGRAM");
    // Only the instructor's own course, not the colleague's.
    assertThat(page.getByTestId(card + "-courses")).not().containsText("130A");
    assertThat(page.getByTestId(card + "-courses").locator(".accordion-item")).hasCount(1);

    page.getByTestId(header).getByRole(com.microsoft.playwright.options.AriaRole.BUTTON).click();
    // Nothing released (issue #410): all six columns; Enrollment Estimate and TA Allocation read
    // TBD (the TA recruitment has not released) and ULA Allocation N/A (there is no ULA
    // recruitment), then the feedback area, which waits for the TA allocations (issue #425).
    assertThat(page.getByTestId(course + "-enrollment").locator("thead th")).hasCount(6);
    assertThat(page.getByTestId(course + "-section")).hasText("0100");
    assertThat(page.getByTestId(course + "-enrollment-estimate")).hasText("TBD");
    assertThat(page.getByTestId(course + "-ta-allocation")).hasText("TBD");
    assertThat(page.getByTestId(course + "-ula-allocation")).hasText("N/A");
    assertThat(page.getByTestId(course + "-feedback-waiting"))
        .hasText(
            "When initial TA allocations have been released to faculty, you will be given an"
                + " opportunity here to provide feedback");
    assertThat(page.getByTestId(course + "-feedback-form")).hasCount(0);
    // The TA card carries the recruitment's status and, since issue #410, only the faculty review
    // dates: the application dates are not on it. There is no ULA recruitment, so no ULA card.
    assertThat(page.getByTestId(course + "-TA-type")).hasText("TA");
    assertThat(page.getByTestId(course + "-TA-applicationStatus")).containsText("OPEN");
    assertThat(page.getByTestId(course + "-TA-tentativeOpeningDate")).hasCount(0);
    assertThat(page.getByTestId(course + "-TA-card")).not().containsText("2026-01-05");
    assertThat(page.getByTestId(course + "-TA-card")).containsText("Faculty Reviews Opened:");
    assertThat(page.getByTestId(course + "-TA-card")).containsText("Faculty Ranking Deadline:");
    assertThat(page.getByTestId(course + "-ULA-card")).hasCount(0);
    // Reviews have not started, so no ranking action is offered yet; and no Courses button.
    assertThat(page.getByTestId(course + "-TA-not-open"))
        .containsText("Candidate rankings will be available when faculty reviews open.");
    assertThat(
            page.getByTestId(course + "-body")
                .getByRole(
                    com.microsoft.playwright.options.AriaRole.LINK,
                    new com.microsoft.playwright.Locator.GetByRoleOptions().setName("Courses")))
        .hasCount(0);
    assertThat(page.getByTestId("HomePageLoggedIn-instructor-none")).not().isVisible();
  }

  /**
   * Issue #425: the course waits for the allocations; once the admin releases them the feedback
   * form appears, and what the instructor checks and types is saved as they go and is still there
   * after a reload, with when it was last saved.
   */
  @Test
  public void an_instructor_gives_feedback_once_the_allocations_are_released() throws Exception {
    Recruitment recruitment =
        recruitmentRepository.save(
            Recruitment.builder()
                .quarter("20261")
                .type(RecruitmentType.TA)
                .applicationStatus(ApplicationStatus.CLOSED)
                .tentativeOpeningDate(LocalDate.of(2026, 1, 5))
                .primaryConsiderationDate(LocalDate.of(2026, 1, 20))
                .build());
    RecruitmentCourse mine =
        recruitmentCourseRepository.save(
            RecruitmentCourse.builder()
                .recruitmentId(recruitment.getId())
                .courseId("CMPSC   156")
                .enrollCode("07492")
                .section("0100")
                .title("ADV APP PROGRAM")
                .instructor("CONRAD P")
                .allocation(2)
                .build());
    catalogNameRepository.save(CatalogName.builder().name("CONRAD P").build());
    setupInstructorUser();
    instructors.save(
        Instructor.builder().email("instructor@ucsb.edu").catalogName("CONRAD P").build());
    reloadPage(page);

    String course = "HomePageLoggedIn-instructor-recruitments-quarter-20261-course-" + mine.getId();
    String form = course + "-feedback";
    page.getByTestId(course + "-header")
        .getByRole(com.microsoft.playwright.options.AriaRole.BUTTON)
        .click();
    // Before the release: the waiting message, no form.
    assertThat(page.getByTestId(form + "-waiting"))
        .containsText("When initial TA allocations have been released to faculty");
    assertThat(page.getByTestId(form + "-form")).hasCount(0);

    // The admin releases the TA allocations.
    recruitment.setAllocationVisibility(AllocationVisibility.OWN_COURSES);
    recruitmentRepository.save(recruitment);
    reloadPage(page);
    page.getByTestId(course + "-header")
        .getByRole(com.microsoft.playwright.options.AriaRole.BUTTON)
        .click();

    assertThat(page.getByTestId(form + "-form")).isVisible();
    assertThat(page.getByTestId(form + "-waiting")).hasCount(0);
    assertThat(page.getByTestId(form + "-last-saved")).hasText("Last saved: never");
    assertThat(page.getByTestId(form + "-at-least-one")).isVisible();
    // A TA-only quarter: no ULA line.
    assertThat(page.getByTestId(form + "-differentULACount-line")).hasCount(0);

    page.getByTestId(form + "-differentTACount").check();
    // The saves go one after another, so once the comments' save is answered all of them are.
    page.waitForResponse(
        response ->
            response.request().method().equals("PUT")
                && response.url().contains("/api/instructor/feedback")
                && response.request().postData().contains("fourth lab"),
        () -> {
          page.getByTestId(form + "-numTAsPreferred").fill("3");
          page.getByTestId(form + "-comments").fill("One more TA would let us open a fourth lab.");
          page.getByTestId(form + "-comments").blur();
        });
    assertThat(page.getByTestId(form + "-last-saved")).not().hasText("Last saved: never");
    assertThat(page.getByTestId(form + "-at-least-one")).hasCount(0);

    reloadPage(page);
    page.getByTestId(course + "-header")
        .getByRole(com.microsoft.playwright.options.AriaRole.BUTTON)
        .click();
    assertThat(page.getByTestId(form + "-differentTACount")).isChecked();
    assertThat(page.getByTestId(form + "-allocReasonable")).not().isChecked();
    assertThat(page.getByTestId(form + "-numTAsPreferred")).hasValue("3");
    assertThat(page.getByTestId(form + "-comments"))
        .hasValue("One more TA would let us open a fourth lab.");
    assertThat(page.getByTestId(form + "-last-saved")).containsText("Last saved: ");
    assertThat(page.getByTestId(form + "-last-saved")).not().hasText("Last saved: never");
    // The tradeoff notes are there, closed.
    assertThat(page.getByTestId(form + "-notes-summary")).hasText("Notes on TA/ULA tradeoffs");
    assertThat(page.getByTestId(form + "-notes-text")).not().isVisible();
  }

  /**
   * Issue #429: an admin saves a new version of the notes on Instructor Feedback Settings, and an
   * instructor whose quarter is released opens the notes and sees it, with the quarter and its
   * costs filled in. One user is both, so the browser need not sign in twice.
   */
  @Test
  public void an_admin_edits_the_tradeoff_notes_and_an_instructor_sees_them() throws Exception {
    Recruitment recruitment =
        recruitmentRepository.save(
            Recruitment.builder()
                .quarter("20261")
                .type(RecruitmentType.TA)
                .applicationStatus(ApplicationStatus.CLOSED)
                .allocationVisibility(AllocationVisibility.OWN_COURSES)
                .tentativeOpeningDate(LocalDate.of(2026, 1, 5))
                .primaryConsiderationDate(LocalDate.of(2026, 1, 20))
                .build());
    RecruitmentCourse mine =
        recruitmentCourseRepository.save(
            RecruitmentCourse.builder()
                .recruitmentId(recruitment.getId())
                .courseId("CMPSC   156")
                .enrollCode("07492")
                .section("0100")
                .title("ADV APP PROGRAM")
                .instructor("CONRAD P")
                .allocation(2)
                .build());
    Budget budget =
        budgets.findById("20261").orElseGet(() -> Budget.builder().quarter("20261").build());
    budget.setTaCostPerQuarter(new BigDecimal("12000.00"));
    budget.setUlaRateDollarsPerHour(new BigDecimal("20.00"));
    budget.setEstimatedHoursPerULAPerQuarter(new BigDecimal("100.00"));
    budgets.save(budget);
    catalogNameRepository.save(CatalogName.builder().name("CONRAD P").build());
    setupInstructorUser();
    instructors.save(
        Instructor.builder().email("instructor@ucsb.edu").catalogName("CONRAD P").build());
    admins.save(Admin.builder().email("instructor@ucsb.edu").build());

    // The admin's page starts with the version the app was installed with.
    openPage(page, "/admin/instructorFeedbackSettings");
    String card = "InstructorFeedbackSettingsPage-notes";
    assertThat(page.getByRole(AriaRole.HEADING, new Page.GetByRoleOptions().setLevel(1)))
        .hasText("Instructor Feedback Settings");
    assertThat(page.getByTestId(card + "-history-row-0")).containsText("(installed with the app)");
    assertThat(page.getByTestId(card + "-current")).containsText("Current: Version 1");
    assertThat(page.getByTestId(card + "-preview"))
        .containsText("Note that the current estimated cost of a TA is $12,000.00");

    // The editor is CodeMirror, so it is driven by keyboard.
    page.getByTestId(card + "-editor").locator(".CodeMirror").click();
    page.keyboard().press("ControlOrMeta+A");
    page.keyboard().press("Delete");
    page.keyboard().type("A TA costs ${estimatedCostPerTA} (${taToUlaCostRatio}) in ${quarter}.");
    assertThat(page.getByTestId(card + "-preview"))
        .hasText("A TA costs $12,000.00 (1:6.0) in Winter 2026.");
    page.getByTestId(card + "-save-button").click();

    assertThat(page.getByText("Saved version 2 of the notes on TA/ULA tradeoffs")).isVisible();
    assertThat(page.getByTestId(card + "-current")).containsText("Current: Version 2");
    assertThat(page.getByTestId(card + "-history-row-0")).containsText("instructor@ucsb.edu");
    assertThat(page.getByTestId(card + "-history-row-1")).containsText("(installed with the app)");

    // The instructor opens the course and its notes.
    openPage(page, "/");
    String course = "HomePageLoggedIn-instructor-recruitments-quarter-20261-course-" + mine.getId();
    String form = course + "-feedback";
    page.getByTestId(course + "-header").getByRole(AriaRole.BUTTON).click();
    page.getByTestId(form + "-notes-summary").click();
    assertThat(page.getByTestId(form + "-notes-text"))
        .hasText("A TA costs $12,000.00 (1:6.0) in Winter 2026.");
  }

  /**
   * Issue #430: an admin turns off "Ask faculty for feedback" and the instructor's released course
   * shows no feedback section at all; turned on again, the form returns with the answer given
   * before. One user is both admin and instructor, as above.
   */
  @Test
  public void an_admin_turns_feedback_off_and_on_and_the_instructors_course_follows()
      throws Exception {
    Recruitment recruitment =
        recruitmentRepository.save(
            Recruitment.builder()
                .quarter("20261")
                .type(RecruitmentType.TA)
                .applicationStatus(ApplicationStatus.CLOSED)
                .allocationVisibility(AllocationVisibility.OWN_COURSES)
                .tentativeOpeningDate(LocalDate.of(2026, 1, 5))
                .primaryConsiderationDate(LocalDate.of(2026, 1, 20))
                .build());
    RecruitmentCourse mine =
        recruitmentCourseRepository.save(
            RecruitmentCourse.builder()
                .recruitmentId(recruitment.getId())
                .courseId("CMPSC   156")
                .enrollCode("07492")
                .section("0100")
                .title("ADV APP PROGRAM")
                .instructor("CONRAD P")
                .allocation(2)
                .build());
    catalogNameRepository.save(CatalogName.builder().name("CONRAD P").build());
    setupInstructorUser();
    instructors.save(
        Instructor.builder().email("instructor@ucsb.edu").catalogName("CONRAD P").build());
    admins.save(Admin.builder().email("instructor@ucsb.edu").build());

    // As installed, feedback is asked for: the instructor answers.
    reloadPage(page);
    String course = "HomePageLoggedIn-instructor-recruitments-quarter-20261-course-" + mine.getId();
    String form = course + "-feedback";
    page.getByTestId(course + "-header").getByRole(AriaRole.BUTTON).click();
    page.waitForResponse(
        response ->
            response.request().method().equals("PUT")
                && response.url().contains("/api/instructor/feedback"),
        () -> page.getByTestId(form + "-allocReasonable").check());

    // The admin unchecks the box.
    openPage(page, "/admin/instructorFeedbackSettings");
    String ask = "InstructorFeedbackSettingsPage-ask";
    assertThat(page.getByTestId(ask + "-checkbox")).isChecked();
    assertThat(page.getByTestId(ask + "-last-change"))
        .containsText("On since the app was installed (version 1,");
    // A click rather than uncheck(): the box shows the saved value, so it changes only once the
    // save has been answered and the history reloaded.
    page.getByTestId(ask + "-checkbox").click();
    assertThat(
            page.getByText(
                "Saved version 2: faculty are no longer asked for feedback on their TA/ULA"
                    + " allocations"))
        .isVisible();
    assertThat(page.getByTestId(ask + "-checkbox")).not().isChecked();
    assertThat(page.getByTestId(ask + "-last-change"))
        .containsText("Off since instructor@ucsb.edu saved version 2,");
    assertThat(page.getByTestId("InstructorFeedbackSettingsPage-notes-history-row-0"))
        .containsText("Asking for feedback: Off");

    // The instructor's course has no feedback section; the rest is as before.
    openPage(page, "/");
    page.getByTestId(course + "-header").getByRole(AriaRole.BUTTON).click();
    assertThat(page.getByTestId(course + "-TA-card")).isVisible();
    assertThat(page.getByTestId(course + "-enrollment")).isVisible();
    assertThat(page.getByTestId(form)).hasCount(0);
    assertThat(page.getByTestId(form + "-form")).hasCount(0);
    assertThat(page.getByTestId(form + "-notes-summary")).hasCount(0);
    assertThat(page.getByTestId(course + "-body")).not().containsText("Notes on TA/ULA tradeoffs");

    // The admin checks it again, and the form is back with the earlier answer.
    openPage(page, "/admin/instructorFeedbackSettings");
    page.getByTestId(ask + "-checkbox").click();
    assertThat(
            page.getByText(
                "Saved version 3: faculty are now asked for feedback on their TA/ULA allocations"))
        .isVisible();
    openPage(page, "/");
    page.getByTestId(course + "-header").getByRole(AriaRole.BUTTON).click();
    assertThat(page.getByTestId(form + "-form")).isVisible();
    assertThat(page.getByTestId(form + "-allocReasonable")).isChecked();
    assertThat(page.getByTestId(form + "-notes-summary")).hasText("Notes on TA/ULA tradeoffs");
  }
}
