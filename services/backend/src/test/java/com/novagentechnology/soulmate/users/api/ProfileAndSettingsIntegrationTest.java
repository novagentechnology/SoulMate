package com.novagentechnology.soulmate.users.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.novagentechnology.soulmate.auth.api.AuthController;
import com.novagentechnology.soulmate.auth.otp.OtpService;
import com.novagentechnology.soulmate.privacy.api.SettingsController;
import com.novagentechnology.soulmate.privacy.persistence.UserSettingsDocument;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.client.RestTemplate;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "soulmate.migrations.enabled=true")
@Testcontainers
class ProfileAndSettingsIntegrationTest {

  @Container static final MongoDBContainer MONGO = new MongoDBContainer("mongo:8.0.10");

  @Container
  static final GenericContainer<?> REDIS =
      new GenericContainer<>("redis:8.0.2-alpine").withExposedPorts(6379);

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry registry) {
    registry.add("spring.mongodb.uri", MONGO::getReplicaSetUrl);
    registry.add("spring.data.redis.host", REDIS::getHost);
    registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
  }

  @LocalServerPort private int port;
  @Autowired private OtpService otpService;

  @Test
  void authenticatedUserCanReadAndUpdateProfileAndSettings() {
    RestTemplate restTemplate = new RestTemplate(new JdkClientHttpRequestFactory());
    String baseUrl = "http://127.0.0.1:" + port + "/api/v1";
    String phone = "+94778887777";
    String otp = otpService.requestOtp(phone, "127.0.0.1");

    AuthController.AuthResponse auth =
        restTemplate
            .postForEntity(
                baseUrl + "/auth/otp/verify",
                new AuthController.OtpVerifyRequest(phone, otp, "Pixel", "ANDROID"),
                AuthController.AuthResponse.class)
            .getBody();
    assertThat(auth).isNotNull();

    HttpHeaders headers = new HttpHeaders();
    headers.setBearerAuth(auth.accessToken());

    ResponseEntity<UserController.UserProfileResponse> profile =
        restTemplate.exchange(
            baseUrl + "/users/me",
            HttpMethod.GET,
            new HttpEntity<>(headers),
            UserController.UserProfileResponse.class);
    assertThat(profile.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(profile.getBody().phoneE164()).isEqualTo(phone);

    ResponseEntity<UserSettingsDocument> settings =
        restTemplate.exchange(
            baseUrl + "/settings",
            HttpMethod.PATCH,
            new HttpEntity<>(
                new SettingsController.UpdateSettingsRequest(false, null, true, "v1.0"), headers),
            UserSettingsDocument.class);
    assertThat(settings.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(settings.getBody().readReceiptsEnabled()).isFalse();
    assertThat(settings.getBody().aiAssistantOptIn()).isTrue();
    assertThat(settings.getBody().aiConsentVersion()).isEqualTo("v1.0");
  }
}
