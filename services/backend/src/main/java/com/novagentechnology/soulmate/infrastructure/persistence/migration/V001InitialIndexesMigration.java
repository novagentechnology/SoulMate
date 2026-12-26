package com.novagentechnology.soulmate.infrastructure.persistence.migration;

import com.mongodb.client.model.IndexOptions;
import com.mongodb.client.model.Indexes;
import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

@Component
public class V001InitialIndexesMigration implements Migration {

  @Override
  public String version() {
    return "V001";
  }

  @Override
  public String description() {
    return "Create core unique and partial indexes for users, sessions, and outbox_events";
  }

  @Override
  public void apply(MongoTemplate mongoTemplate) {
    var users = mongoTemplate.getCollection("users");
    users.createIndex(Indexes.ascending("phoneE164"), new IndexOptions().unique(true));
    users.createIndex(Indexes.ascending("phoneHash"), new IndexOptions().unique(true));
    users.createIndex(
        Indexes.ascending("username"),
        new IndexOptions()
            .unique(true)
            .partialFilterExpression(new Document("username", new Document("$type", "string"))));

    var sessions = mongoTemplate.getCollection("sessions");
    sessions.createIndex(Indexes.ascending("refreshTokenHash"), new IndexOptions().unique(true));
    sessions.createIndex(Indexes.ascending("familyId"));

    var outbox = mongoTemplate.getCollection("outbox_events");
    outbox.createIndex(
        Indexes.compoundIndex(Indexes.ascending("status"), Indexes.ascending("nextAttemptAt")));
  }
}
