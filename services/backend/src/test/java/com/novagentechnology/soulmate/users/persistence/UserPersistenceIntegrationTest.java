package com.novagentechnology.soulmate.users.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.novagentechnology.soulmate.auth.persistence.SessionDocument;
import com.novagentechnology.soulmate.auth.persistence.SessionRepository;
import com.novagentechnology.soulmate.devices.persistence.DeviceDocument;
import com.novagentechnology.soulmate.devices.persistence.DeviceRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = "soulmate.migrations.enabled=true")
@Testcontainers
class UserPersistenceIntegrationTest {

  @Container static final MongoDBContainer MONGO = new MongoDBContainer("mongo:8.0.10");

  @DynamicPropertySource
  static void mongoProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.mongodb.uri", MONGO::getReplicaSetUrl);
  }

  @Autowired private UserRepository userRepository;
  @Autowired private DeviceRepository deviceRepository;
  @Autowired private SessionRepository sessionRepository;

  @Test
  void persistsUserDeviceSessionAndEnforcesUniqueConstraints() {
    Instant now = Instant.now();
    String userId = UUID.randomUUID().toString();
    String deviceId = UUID.randomUUID().toString();

    userRepository.save(
        new UserDocument(
            userId,
            "+94771234567",
            "hash_94771234567",
            "janu",
            "Janu",
            List.of("ROLE_USER"),
            "ACTIVE",
            now,
            now));

    deviceRepository.save(
        new DeviceDocument(deviceId, userId, "ANDROID", "Pixel 9", null, "ACTIVE", now, now));

    sessionRepository.save(
        new SessionDocument(
            UUID.randomUUID().toString(),
            userId,
            deviceId,
            UUID.randomUUID().toString(),
            "rt_hash_1",
            null,
            "ACTIVE",
            now.plusSeconds(86400),
            now,
            now));

    assertThat(userRepository.findByPhoneE164("+94771234567")).isPresent();
    assertThat(deviceRepository.findByUserIdAndStatus(userId, "ACTIVE")).hasSize(1);
    assertThat(sessionRepository.findByRefreshTokenHash("rt_hash_1")).isPresent();

    assertThatThrownBy(
            () ->
                userRepository.save(
                    new UserDocument(
                        UUID.randomUUID().toString(),
                        "+94771234567",
                        "hash_other",
                        null,
                        "Duplicate",
                        List.of("ROLE_USER"),
                        "ACTIVE",
                        now,
                        now)))
        .isInstanceOf(DuplicateKeyException.class);
  }
}
