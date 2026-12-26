package com.novagentechnology.soulmate;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.RestTemplate;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "management.health.mongodb.enabled=false",
      "management.health.redis.enabled=false"
    })
class HealthEndpointIntegrationTest {

  @LocalServerPort private int port;

  @Test
  void actuatorHealthReturnsUp() {
    RestTemplate restTemplate = new RestTemplate();
    ResponseEntity<String> response =
        restTemplate.getForEntity("http://127.0.0.1:" + port + "/actuator/health", String.class);

    assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(response.getBody()).contains("\"status\":\"UP\"");
  }
}
