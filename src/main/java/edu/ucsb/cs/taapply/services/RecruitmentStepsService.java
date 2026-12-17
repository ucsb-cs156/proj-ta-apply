package edu.ucsb.cs.taapply.services;

import com.fasterxml.jackson.annotation.JsonInclude;
import edu.ucsb.cs.taapply.entity.Application;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.entity.RecruitmentCourse;
import edu.ucsb.cs.taapply.enums.AllocationVisibility;
import edu.ucsb.cs.taapply.enums.ApplicationStatus;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.DraftApplicationRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentCourseRepository;
import edu.ucsb.cs.taapply.services.CourseTargetsService.CourseTargets;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.function.Predicate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Where a recruitment stands in the ten steps of the Recruitment Steps flow (issue #231, design in
 * docs/design/AdminUserInterfaceDesign.md): for each step whether it is done, the label shown along
 * the bottom of its box, and what its title opens (a page or one of the card's modals). The
 * response matches the types in {@code frontend/src/main/utils/recruitmentSteps.ts}, so the
 * frontend only draws it.
 *
 * <p>Steps: 1 Create, 2 Open Applications, 3 Budget / Allocations, 4 Close Applications, 5 Release
 * Allocations, 6 Open Faculty Ranking, 7 Close Faculty Ranking, 8 Assign Candidates, 9 Release
 * Hiring Decisions, 10 Release Results to Applicants (issue #609).
 */
@Service
public class RecruitmentStepsService {

  @Autowired RecruitmentCourseRepository recruitmentCourseRepository;
  @Autowired AssignmentsService assignmentsService;
  @Autowired DraftApplicationRepository draftApplicationRepository;
  @Autowired CourseTargetsService courseTargetsService;

  /** A link the diagram draws: a word of a title, or a "(see rankings)" line. */
  public record Link(String text, String href) {}

  /**
   * One step's status. Fields that do not apply to the step are null and left out of the JSON.
   *
   * @param detail a plain line under the box, above the links: "7 courses" under step 1, "12
   *     applications" under steps 2 and 4 (issue #249)
   * @param action the card modal the title opens, instead of {@code href}
   * @param titleLinks step 3 only: the words "Budget" and "Allocations", each its own link
   * @param links the links under the box: "(see courses)", "(see draft applications)", "(see
   *     applications)", "(see allocations)" and "(see rankings)", one per line; under step 8 "Make
   *     Assignments" and under step 9 "View Assignments" (issue #317), the same words as the two
   *     buttons on the card
   * @param tentative step 9 only: hiring decisions are released but applications or faculty ranking
   *     have been reopened
   * @param blockedReason steps 9 and 10, while not released: the message naming the first
   *     prerequisite of releasing hiring decisions (issue #237) or results (issue #609) that is not
   *     met; null when all are
   */
  @JsonInclude(JsonInclude.Include.NON_NULL)
  public record Step(
      int number,
      boolean done,
      String label,
      String detail,
      String href,
      String action,
      List<Link> titleLinks,
      List<Link> links,
      Boolean tentative,
      String blockedReason) {}

  /**
   * How far faculty ranking has got (issue #453), for the thermometer on the admin's recruitment
   * card.
   *
   * @param courses the courses counted: those not removed with an allocation of at least 1, since a
   *     course allocated no one needs no rankings
   * @param coursesWithMinimum the courses counted that have the minimum rankings: at least as many
   *     as their share of the hiring target (their allocation)
   * @param coursesWithRequested the courses counted that have the requested rankings: at least
   *     {@link CourseTargetsService#requestedRankings} (twice the allocation)
   * @param requestedRankingsPerPosition the factor itself, {@link
   *     CourseTargetsService#REQUESTED_RANKINGS_PER_POSITION}, so the thermometer's label can name
   *     it without defining it a second time
   */
  public record RankingProgress(
      int courses,
      int coursesWithMinimum,
      int coursesWithRequested,
      int requestedRankingsPerPosition) {}

  /**
   * @param rankingProgress null, and left out of the JSON, until faculty ranking has been opened
   */
  @JsonInclude(JsonInclude.Include.NON_NULL)
  public record Steps(
      Long recruitmentId,
      RecruitmentType type,
      List<Step> steps,
      RankingProgress rankingProgress) {}

  /** The status of all ten steps of the recruitment, in order. */
  public Steps stepsFor(Recruitment recruitment) {
    Long id = recruitment.getId();
    String courses = "/admin/recruitments/" + id + "/courses";
    // The allocations are set, and seen, on the quarter's Combined Allocation page (issue #358);
    // the other "see" links land on the view-only Courses page (issue #278).
    String allocations = "/admin/allocations/" + qyy(recruitment.getQuarter());
    boolean applicationsOpen = recruitment.getApplicationStatus() == ApplicationStatus.OPEN;
    boolean reviewsOpen = "Open".equals(recruitment.getReviewStatus());
    int target = recruitment.getTotalHiringTarget();
    List<RecruitmentCourse> activeCourses =
        recruitmentCourseRepository.findByRecruitmentId(id).stream()
            .filter(course -> !course.isRemoved())
            .toList();
    int allocated = activeCourses.stream().mapToInt(RecruitmentCourse::getAllocation).sum();
    List<Application> realApplications = assignmentsService.realApplications(id);
    int assigned =
        AssignmentsService.assignedCounts(realApplications).values().stream()
            .mapToInt(Integer::intValue)
            .sum();
    boolean published = Boolean.TRUE.equals(recruitment.getAssignmentsPublished());
    boolean resultsReleased = ApplicantResults.isReleased(recruitment);

    boolean opened = recruitment.getActualOpeningDate() != null;
    boolean closed = recruitment.getActualClosingDate() != null && !applicationsOpen;
    boolean released = recruitment.getAllocationVisibility() != AllocationVisibility.ADMINS_ONLY;
    boolean reviewOpened = recruitment.getFacultyReviewOpeningDate() != null;
    boolean reviewClosed = "Closed".equals(recruitment.getReviewStatus());
    boolean assignmentComplete = assigned >= target;

    String applicationsAction = applicationsOpen ? "closeApplications" : "openApplications";
    String reviewsAction = reviewsOpen ? "closeReviews" : "openReviews";

    String applications = "/admin/recruitments/" + id + "/applications";
    String coursesCount = count(activeCourses.size(), "course");
    String applicationsCount = count(realApplications.size(), "application");
    String draftsCount =
        count(draftApplicationRepository.countByRecruitmentId(id), "draft application");
    List<Link> seeDrafts =
        List.of(
            new Link(
                "(see draft applications)", "/admin/recruitments/" + id + "/draft-applications"));
    List<Link> seeApplications = List.of(new Link("(see applications)", applications));
    List<Link> seeRankings = List.of(new Link("(see rankings)", courses));
    // Issue #317: the two assignment pages are told apart by name. Assignments are made on the
    // admin page (step 8, the same page its title opens); they are read, published or not, on the
    // recruitment's read-only assignments page (step 9).
    String makeAssignments = "/admin/recruitments/" + id + "/assignments";
    String viewAssignments = "/recruitments/" + id + "/assignments";
    List<Link> makeAssignmentsLinks = List.of(new Link("Make Assignments", makeAssignments));
    List<Link> viewAssignmentsLinks = List.of(new Link("View Assignments", viewAssignments));

    return new Steps(
        id,
        recruitment.getType(),
        List.of(
            new Step(
                1,
                true,
                recruitment.getCreatedAt() == null
                    ? "Created"
                    : "Created: " + dateOf(recruitment.getCreatedAt()),
                coursesCount,
                null,
                null,
                null,
                List.of(new Link("(see courses)", courses)),
                null,
                null),
            new Step(
                2,
                opened,
                opened
                    ? "Opened: " + recruitment.getActualOpeningDate()
                    : "Tentative: " + orNotSet(recruitment.getTentativeOpeningDate()),
                draftsCount,
                null,
                applicationsAction,
                null,
                seeDrafts,
                null,
                null),
            new Step(
                3,
                allocated == target,
                "Hiring Target: " + target,
                null,
                null,
                null,
                List.of(
                    new Link("Budget", "/admin/budget/" + qyy(recruitment.getQuarter())),
                    new Link("Allocations", allocations)),
                null,
                null,
                null),
            new Step(
                4,
                closed,
                closed
                    ? "Closed: " + recruitment.getActualClosingDate()
                    : "Prim. Consid: " + orNotSet(recruitment.getPrimaryConsiderationDate()),
                applicationsCount,
                null,
                applicationsAction,
                null,
                seeApplications,
                null,
                null),
            new Step(
                5,
                released,
                released
                    ? "Released" + datedSuffix(recruitment.getAllocationsReleasedAt())
                    : "Not released yet",
                null,
                null,
                "allocationVisibility",
                null,
                List.of(new Link("(see allocations)", allocations)),
                null,
                null),
            new Step(
                6,
                reviewOpened,
                reviewOpened
                    ? "Opened: " + recruitment.getFacultyReviewOpeningDate()
                    : "Not opened yet",
                null,
                null,
                reviewsAction,
                null,
                seeRankings,
                null,
                null),
            new Step(
                7,
                reviewClosed,
                reviewClosed
                    ? "Closed" + datedSuffix(recruitment.getFacultyReviewClosedAt())
                    : recruitment.getFacultyRankingDeadline() == null
                        ? "Not closed yet"
                        : "Deadline: " + recruitment.getFacultyRankingDeadline(),
                null,
                null,
                reviewsAction,
                null,
                seeRankings,
                null,
                null),
            new Step(
                8,
                assignmentComplete,
                assignmentComplete
                    ? "Assignment complete"
                    : "Still to assign: " + (target - assigned),
                null,
                makeAssignments,
                null,
                null,
                makeAssignmentsLinks,
                null,
                null),
            new Step(
                9,
                published,
                published
                    ? "Released" + datedSuffix(recruitment.getAssignmentsPublishedAt())
                    : "Not released yet",
                null,
                published ? viewAssignments : null,
                published ? null : "publishAssignments",
                null,
                viewAssignmentsLinks,
                HiringDecisions.isTentative(recruitment),
                published ? null : HiringDecisions.unmetPrerequisite(recruitment, assigned > 0)),
            // Issue #609: the title opens the Release Results modal both ways, to release the
            // outcomes or, once released, to hide them again.
            new Step(
                10,
                resultsReleased,
                resultsReleased
                    ? "Released" + datedSuffix(recruitment.getResultsReleasedAt())
                    : "Not released yet",
                null,
                null,
                "releaseResults",
                null,
                null,
                null,
                resultsReleased ? null : ApplicantResults.unmetPrerequisite(recruitment))),
        reviewOpened ? rankingProgress(id, activeCourses) : null);
  }

  /** The thermometers' figures: the allocated courses, and how many of them are ranked enough. */
  private RankingProgress rankingProgress(Long id, List<RecruitmentCourse> activeCourses) {
    List<RecruitmentCourse> allocated =
        activeCourses.stream().filter(course -> course.getAllocation() > 0).toList();
    Collection<CourseTargets> targets = courseTargetsService.targetsFor(id, allocated).values();
    return new RankingProgress(
        allocated.size(),
        countWhere(targets, t -> t.rankedCount() >= t.allocation()),
        countWhere(
            targets,
            t -> t.rankedCount() >= CourseTargetsService.requestedRankings(t.allocation())),
        CourseTargetsService.REQUESTED_RANKINGS_PER_POSITION);
  }

  private static int countWhere(Collection<CourseTargets> targets, Predicate<CourseTargets> test) {
    return (int) targets.stream().filter(test).count();
  }

  /** "1 course" or "7 courses". */
  private static String count(long n, String noun) {
    return n + " " + noun + (n == 1 ? "" : "s");
  }

  /** "Tentative: not set" rather than "Tentative: null" for a date nobody entered. */
  private static String orNotSet(Object date) {
    return date == null ? "not set" : date.toString();
  }

  /** ": 2026-02-03" for a stamped date, or nothing for a legacy row that was never stamped. */
  private static String datedSuffix(LocalDateTime stamp) {
    return stamp == null ? "" : ": " + dateOf(stamp);
  }

  private static String dateOf(LocalDateTime stamp) {
    return stamp.toLocalDate().toString();
  }

  /**
   * The quarter as admins write it: "20264" becomes "F26" (W, S, M or F, then the two-digit year).
   * The frontend has the same conversion; the backend needs it for the Budget page and Combined
   * Allocation page links.
   */
  static String qyy(String yyyyq) {
    String letters = "WSMF";
    return letters.charAt(Character.digit(yyyyq.charAt(4), 10) - 1) + yyyyq.substring(2, 4);
  }
}
