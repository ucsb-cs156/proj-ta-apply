package edu.ucsb.cs.taapply.entity;

import edu.ucsb.cs.taapply.enums.RecruitmentType;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.*;

/**
 * One saved version of the "Notices for releasing TA (or ULA) Assignments to Instructors" text
 * (issue #579): what the read-only assignments page shows at its top while a recruitment's hiring
 * decisions have been released to instructors but the students have not yet been told (for a ULA
 * recruitment, until soft offers are released; see {@link
 * edu.ucsb.cs.taapply.services.PublishedAssignmentsService}).
 *
 * <p>Like {@link NoticeVersion}, there is one text per recruitment type, and versions are never
 * edited or deleted: every save by an admin is a new row with its own id and timestamp. Version 1
 * of each type is inserted by the Liquibase changeset that creates the table, so the notice shows
 * on deploy without any admin action. The text is Markdown.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Builder
@Entity(name = "instructor_release_notice_versions")
public class InstructorReleaseNoticeVersion {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  /** Which recruitments this text belongs to: TA or ULA. */
  @Enumerated(EnumType.STRING)
  private RecruitmentType type;

  @Column(length = 100000)
  private String content;

  /** When this version was saved. */
  private LocalDateTime createdAt;
}
