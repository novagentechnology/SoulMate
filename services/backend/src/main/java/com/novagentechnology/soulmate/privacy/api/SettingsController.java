package com.novagentechnology.soulmate.privacy.api;

import com.novagentechnology.soulmate.privacy.persistence.UserSettingsDocument;
import com.novagentechnology.soulmate.privacy.persistence.UserSettingsRepository;
import java.time.Instant;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/settings")
public class SettingsController {

  private final UserSettingsRepository settingsRepository;

  public SettingsController(UserSettingsRepository settingsRepository) {
    this.settingsRepository = settingsRepository;
  }

  public record UpdateSettingsRequest(
      Boolean readReceiptsEnabled,
      Boolean messagePreviewsEnabled,
      Boolean aiAssistantOptIn,
      String aiConsentVersion) {}

  @GetMapping
  public ResponseEntity<UserSettingsDocument> getSettings(@AuthenticationPrincipal Jwt jwt) {
    String userId = jwt.getSubject();
    UserSettingsDocument settings =
        settingsRepository
            .findById(userId)
            .orElseGet(() -> settingsRepository.save(UserSettingsDocument.defaults(userId)));
    return ResponseEntity.ok(settings);
  }

  @PatchMapping
  public ResponseEntity<UserSettingsDocument> updateSettings(
      @AuthenticationPrincipal Jwt jwt, @RequestBody UpdateSettingsRequest request) {
    String userId = jwt.getSubject();
    UserSettingsDocument current =
        settingsRepository.findById(userId).orElseGet(() -> UserSettingsDocument.defaults(userId));

    UserSettingsDocument updated =
        settingsRepository.save(
            new UserSettingsDocument(
                userId,
                request != null && request.readReceiptsEnabled() != null
                    ? request.readReceiptsEnabled()
                    : current.readReceiptsEnabled(),
                request != null && request.messagePreviewsEnabled() != null
                    ? request.messagePreviewsEnabled()
                    : current.messagePreviewsEnabled(),
                request != null && request.aiAssistantOptIn() != null
                    ? request.aiAssistantOptIn()
                    : current.aiAssistantOptIn(),
                request != null && request.aiConsentVersion() != null
                    ? request.aiConsentVersion()
                    : current.aiConsentVersion(),
                Instant.now()));
    return ResponseEntity.ok(updated);
  }
}
