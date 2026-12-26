package com.novagentechnology.soulmate.privacy.persistence;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("user_settings")
public record UserSettingsDocument(
    @Id String userId,
    boolean readReceiptsEnabled,
    boolean messagePreviewsEnabled,
    boolean aiAssistantOptIn,
    String aiConsentVersion,
    Instant updatedAt) {

  public static UserSettingsDocument defaults(String userId) {
    return new UserSettingsDocument(userId, true, false, false, null, Instant.now());
  }
}
