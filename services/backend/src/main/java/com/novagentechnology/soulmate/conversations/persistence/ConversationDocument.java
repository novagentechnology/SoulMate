package com.novagentechnology.soulmate.conversations.persistence;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("conversations")
public record ConversationDocument(
    @Id String id,
    String type,
    String canonicalPrivateKey,
    String title,
    int memberCount,
    long lastMessageSeq,
    Instant lastMessageAt,
    boolean e2eeEnabled,
    String createdBy,
    Instant createdAt,
    Instant updatedAt) {}
