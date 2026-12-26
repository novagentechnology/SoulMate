package com.novagentechnology.soulmate.auth.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.novagentechnology.soulmate.auth.otp.OtpService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "soulmate.migrations.enabled=true")
@Testcontainers
class AuthFlowIntegrationTest {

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
  void otpVerifyIssuesJwtAndRejectsInvalidOtp() {
    RestTemplate restTemplate = new RestTemplate();
    String baseUrl = "http://127.0.0.1:" + port + "/api/v1/auth";
    String phone = "+94779998888";

    String otp = otpService.requestOtp(phone, "127.0.0.1");

    try {
      restTemplate.postForEntity(
          baseUrl + "/otp/verify",
          new AuthController.OtpVerifyRequest(phone, "000000", "Pixel", "ANDROID"),
          String.class);
      throw new AssertionError("Expected 401");
    } catch (HttpClientErrorException.Unauthorized ex) {
      assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    ResponseEntity<AuthController.AuthResponse> ok =
        restTemplate.postForEntity(
            baseUrl + "/otp/verify",
            new AuthController.OtpVerifyRequest(phone, otp, "Pixel", "ANDROID"),
            AuthController.AuthResponse.class);

    assertThat(ok.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(ok.getBody()).isNotNull();
    assertThat(ok.getBody().accessToken()).isNotBlank();
    assertThat(ok.getBody().refreshToken()).isNotBlank();
  }
}
