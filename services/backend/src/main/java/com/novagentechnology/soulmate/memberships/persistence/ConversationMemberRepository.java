package com.novagentechnology.soulmate.memberships.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ConversationMemberRepository
    extends MongoRepository<ConversationMemberDocument, String> {
  List<ConversationMemberDocument> findByUserIdAndStatusOrderByLastMessageAtDesc(
      String userId, String status);

  Optional<ConversationMemberDocument> findByConversationIdAndUserId(
      String conversationId, String userId);
}
