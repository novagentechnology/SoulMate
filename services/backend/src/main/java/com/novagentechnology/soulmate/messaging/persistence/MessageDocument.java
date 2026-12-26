package com.novagentechnology.soulmate.messaging.persistence;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("messages")
public record MessageDocument(
    @Id String id,
    String conversationId,
    long sequence,
    String senderId,
    String clientMessageId,
    String messageType,
    String ciphertext,
    Instant createdAt) {}
