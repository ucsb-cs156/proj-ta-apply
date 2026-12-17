package edu.ucsb.cs.taapply.models;

import edu.ucsb.cs.taapply.enums.RecruitmentType;
import java.time.LocalDateTime;
import java.util.List;

/**
 * The outcome of one application as its applicant sees it once the recruitment's results are
 * released (issue #609): either the position they were offered, or no offer.
 *
 * <p>Like {@link SoftOfferDto}, this is a deliberate exception to {@code Application}'s own JSON,
 * which never carries the tentative assignment: the position is sent only while the results are
 * released.
 *
 * @param releasedAt when the results were released
 * @param offered whether the applicant was offered a position; false means "No offer"
 * @param position the lecture they were offered, with its instructor and meeting time; null with no
 *     offer
 * @param sections the lecture's discussion sections, null with no offer or when the UCSB API could
 *     not be reached
 */
public record ApplicantResultDto(
    Long recruitmentId,
    String quarter,
    RecruitmentType type,
    Long applicationId,
    LocalDateTime releasedAt,
    boolean offered,
    SoftOfferDto.Course position,
    List<SoftOfferDto.Meeting> sections) {}
