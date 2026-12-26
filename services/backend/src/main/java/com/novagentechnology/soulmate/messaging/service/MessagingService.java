package com.novagentechnology.soulmate.messaging.service;

import com.novagentechnology.soulmate.conversations.persistence.ConversationDocument;
import com.novagentechnology.soulmate.memberships.persistence.ConversationMemberRepository;
import com.novagentechnology.soulmate.messaging.persistence.MessageDocument;
import com.novagentechnology.soulmate.messaging.persistence.MessageRepository;
import com.novagentechnology.soulmate.outbox.persistence.OutboxEventDocument;
import com.novagentechnology.soulmate.outbox.persistence.OutboxEventRepository;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MessagingService {

  private final MessageRepository messageRepository;
  private final ConversationMemberRepository memberRepository;
  private final OutboxEventRepository outboxRepository;
  private final MongoTemplate mongoTemplate;

  public MessagingService(
      MessageRepository messageRepository,
      ConversationMemberRepository memberRepository,
      OutboxEventRepository outboxRepository,
      MongoTemplate mongoTemplate) {
    this.messageRepository = messageRepository;
    this.memberRepository = memberRepository;
    this.outboxRepository = outboxRepository;
    this.mongoTemplate = mongoTemplate;
  }

  @Transactional
  public MessageDocument sendMessage(
      String conversationId,
      String senderId,
      String clientMessageId,
      String messageType,
      String ciphertext) {
    memberRepository
        .findByConversationIdAndUserId(conversationId, senderId)
        .filter(m -> "ACTIVE".equals(m.status()))
        .orElseThrow(
            () -> new ResponseStatusException(HttpStatus.FORBIDDEN, "CONVERSATION_FORBIDDEN"));

    Optional<MessageDocument> existing =
        messageRepository.findByConversationIdAndSenderIdAndClientMessageId(
            conversationId, senderId, clientMessageId);
    if (existing.isPresent()) {
      return existing.get();
    }

    Instant now = Instant.now();
    ConversationDocument updatedConv =
        mongoTemplate.findAndModify(
            Query.query(Criteria.where("_id").is(conversationId)),
            new Update().inc("lastMessageSeq", 1L).set("lastMessageAt", now).set("updatedAt", now),
            FindAndModifyOptions.options().returnNew(true),
            ConversationDocument.class);
    if (updatedConv == null) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND");
    }

    MessageDocument saved =
        messageRepository.save(
            new MessageDocument(
                UUID.randomUUID().toString(),
                conversationId,
                updatedConv.lastMessageSeq(),
                senderId,
                clientMessageId,
                messageType,
                ciphertext,
                now));

    outboxRepository.save(
        new OutboxEventDocument(
            UUID.randomUUID().toString(),
            "MESSAGE",
            saved.id(),
            "MESSAGE_CREATED",
            Map.of(
                "messageId", saved.id(),
                "conversationId", conversationId,
                "sequence", saved.sequence()),
            "PENDING",
            0,
            null,
            null,
            now,
            null,
            now));

    return saved;
  }
}
