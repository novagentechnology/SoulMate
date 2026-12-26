package com.novagentechnology.soulmate.devices.persistence;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("devices")
public record DeviceDocument(
    @Id String id,
    String userId,
    String platform,
    String deviceName,
    String fcmToken,
    String status,
    Instant lastActiveAt,
    Instant createdAt) {}
