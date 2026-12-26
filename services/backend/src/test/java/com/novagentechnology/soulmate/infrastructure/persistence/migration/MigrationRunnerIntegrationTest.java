package com.novagentechnology.soulmate.infrastructure.persistence.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.mongodb.MongoWriteException;
import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = "soulmate.migrations.enabled=true")
@Testcontainers
class MigrationRunnerIntegrationTest {

  @Container static final MongoDBContainer MONGO = new MongoDBContainer("mongo:8.0.10");

  @DynamicPropertySource
  static void mongoProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.mongodb.uri", MONGO::getReplicaSetUrl);
  }

  @Autowired private MigrationRunner migrationRunner;
  @Autowired private MongoTemplate mongoTemplate;

  @Test
  void migrationsAreIdempotentAndEnforcePartialUsernameIndex() {
    migrationRunner.runMigrations();

    assertThat(mongoTemplate.findAll(Document.class, "schema_migrations"))
        .extracting(doc -> doc.getString("version"))
        .containsExactlyInAnyOrder("V001", "V002");

    var users = mongoTemplate.getCollection("users");
    users.insertOne(new Document("phoneE164", "+94770000001").append("phoneHash", "h1"));
    users.insertOne(new Document("phoneE164", "+94770000002").append("phoneHash", "h2"));

    users.insertOne(
        new Document("phoneE164", "+94770000003")
            .append("phoneHash", "h3")
            .append("username", "janu"));

    assertThatThrownBy(
            () ->
                users.insertOne(
                    new Document("phoneE164", "+94770000004")
                        .append("phoneHash", "h4")
                        .append("username", "janu")))
        .isInstanceOf(MongoWriteException.class);
  }
}
