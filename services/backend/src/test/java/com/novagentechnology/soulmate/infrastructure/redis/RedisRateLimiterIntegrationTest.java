package com.novagentechnology.soulmate.infrastructure.redis;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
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
class RedisRateLimiterIntegrationTest {

  @Container
  static final GenericContainer<?> REDIS =
      new GenericContainer<>("redis:8.0.2-alpine").withExposedPorts(6379);

  @DynamicPropertySource
  static void redisProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.data.redis.host", REDIS::getHost);
    registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
  }

  @Autowired private RedisRateLimiter rateLimiter;

  @Test
  void enforcesLimitPerScopeAndResetsAfterWindow() throws InterruptedException {
    Duration window = Duration.ofMillis(400);

    assertThat(rateLimiter.tryAcquire("otp", "user-1", 2, window)).isTrue();
    assertThat(rateLimiter.tryAcquire("otp", "user-1", 2, window)).isTrue();
    assertThat(rateLimiter.tryAcquire("otp", "user-1", 2, window)).isFalse();

    assertThat(rateLimiter.tryAcquire("otp", "user-2", 2, window)).isTrue();

    Thread.sleep(450);
    assertThat(rateLimiter.tryAcquire("otp", "user-1", 2, window)).isTrue();
  }
}
