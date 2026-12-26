package com.novagentechnology.soulmate.contacts.persistence;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface BlockRepository extends MongoRepository<BlockDocument, String> {
  List<BlockDocument> findByBlockerId(String blockerId);

  boolean existsByBlockerIdAndBlockedId(String blockerId, String blockedId);

  void deleteByBlockerIdAndBlockedId(String blockerId, String blockedId);
}
