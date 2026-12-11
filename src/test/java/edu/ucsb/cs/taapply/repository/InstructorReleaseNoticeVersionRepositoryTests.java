package edu.ucsb.cs.taapply.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.ucsb.cs.taapply.entity.InstructorReleaseNoticeVersion;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.test.context.ActiveProfiles;

/**
 * Against the Liquibase schema from changeset 081 (issue #579): the table exists, version 1 of each
 * type is the wording the issue asks for, and "latest" means latest.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
public class InstructorReleaseNoticeVersionRepositoryTests {

  /** The wording of the issue, verbatim: three spaces between the sentences and no final stop. */
  static final String DEFAULT_TA =
      "Notice: These are *tentative placements*.   Instructors MUST NOT contact any students until"
          + " AFTER the students have been officially notified.   Please wait for notice from"
          + " Maritza that this has taken place before contacting students";

  static final String DEFAULT_ULA =
      "Notice: These are *tentative placements*.   Please DO NOT contact any students until AFTER"
          + " the students have been officially notified.   Please wait for notice from the ULA"
          + " program directors (Phill/Ziad) that this has taken place before contacting students";

  @Autowired TestEntityManager entityManager;
  @Autowired InstructorReleaseNoticeVersionRepository repository;

  private InstructorReleaseNoticeVersion save(
      RecruitmentType type, String content, LocalDateTime at) {
    return repository.save(
        InstructorReleaseNoticeVersion.builder().type(type).content(content).createdAt(at).build());
  }

  @Test
  public void the_changeset_seeds_version_1_of_each_type_with_the_default_wording() {
    List<InstructorReleaseNoticeVersion> ta =
        repository.findAllByTypeOrderByIdDesc(RecruitmentType.TA);
    List<InstructorReleaseNoticeVersion> ula =
        repository.findAllByTypeOrderByIdDesc(RecruitmentType.ULA);

    assertEquals(1, ta.size());
    assertEquals(DEFAULT_TA, ta.get(0).getContent());
    assertEquals(RecruitmentType.TA, ta.get(0).getType());
    assertNotNull(ta.get(0).getCreatedAt());
    assertEquals(1, ula.size());
    assertEquals(DEFAULT_ULA, ula.get(0).getContent());
    assertEquals(RecruitmentType.ULA, ula.get(0).getType());
    assertNotNull(ula.get(0).getCreatedAt());

    assertEquals(
        DEFAULT_TA,
        repository.findFirstByTypeOrderByIdDesc(RecruitmentType.TA).orElseThrow().getContent());
    assertEquals(
        DEFAULT_ULA,
        repository.findFirstByTypeOrderByIdDesc(RecruitmentType.ULA).orElseThrow().getContent());
  }

  @Test
  public void versions_round_trip_and_the_latest_per_type_is_the_highest_id() {
    InstructorReleaseNoticeVersion seededUla =
        repository.findFirstByTypeOrderByIdDesc(RecruitmentType.ULA).orElseThrow();
    InstructorReleaseNoticeVersion seededTa =
        repository.findFirstByTypeOrderByIdDesc(RecruitmentType.TA).orElseThrow();
    InstructorReleaseNoticeVersion ta2 =
        save(RecruitmentType.TA, "TA v2", LocalDateTime.of(2026, 1, 1, 9, 0));
    // A long Markdown body, well past VARCHAR(4000), to prove the wide column.
    String longText = "# Notice\n\n" + "Lorem ipsum dolor sit amet. ".repeat(500);
    InstructorReleaseNoticeVersion ta3 =
        save(RecruitmentType.TA, longText, LocalDateTime.of(2026, 1, 2, 9, 0));
    entityManager.flush();
    entityManager.clear();

    InstructorReleaseNoticeVersion latestTa =
        repository.findFirstByTypeOrderByIdDesc(RecruitmentType.TA).orElseThrow();
    assertEquals(ta3.getId(), latestTa.getId());
    assertEquals(longText, latestTa.getContent());
    assertTrue(latestTa.getContent().length() > 4000);
    assertEquals(LocalDateTime.of(2026, 1, 2, 9, 0), latestTa.getCreatedAt());

    // The ULA notice is untouched by TA saves.
    assertEquals(
        seededUla.getId(),
        repository.findFirstByTypeOrderByIdDesc(RecruitmentType.ULA).orElseThrow().getId());

    assertEquals(
        List.of(ta3.getId(), ta2.getId(), seededTa.getId()),
        repository.findAllByTypeOrderByIdDesc(RecruitmentType.TA).stream()
            .map(InstructorReleaseNoticeVersion::getId)
            .toList());
  }
}
