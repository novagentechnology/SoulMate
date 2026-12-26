package com.novagentechnology.soulmate.auth.otp;

import com.novagentechnology.soulmate.infrastructure.redis.RedisRateLimiter;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

@Service
public class OtpService {

  private static final Duration OTP_TTL = Duration.ofMinutes(5);
  private static final Duration RATE_WINDOW = Duration.ofMinutes(10);
  private static final int MAX_ATTEMPTS = 5;

  private final StringRedisTemplate redisTemplate;
  private final RedisRateLimiter rateLimiter;
  private final byte[] hmacSecret;
  private final SecureRandom secureRandom = new SecureRandom();

  public OtpService(
      StringRedisTemplate redisTemplate,
      RedisRateLimiter rateLimiter,
      @Value("${soulmate.auth.otp-hmac-secret:dev-only-otp-hmac-secret-change-me}")
          String hmacSecret) {
    this.redisTemplate = redisTemplate;
    this.rateLimiter = rateLimiter;
    this.hmacSecret = hmacSecret.getBytes(StandardCharsets.UTF_8);
  }

  public String requestOtp(String phoneE164, String clientIp) {
    if (!rateLimiter.tryAcquire("otp:phone", phoneE164, 3, RATE_WINDOW)
        || !rateLimiter.tryAcquire("otp:ip", clientIp, 10, RATE_WINDOW)) {
      throw new IllegalStateException("RATE_LIMIT_EXCEEDED");
    }

    String otp = String.format("%06d", secureRandom.nextInt(1_000_000));
    String challengeId = UUID.randomUUID().toString();
    String mac = computeHmac(challengeId, phoneE164, otp);
    String value = challengeId + "|" + mac + "|0";

    redisTemplate.opsForValue().set(otpKey(phoneE164), value, OTP_TTL);
    return otp;
  }

  public boolean verifyOtp(String phoneE164, String otp) {
    String key = otpKey(phoneE164);
    String stored = redisTemplate.opsForValue().get(key);
    if (stored == null) {
      return false;
    }

    String[] parts = stored.split("\\|");
    if (parts.length != 3) {
      redisTemplate.delete(key);
      return false;
    }

    String challengeId = parts[0];
    String expectedMac = parts[1];
    int attempts = Integer.parseInt(parts[2]);

    if (attempts >= MAX_ATTEMPTS) {
      redisTemplate.delete(key);
      return false;
    }

    String actualMac = computeHmac(challengeId, phoneE164, otp);
    boolean valid =
        MessageDigest.isEqual(
            expectedMac.getBytes(StandardCharsets.UTF_8),
            actualMac.getBytes(StandardCharsets.UTF_8));

    if (valid) {
      redisTemplate.delete(key);
      return true;
    }

    int nextAttempts = attempts + 1;
    if (nextAttempts >= MAX_ATTEMPTS) {
      redisTemplate.delete(key);
    } else {
      redisTemplate
          .opsForValue()
          .set(key, challengeId + "|" + expectedMac + "|" + nextAttempts, OTP_TTL);
    }
    return false;
  }

  private String otpKey(String phoneE164) {
    return "soulmate:otp:" + phoneE164;
  }

  private String computeHmac(String challengeId, String phoneE164, String otp) {
    try {
      Mac mac = Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(hmacSecret, "HmacSHA256"));
      String canonical = "v1|" + challengeId + "|" + phoneE164 + "|LOGIN|" + otp;
      return Base64.getEncoder()
          .encodeToString(mac.doFinal(canonical.getBytes(StandardCharsets.UTF_8)));
    } catch (GeneralSecurityException ex) {
      throw new IllegalStateException("HMAC computation failed", ex);
    }
  }
}
