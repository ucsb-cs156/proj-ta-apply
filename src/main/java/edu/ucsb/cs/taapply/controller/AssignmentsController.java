package edu.ucsb.cs.taapply.controller;

import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.errors.EntityNotFoundException;
import edu.ucsb.cs.taapply.errors.ForbiddenException;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import edu.ucsb.cs.taapply.services.PublishedAssignmentsService;
import edu.ucsb.cs.taapply.services.RecruitmentVisibility;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The published assignments of a recruitment (issue #180), for admins and instructors: the table in
 * either layout, and the same table as a CSV file for the financial office. Until the admin has
 * published, only admins are served the table, so they can watch the assignments take shape (issue
 * #471); everyone else gets a 400 saying it is not published yet.
 */
@Tag(name = "Assignments")
@RequestMapping("/api/assignments")
@RestController
public class AssignmentsController extends ApiController {
  @Autowired RecruitmentRepository recruitmentRepository;
  @Autowired PublishedAssignmentsService publishedAssignmentsService;

  @Operation(
      summary = "A recruitment's published assignments",
      description =
          "layout=course gives one row per course with the people assigned to it; layout=student"
              + " gives one row per TA or ULA with their course; layout=first-time-ula gives one"
              + " row per first-time ULA on a ULA recruitment. Admins get the table whether or not the"
              + " assignments are published (published says which); for anyone else, 400 while"
              + " the recruitment's assignments are not published. 400 for another layout; 404 for"
              + " a recruitment that does not exist.")
  @PreAuthorize("hasAnyRole('ROLE_ADMIN', 'ROLE_INSTRUCTOR')")
  @GetMapping("")
  public PublishedAssignmentsService.Table table(
      @Parameter(name = "recruitmentId") @RequestParam Long recruitmentId,
      @Parameter(name = "layout", description = "course, student, or first-time-ula") @RequestParam
          String layout) {
    return publishedAssignmentsService.table(recruitmentOf(recruitmentId), layout, isAdmin());
  }

  @Operation(
      summary = "Download a recruitment's published assignments as CSV",
      description =
          "The same table as the JSON endpoint, in the same layout, every cell quoted, with the"
              + " course in the fixed-width form that sorts in course order (issue #584); refused"
              + " the same way while the assignments are not published.")
  @PreAuthorize("hasAnyRole('ROLE_ADMIN', 'ROLE_INSTRUCTOR')")
  @GetMapping(value = "/csv", produces = "text/csv")
  public ResponseEntity<String> csv(
      @Parameter(name = "recruitmentId") @RequestParam Long recruitmentId,
      @Parameter(name = "layout", description = "course, student, or first-time-ula") @RequestParam
          String layout) {
    String body = publishedAssignmentsService.csv(recruitmentOf(recruitmentId), layout, isAdmin());
    return ResponseEntity.ok()
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            "attachment; filename=\"assignments-%d-%s.csv\"".formatted(recruitmentId, layout))
        .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
        .body(body);
  }

  /** The recruitment; refused to an instructor while the admin has hidden it (issue #496). */
  private Recruitment recruitmentOf(Long recruitmentId) {
    Recruitment recruitment =
        recruitmentRepository
            .findById(recruitmentId)
            .orElseThrow(() -> new EntityNotFoundException(Recruitment.class, recruitmentId));
    if (!RecruitmentVisibility.visibleTo(recruitment, isAdmin())) {
      throw new ForbiddenException(RecruitmentVisibility.HIDDEN);
    }
    return recruitment;
  }
}
