package edu.ucsb.cs.taapply.repository;

import edu.ucsb.cs.taapply.entity.InstructorReleaseNoticeVersion;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface InstructorReleaseNoticeVersionRepository
    extends CrudRepository<InstructorReleaseNoticeVersion, Long> {

  /** The version currently shown on the assignments pages of this type: the most recently saved. */
  Optional<InstructorReleaseNoticeVersion> findFirstByTypeOrderByIdDesc(RecruitmentType type);

  /** Every version of this type, newest first. */
  List<InstructorReleaseNoticeVersion> findAllByTypeOrderByIdDesc(RecruitmentType type);
}
