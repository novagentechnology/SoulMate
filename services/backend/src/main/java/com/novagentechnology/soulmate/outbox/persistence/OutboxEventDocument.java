package com.novagentechnology.soulmate.outbox.persistence;

import java.time.Instant;
import java.util.Map;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("outbox_events")
public record OutboxEventDocument(
    @Id String id,
    String aggregateType,
    String aggregateId,
    String eventType,
    Map<String, Object> payload,
    String status,
    int attempts,
    String lockedBy,
    Instant lockedUntil,
    Instant nextAttemptAt,
    Instant publishedAt,
    Instant createdAt) {}
