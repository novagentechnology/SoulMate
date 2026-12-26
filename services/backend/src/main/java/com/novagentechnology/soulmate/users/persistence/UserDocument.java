package com.novagentechnology.soulmate.users.persistence;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("users")
public record UserDocument(
    @Id String id,
    String phoneE164,
    String phoneHash,
    String username,
    String displayName,
    List<String> roles,
    String accountStatus,
    Instant createdAt,
    Instant updatedAt) {}
