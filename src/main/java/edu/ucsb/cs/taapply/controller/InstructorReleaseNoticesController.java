package edu.ucsb.cs.taapply.controller;

import edu.ucsb.cs.taapply.entity.InstructorReleaseNoticeVersion;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.errors.EntityNotFoundException;
import edu.ucsb.cs.taapply.repository.InstructorReleaseNoticeVersionRepository;
import edu.ucsb.cs.taapply.time.AppTime;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The "Notices for releasing TA/ULA Assignments to Instructors" text (issue #579), kept as an
 * append-only history of versions per recruitment type, like the notices. The assignments page gets
 * the current text with its table (see {@link AssignmentsController}); admins read the history here
 * and append.
 */
@Tag(name = "InstructorReleaseNotices")
@RequestMapping("/api")
@RestController
@Slf4j
public class InstructorReleaseNoticesController extends ApiController {

  @Autowired InstructorReleaseNoticeVersionRepository repository;

  /** The body of a save: the new text. */
  public static record NoticeContent(String content) {}

  @Operation(
      summary = "The current notice for a recruitment type, as a list of zero or one",
      description =
          "The most recently saved version for TA or ULA. An empty list means every version has"
              + " been removed by hand, in which case the assignments page shows no notice.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/instructorReleaseNotices/current")
  public List<InstructorReleaseNoticeVersion> current(
      @Parameter(name = "type") @RequestParam RecruitmentType type) {
    return repository.findFirstByTypeOrderByIdDesc(type).stream().toList();
  }

  @Operation(summary = "One saved version by id")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/instructorReleaseNotices")
  public InstructorReleaseNoticeVersion byId(@Parameter(name = "id") @RequestParam Long id) {
    return repository
        .findById(id)
        .orElseThrow(() -> new EntityNotFoundException(InstructorReleaseNoticeVersion.class, id));
  }

  @Operation(summary = "Every saved version for a recruitment type, newest first")
  @PreAuthorize("hasRole('ROLE_ADMIN')")
  @GetMapping("/admin/instructorReleaseNotices/all")
  public List<InstructorReleaseNoticeVersion> history(
      @Parameter(name = "type") @RequestParam RecruitmentType type) {
    return repository.findAllByTypeOrderByIdDesc(type);
  }

  @Operation(
      summary = "Save a new version of the notice for a recruitment type",
      description =
          "Every save is a new version with its own id and timestamp; earlier versions are kept."
              + " 400 if the text is blank.")
  @PreAuthorize("hasRole('ROLE_ADMIN')")
  @PostMapping("/admin/instructorReleaseNotices")
  public InstructorReleaseNoticeVersion save(
      @Parameter(name = "type") @RequestParam RecruitmentType type,
      @RequestBody NoticeContent body) {
    String content = body.content() == null ? "" : body.content().strip();
    if (content.isEmpty()) {
      throw new IllegalArgumentException("The notice text cannot be blank");
    }
    InstructorReleaseNoticeVersion version =
        InstructorReleaseNoticeVersion.builder()
            .type(type)
            .content(content)
            .createdAt(AppTime.now())
            .build();
    return repository.save(version);
  }
}
