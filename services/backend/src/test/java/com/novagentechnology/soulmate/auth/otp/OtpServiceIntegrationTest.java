package com.novagentechnology.soulmate.auth.otp;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest
@Testcontainers
class OtpServiceIntegrationTest {

  @Container
  static final GenericContainer<?> REDIS =
      new GenericContainer<>("redis:8.0.2-alpine").withExposedPorts(6379);

  @DynamicPropertySource
  static void redisProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.data.redis.host", REDIS::getHost);
    registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
  }

  @Autowired private OtpService otpService;

  @Test
  void enforcesHmacVerificationOneTimeUseResendInvalidationAndRateLimits() {
    String phone = "+94771234567";
    String firstOtp = otpService.requestOtp(phone, "127.0.0.1");
    String secondOtp = otpService.requestOtp(phone, "127.0.0.1");

    assertThat(otpService.verifyOtp(phone, firstOtp)).isFalse();
    assertThat(otpService.verifyOtp(phone, "000000")).isFalse();
    assertThat(otpService.verifyOtp(phone, secondOtp)).isTrue();
    assertThat(otpService.verifyOtp(phone, secondOtp)).isFalse();

    otpService.requestOtp(phone, "127.0.0.1");
    assertThatThrownBy(() -> otpService.requestOtp(phone, "127.0.0.1"))
        .isInstanceOf(IllegalStateException.class)
        .hasMessage("RATE_LIMIT_EXCEEDED");
  }
}
