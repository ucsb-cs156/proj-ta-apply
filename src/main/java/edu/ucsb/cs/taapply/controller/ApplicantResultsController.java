package edu.ucsb.cs.taapply.controller;

import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.errors.EntityNotFoundException;
import edu.ucsb.cs.taapply.models.ApplicantResultDto;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import edu.ucsb.cs.taapply.services.ApplicantResultsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Release Results to Applicants (issue #609): each applicant's own outcomes, and what the admin's
 * Release Results modal shows. Releasing and hiding are {@code PUT
 * /api/admin/recruitments/resultsReleased} in {@link RecruitmentsController}.
 */
@Tag(name = "Applicant results")
@RequestMapping("/api")
@RestController
public class ApplicantResultsController extends ApiController {

  @Autowired ApplicantResultsService applicantResultsService;
  @Autowired RecruitmentRepository recruitmentRepository;

  @Operation(
      summary = "The current user's released results",
      description =
          "One per live application whose recruitment's results have been released to applicants:"
              + " whether it was offered a position, and if so the lecture, its instructor and"
              + " times, and its sections (null if the UCSB API could not be reached). Empty when"
              + " no results are released.")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/results/mine")
  public List<ApplicantResultDto> mine() {
    return applicantResultsService.mine(getCurrentUser().getUser().getEmail());
  }

  @Operation(
      summary = "What releasing (or hiding) a recruitment's results will show applicants",
      description =
          "For the Release Results modal: whether the results are released now, how many"
              + " applicants see a position and how many see \"No offer\", a real example of each,"
              + " the notice to instructors that releasing takes down, and the prerequisite still to"
              + " meet. 404 for an unknown recruitment.")
  @PreAuthorize("hasRole('ROLE_ADMIN')")
  @GetMapping("/admin/recruitments/{id}/results/preview")
  public ApplicantResultsService.Preview preview(@PathVariable Long id) {
    Recruitment recruitment =
        recruitmentRepository
            .findById(id)
            .orElseThrow(() -> new EntityNotFoundException(Recruitment.class, id));
    return applicantResultsService.preview(recruitment);
  }
}
