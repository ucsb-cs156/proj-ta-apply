package edu.ucsb.cs.taapply.entity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.FrozenColumnRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;

/** The frozen_columns table through the Liquibase schema (issue #525). */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class FrozenColumnPersistenceTests {
  @Autowired FrozenColumnRepository frozenColumns;
  @Autowired RecruitmentRepository recruitments;
  @Autowired TestEntityManager entityManager;

  /** A recruitment of its own quarter: a quarter has one recruitment of each type. */
  private Recruitment recruitment(String quarter) {
    return recruitments.save(
        Recruitment.builder()
            .quarter(quarter)
            .type(RecruitmentType.TA)
            .tentativeOpeningDate(LocalDate.of(2026, 9, 1))
            .primaryConsiderationDate(LocalDate.of(2026, 9, 15))
            .build());
  }

  private Recruitment recruitment() {
    return recruitment("20264");
  }

  private static FrozenColumn frozen(String tableKey, Long recruitmentId, String columnId) {
    return FrozenColumn.builder()
        .tableKey(tableKey)
        .recruitmentId(recruitmentId)
        .columnId(columnId)
        .build();
  }

  @Test
  void a_boundary_is_found_by_its_table_and_recruitment_and_no_other() {
    Recruitment r = recruitment();
    Recruitment other = recruitment("20271");
    frozenColumns.save(frozen("recruitmentAssignments", r.getId(), "lastName"));
    frozenColumns.save(frozen("recruitmentApplications", r.getId(), "email"));
    frozenColumns.save(frozen("recruitmentAssignments", other.getId(), "major"));
    entityManager.flush();
    entityManager.clear();

    FrozenColumn found =
        frozenColumns
            .findByTableKeyAndRecruitmentId("recruitmentAssignments", r.getId())
            .orElseThrow();
    assertEquals("lastName", found.getColumnId());
    assertEquals("recruitmentAssignments", found.getTableKey());
    assertEquals(r.getId(), found.getRecruitmentId());
    assertEquals(
        "email",
        frozenColumns
            .findByTableKeyAndRecruitmentId("recruitmentApplications", r.getId())
            .orElseThrow()
            .getColumnId());
    assertTrue(frozenColumns.findByTableKeyAndRecruitmentId("softOffers", r.getId()).isEmpty());
  }

  @Test
  void moving_the_boundary_updates_the_one_row() {
    Recruitment r = recruitment();
    FrozenColumn row = frozenColumns.save(frozen("recruitmentAssignments", r.getId(), "lastName"));
    entityManager.flush();

    row.setColumnId("tentativeAssignment");
    frozenColumns.save(row);
    entityManager.flush();
    entityManager.clear();

    assertEquals(1, frozenColumns.count());
    assertEquals(
        "tentativeAssignment",
        frozenColumns
            .findByTableKeyAndRecruitmentId("recruitmentAssignments", r.getId())
            .orElseThrow()
            .getColumnId());
  }

  @Test
  void a_table_of_a_recruitment_has_one_boundary() {
    Recruitment r = recruitment();
    frozenColumns.save(frozen("recruitmentAssignments", r.getId(), "lastName"));
    entityManager.flush();

    assertThrows(
        DataIntegrityViolationException.class,
        () -> {
          frozenColumns.save(frozen("recruitmentAssignments", r.getId(), "email"));
          entityManager.flush();
        });
  }

  @Test
  void a_boundary_needs_an_existing_recruitment() {
    assertThrows(
        DataIntegrityViolationException.class,
        () -> {
          frozenColumns.save(frozen("recruitmentAssignments", 999L, "lastName"));
          entityManager.flush();
        });
  }

  @Test
  void a_boundary_needs_a_column() {
    Recruitment r = recruitment();
    assertThrows(
        DataIntegrityViolationException.class,
        () -> {
          frozenColumns.save(frozen("recruitmentAssignments", r.getId(), null));
          entityManager.flush();
        });
  }

  @Test
  void a_boundary_goes_with_its_recruitment() {
    Recruitment r = recruitment();
    Recruitment kept = recruitment("20271");
    frozenColumns.save(frozen("recruitmentAssignments", r.getId(), "lastName"));
    frozenColumns.save(frozen("recruitmentAssignments", kept.getId(), "email"));
    entityManager.flush();
    entityManager.clear();

    // The foreign key's ON DELETE CASCADE, which only the database knows about.
    entityManager
        .getEntityManager()
        .createNativeQuery("DELETE FROM recruitments WHERE id = :id")
        .setParameter("id", r.getId())
        .executeUpdate();
    entityManager.clear();

    assertTrue(
        frozenColumns
            .findByTableKeyAndRecruitmentId("recruitmentAssignments", r.getId())
            .isEmpty());
    assertTrue(
        frozenColumns
            .findByTableKeyAndRecruitmentId("recruitmentAssignments", kept.getId())
            .isPresent());
  }
}
