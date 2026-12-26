package com.novagentechnology.soulmate.infrastructure.persistence.migration;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import org.bson.Document;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "soulmate.migrations.enabled", havingValue = "true")
public class MigrationRunner implements ApplicationRunner {

  private static final String COLLECTION = "schema_migrations";

  private final MongoTemplate mongoTemplate;
  private final List<Migration> migrations;

  public MigrationRunner(MongoTemplate mongoTemplate, List<Migration> migrations) {
    this.mongoTemplate = mongoTemplate;
    this.migrations = migrations;
  }

  @Override
  public void run(ApplicationArguments args) {
    runMigrations();
  }

  public void runMigrations() {
    List<Migration> ordered =
        migrations.stream().sorted(Comparator.comparing(Migration::version)).toList();

    for (Migration migration : ordered) {
      boolean alreadyApplied =
          mongoTemplate.exists(
              Query.query(Criteria.where("version").is(migration.version())), COLLECTION);
      if (alreadyApplied) {
        continue;
      }
      migration.apply(mongoTemplate);
      mongoTemplate.insert(
          new Document("version", migration.version())
              .append("description", migration.description())
              .append("appliedAt", Instant.now()),
          COLLECTION);
    }
  }
}
