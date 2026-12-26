package com.novagentechnology.soulmate.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest
@Testcontainers
class MongoReplicaSetIntegrationTest {

  @Container static final MongoDBContainer MONGO = new MongoDBContainer("mongo:8.0.10");

  @DynamicPropertySource
  static void mongoProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.mongodb.uri", MONGO::getReplicaSetUrl);
  }

  @Autowired private MongoTemplate mongoTemplate;
  @Autowired private TransactionTemplate transactionTemplate;

  @Test
  void replicaSetTransactionCommitsAndRollsBackAtomically() {
    String collection = "be05_tx_probe";
    mongoTemplate.dropCollection(collection);

    transactionTemplate.executeWithoutResult(
        status -> mongoTemplate.insert(new Document("key", "committed"), collection));

    assertThat(mongoTemplate.findAll(Document.class, collection)).hasSize(1);

    assertThatThrownBy(
            () ->
                transactionTemplate.executeWithoutResult(
                    status -> {
                      mongoTemplate.insert(new Document("key", "rolled_back"), collection);
                      throw new IllegalStateException("simulated failure");
                    }))
        .isInstanceOf(IllegalStateException.class);

    assertThat(mongoTemplate.findAll(Document.class, collection))
        .extracting(doc -> doc.getString("key"))
        .containsExactly("committed");
  }
}
