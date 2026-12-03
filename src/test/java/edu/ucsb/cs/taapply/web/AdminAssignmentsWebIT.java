package edu.ucsb.cs.taapply.web;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.microsoft.playwright.Locator;
import com.microsoft.playwright.options.SelectOption;
import edu.ucsb.cs.taapply.WebTestCase;
import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.ApplicationStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.ApplicationRepository;
import edu.ucsb.cs.taapply.testconfig.IntegrationConfig;
import java.time.LocalDate;
import java.util.List;
import java.util.regex.Pattern;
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
 * End-to-end coverage of the multi-tab warning and the version check on the admin Assignments page
 * (issue #280). The integration profile shortens the heartbeat to two seconds and the window to
 * six, so the warning can be watched appearing and going.
 */
@ExtendWith(SpringExtension.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
@ActiveProfiles("integration")
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
@ResourceLock("port-8080")
@Import(IntegrationConfig.class)
public class AdminAssignmentsWebIT extends WebTestCase {

  @Autowired ApplicationRepository applicationRepository;

  @Autowired edu.ucsb.cs.taapply.repository.CandidateRankingRepository candidateRankingRepository;

  @Autowired edu.ucsb.cs.taapply.repository.FrozenColumnRepository frozenColumnRepository;

  private static final String BANNER = "AdminAssignmentsPage-multiple-tabs";
  private static final String SELECT = "AdminAssignmentsPage-table-cell-row-0-tentative-select";
  private static final String THERMOMETER = "AdminAssignmentsPage-progress";

  private void goTo(String path) {
    openPage(page, path);
  }

  private Recruitment seedRecruitment(String quarter, RecruitmentType type) {
    Recruitment recruitment =
        recruitmentRepository.save(
            Recruitment.builder()
                .quarter(quarter)
                .type(type)
                .applicationStatus(ApplicationStatus.CLOSED)
                .tentativeOpeningDate(LocalDate.of(2026, 9, 1))
                .primaryConsiderationDate(LocalDate.of(2026, 10, 1))
                .build());
    recruitmentCourseRepository.save(
        RecruitmentCourse.builder()
            .recruitmentId(recruitment.getId())
            .courseId("CMPSC   156")
            .section("0100")
            .enrollCode("07492")
            .title("ADV APP PROGRAM")
            .removed(false)
            .build());
    return recruitment;
  }

  private Application seedApplicant(Recruitment recruitment) {
    return applicationRepository.save(
        Application.builder()
            .recruitmentId(recruitment.getId())
            .email("grad@ucsb.edu")
            .firstName("Ada")
            .lastName("Lovelace")
            .build());
  }

  /**
   * Issue #453: once faculty ranking has opened, the recruitment's card on the home page shows two
   * thermometers: the allocated courses with at least as many rankings as their allocation, and
   * those with at least twice as many.
   */
  @Test
  public void the_recruitment_card_shows_how_many_courses_have_the_minimum_and_requested_rankings()
      throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    RecruitmentCourse course =
        recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()).get(0);
    course.setAllocation(1);
    recruitmentCourseRepository.save(course);
    Application first = seedApplicant(recruitment);
    Application second =
        applicationRepository.save(
            Application.builder()
                .recruitmentId(recruitment.getId())
                .email("grad2@ucsb.edu")
                .firstName("Grace")
                .lastName("Hopper")
                .build());

    setupAdminUser();
    goTo("/");
    assertThat(page.getByTestId("HomePageLoggedIn-admin-card-0-courses-button")).isVisible();
    // Not before faculty ranking has been opened.
    assertEquals(0, page.getByTestId("HomePageLoggedIn-admin-card-0-ranking-progress").count());

    recruitment.setReviewStatus("Open");
    recruitment.setFacultyReviewOpeningDate(LocalDate.of(2026, 10, 15));
    recruitmentRepository.save(recruitment);
    reloadPage(page);
    Locator minimum = page.getByTestId("HomePageLoggedIn-admin-card-0-minimum-rankings-text");
    Locator requested = page.getByTestId("HomePageLoggedIn-admin-card-0-requested-rankings-text");
    assertThat(minimum)
        .hasText("Courses with the minimum rankings (>= hiring target): 0 of 1 (0%)");
    assertThat(requested)
        .hasText("Courses with requested rankings (>= 2 * hiring target): 0 of 1 (0%)");

    // One ranking: the minimum for an allocation of 1, but not the two requested.
    rank(course, first, 1);
    reloadPage(page);
    assertThat(minimum)
        .hasText("Courses with the minimum rankings (>= hiring target): 1 of 1 (100%)");
    assertThat(requested)
        .hasText("Courses with requested rankings (>= 2 * hiring target): 0 of 1 (0%)");

    rank(course, second, 2);
    reloadPage(page);
    assertThat(requested)
        .hasText("Courses with requested rankings (>= 2 * hiring target): 1 of 1 (100%)");
  }

  private void rank(RecruitmentCourse course, Application applicant, int rank) {
    candidateRankingRepository.save(
        edu.ucsb.cs.taapply.entity.CandidateRanking.builder()
            .recruitmentCourseId(course.getId())
            .applicationId(applicant.getId())
            .rank(rank)
            .build());
  }

  /**
   * Issue #439: an admin who teaches nothing enters a ranking for a course whose instructor is
   * still TBD, after faculty reviews have closed. The page says they are doing so as an admin, and
   * the rank is saved as the course's faculty ranking.
   */
  @Test
  public void an_admin_can_enter_a_ranking_for_a_course_with_no_instructor() throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    recruitment.setReviewStatus("Closed");
    recruitmentRepository.save(recruitment);
    RecruitmentCourse course =
        recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()).get(0);
    course.setInstructor("TBD");
    recruitmentCourseRepository.save(course);
    Application applicant = seedApplicant(recruitment);
    applicant.setFirstChoiceCourse("CMPSC   156");
    applicant = applicationRepository.save(applicant);

    setupAdminUser();
    goTo("/recruitments/" + recruitment.getId() + "/courses/" + course.getId() + "/ranking");

    assertThat(page.getByTestId("CandidateRankingPage-ranking-as-admin"))
        .containsText("because you are an admin");
    assertThat(page.getByTestId("CandidateRankingPage-ranking-as-admin"))
        .containsText("Faculty reviews are closed");
    assertThat(page.getByText("Rankings are read-only.")).hasCount(0);

    Locator rank = page.getByLabel("Ranking for Ada Lovelace");
    rank.fill("1");
    assertThat(page.getByRole(com.microsoft.playwright.options.AriaRole.STATUS).getByText("Saved"))
        .isVisible();

    var saved =
        candidateRankingRepository.findByRecruitmentCourseIdAndApplicationId(
            course.getId(), applicant.getId());
    assertTrue(saved.isPresent());
    assertEquals(1, saved.get().getRank());

    // It is the course's ranking: there on a fresh read of the page.
    reloadPage(page);
    assertThat(page.getByLabel("Ranking for Ada Lovelace")).hasValue("1");
  }

  /**
   * Issue #441: on the ranking page, each Course Preference cell is coloured by the applicant's
   * interest and a tied Ranking cell is yellow. The colour classes sit on the td of a Bootstrap
   * table, whose own cell rule once outranked them and left every cell white; the colours are
   * measured in the browser, with no inline style.
   */
  @Test
  public void ranking_page_cells_are_coloured_by_interest_and_ties() throws Exception {
    // As in the #439 test above, an admin ranks a TBD course after reviews have closed.
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    recruitment.setReviewStatus("Closed");
    recruitmentRepository.save(recruitment);
    RecruitmentCourse course =
        recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()).get(0);
    course.setInstructor("TBD");
    recruitmentCourseRepository.save(course);
    Application first = seedApplicant(recruitment);
    first.setFirstChoiceCourse("CMPSC   156");
    first = applicationRepository.save(first);
    Application considering =
        applicationRepository.save(
            Application.builder()
                .recruitmentId(recruitment.getId())
                .email("grace@ucsb.edu")
                .firstName("Grace")
                .lastName("Hopper")
                .courseInterests(
                    new java.util.HashMap<>(
                        java.util.Map.of(
                            "CMPSC   156",
                            edu.ucsb.cs.taapply.enums.CourseInterest.WOULD_CONSIDER)))
                .build());

    setupAdminUser();
    goTo("/recruitments/" + recruitment.getId() + "/courses/" + course.getId() + "/ranking");

    Locator firstPreference = page.getByTestId("CandidateTable-preference-" + first.getId());
    assertThat(firstPreference).hasClass(Pattern.compile("candidate-course-rank-enthusiastic"));
    assertNull(firstPreference.getAttribute("style"));
    assertEquals(
        "rgb(209, 231, 221)", firstPreference.evaluate("e => getComputedStyle(e).backgroundColor"));
    Locator consideringPreference =
        page.getByTestId("CandidateTable-preference-" + considering.getId());
    assertThat(consideringPreference)
        .hasClass(Pattern.compile("candidate-course-rank-would-consider"));
    assertEquals(
        "rgb(255, 243, 205)",
        consideringPreference.evaluate("e => getComputedStyle(e).backgroundColor"));

    // Both ranked 1: their Ranking cells turn yellow.
    page.getByLabel("Ranking for Ada Lovelace").fill("1");
    page.getByLabel("Ranking for Grace Hopper").fill("1");
    Locator tiedCell = page.getByLabel("Ranking for Ada Lovelace").locator("xpath=ancestor::td");
    assertThat(tiedCell).hasClass(Pattern.compile("candidate-rank-tied"));
    assertEquals("rgb(255, 255, 0)", tiedCell.evaluate("e => getComputedStyle(e).backgroundColor"));
  }

  /**
   * Issue #447 review: the ranking page's Comments column is hidden until ticked, then 25% of the
   * window wide (at least 200px), and dragging its heading's edge widens and narrows it, never
   * below 200px nor past 80% of the window. Widths are measured in the browser, which is what
   * applies the column's class.
   */
  @Test
  public void the_ranking_pages_comments_column_is_opt_in_and_resizable() throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    recruitment.setReviewStatus("Closed");
    recruitmentRepository.save(recruitment);
    RecruitmentCourse course =
        recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()).get(0);
    course.setInstructor("TBD");
    recruitmentCourseRepository.save(course);
    Application applicant = seedApplicant(recruitment);
    applicant.setFirstChoiceCourse("CMPSC   156");
    applicant.setComments("I have tutored this course for two quarters.");
    applicationRepository.save(applicant);

    setupAdminUser();
    page.setViewportSize(1200, 800);
    goTo("/recruitments/" + recruitment.getId() + "/courses/" + course.getId() + "/ranking");
    assertThat(page.getByLabel("Ranking for Ada Lovelace")).isVisible();
    assertThat(page.getByText("I have tutored this course for two quarters.")).hasCount(0);

    page.getByTestId("CandidateTable-columns-toggle").click();
    page.getByRole(
            com.microsoft.playwright.options.AriaRole.CHECKBOX,
            new com.microsoft.playwright.Page.GetByRoleOptions().setName("Comments"))
        .check();
    page.keyboard().press("Escape");
    Locator cell = page.getByText("I have tutored this course for two quarters.");
    assertThat(cell).isVisible();
    // 25% of the 1200px window.
    assertEquals(300.0, cell.boundingBox().width, 1.0);

    Locator handle = page.getByTestId("CandidateTable-resize-comments");
    var box = handle.boundingBox();
    double x = box.x + box.width / 2;
    double y = box.y + box.height / 2;
    page.mouse().move(x, y);
    page.mouse().down();
    page.mouse().move(x + 150, y, new com.microsoft.playwright.Mouse.MoveOptions().setSteps(5));
    page.mouse().up();
    assertEquals(450.0, cell.boundingBox().width, 1.0);

    // Never narrower than 200px...
    box = handle.boundingBox();
    x = box.x + box.width / 2;
    page.mouse().move(x, y);
    page.mouse().down();
    page.mouse().move(x - 1000, y, new com.microsoft.playwright.Mouse.MoveOptions().setSteps(5));
    page.mouse().up();
    assertEquals(200.0, cell.boundingBox().width, 1.0);

    // ...nor wider than 80% of the window.
    box = handle.boundingBox();
    x = box.x + box.width / 2;
    page.mouse().move(x, y);
    page.mouse().down();
    page.mouse().move(x + 3000, y, new com.microsoft.playwright.Mouse.MoveOptions().setSteps(5));
    page.mouse().up();
    assertEquals(960.0, cell.boundingBox().width, 1.0);
  }

  /** A second window of the same admin, on the same page. */
  private com.microsoft.playwright.BrowserContext openSecondWindow(
      com.microsoft.playwright.Page[] holder) {
    com.microsoft.playwright.BrowserContext other =
        newContext(
            new com.microsoft.playwright.Browser.NewContextOptions()
                .setStorageState(page.context().storageState()));
    holder[0] = newPage(other);
    holder[0].navigate(page.url());
    awaitSettled(holder[0]);
    return other;
  }

  @Test
  public void a_second_window_on_the_same_recruitments_assignments_warns_and_asks_the_newer()
      throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    setupAdminUser();
    goTo("/admin/recruitments/" + recruitment.getId() + "/assignments");
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).isVisible();

    // Alone, there is nothing to warn about.
    assertThat(page.getByTestId(BANNER)).not().isVisible();

    com.microsoft.playwright.Page[] holder = new com.microsoft.playwright.Page[1];
    com.microsoft.playwright.BrowserContext other = openSecondWindow(holder);
    com.microsoft.playwright.Page otherPage = holder[0];

    var wait =
        new com.microsoft.playwright.assertions.LocatorAssertions.IsVisibleOptions()
            .setTimeout(20000);
    assertThat(otherPage.getByTestId(BANNER)).isVisible(wait);
    assertThat(page.getByTestId(BANNER)).isVisible(wait);
    assertThat(page.getByTestId(BANNER))
        .containsText(
            "You are also editing this assignments page in another tab or window."
                + " We recommend that only one admin edits this page at a time.");
    // The newer window says who is "already" there, with the same closing sentence.
    assertThat(otherPage.getByTestId(BANNER))
        .containsText(
            "You already have this assignments page open for editing in another tab or window."
                + " We recommend that only one admin edits this page at a time.");
    // Only the newer window is asked what to do; the older one has the banner alone.
    assertThat(otherPage.getByTestId(BANNER + "-modal-leave")).isVisible();
    assertThat(page.getByTestId(BANNER + "-modal-leave")).not().isVisible();

    // Closing the newer window lets the warning go from the older one.
    other.close();
    var gone =
        new com.microsoft.playwright.assertions.LocatorAssertions.IsHiddenOptions()
            .setTimeout(30000);
    assertThat(page.getByTestId(BANNER)).isHidden(gone);
  }

  @Test
  public void another_recruitments_assignments_never_warn() throws Exception {
    Recruitment first = seedRecruitment("20264", RecruitmentType.TA);
    Recruitment second = seedRecruitment("20264", RecruitmentType.ULA);
    setupAdminUser();
    goTo("/admin/recruitments/" + first.getId() + "/assignments");
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).isVisible();

    com.microsoft.playwright.BrowserContext other =
        newContext(
            new com.microsoft.playwright.Browser.NewContextOptions()
                .setStorageState(page.context().storageState()));
    com.microsoft.playwright.Page otherPage = newPage(other);
    otherPage.navigate(
        page.url()
            .replaceAll(
                "(http://localhost:\\d+).*",
                "$1/admin/recruitments/" + second.getId() + "/assignments"));
    awaitSettled(otherPage);
    assertThat(otherPage.getByTestId("AdminAssignmentsPage-count")).isVisible();

    // Wait out several heartbeats of both windows, then check neither was warned.
    page.waitForTimeout(6000);
    assertThat(page.getByTestId(BANNER)).not().isVisible();
    assertThat(otherPage.getByTestId(BANNER)).not().isVisible();
    other.close();
  }

  @Test
  public void a_move_from_a_page_that_has_gone_stale_is_refused_and_the_page_refreshed()
      throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    Application applicant = seedApplicant(recruitment);
    setupAdminUser();
    goTo("/admin/recruitments/" + recruitment.getId() + "/assignments");
    assertThat(page.getByTestId(SELECT)).isVisible();

    // Issue #315: the progress thermometer under the heading, against the default hiring target of
    // 1, before anything is assigned.
    assertThat(page.getByTestId(THERMOMETER + "-text")).hasText("Assignments made: 0 of 1 (0%)");
    assertThat(page.getByTestId(THERMOMETER + "-bar")).hasAttribute("role", "progressbar");
    assertThat(page.getByTestId(THERMOMETER + "-bar")).hasAttribute("aria-valuenow", "0");

    // Something else changes the assignments (a publish, a cancellation, another tab).
    recruitmentRepository.bumpAssignmentsVersion(recruitment.getId());

    page.getByTestId(SELECT).selectOption(new SelectOption().setIndex(1));
    assertThat(
            page.getByText(
                "Assignments changed while you were working. The page has been refreshed;"
                    + " please check the placement and try again."))
        .isVisible();
    // Nothing was assigned, and the click was not replayed.
    assertNull(
        applicationRepository.findById(applicant.getId()).orElseThrow().getTentativeAssignmentId());

    // The page now carries the current version, so the same move goes through.
    page.getByTestId(SELECT).selectOption(new SelectOption().setIndex(1));
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).containsText("1 assigned so far");
    // The thermometer follows: the one assignment meets the target of 1, so the bar is full.
    assertThat(page.getByTestId(THERMOMETER + "-text")).hasText("Assignments made: 1 of 1 (100%)");
    assertThat(page.getByTestId(THERMOMETER + "-bar")).hasAttribute("aria-valuenow", "100");
    assertThat(page.getByTestId(THERMOMETER + "-fill")).hasClass(Pattern.compile("bg-success"));
    assertNotNull(
        applicationRepository.findById(applicant.getId()).orElseThrow().getTentativeAssignmentId());
    assertEquals(
        3,
        recruitmentRepository.findById(recruitment.getId()).orElseThrow().getAssignmentsVersion());
  }

  @Test
  public void a_column_hidden_with_its_hide_link_stays_hidden_after_a_reload() throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    seedApplicant(recruitment);
    setupAdminUser();
    goTo("/admin/recruitments/" + recruitment.getId() + "/assignments");
    assertThat(page.getByTestId("AdminAssignmentsPage-table-header-major")).isVisible();

    // Issue #355: the issue's wording, and the lecture named by its bare course number (no CMPSC,
    // no section when the recruitment has only one section of it) in the heading and the dropdown.
    assertThat(page.getByTestId("AdminAssignmentsPage-intro-purpose"))
        .hasText("On this page, the admin can assign TAs/ULA applicants to specific courses.");
    assertThat(page.getByTestId("AdminAssignmentsPage-table-header-group-0")).containsText("156");
    assertThat(page.getByTestId("AdminAssignmentsPage-table-header-group-0"))
        .not()
        .containsText("CMPSC");
    assertThat(page.getByTestId(SELECT).locator("option").nth(1)).hasText("156");

    // Issue #574: the 18 other columns of a TA application start hidden, written to the backend on
    // the first visit, so the count starts at 18, and a detail column has no heading yet.
    assertThat(page.getByTestId("AdminAssignmentsPage-columns-toggle")).containsText("18 hidden");
    assertThat(page.getByTestId("AdminAssignmentsPage-table-header-residencyStatus"))
        .not()
        .isVisible();

    // The small "hide" link over the Major heading, found by its accessible name.
    page.getByRole(
            com.microsoft.playwright.options.AriaRole.BUTTON,
            new com.microsoft.playwright.Page.GetByRoleOptions().setName("Hide Major column"))
        .click();
    assertThat(page.getByTestId("AdminAssignmentsPage-table-header-major")).not().isVisible();
    assertThat(page.getByTestId("AdminAssignmentsPage-columns-toggle")).containsText("19 hidden");

    // The choice is on the backend, so it survives a reload.
    reloadPage(page);
    assertThat(page.getByTestId("AdminAssignmentsPage-table-header-email")).isVisible();
    assertThat(page.getByTestId("AdminAssignmentsPage-table-header-major")).not().isVisible();
  }

  private static final String TABLE = "AdminAssignmentsPage-table";

  private Locator heading(String columnId) {
    return page.getByTestId(TABLE + "-header-" + columnId);
  }

  private Locator freezeLink(String columnId) {
    return page.getByTestId(TABLE + "-header-" + columnId + "-freeze");
  }

  private static String position(Locator cell) {
    return (String) cell.evaluate("e => getComputedStyle(e).position");
  }

  /** Scrolls the page sideways at once; Bootstrap's smooth scrolling would still be on its way. */
  private void scrollPageTo(int left) {
    page.evaluate("left => window.scrollTo({ left, behavior: 'instant' })", left);
    assertEquals(left, ((Number) page.evaluate("window.scrollX")).intValue());
  }

  /** The test id of the table cell that is on top at the middle of the given one. */
  private static String onTopAt(Locator cell) {
    return (String)
        cell.evaluate(
            "e => { const r = e.getBoundingClientRect();"
                + " return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)"
                + ".closest('td, th').dataset.testid; }");
  }

  private java.util.Optional<String> storedBoundary(Recruitment recruitment) {
    return frozenColumnRepository
        .findByTableKeyAndRecruitmentId("recruitmentAssignments", recruitment.getId())
        .map(edu.ucsb.cs.taapply.entity.FrozenColumn::getColumnId);
  }

  /**
   * Issue #525: a heading's "freeze" link freezes the columns from the left through it. Measured in
   * the browser, since only a browser lays a table out: the frozen columns stay at the left edge of
   * the window, on top, while the page scrolls sideways and the other columns pass under them; the
   * Tentative Assignment dropdown still assigns from a frozen cell; a hidden column inside the
   * frozen part takes no room; the boundary is on the backend, so it is there after a reload; a
   * window too narrow for the frozen part freezes only what fits and refuses more, without
   * rewriting the boundary; and "unfreeze" releases every column.
   */
  @Test
  public void columns_frozen_with_a_freeze_link_stay_put_while_the_page_scrolls_sideways()
      throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    // Fourteen more lectures, so the table is far wider than the window and the page scrolls.
    for (int i = 0; i < 14; i++) {
      recruitmentCourseRepository.save(
          RecruitmentCourse.builder()
              .recruitmentId(recruitment.getId())
              .courseId("CMPSC   " + (160 + i))
              .section("0100")
              .enrollCode(String.valueOf(8000 + i))
              .title("LECTURE " + i)
              .removed(false)
              .build());
    }
    seedApplicant(recruitment);
    setupAdminUser();
    page.setViewportSize(1600, 900);
    goTo("/admin/recruitments/" + recruitment.getId() + "/assignments");
    assertThat(heading("lastName")).isVisible();

    // Nothing is frozen for a recruitment that never had a boundary: an ordinary table, with a
    // freeze link on each identity column and on Tentative Assignment, and on no lecture.
    Locator table = page.getByTestId(TABLE);
    assertThat(table).not().hasClass(Pattern.compile("table-frozen-columns"));
    assertEquals("relative", position(heading("firstName")));
    assertEquals(java.util.Optional.empty(), storedBoundary(recruitment));
    for (String id :
        List.of(
            "firstName",
            "lastName",
            "email",
            "major",
            "classLevel",
            "yearInProgram",
            "graduationDate",
            "tentativeAssignment")) {
      assertThat(freezeLink(id)).hasText("freeze");
    }
    Locator lectureFreezeLinks =
        page.locator("[data-testid^='" + TABLE + "-header-course-'][data-testid$='-freeze']");
    assertThat(lectureFreezeLinks).hasCount(0);
    // The hide link is still beside it, in the other corner of the heading.
    Locator hide = page.getByTestId(TABLE + "-header-lastName-hide");
    assertThat(hide).isVisible();
    assertTrue(
        freezeLink("lastName").boundingBox().x + freezeLink("lastName").boundingBox().width
            < hide.boundingBox().x,
        "the freeze link is to the left of the hide link, and does not touch it");

    // Freeze through Last Name, by the link's accessible name.
    page.getByRole(
            com.microsoft.playwright.options.AriaRole.BUTTON,
            new com.microsoft.playwright.Page.GetByRoleOptions()
                .setName("Freeze columns through Last Name"))
        .click();
    assertThat(freezeLink("lastName")).hasText("unfreeze");
    assertThat(freezeLink("firstName")).hasCount(0);
    assertThat(freezeLink("email")).hasText("freeze");
    assertThat(lectureFreezeLinks).hasCount(0);
    assertEquals(java.util.Optional.of("lastName"), storedBoundary(recruitment));
    // What makes the cells stick in Chrome and Safari: the table's own overflow no longer hides,
    // and its borders belong to the cells.
    assertThat(table).hasClass(Pattern.compile("table-frozen-columns"));
    assertEquals("visible", table.evaluate("e => getComputedStyle(e).overflowX"));
    assertEquals("separate", table.evaluate("e => getComputedStyle(e).borderCollapse"));
    assertEquals("sticky", position(heading("firstName")));
    assertEquals("sticky", position(heading("lastName")));
    assertEquals("relative", position(heading("email")));

    // Scroll the page sideways: the two names stay at the left edge of the window, on top, and
    // Email has gone under them.
    Locator firstNameCell = page.getByTestId(TABLE + "-cell-row-0-col-firstName");
    Locator lastNameCell = page.getByTestId(TABLE + "-cell-row-0-col-lastName");
    double emailBefore = heading("email").boundingBox().x;
    scrollPageTo(600);
    assertEquals(0.0, heading("firstName").boundingBox().x, 1.0);
    assertEquals(150.0, heading("lastName").boundingBox().x, 1.0);
    assertEquals(0.0, firstNameCell.boundingBox().x, 1.0);
    assertEquals(150.0, lastNameCell.boundingBox().x, 1.0);
    assertEquals(150.0, lastNameCell.boundingBox().width, 1.0);
    assertEquals(emailBefore - 600, heading("email").boundingBox().x, 1.0);
    assertTrue(heading("email").boundingBox().x < 150, "Email has scrolled under the names");
    assertEquals(TABLE + "-header-lastName", onTopAt(heading("lastName")));
    assertEquals(TABLE + "-cell-row-0-col-lastName", onTopAt(lastNameCell));
    assertThat(firstNameCell).hasText("Ada");
    assertThat(lastNameCell).hasText("Lovelace");
    scrollPageTo(0);

    // Move the boundary to Tentative Assignment: its dropdown is frozen too, after the seven
    // identity columns of 150px each, and still assigns while the page is scrolled.
    page.getByRole(
            com.microsoft.playwright.options.AriaRole.BUTTON,
            new com.microsoft.playwright.Page.GetByRoleOptions()
                .setName("Freeze columns through Tentative Assignment"))
        .click();
    assertThat(freezeLink("tentativeAssignment")).hasText("unfreeze");
    assertThat(freezeLink("lastName")).hasCount(0);
    assertEquals(java.util.Optional.of("tentativeAssignment"), storedBoundary(recruitment));
    Locator tentativeCell = page.getByTestId(TABLE + "-cell-row-0-col-tentativeAssignment");
    assertEquals("sticky", position(tentativeCell));
    scrollPageTo(600);
    assertEquals(1050.0, heading("tentativeAssignment").boundingBox().x, 1.0);
    assertEquals(1050.0, tentativeCell.boundingBox().x, 1.0);
    assertEquals(TABLE + "-cell-row-0-col-tentativeAssignment", onTopAt(tentativeCell));
    page.getByTestId(SELECT).selectOption(new SelectOption().setIndex(1));
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).containsText("1 assigned so far");
    // The first lecture column is no part of the frozen range.
    Locator firstLecture =
        page.locator("[data-testid^='" + TABLE + "-header-course-']:not([data-testid*='-sort'])")
            .first();
    assertEquals("relative", position(firstLecture));

    // The boundary is on the backend: it is there after a reload.
    reloadPage(page);
    assertThat(freezeLink("tentativeAssignment")).hasText("unfreeze");
    assertEquals("sticky", position(heading("firstName")));
    assertEquals("sticky", position(heading("tentativeAssignment")));
    assertEquals("1050px", heading("tentativeAssignment").evaluate("e => e.style.left"));

    // Hiding a column inside the frozen part: the columns after it close up by its 150px.
    page.getByRole(
            com.microsoft.playwright.options.AriaRole.BUTTON,
            new com.microsoft.playwright.Page.GetByRoleOptions().setName("Hide Major column"))
        .click();
    assertThat(heading("major")).hasCount(0);
    assertEquals("900px", heading("tentativeAssignment").evaluate("e => e.style.left"));
    assertEquals("sticky", position(heading("tentativeAssignment")));
    assertEquals(java.util.Optional.of("tentativeAssignment"), storedBoundary(recruitment));

    // A window too narrow for the frozen part to leave 200px to scroll in: only what fits is
    // frozen (through Year in Program, 750px of 1000), the next columns refuse with a tooltip,
    // and the stored boundary is left alone.
    page.setViewportSize(1000, 900);
    assertThat(freezeLink("yearInProgram")).hasText("unfreeze");
    assertEquals("sticky", position(heading("yearInProgram")));
    assertEquals("relative", position(heading("graduationDate")));
    assertEquals("relative", position(heading("tentativeAssignment")));
    assertThat(freezeLink("tentativeAssignment")).hasText("freeze");
    assertThat(freezeLink("tentativeAssignment")).hasAttribute("aria-disabled", "true");
    assertThat(freezeLink("tentativeAssignment"))
        .hasAttribute("title", Pattern.compile("would leave less than 200px"));
    assertThat(freezeLink("graduationDate")).hasAttribute("aria-disabled", "true");
    // A click on the refused link (forced: Playwright will not click what says it is disabled)
    // changes nothing.
    freezeLink("graduationDate").click(new Locator.ClickOptions().setForce(true));
    assertThat(freezeLink("yearInProgram")).hasText("unfreeze");
    assertEquals(java.util.Optional.of("tentativeAssignment"), storedBoundary(recruitment));
    // The same when the page is opened in a window this narrow, with no resize to prompt it.
    reloadPage(page);
    assertThat(freezeLink("yearInProgram")).hasText("unfreeze");
    assertEquals("sticky", position(heading("yearInProgram")));
    assertEquals("relative", position(heading("tentativeAssignment")));
    assertThat(freezeLink("tentativeAssignment")).hasAttribute("aria-disabled", "true");
    // Wide again, the stored boundary is in force again.
    page.setViewportSize(1600, 900);
    assertThat(freezeLink("tentativeAssignment")).hasText("unfreeze");
    assertEquals("sticky", position(heading("tentativeAssignment")));

    // Unfreeze releases every column, here and on the backend.
    page.getByRole(
            com.microsoft.playwright.options.AriaRole.BUTTON,
            new com.microsoft.playwright.Page.GetByRoleOptions().setName("Unfreeze columns"))
        .click();
    assertThat(freezeLink("firstName")).hasText("freeze");
    assertThat(freezeLink("tentativeAssignment")).hasText("freeze");
    assertThat(table).not().hasClass(Pattern.compile("table-frozen-columns"));
    assertEquals("relative", position(heading("firstName")));
    assertEquals("relative", position(heading("tentativeAssignment")));
    assertEquals(java.util.Optional.empty(), storedBoundary(recruitment));
    reloadPage(page);
    assertThat(freezeLink("lastName")).hasText("freeze");
    assertEquals("relative", position(heading("lastName")));
  }

  /**
   * Issue #415: every lecture column is 100px wide, the third count line reads "To Assign", a
   * cell's colour is a class rather than an inline style, and once a lecture is chosen for a row,
   * that row's cell for it has a thick black outline. The widths and the border are measured in the
   * browser, which also shows that index.css defines the classes. With two sections of CMPSC 156
   * the headings carry the longest kind of name, "156 (0100)" (12 characters), which must fit.
   */
  @Test
  public void lecture_columns_are_100px_wide_and_the_chosen_lecture_cell_is_outlined()
      throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    recruitmentCourseRepository.save(
        RecruitmentCourse.builder()
            .recruitmentId(recruitment.getId())
            .courseId("CMPSC   156")
            .section("0200")
            .enrollCode("07493")
            .title("ADV APP PROGRAM")
            .removed(false)
            .build());
    seedApplicant(recruitment);
    setupAdminUser();
    goTo("/admin/recruitments/" + recruitment.getId() + "/assignments");
    assertThat(page.getByTestId(SELECT)).isVisible();

    // The first lecture's heading (the th; its sort header and carets share the prefix).
    Locator heading =
        page.locator("[data-testid^='AdminAssignmentsPage-table-header-course-']").first();
    assertThat(heading).hasClass(Pattern.compile("course-column"));
    assertThat(heading).containsText("156   (0100)");
    // Issue #476: nothing to assign yet (allocation 0, assigned 0), so neither "To Assign" nor a
    // number shows; the line is there but blank, and the heading is not yellow.
    assertThat(heading).not().containsText("To Assign");
    assertThat(heading).not().containsText("Left");
    double headingWidth = heading.boundingBox().width;
    assertTrue(Math.abs(headingWidth - 100) <= 1.5, "heading width was " + headingWidth);
    // The 12-character name fits on one line of the 100px column, with room to spare.
    Locator label =
        page.locator("[data-testid^='AdminAssignmentsPage-table-course-'][data-testid$='-label']")
            .first();
    assertThat(label).hasText("156   (0100)");
    assertEquals(true, label.evaluate("e => e.scrollWidth <= e.closest('th').clientWidth"));
    assertEquals(
        true,
        label.evaluate(
            "e => e.getBoundingClientRect().height < 2 * parseFloat(getComputedStyle(e).fontSize)"));
    // The count lines are smaller than the name, and each fits on one line of the column.
    Locator allocation =
        page.locator(
                "[data-testid^='AdminAssignmentsPage-table-course-'][data-testid$='-allocation']")
            .first();
    assertThat(allocation).hasClass(Pattern.compile("course-heading-count"));
    assertEquals("10.4px", allocation.evaluate("e => getComputedStyle(e).fontSize"));
    // Issue #476: the To Assign line is blank while there is nothing to assign, and the th is not
    // yellow; what the line shows once there is something is checked after the assignment below.
    Locator toAssign =
        page.locator("[data-testid^='AdminAssignmentsPage-table-course-'][data-testid$='-left']")
            .first();
    assertThat(toAssign).hasClass(Pattern.compile("course-heading-to-assign"));
    assertThat(toAssign).not().hasClass(Pattern.compile("course-heading-count"));
    assertThat(toAssign).not().hasClass(Pattern.compile("text-danger"));
    assertThat(toAssign).isEmpty();
    assertEquals(0, toAssign.locator(":scope > *").count());
    assertEquals(
        label.evaluate("e => getComputedStyle(e).fontFamily"),
        allocation.evaluate("e => getComputedStyle(e).fontFamily"));
    assertThat(heading).not().hasClass(Pattern.compile("course-needs-assignment"));
    assertNotEquals(
        "rgb(255, 255, 0)", heading.evaluate("e => getComputedStyle(e).backgroundColor"));
    // Issue #476: lecture headings are aligned at the top (Bootstrap's thead is bottom-aligned),
    // so the blank To Assign line leaves its room empty below.
    assertEquals("top", heading.evaluate("e => getComputedStyle(e).verticalAlign"));
    for (String line : List.of("allocation", "assigned", "left")) {
      Locator count =
          page.locator(
                  "[data-testid^='AdminAssignmentsPage-table-course-'][data-testid$='-"
                      + line
                      + "']")
              .first();
      assertEquals(
          true,
          count.evaluate("e => e.scrollWidth <= e.closest('th').clientWidth"),
          line + " line overflows its column");
    }

    // The applicant marked no interest: the cell is pale red by its class, with no inline style,
    // and not outlined.
    Locator cell =
        page.locator("[data-testid^='AdminAssignmentsPage-table-cell-row-0-course-']").first();
    assertThat(cell).hasClass(Pattern.compile("candidate-course-rank-not-applicable"));
    assertThat(cell).not().hasClass(Pattern.compile("selected-course-assignment-cell"));
    assertNull(cell.getAttribute("style"));
    assertEquals("rgb(248, 215, 218)", cell.evaluate("e => getComputedStyle(e).backgroundColor"));
    assertEquals("0px", cell.evaluate("e => getComputedStyle(e).borderTopWidth"));
    Locator td =
        page.locator("[data-testid^='AdminAssignmentsPage-table-cell-row-0-col-course-']").first();
    assertThat(td).hasClass(Pattern.compile("course-column"));
    double tdWidth = td.boundingBox().width;
    assertTrue(Math.abs(tdWidth - 100) <= 1.5, "cell width was " + tdWidth);

    // Choosing the first lecture outlines that cell, and the counts follow.
    page.getByTestId(SELECT).selectOption(new SelectOption().setIndex(1));
    assertThat(cell).hasClass(Pattern.compile("selected-course-assignment-cell"));
    assertEquals("5px solid rgb(0, 0, 0)", cell.evaluate("e => getComputedStyle(e).borderTop"));
    assertThat(heading).containsText("Assigned 1");
    // Issue #476: one more assigned than allocated: "To Assign" appears in the headings' font at
    // the size of the stacked "Tentative Assignment" heading (80% of 16px), centred, with the
    // number -1 under it half again as large (120%), in red; and the th is yellow.
    Locator toAssignLabel = toAssign.locator(".course-heading-to-assign-label");
    Locator toAssignCount = toAssign.locator(".course-heading-to-assign-count");
    assertThat(toAssignLabel).hasText("To Assign");
    assertThat(toAssignCount).hasText("-1");
    assertThat(heading).containsText("To Assign");
    assertEquals("center", toAssign.evaluate("e => getComputedStyle(e).textAlign"));
    assertEquals("12.8px", toAssignLabel.evaluate("e => getComputedStyle(e).fontSize"));
    assertEquals("19.2px", toAssignCount.evaluate("e => getComputedStyle(e).fontSize"));
    assertEquals(
        page.getByTestId("AdminAssignmentsPage-table-header-tentativeAssignment")
            .evaluate("e => getComputedStyle(e).fontFamily"),
        toAssignLabel.evaluate("e => getComputedStyle(e).fontFamily"));
    assertEquals(true, toAssign.evaluate("e => e.scrollWidth <= e.closest('th').clientWidth"));
    assertThat(toAssign).hasClass(Pattern.compile("text-danger"));
    // The other lecture still has nothing to assign: its name is on the same line as this one's,
    // and the room under its counts is empty rather than its heading sitting lower.
    Locator otherLabel =
        page.locator("[data-testid^='AdminAssignmentsPage-table-course-'][data-testid$='-label']")
            .nth(1);
    assertEquals(label.boundingBox().y, otherLabel.boundingBox().y, 0.5);
    Locator otherToAssign =
        page.locator("[data-testid^='AdminAssignmentsPage-table-course-'][data-testid$='-left']")
            .nth(1);
    assertThat(otherToAssign).isEmpty();
    assertThat(heading).hasClass(Pattern.compile("course-needs-assignment"));
    assertEquals("rgb(255, 255, 0)", heading.evaluate("e => getComputedStyle(e).backgroundColor"));
    assertThat(cell).hasClass(Pattern.compile("candidate-course-rank-not-applicable"));
    // The other lecture's cell is not outlined, and the column is still 100px.
    Locator otherCell =
        page.locator("[data-testid^='AdminAssignmentsPage-table-cell-row-0-col-course-']")
            .nth(1)
            .locator(":scope > div");
    assertThat(otherCell).not().hasClass(Pattern.compile("selected-course-assignment-cell"));
    headingWidth = heading.boundingBox().width;
    assertTrue(Math.abs(headingWidth - 100) <= 1.5, "heading width was " + headingWidth);

    // Clearing the dropdown takes the outline away again.
    page.getByTestId(SELECT).selectOption(new SelectOption().setIndex(0));
    assertThat(cell).not().hasClass(Pattern.compile("selected-course-assignment-cell"));
    assertThat(heading).containsText("Assigned 0");
  }

  /**
   * Issue #515: Propose assignments. Two lectures with one place each; Ada (first choice, ranked 1)
   * is the clear choice for 156 and Alan for 130A, while Grace (Would Consider, ranked 2) does not
   * come into it. Preview shows both proposals and changes nothing; unchecking Alan's and clicking
   * Proceed makes Ada's alone; Undo this run clears it again. The apply and the undo each move the
   * assignments version on; the preview does not.
   */
  @Test
  public void the_preview_proposes_the_clear_choices_and_only_the_checked_ones_are_made()
      throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    // The deadline has passed, so the modal has nothing to warn about.
    recruitment.setFacultyRankingDeadline(LocalDate.of(2026, 1, 15));
    recruitmentRepository.save(recruitment);
    RecruitmentCourse course156 =
        recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()).get(0);
    course156.setAllocation(1);
    recruitmentCourseRepository.save(course156);
    RecruitmentCourse course130A =
        recruitmentCourseRepository.save(
            RecruitmentCourse.builder()
                .recruitmentId(recruitment.getId())
                .courseId("CMPSC   130A")
                .section("0100")
                .enrollCode("07500")
                .title("DATA STRUCT ALGOR")
                .removed(false)
                .allocation(1)
                .build());
    Application ada = seedApplicant(recruitment);
    ada.setFirstChoiceCourse("CMPSC   156");
    // Issue #488: a TA recruitment proposes only PhD students in Computer Science.
    ada.setClassLevel(edu.ucsb.cs.taapply.enums.ClassLevel.PHD);
    ada.setMajor("Computer Science (CS)");
    ada = applicationRepository.save(ada);
    Application grace =
        applicationRepository.save(
            Application.builder()
                .recruitmentId(recruitment.getId())
                .email("grace@ucsb.edu")
                .firstName("Grace")
                .lastName("Hopper")
                .classLevel(edu.ucsb.cs.taapply.enums.ClassLevel.PHD)
                .major("Computer Science")
                .courseInterests(
                    new java.util.HashMap<>(
                        java.util.Map.of(
                            "CMPSC   156",
                            edu.ucsb.cs.taapply.enums.CourseInterest.WOULD_CONSIDER)))
                .build());
    Application alan =
        applicationRepository.save(
            Application.builder()
                .recruitmentId(recruitment.getId())
                .email("alan@ucsb.edu")
                .firstName("Alan")
                .lastName("Turing")
                .firstChoiceCourse("CMPSC   130A")
                .classLevel(edu.ucsb.cs.taapply.enums.ClassLevel.PHD)
                .major("Computer Science")
                .build());
    rank(course156, ada, 1);
    rank(course156, grace, 2);
    rank(course130A, alan, 1);

    setupAdminUser();
    goTo("/admin/recruitments/" + recruitment.getId() + "/assignments");
    String modal = "AdminAssignmentsPage-propose-modal";
    assertThat(page.getByTestId("AdminAssignmentsPage-propose-label"))
        .hasText("Propose assignments:");
    Locator button = page.getByTestId("AdminAssignmentsPage-propose-preview");
    assertThat(button).hasText("Preview");
    assertEquals(0, page.getByTestId("AdminAssignmentsPage-auto-assign").count());
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).containsText("0 assigned so far");
    // The tooltip, with the TA-only condition (issue #488).
    button.hover();
    assertThat(page.getByTestId("AdminAssignmentsPage-propose-tooltip"))
        .containsText(
            "and is a PhD student in Computer Science (MS students and other majors are always"
                + " assigned by hand). All proposed assignments are shown first");

    button.click();
    assertThat(page.getByTestId(modal + "-modal")).isVisible();
    assertEquals(0, page.getByTestId(modal + "-warnings").count());
    assertThat(page.getByTestId(modal + "-proceed")).hasText("Proceed (2)");
    // The lectures are visited in the page's order (130A before 156), each in pass 1.
    assertThat(page.getByTestId(modal + "-proposed-cell-row-0-col-applicant"))
        .hasText("Alan Turing");
    assertThat(page.getByTestId(modal + "-proposed-cell-row-0-col-lecture")).hasText("130A");
    assertThat(page.getByTestId(modal + "-proposed-cell-row-1-col-applicant"))
        .hasText("Ada Lovelace");
    assertThat(page.getByTestId(modal + "-proposed-cell-row-1-col-lecture")).hasText("156");
    assertThat(page.getByTestId(modal + "-proposed-cell-row-1-col-rank")).hasText("1");
    assertThat(page.getByTestId(modal + "-proposed-cell-row-1-col-preference"))
        .hasText("1st Choice");
    assertThat(page.getByTestId(modal + "-proposed-cell-row-1-col-pass")).hasText("1");
    assertThat(page.getByTestId(modal + "-proposed-cell-row-1-col-classLevel")).hasText("PHD");
    assertThat(page.getByTestId(modal + "-proposed-cell-row-1-col-major"))
        .hasText("Computer Science (CS)");
    assertThat(page.getByTestId(modal + "-row-0-check")).isChecked();
    assertThat(page.getByTestId(modal + "-row-1-check")).isChecked();
    assertThat(page.getByTestId(modal + "-all-filled")).isVisible();
    // The preview changed nothing: no assignment, and the version is as seeded.
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).containsText("0 assigned so far");
    assertNull(
        applicationRepository.findById(ada.getId()).orElseThrow().getTentativeAssignmentId());
    assertEquals(
        1,
        recruitmentRepository.findById(recruitment.getId()).orElseThrow().getAssignmentsVersion());

    // Uncheck Alan's proposal and make Ada's alone.
    page.getByTestId(modal + "-row-0-check").uncheck();
    assertThat(page.getByTestId(modal + "-proceed")).hasText("Proceed (1)");
    page.getByTestId(modal + "-proceed").click();

    assertThat(page.getByTestId(modal + "-result-modal")).isVisible();
    assertThat(page.getByTestId(modal + "-made-count")).hasText("1 assignment made.");
    assertThat(page.locator(".Toastify").getByText("1 assignment made.")).isVisible();
    assertEquals(0, page.getByTestId(modal + "-not-made").count());
    // The page behind the modal already shows the assignment, and it is saved; Alan's is not.
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).containsText("1 assigned so far");
    assertEquals(
        course156.getId(),
        applicationRepository.findById(ada.getId()).orElseThrow().getTentativeAssignmentId());
    assertNull(
        applicationRepository.findById(alan.getId()).orElseThrow().getTentativeAssignmentId());
    assertNull(
        applicationRepository.findById(grace.getId()).orElseThrow().getTentativeAssignmentId());

    page.getByTestId(modal + "-undo").click();
    assertThat(page.getByText("Undid 1 assignment.")).isVisible();
    assertThat(page.getByTestId(modal + "-result-modal")).isHidden();
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).containsText("0 assigned so far");
    assertNull(
        applicationRepository.findById(ada.getId()).orElseThrow().getTentativeAssignmentId());
    // The apply and the undo each moved the version on from the seeded 1; the preview did not.
    assertEquals(
        3,
        recruitmentRepository.findById(recruitment.getId()).orElseThrow().getAssignmentsVersion());
  }

  /**
   * Issue #488: on a TA recruitment an MS student at the top of a lecture's list leaves the lecture
   * to a person, even though a PhD student in Computer Science is ranked right below. The preview
   * says nothing can be proposed, with the reason, and Proceed is disabled.
   */
  @Test
  public void on_a_ta_recruitment_an_ms_student_at_the_top_leaves_the_lecture_to_a_person()
      throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    recruitment.setFacultyRankingDeadline(LocalDate.of(2026, 1, 15));
    recruitmentRepository.save(recruitment);
    RecruitmentCourse course =
        recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()).get(0);
    course.setAllocation(1);
    recruitmentCourseRepository.save(course);
    Application ada = seedApplicant(recruitment);
    ada.setFirstChoiceCourse("CMPSC   156");
    ada.setClassLevel(edu.ucsb.cs.taapply.enums.ClassLevel.PHD);
    ada.setMajor("Computer Science");
    ada = applicationRepository.save(ada);
    Application grace =
        applicationRepository.save(
            Application.builder()
                .recruitmentId(recruitment.getId())
                .email("grace@ucsb.edu")
                .firstName("Grace")
                .lastName("Hopper")
                .firstChoiceCourse("CMPSC   156")
                .classLevel(edu.ucsb.cs.taapply.enums.ClassLevel.MS)
                .major("Computer Science")
                .build());
    rank(course, grace, 1);
    rank(course, ada, 2);

    setupAdminUser();
    goTo("/admin/recruitments/" + recruitment.getId() + "/assignments");
    String modal = "AdminAssignmentsPage-propose-modal";
    page.getByTestId("AdminAssignmentsPage-propose-preview").click();

    assertThat(page.getByTestId(modal + "-none"))
        .hasText("No no-conflict assignments can be proposed.");
    assertThat(page.getByTestId(modal + "-proceed")).hasText("Proceed (0)");
    assertThat(page.getByTestId(modal + "-proceed")).isDisabled();
    assertEquals(0, page.getByTestId(modal + "-proposed").count());
    assertThat(page.getByTestId(modal + "-skipped-cell-row-0-col-lecture")).hasText("156");
    assertThat(page.getByTestId(modal + "-skipped-cell-row-0-col-left")).hasText("1");
    assertThat(page.getByTestId(modal + "-skipped-cell-row-0-col-reason"))
        .hasText("Its top remaining candidate is an MS student, so is assigned by hand only.");
    assertThat(page.getByTestId(modal + "-skipped-cell-row-0-col-candidate"))
        .hasText("Grace Hopper (ranked 1)");
    assertNull(
        applicationRepository.findById(ada.getId()).orElseThrow().getTentativeAssignmentId());
    assertNull(
        applicationRepository.findById(grace.getId()).orElseThrow().getTentativeAssignmentId());

    page.getByTestId(modal + "-cancel").click();
    assertThat(page.getByTestId(modal + "-modal")).isHidden();
    assertEquals(
        1,
        recruitmentRepository.findById(recruitment.getId()).orElseThrow().getAssignmentsVersion());
  }

  @Test
  public void the_admin_help_page_explains_simultaneous_editing() throws Exception {
    setupAdminUser();
    goTo("/help/admins");
    assertThat(page.getByTestId("HelpAdminsPage-simultaneous-editing"))
        .containsText("Simultaneous Editing");
    assertThat(page.getByTestId("HelpAdminsPage-simultaneous-editing-assignments-example"))
        .containsText(
            "phtcon@ucsb.edu (Phill Conrad) is also editing this assignments page."
                + " We recommend that only one admin edits this page at a time.");

    goTo("/help/developer");
    assertThat(page.getByTestId("HelpDeveloperPage-simultaneous-row-assignments"))
        .containsText("assignments:<recruitmentId>");
  }

  /**
   * Issue #497: the copy button at the end of the toolbar copies the emails of the applicants still
   * without an assignment, one per line, and is disabled once everyone is placed.
   */
  @Test
  public void the_copy_button_copies_the_emails_of_the_unassigned_applicants() throws Exception {
    Recruitment recruitment = seedRecruitment("20264", RecruitmentType.TA);
    RecruitmentCourse course =
        recruitmentCourseRepository.findByRecruitmentId(recruitment.getId()).get(0);
    Application ada = seedApplicant(recruitment);
    applicationRepository.save(
        Application.builder()
            .recruitmentId(recruitment.getId())
            .email("grace@ucsb.edu")
            .firstName("Grace")
            .lastName("Hopper")
            .build());

    setupAdminUser();
    goTo("/admin/recruitments/" + recruitment.getId() + "/assignments");
    page.context().grantPermissions(List.of("clipboard-read", "clipboard-write"));
    Locator button = page.getByTestId("AdminAssignmentsPage-copy-unassigned");
    assertThat(button).hasText("Copy emails of applicants with no assignment");
    assertThat(button).isEnabled();
    page.getByTestId("AdminAssignmentsPage-copy-unassigned-wrapper").hover();
    assertThat(page.getByTestId("AdminAssignmentsPage-copy-unassigned-tooltip"))
        .containsText("each once, in the table's order");

    button.click();
    assertThat(page.getByText("2 emails copied to clipboard.")).isVisible();
    assertEquals("grad@ucsb.edu\ngrace@ucsb.edu", page.evaluate("navigator.clipboard.readText()"));

    // Once Ada is assigned only Grace is copied; once Grace is too, the button is disabled.
    ada.setTentativeAssignmentId(course.getId());
    applicationRepository.save(ada);
    reloadPage(page);
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).containsText("1 assigned so far");
    page.getByTestId("AdminAssignmentsPage-copy-unassigned").click();
    assertThat(page.getByText("1 email copied to clipboard.")).isVisible();
    assertEquals("grace@ucsb.edu", page.evaluate("navigator.clipboard.readText()"));

    for (Application a :
        applicationRepository.findByRecruitmentIdOrderByIdAsc(recruitment.getId())) {
      a.setTentativeAssignmentId(course.getId());
      applicationRepository.save(a);
    }
    reloadPage(page);
    assertThat(page.getByTestId("AdminAssignmentsPage-count")).containsText("2 assigned so far");
    assertThat(page.getByTestId("AdminAssignmentsPage-copy-unassigned")).isDisabled();
    page.getByTestId("AdminAssignmentsPage-copy-unassigned-wrapper").hover();
    assertThat(page.getByTestId("AdminAssignmentsPage-copy-unassigned-tooltip"))
        .hasText("Every applicant has an assignment.");
  }
}
