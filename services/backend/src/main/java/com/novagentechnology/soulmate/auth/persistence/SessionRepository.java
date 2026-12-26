package com.novagentechnology.soulmate.auth.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface SessionRepository extends MongoRepository<SessionDocument, String> {
  Optional<SessionDocument> findByRefreshTokenHash(String refreshTokenHash);

  Optional<SessionDocument> findByPreviousTokenHash(String previousTokenHash);

  List<SessionDocument> findByFamilyId(String familyId);
}
