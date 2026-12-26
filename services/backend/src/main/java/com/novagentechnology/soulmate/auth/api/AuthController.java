package com.novagentechnology.soulmate.auth.api;

import com.novagentechnology.soulmate.auth.otp.OtpService;
import com.novagentechnology.soulmate.auth.persistence.SessionDocument;
import com.novagentechnology.soulmate.auth.persistence.SessionRepository;
import com.novagentechnology.soulmate.auth.security.JwtService;
import com.novagentechnology.soulmate.devices.persistence.DeviceDocument;
import com.novagentechnology.soulmate.devices.persistence.DeviceRepository;
import com.novagentechnology.soulmate.users.persistence.UserDocument;
import com.novagentechnology.soulmate.users.persistence.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

  private final OtpService otpService;
  private final UserRepository userRepository;
  private final DeviceRepository deviceRepository;
  private final SessionRepository sessionRepository;
  private final JwtService jwtService;
  private final SecureRandom secureRandom = new SecureRandom();

  public AuthController(
      OtpService otpService,
      UserRepository userRepository,
      DeviceRepository deviceRepository,
      SessionRepository sessionRepository,
      JwtService jwtService) {
    this.otpService = otpService;
    this.userRepository = userRepository;
    this.deviceRepository = deviceRepository;
    this.sessionRepository = sessionRepository;
    this.jwtService = jwtService;
  }

  public record OtpRequest(String phoneE164) {}

  public record OtpVerifyRequest(
      String phoneE164, String otp, String deviceName, String platform) {}

  public record RefreshRequest(String refreshToken, String deviceId) {}

  public record AuthResponse(
      String accessToken, String refreshToken, String userId, String deviceId) {}

  @PostMapping("/otp/request")
  public ResponseEntity<Void> requestOtp(
      @RequestBody OtpRequest request, HttpServletRequest httpRequest) {
    if (request == null || request.phoneE164() == null || request.phoneE164().isBlank()) {
      throw new IllegalArgumentException("phoneE164 is required");
    }
    otpService.requestOtp(request.phoneE164().trim(), httpRequest.getRemoteAddr());
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/otp/verify")
  public ResponseEntity<AuthResponse> verifyOtp(@RequestBody OtpVerifyRequest request) {
    if (request == null || request.phoneE164() == null || request.otp() == null) {
      throw new IllegalArgumentException("phoneE164 and otp are required");
    }
    String phone = request.phoneE164().trim();
    if (!otpService.verifyOtp(phone, request.otp().trim())) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "OTP_INVALID");
    }

    Instant now = Instant.now();
    UserDocument user =
        userRepository
            .findByPhoneE164(phone)
            .orElseGet(
                () ->
                    userRepository.save(
                        new UserDocument(
                            UUID.randomUUID().toString(),
                            phone,
                            sha256Hex(phone),
                            null,
                            "SoulMate User",
                            List.of("ROLE_USER"),
                            "ACTIVE",
                            now,
                            now)));

    String deviceId = UUID.randomUUID().toString();
    deviceRepository.save(
        new DeviceDocument(
            deviceId,
            user.id(),
            request.platform() != null ? request.platform() : "ANDROID",
            request.deviceName() != null ? request.deviceName() : "Mobile Device",
            null,
            "ACTIVE",
            now,
            now));

    byte[] rawRefresh = new byte[32];
    secureRandom.nextBytes(rawRefresh);
    String refreshToken = Base64.getUrlEncoder().withoutPadding().encodeToString(rawRefresh);

    sessionRepository.save(
        new SessionDocument(
            UUID.randomUUID().toString(),
            user.id(),
            deviceId,
            UUID.randomUUID().toString(),
            sha256Hex(refreshToken),
            null,
            "ACTIVE",
            now.plusSeconds(30L * 86400L),
            now,
            now));

    String accessToken = jwtService.issueAccessToken(user.id(), deviceId, user.roles());
    return ResponseEntity.ok(new AuthResponse(accessToken, refreshToken, user.id(), deviceId));
  }

  @PostMapping("/token/refresh")
  public ResponseEntity<AuthResponse> refreshToken(@RequestBody RefreshRequest request) {
    if (request == null || request.refreshToken() == null || request.deviceId() == null) {
      throw new IllegalArgumentException("refreshToken and deviceId are required");
    }

    String presentedHash = sha256Hex(request.refreshToken().trim());
    Instant now = Instant.now();

    SessionDocument session =
        sessionRepository
            .findByRefreshTokenHash(presentedHash)
            .orElseGet(
                () -> {
                  sessionRepository.findAll().stream()
                      .filter(s -> presentedHash.equals(s.previousTokenHash()))
                      .findFirst()
                      .ifPresent(compromised -> revokeFamily(compromised.familyId(), now));
                  throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "TOKEN_INVALID");
                });

    if (!"ACTIVE".equals(session.status())
        || session.expiresAt().isBefore(now)
        || !request.deviceId().equals(session.deviceId())) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "SESSION_REVOKED");
    }

    byte[] rawRefresh = new byte[32];
    secureRandom.nextBytes(rawRefresh);
    String nextRefreshToken = Base64.getUrlEncoder().withoutPadding().encodeToString(rawRefresh);

    sessionRepository.save(
        new SessionDocument(
            session.id(),
            session.userId(),
            session.deviceId(),
            session.familyId(),
            sha256Hex(nextRefreshToken),
            presentedHash,
            "ACTIVE",
            now.plusSeconds(30L * 86400L),
            session.createdAt(),
            now));

    UserDocument user =
        userRepository
            .findById(session.userId())
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "USER_MISSING"));

    String accessToken = jwtService.issueAccessToken(user.id(), session.deviceId(), user.roles());
    return ResponseEntity.ok(
        new AuthResponse(accessToken, nextRefreshToken, user.id(), session.deviceId()));
  }

  private void revokeFamily(String familyId, Instant now) {
    List<SessionDocument> family = sessionRepository.findByFamilyId(familyId);
    for (SessionDocument s : family) {
      sessionRepository.save(
          new SessionDocument(
              s.id(),
              s.userId(),
              s.deviceId(),
              s.familyId(),
              s.refreshTokenHash(),
              s.previousTokenHash(),
              "REVOKED",
              s.expiresAt(),
              s.createdAt(),
              now));
    }
  }

  private static String sha256Hex(String input) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (NoSuchAlgorithmException ex) {
      throw new IllegalStateException("SHA-256 unavailable", ex);
    }
  }
}
