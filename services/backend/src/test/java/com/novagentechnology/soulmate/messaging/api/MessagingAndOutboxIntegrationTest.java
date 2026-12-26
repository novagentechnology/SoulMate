package com.novagentechnology.soulmate.messaging.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.novagentechnology.soulmate.auth.api.AuthController;
import com.novagentechnology.soulmate.auth.otp.OtpService;
import com.novagentechnology.soulmate.conversations.api.ConversationController;
import com.novagentechnology.soulmate.conversations.persistence.ConversationDocument;
import com.novagentechnology.soulmate.messaging.persistence.MessageDocument;
import com.novagentechnology.soulmate.outbox.persistence.OutboxEventRepository;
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
class MessagingAndOutboxIntegrationTest {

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
  @Autowired private OutboxEventRepository outboxRepository;

  @Test
  void allocatesMonotonicSequenceIdempotentlyAndWritesOutboxEvent() {
    RestTemplate restTemplate = new RestTemplate();
    String baseUrl = "http://127.0.0.1:" + port + "/api/v1";
    String phone = "+94776665555";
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

    ConversationDocument conv =
        restTemplate
            .exchange(
                baseUrl + "/conversations/private",
                HttpMethod.POST,
                new HttpEntity<>(
                    new ConversationController.PrivateConversationRequest(
                        UUID.randomUUID().toString()),
                    headers),
                ConversationDocument.class)
            .getBody();
    assertThat(conv).isNotNull();

    String clientMsgId = UUID.randomUUID().toString();
    ResponseEntity<MessageDocument> first =
        restTemplate.exchange(
            baseUrl + "/conversations/" + conv.id() + "/messages",
            HttpMethod.POST,
            new HttpEntity<>(
                new MessageController.SendMessageRequest(clientMsgId, "TEXT", "ciphertext_v1"),
                headers),
            MessageDocument.class);

    ResponseEntity<MessageDocument> retry =
        restTemplate.exchange(
            baseUrl + "/conversations/" + conv.id() + "/messages",
            HttpMethod.POST,
            new HttpEntity<>(
                new MessageController.SendMessageRequest(clientMsgId, "TEXT", "ciphertext_v1"),
                headers),
            MessageDocument.class);

    assertThat(first.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(first.getBody().sequence()).isEqualTo(1L);
    assertThat(retry.getBody().id()).isEqualTo(first.getBody().id());
    assertThat(retry.getBody().sequence()).isEqualTo(1L);
    assertThat(outboxRepository.findByAggregateId(first.getBody().id())).hasSize(1);
  }
}
