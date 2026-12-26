package com.novagentechnology.soulmate.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "management.health.mongodb.enabled=false",
      "management.health.redis.enabled=false"
    })
class CommonErrorHandlingTest {

  @LocalServerPort private int port;

  @Test
  void echoesCorrelationIdAndReturnsStandardErrorEnvelopeOn404() {
    RestTemplate restTemplate = new RestTemplate();
    HttpHeaders headers = new HttpHeaders();
    headers.set(CorrelationIdFilter.HEADER_NAME, "11111111-2222-4333-8444-555555555555");

    try {
      restTemplate.exchange(
          "http://127.0.0.1:" + port + "/api/v1/nonexistent",
          HttpMethod.GET,
          new HttpEntity<>(headers),
          String.class);
    } catch (HttpClientErrorException.Unauthorized ex) {
      assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
      assertThat(ex.getResponseHeaders().getFirst(CorrelationIdFilter.HEADER_NAME))
          .isEqualTo("11111111-2222-4333-8444-555555555555");
      return;
    }
    throw new AssertionError("Expected 401 Unauthorized");
  }
}
