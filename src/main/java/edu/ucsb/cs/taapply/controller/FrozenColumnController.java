package edu.ucsb.cs.taapply.controller;

import edu.ucsb.cs.taapply.entity.FrozenColumn;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.errors.EntityNotFoundException;
import edu.ucsb.cs.taapply.repository.FrozenColumnRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * How far the columns of a recruitment's tables are frozen (issue #525): the column through which
 * the table's columns, counted from its left edge, stay put while the rest scroll sideways. The
 * frontend asks for the boundary when a page opens, sets it when an admin clicks a heading's
 * "freeze" link and clears it on "unfreeze"; every call answers with the boundary as it now stands.
 * It is kept per table and recruitment like the hidden columns ({@link HiddenColumnsController}),
 * so it follows the admin across visits and browsers.
 */
@Tag(name = "Frozen columns")
@RequestMapping("/api/admin/frozencolumn")
@RestController
public class FrozenColumnController extends ApiController {

  /** The longest table key or column id a row holds: the length of both of its text columns. */
  static final int MAX_ID_LENGTH = 64;

  /**
   * The answer of every call: the id of the rightmost frozen column, null when nothing is frozen.
   */
  public record FrozenThrough(String columnId) {}

  @Autowired FrozenColumnRepository frozenColumnRepository;
  @Autowired RecruitmentRepository recruitmentRepository;

  @Operation(
      summary = "The column through which one of a recruitment's tables is frozen",
      description = "columnId is null when the table has no frozen columns.")
  @PreAuthorize("hasRole('ROLE_ADMIN')")
  @GetMapping("")
  public FrozenThrough frozenThrough(
      @Parameter(name = "tableKey") @RequestParam String tableKey,
      @Parameter(name = "recruitmentId") @RequestParam Long recruitmentId) {
    requireRecruitment(recruitmentId);
    return frozenColumnRepository
        .findByTableKeyAndRecruitmentId(tableKey, recruitmentId)
        .map(row -> new FrozenThrough(row.getColumnId()))
        .orElseGet(() -> new FrozenThrough(null));
  }

  @Operation(
      summary = "Freeze one of a recruitment's tables from its left edge through a column",
      description =
          "Replaces the boundary the table had, if any: a table has one boundary. Returns the"
              + " boundary now in force. A blank tableKey or columnId, or one longer than 64"
              + " characters, is refused with a 400.")
  @PreAuthorize("hasRole('ROLE_ADMIN')")
  @PutMapping("")
  public FrozenThrough freezeThrough(
      @Parameter(name = "tableKey") @RequestParam String tableKey,
      @Parameter(name = "recruitmentId") @RequestParam Long recruitmentId,
      @Parameter(name = "columnId", description = "The rightmost column to freeze") @RequestParam
          String columnId) {
    requireStorable("tableKey", tableKey);
    requireStorable("columnId", columnId);
    requireRecruitment(recruitmentId);
    FrozenColumn row =
        frozenColumnRepository
            .findByTableKeyAndRecruitmentId(tableKey, recruitmentId)
            .orElseGet(
                () ->
                    FrozenColumn.builder().tableKey(tableKey).recruitmentId(recruitmentId).build());
    row.setColumnId(columnId);
    frozenColumnRepository.save(row);
    return new FrozenThrough(columnId);
  }

  @Operation(
      summary = "Unfreeze every column of one of a recruitment's tables",
      description = "Unfreezing a table with no frozen columns changes nothing.")
  @PreAuthorize("hasRole('ROLE_ADMIN')")
  @DeleteMapping("")
  public FrozenThrough unfreeze(
      @Parameter(name = "tableKey") @RequestParam String tableKey,
      @Parameter(name = "recruitmentId") @RequestParam Long recruitmentId) {
    requireRecruitment(recruitmentId);
    frozenColumnRepository
        .findByTableKeyAndRecruitmentId(tableKey, recruitmentId)
        .ifPresent(frozenColumnRepository::delete);
    return new FrozenThrough(null);
  }

  /** A value the table can hold: not blank, and no longer than its column. */
  private static void requireStorable(String name, String value) {
    if (value.isBlank() || value.length() > MAX_ID_LENGTH) {
      throw new IllegalArgumentException(
          "%s must be between 1 and %d characters".formatted(name, MAX_ID_LENGTH));
    }
  }

  private void requireRecruitment(Long recruitmentId) {
    recruitmentRepository
        .findById(recruitmentId)
        .orElseThrow(() -> new EntityNotFoundException(Recruitment.class, recruitmentId));
  }
}
