package com.novagentechnology.soulmate.infrastructure.persistence.migration;

import com.mongodb.client.model.IndexOptions;
import com.mongodb.client.model.Indexes;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

@Component
public class V002SessionPreviousTokenIndexMigration implements Migration {

  @Override
  public String version() {
    return "V002";
  }

  @Override
  public String description() {
    return "Add sparse index on sessions.previousTokenHash for O(1) reuse detection";
  }

  @Override
  public void apply(MongoTemplate mongoTemplate) {
    mongoTemplate
        .getCollection("sessions")
        .createIndex(Indexes.ascending("previousTokenHash"), new IndexOptions().sparse(true));
  }
}
