package com.novagentechnology.soulmate.users.api;

import com.novagentechnology.soulmate.users.persistence.UserDocument;
import com.novagentechnology.soulmate.users.persistence.UserRepository;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

  private final UserRepository userRepository;

  public UserController(UserRepository userRepository) {
    this.userRepository = userRepository;
  }

  public record UpdateProfileRequest(String displayName, String username) {}

  public record UserProfileResponse(
      String userId, String phoneE164, String username, String displayName, String accountStatus) {}

  @GetMapping("/me")
  public ResponseEntity<UserProfileResponse> getMe(@AuthenticationPrincipal Jwt jwt) {
    UserDocument user = findUser(jwt.getSubject());
    return ResponseEntity.ok(toResponse(user));
  }

  @PatchMapping("/me")
  public ResponseEntity<UserProfileResponse> updateMe(
      @AuthenticationPrincipal Jwt jwt, @RequestBody UpdateProfileRequest request) {
    UserDocument user = findUser(jwt.getSubject());
    String displayName =
        (request != null && request.displayName() != null && !request.displayName().isBlank())
            ? request.displayName().trim()
            : user.displayName();
    String username =
        (request != null && request.username() != null && !request.username().isBlank())
            ? request.username().trim().toLowerCase()
            : user.username();

    UserDocument updated =
        userRepository.save(
            new UserDocument(
                user.id(),
                user.phoneE164(),
                user.phoneHash(),
                username,
                displayName,
                user.roles(),
                user.accountStatus(),
                user.createdAt(),
                Instant.now()));
    return ResponseEntity.ok(toResponse(updated));
  }

  private UserDocument findUser(String userId) {
    return userRepository
        .findById(userId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND"));
  }

  private static UserProfileResponse toResponse(UserDocument u) {
    return new UserProfileResponse(
        u.id(), u.phoneE164(), u.username(), u.displayName(), u.accountStatus());
  }
}
