package edu.ucsb.cs.taapply.entity;

import edu.ucsb.cs.taapply.enums.AllocationVisibility;
import edu.ucsb.cs.taapply.enums.ApplicationStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.*;

/**
 * A hiring round for one quarter and one type of position. At most one exists per (quarter, type).
 *
 * <p>The two "actual" dates record what happened rather than what was planned: {@code
 * actualOpeningDate} is stamped the first time applications open and never overwritten, so it keeps
 * the date applicants were actually able to start; {@code actualClosingDate} is stamped on each
 * close, so it reflects when applications last stopped being accepted. Faculty review dates follow
 * the same first-opening rule: {@code facultyReviewOpeningDate} is preserved if reviews reopen,
 * while {@code facultyRankingDeadline} can be changed for each opening.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Builder
@Entity(name = "recruitments")
@Table(
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_recruitments_quarter_type",
            columnNames = {"quarter", "type"}))
public class Recruitment {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  /** YYYYQ, e.g. "20261". Displayed to admins in QYY form. */
  private String quarter;

  @Enumerated(EnumType.STRING)
  private RecruitmentType type;

  @Enumerated(EnumType.STRING)
  @Builder.Default
  private ApplicationStatus applicationStatus = ApplicationStatus.CLOSED;

  /** Faculty ranking lifecycle: NotStarted, Open or Closed. */
  @Column(nullable = false, length = 16)
  @Builder.Default
  private String reviewStatus = "NotStarted";

  /** Required; shown to users before applications open. */
  private LocalDate tentativeOpeningDate;

  /** Required; the date by which applications get primary consideration. */
  private LocalDate primaryConsiderationDate;

  /** Null until the first time this recruitment is opened. */
  private LocalDate actualOpeningDate;

  /** Null until it has been closed at least once; overwritten on each close. */
  private LocalDate actualClosingDate;

  /** Null until reviews are first opened; preserved on subsequent openings. */
  private LocalDate facultyReviewOpeningDate;

  /** The required-by date for faculty rankings while reviews are open. */
  private LocalDate facultyRankingDeadline;

  /**
   * When the recruitment's course data was last updated from the UCSB Courses API (issues #124 and
   * #465): stamped by every successful Populate, whether from the nightly refresh or the Refresh
   * button, and by the refresh on opening the Courses page; a failed run leaves it as it was. Null
   * until the first successful update. Was {@code lastPopulatedAt} before issue #465.
   */
  private LocalDateTime courseDataLastUpdated;

  /**
   * How many TAs (or ULAs) this recruitment expects to hire in all (issue #174): the number the
   * admin spreads across the courses as per-course allocations. Always at least 1. A planning
   * figure, so changes to it are not audited.
   */
  @Column(name = "total_hiring_target", nullable = false)
  @Builder.Default
  private Integer totalHiringTarget = 1;

  /**
   * Counts the changes that overwrite many allocations at once, Auto Allocate (issue #278). An
   * allocation edit that carries an older count is refused, since every number it was made against
   * has moved.
   */
  @Column(name = "allocation_bulk_version", nullable = false)
  @Builder.Default
  private Integer allocationBulkVersion = 0;

  /**
   * Who may see the allocations of this recruitment's courses (issue #224): admins only (the
   * default), each faculty member for their own courses, or all faculty for all courses. Faculty
   * see the result, so changes are recorded in the audit trail like opening reviews.
   */
  @Enumerated(EnumType.STRING)
  @Column(name = "allocation_visibility", nullable = false, length = 16)
  @Builder.Default
  private AllocationVisibility allocationVisibility = AllocationVisibility.ADMINS_ONLY;

  /**
   * Whether the admin has published the assignments (issue #180): once true, admins and faculty can
   * open the read-only assignments page and download its CSVs. A lifecycle change seen by faculty,
   * so it is audited like opening reviews.
   */
  @Column(name = "assignments_published", nullable = false)
  @Builder.Default
  private Boolean assignmentsPublished = false;

  /**
   * The version of the recruitment's assignments (issue #280): starts at 1 and is counted up by
   * every tentative assignment, by publishing or taking back, and by an applicant cancelling. A
   * tentative assignment carries the version its page last saw and is refused if it has moved.
   * Never written by saving the entity ({@code updatable = false}), so that a stale copy of the
   * recruitment cannot move it back; only {@link
   * edu.ucsb.cs.taapply.repository.RecruitmentRepository} changes it, in one atomic statement.
   */
  @Column(name = "assignments_version", nullable = false, updatable = false)
  @Builder.Default
  private Integer assignmentsVersion = 1;

  /**
   * When the recruitment was created (issue #231); null for rows older than the column whose
   * creation is not in the audit trail.
   */
  @Column(name = "created_at")
  private LocalDateTime createdAt;

  /** When allocation visibility first left ADMINS_ONLY (issue #231); null until it has. */
  @Column(name = "allocations_released_at")
  private LocalDateTime allocationsReleasedAt;

  /** When faculty reviews were last closed (issue #231); null until they have been. */
  @Column(name = "faculty_review_closed_at")
  private LocalDateTime facultyReviewClosedAt;

  /** When the assignments were last published (issue #231); null until they have been. */
  @Column(name = "assignments_published_at")
  private LocalDateTime assignmentsPublishedAt;

  /**
   * When soft offers were released to the assigned applicants (issue #485, part of #483): a
   * ULA-only step after hiring decisions are released. Null until released; never cleared. Audited.
   */
  @Column(name = "soft_offers_released_at")
  private LocalDateTime softOffersReleasedAt;

  /**
   * By when the assigned applicants are asked to answer their soft offer (issue #485), Pacific
   * wall-clock time; null until soft offers are released, and changeable afterwards. Audited.
   */
  @Column(name = "soft_offer_deadline")
  private LocalDateTime softOfferDeadline;

  /**
   * When the outcomes were released to the applicants (issue #609, step 10 of the Recruitment
   * Steps): from then on each applicant sees the position they were offered, or "No offer". Null
   * until released, and set back to null when an admin hides the outcomes again. Audited.
   */
  @Column(name = "results_released_at")
  private LocalDateTime resultsReleasedAt;

  /**
   * Whether the admin has hidden the recruitment from students and instructors (issue #496): while
   * true, it is left out of their home pages and its pages are refused to them, while admins see it
   * as before, marked Hidden. False for every recruitment until an admin hides it. Audited.
   */
  @Column(name = "hidden", nullable = false)
  @Builder.Default
  private Boolean hidden = false;
}
