package edu.ucsb.cs.taapply.repository;

import edu.ucsb.cs.taapply.entity.FrozenColumn;
import java.util.Optional;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface FrozenColumnRepository extends CrudRepository<FrozenColumn, Long> {
  Optional<FrozenColumn> findByTableKeyAndRecruitmentId(String tableKey, Long recruitmentId);
}
