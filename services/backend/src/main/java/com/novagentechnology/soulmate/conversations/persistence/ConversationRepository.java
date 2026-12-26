package com.novagentechnology.soulmate.conversations.persistence;

import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ConversationRepository extends MongoRepository<ConversationDocument, String> {
  Optional<ConversationDocument> findByCanonicalPrivateKey(String canonicalPrivateKey);
}
