package com.novagentechnology.soulmate.auth.persistence;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("sessions")
public record SessionDocument(
    @Id String id,
    String userId,
    String deviceId,
    String familyId,
    String refreshTokenHash,
    String previousTokenHash,
    String status,
    Instant expiresAt,
    Instant createdAt,
    Instant lastRefreshedAt) {}
