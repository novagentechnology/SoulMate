package com.novagentechnology.soulmate.memberships.persistence;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("conversation_members")
public record ConversationMemberDocument(
    @Id String id,
    String conversationId,
    String userId,
    String role,
    String status,
    Instant joinedAt,
    long historyVisibleFromSeq,
    long lastReadSeq,
    int unreadCount,
    Instant lastMessageAt) {}
