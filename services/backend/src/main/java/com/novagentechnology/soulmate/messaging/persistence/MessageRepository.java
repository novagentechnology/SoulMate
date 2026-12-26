package com.novagentechnology.soulmate.messaging.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface MessageRepository extends MongoRepository<MessageDocument, String> {
  Optional<MessageDocument> findByConversationIdAndSenderIdAndClientMessageId(
      String conversationId, String senderId, String clientMessageId);

  List<MessageDocument> findByConversationIdOrderBySequenceDesc(String conversationId);
}
