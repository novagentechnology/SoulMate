package com.novagentechnology.soulmate.contacts.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.novagentechnology.soulmate.auth.api.AuthController;
import com.novagentechnology.soulmate.auth.otp.OtpService;
import com.novagentechnology.soulmate.users.persistence.UserDocument;
import com.novagentechnology.soulmate.users.persistence.UserRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
class ContactsAndBlockingIntegrationTest {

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
  @Autowired private UserRepository userRepository;

  @Test
  void discoversContactsAndExcludesBlockedUsersFromSearch() {
    Instant now = Instant.now();
    String peerId = UUID.randomUUID().toString();
    userRepository.save(
        new UserDocument(
            peerId,
            "+94771112222",
            "hash_peer_1",
            "sathurjan",
            "Sathurjan",
            List.of("ROLE_USER"),
            "ACTIVE",
            now,
            now));

    RestTemplate restTemplate = new RestTemplate();
    String baseUrl = "http://127.0.0.1:" + port + "/api/v1";
    String phone = "+94773334444";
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

    ResponseEntity<ContactsController.ContactMatch[]> discovered =
        restTemplate.exchange(
            baseUrl + "/contacts/discover",
            HttpMethod.POST,
            new HttpEntity<>(
                new ContactsController.DiscoverRequest(List.of("hash_peer_1")), headers),
            ContactsController.ContactMatch[].class);
    assertThat(discovered.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(discovered.getBody()).hasSize(1);

    restTemplate.exchange(
        baseUrl + "/blocks/" + peerId, HttpMethod.POST, new HttpEntity<>(headers), Void.class);

    ResponseEntity<ContactsController.ContactMatch[]> searchAfterBlock =
        restTemplate.exchange(
            baseUrl + "/users/search?q=sat",
            HttpMethod.GET,
            new HttpEntity<>(headers),
            ContactsController.ContactMatch[].class);
    assertThat(searchAfterBlock.getBody()).isEmpty();
  }
}
