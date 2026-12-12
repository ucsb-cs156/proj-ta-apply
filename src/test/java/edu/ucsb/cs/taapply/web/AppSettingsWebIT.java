package edu.ucsb.cs.taapply.web;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.AriaRole;
import com.microsoft.playwright.options.FilePayload;
import edu.ucsb.cs.taapply.WebTestCase;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.enums.ApplicationStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.testconfig.IntegrationConfig;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.parallel.ResourceLock;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.junit.jupiter.SpringExtension;

/** End-to-end coverage of the TA / ULA App Settings pages: one full CRUD round on a list. */
@ExtendWith(SpringExtension.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
@ActiveProfiles("integration")
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
@ResourceLock("port-8080")
@Import(IntegrationConfig.class)
public class AppSettingsWebIT extends WebTestCase {

  private void goTo(String path) {
    openPage(page, path);
  }

  @Test
  public void admin_can_add_rename_and_remove_a_ta_major_from_the_admin_menu() throws Exception {
    setupAdminUser();
    goTo("/");

    // "Admin" also appears in the welcome text and the home page, so target the menu itself.
    page.getByTestId("appnavbar-admin-dropdown").click();
    page.getByRole(AriaRole.LINK, new Page.GetByRoleOptions().setName("TA App Settings")).click();
    assertThat(page.getByRole(AriaRole.HEADING).first()).containsText("TA App Settings");

    // Empty to start.
    assertThat(page.getByTestId("TaAppSettingsPage-majors-empty")).isVisible();
    assertThat(page.getByTestId("TaAppSettingsPage-topics-empty")).isVisible();

    // Create.
    page.getByTestId("TaAppSettingsPage-majors-add-input").fill("Computer Science");
    page.getByTestId("TaAppSettingsPage-majors-add-button").click();
    assertThat(page.getByTestId("TaAppSettingsPage-majors-table-cell-row-0-col-name"))
        .containsText("Computer Science");
    // The topics card is a separate list and is untouched.
    assertThat(page.getByTestId("TaAppSettingsPage-topics-empty")).isVisible();

    // Update.
    page.getByTestId("TaAppSettingsPage-majors-row-0-edit-button").click();
    page.getByTestId("TaAppSettingsPage-majors-row-0-edit-input").fill("Computer Engineering");
    page.getByTestId("TaAppSettingsPage-majors-row-0-save-button").click();
    assertThat(page.getByTestId("TaAppSettingsPage-majors-table-cell-row-0-col-name"))
        .containsText("Computer Engineering");

    // It survives a reload, so it really was stored.
    reloadPage(page);
    assertThat(page.getByTestId("TaAppSettingsPage-majors-table-cell-row-0-col-name"))
        .containsText("Computer Engineering");

    // Delete.
    page.getByTestId("TaAppSettingsPage-majors-row-0-delete-button").click();
    assertThat(page.getByTestId("TaAppSettingsPage-majors-empty")).isVisible();
  }

  @Test
  public void ula_settings_page_is_separate_from_the_ta_one() throws Exception {
    setupAdminUser();
    goTo("/admin/settings/ta");
    page.getByTestId("TaAppSettingsPage-topics-add-input").fill("Compilers");
    page.getByTestId("TaAppSettingsPage-topics-add-button").click();
    assertThat(page.getByTestId("TaAppSettingsPage-topics-table-cell-row-0-col-name"))
        .containsText("Compilers");

    goTo("/admin/settings/ula");
    assertThat(page.getByRole(AriaRole.HEADING).first()).containsText("ULA App Settings");
    assertThat(page.getByTestId("UlaAppSettingsPage-topics-empty")).isVisible();
    // The ULA page alone has an interests list, below the topics.
    assertThat(page.getByTestId("UlaAppSettingsPage-interests-empty")).isVisible();
    assertThat(page.getByText("Interests List for ULAs")).isVisible();
  }

  /** The CSV upload fills a list, and re-uploading the same file adds nothing. */
  @Test
  public void admin_can_fill_a_list_from_a_csv_and_reupload_safely() throws Exception {
    setupAdminUser();
    goTo("/admin/settings/ta");

    assertThat(page.getByTestId("TaAppSettingsPage-topics-csv-download-link"))
        .hasAttribute("href", "/api/admin/settings/ta-topics/csv");
    assertThat(page.getByTestId("TaAppSettingsPage-topics-csv-help-link"))
        .hasAttribute("href", "/help/csv#settings-lists");

    FilePayload csv =
        new FilePayload(
            "topics.csv",
            "text/csv",
            "\"name\"\n\"Java\"\n\"Python\"\n".getBytes(StandardCharsets.UTF_8));

    page.getByTestId("TaAppSettingsPage-topics-csv-upload-input").setInputFiles(csv);
    page.getByTestId("TaAppSettingsPage-topics-csv-upload-button").click();
    assertThat(page.getByText("Upload complete: 2 added, 0 already present")).isVisible();
    assertThat(page.getByTestId("TaAppSettingsPage-topics-table-cell-row-0-col-name"))
        .containsText("Java");
    assertThat(page.getByTestId("TaAppSettingsPage-topics-table-cell-row-1-col-name"))
        .containsText("Python");

    page.getByTestId("TaAppSettingsPage-topics-csv-upload-input").setInputFiles(csv);
    page.getByTestId("TaAppSettingsPage-topics-csv-upload-button").click();
    assertThat(page.getByText("Upload complete: 0 added, 2 already present")).isVisible();
    assertThat(page.getByTestId("TaAppSettingsPage-topics-table-cell-row-2-col-name"))
        .not()
        .isVisible();

    // The majors list is untouched.
    assertThat(page.getByTestId("TaAppSettingsPage-majors-empty")).isVisible();
  }

  /** Saving the notice appends a version; the editor is CodeMirror, so it is driven by keyboard. */
  @Test
  public void admin_can_save_a_new_version_of_the_notices() throws Exception {
    setupAdminUser();
    goTo("/admin/settings/ula");

    assertThat(page.getByTestId("UlaAppSettingsPage-notices-current"))
        .containsText("No version saved yet");
    assertThat(page.getByTestId("UlaAppSettingsPage-notices-save-button")).isDisabled();

    page.getByTestId("UlaAppSettingsPage-notices-editor").locator(".CodeMirror").click();
    page.keyboard().type("# ULA Terms");
    // A Markdown "#" heading in a notice is shown as an h3, under the card's h2 (issue #544).
    assertThat(page.getByTestId("UlaAppSettingsPage-notices-preview").locator("h3"))
        .containsText("ULA Terms");
    page.getByTestId("UlaAppSettingsPage-notices-save-button").click();

    assertThat(page.getByText("Saved version 1 of the ULA notices")).isVisible();
    assertThat(page.getByTestId("UlaAppSettingsPage-notices-current"))
        .containsText("Current: Version 1");
    assertThat(page.getByTestId("UlaAppSettingsPage-notices-history-row-0")).containsText("1");
    // Unchanged text cannot be saved again as a new version.
    assertThat(page.getByTestId("UlaAppSettingsPage-notices-save-button")).isDisabled();
  }

  /** Issue #484: the Soft Offer Notices card works the same way, below the notices card. */
  @Test
  public void admin_can_save_a_new_version_of_the_soft_offer_notices() throws Exception {
    setupAdminUser();
    goTo("/admin/settings/ula");
    String card = "UlaAppSettingsPage-softOfferNotices";

    assertThat(page.getByTestId(card)).containsText("Soft Offer Notices");
    assertThat(page.getByTestId(card + "-choices"))
        .containsText("Please proceed with a formal offer; I am likely to accept.");
    assertThat(page.getByTestId(card + "-current")).containsText("No version saved yet");
    assertThat(page.getByTestId(card + "-save-button")).isDisabled();

    page.getByTestId(card + "-editor").locator(".CodeMirror").click();
    page.keyboard().type("# Congratulations");
    assertThat(page.getByTestId(card + "-preview").locator("h3")).containsText("Congratulations");
    page.getByTestId(card + "-save-button").click();

    assertThat(page.getByText("Saved version 1 of the soft offer notices")).isVisible();
    assertThat(page.getByTestId(card + "-current")).containsText("Current: Version 1");
    assertThat(page.getByTestId(card + "-history-row-0")).containsText("1");
    assertThat(page.getByTestId(card + "-save-button")).isDisabled();
    // The notices card above it is untouched.
    assertThat(page.getByTestId("UlaAppSettingsPage-notices-current"))
        .containsText("No version saved yet");
  }

  /** A closed recruitment of the given type for F26 with its hiring decisions released. */
  private Recruitment.RecruitmentBuilder published(RecruitmentType type) {
    return Recruitment.builder()
        .quarter("20264")
        .type(type)
        .applicationStatus(ApplicationStatus.CLOSED)
        .reviewStatus("Closed")
        .tentativeOpeningDate(LocalDate.of(2026, 9, 1))
        .primaryConsiderationDate(LocalDate.of(2026, 9, 20))
        .assignmentsPublished(true)
        .assignmentsPublishedAt(LocalDateTime.of(2026, 10, 1, 9, 0));
  }

  /**
   * Issue #579: the Notices for releasing TA Assignments to Instructors card starts at the seeded
   * default (version 1), a saved version replaces it at the top of a published TA recruitment's
   * read-only assignments page, and a ULA recruitment whose soft offers are released shows none.
   */
  @Test
  public void
      the_instructor_release_notice_is_edited_in_settings_and_shown_on_the_assignments_page()
          throws Exception {
    Recruitment ta = recruitmentRepository.save(published(RecruitmentType.TA).build());
    Recruitment ulaReleased =
        recruitmentRepository.save(
            published(RecruitmentType.ULA)
                .softOffersReleasedAt(LocalDateTime.of(2026, 10, 20, 9, 30))
                .softOfferDeadline(LocalDateTime.of(2999, 12, 1, 17, 0))
                .build());
    setupAdminUser();

    // The seeded default, rendered as Markdown: *tentative placements* is emphasised.
    goTo("/recruitments/" + ta.getId() + "/assignments");
    assertThat(page.getByTestId("PublishedAssignmentsPage-instructor-notice"))
        .containsText("Please wait for notice from Maritza");
    assertThat(page.getByTestId("PublishedAssignmentsPage-instructor-notice").locator("em"))
        .hasText("tentative placements");
    assertThat(page.getByTestId("PublishedAssignmentsPage-unpublished")).not().isVisible();

    // The settings card shows the same text as version 1, and takes a new version.
    goTo("/admin/settings/ta");
    String card = "TaAppSettingsPage-instructorReleaseNotices";
    assertThat(page.getByTestId(card))
        .containsText("Notices for releasing TA Assignments to Instructors");
    assertThat(page.getByTestId(card + "-current")).containsText("Current: Version 1");
    assertThat(page.getByTestId(card + "-preview").locator("em")).hasText("tentative placements");
    assertThat(page.getByTestId(card + "-save-button")).isDisabled();
    page.getByTestId(card + "-editor").locator(".CodeMirror").click();
    page.keyboard().press("ControlOrMeta+a");
    page.keyboard().type("## Hold on");
    // In the settings preview a Markdown "##" heading is shown as an h4, two levels under the
    // card's h2 (issue #544); the assignments page below shows the notice's headings as written.
    assertThat(page.getByTestId(card + "-preview").locator("h4")).hasText("Hold on");
    page.getByTestId(card + "-save-button").click();
    assertThat(
            page.getByText(
                Pattern.compile("Saved version \\d+ of the TA instructor release notices")))
        .isVisible();
    assertThat(page.getByTestId(card + "-history-row-1")).containsText("1");
    // The notices card above it is untouched.
    assertThat(page.getByTestId("TaAppSettingsPage-notices-current"))
        .containsText("No version saved yet");

    // The page now shows the new version; the released ULA recruitment shows none.
    goTo("/recruitments/" + ta.getId() + "/assignments");
    assertThat(page.getByTestId("PublishedAssignmentsPage-instructor-notice").locator("h2"))
        .hasText("Hold on");
    goTo("/recruitments/" + ulaReleased.getId() + "/assignments");
    assertThat(page.getByTestId("PublishedAssignmentsPage-heading"))
        .hasText("Tentative ULA Assignments for F26");
    assertThat(page.getByTestId("PublishedAssignmentsPage-instructor-notice")).not().isVisible();
  }

  @Test
  public void non_admins_are_denied_the_settings_pages() throws Exception {
    setupInstructorUser();
    goTo("/admin/settings/ta");
    assertThat(page.getByText("TA App Settings")).not().isVisible();
    assertThat(page.getByTestId("TaAppSettingsPage-majors")).not().isVisible();
  }
}
