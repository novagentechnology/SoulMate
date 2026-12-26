package com.novagentechnology.soulmate.contacts.persistence;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("blocks")
public record BlockDocument(@Id String id, String blockerId, String blockedId, Instant createdAt) {}
