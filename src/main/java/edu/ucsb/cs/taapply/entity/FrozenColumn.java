package edu.ucsb.cs.taapply.entity;

import jakarta.persistence.*;
import lombok.*;

/**
 * How far an admin has frozen the columns of one of a recruitment's tables (issue #525): the
 * Assignments table today, others later. The table's columns from its left edge through {@code
 * columnId} stay put while the rest scroll sideways. There is one boundary per table and
 * recruitment, so at most one row: a row's presence is what freezes, and deleting it releases every
 * column. Kept in its own table like {@link HiddenColumn}, and dropped with the recruitment. A
 * display preference, so not audited.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Builder
@Entity(name = "frozen_columns")
@Table(
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_frozen_columns_table_recruitment",
            columnNames = {"table_key", "recruitment_id"}))
public class FrozenColumn {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  /** Which table on the recruitment's pages, e.g. "recruitmentAssignments". */
  @Column(name = "table_key", nullable = false, length = 64)
  private String tableKey;

  @Column(name = "recruitment_id", nullable = false)
  private Long recruitmentId;

  /** The id, in the frontend table, of the rightmost frozen column, e.g. "lastName". */
  @Column(name = "column_id", nullable = false, length = 64)
  private String columnId;
}
