package com.novagentechnology.soulmate.messaging.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.novagentechnology.soulmate.auth.api.AuthController;
import com.novagentechnology.soulmate.auth.otp.OtpService;
import com.novagentechnology.soulmate.conversations.api.ConversationController;
import com.novagentechnology.soulmate.conversations.persistence.ConversationDocument;
import com.novagentechnology.soulmate.memberships.persistence.ConversationMemberDocument;
import com.novagentechnology.soulmate.memberships.persistence.ConversationMemberRepository;
import com.novagentechnology.soulmate.messaging.persistence.MessageDocument;
import java.time.Instant;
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
class MessageAuthorizationIntegrationTest {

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
  @Autowired private ConversationMemberRepository memberRepository;

  @Test
  void enforcesActiveMembershipOnMessageRetrieval() {
    RestTemplate restTemplate = new RestTemplate();
    String baseUrl = "http://127.0.0.1:" + port + "/api/v1";

    AuthController.AuthResponse memberAuth = authenticate(restTemplate, baseUrl, "+94771110001");
    AuthController.AuthResponse outsiderAuth = authenticate(restTemplate, baseUrl, "+94771110002");

    HttpHeaders memberHeaders = bearer(memberAuth.accessToken());
    HttpHeaders outsiderHeaders = bearer(outsiderAuth.accessToken());

    ConversationDocument conv =
        restTemplate
            .exchange(
                baseUrl + "/conversations/private",
                HttpMethod.POST,
                new HttpEntity<>(
                    new ConversationController.PrivateConversationRequest(
                        UUID.randomUUID().toString()),
                    memberHeaders),
                ConversationDocument.class)
            .getBody();
    assertThat(conv).isNotNull();

    restTemplate.exchange(
        baseUrl + "/conversations/" + conv.id() + "/messages",
        HttpMethod.POST,
        new HttpEntity<>(
            new MessageController.SendMessageRequest(
                UUID.randomUUID().toString(), "TEXT", "secret_cipher"),
            memberHeaders),
        MessageDocument.class);

    ResponseEntity<MessageDocument[]> ok =
        restTemplate.exchange(
            baseUrl + "/conversations/" + conv.id() + "/messages",
            HttpMethod.GET,
            new HttpEntity<>(memberHeaders),
            MessageDocument[].class);
    assertThat(ok.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(ok.getBody()).hasSize(1);

    try {
      restTemplate.exchange(
          baseUrl + "/conversations/" + conv.id() + "/messages",
          HttpMethod.GET,
          new HttpEntity<>(outsiderHeaders),
          String.class);
      throw new AssertionError("Expected 403 for non-member");
    } catch (HttpClientErrorException.Forbidden ex) {
      assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    try {
      restTemplate.getForEntity(
          baseUrl + "/conversations/" + conv.id() + "/messages", String.class);
      throw new AssertionError("Expected 401 for unauthenticated");
    } catch (HttpClientErrorException.Unauthorized ex) {
      assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    ConversationMemberDocument membership =
        memberRepository
            .findByConversationIdAndUserId(conv.id(), memberAuth.userId())
            .orElseThrow();
    memberRepository.save(
        new ConversationMemberDocument(
            membership.id(),
            membership.conversationId(),
            membership.userId(),
            membership.role(),
            "REMOVED",
            membership.joinedAt(),
            membership.historyVisibleFromSeq(),
            membership.lastReadSeq(),
            membership.unreadCount(),
            Instant.now()));

    try {
      restTemplate.exchange(
          baseUrl + "/conversations/" + conv.id() + "/messages",
          HttpMethod.GET,
          new HttpEntity<>(memberHeaders),
          String.class);
      throw new AssertionError("Expected 403 for removed member");
    } catch (HttpClientErrorException.Forbidden ex) {
      assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }
  }

  private AuthController.AuthResponse authenticate(
      RestTemplate restTemplate, String baseUrl, String phone) {
    String otp = otpService.requestOtp(phone, "127.0.0.1");
    return restTemplate
        .postForEntity(
            baseUrl + "/auth/otp/verify",
            new AuthController.OtpVerifyRequest(phone, otp, "Pixel", "ANDROID"),
            AuthController.AuthResponse.class)
        .getBody();
  }

  private static HttpHeaders bearer(String token) {
    HttpHeaders headers = new HttpHeaders();
    headers.setBearerAuth(token);
    return headers;
  }
}
