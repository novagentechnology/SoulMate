package com.novagentechnology.soulmate.infrastructure.persistence.migration;

import org.springframework.data.mongodb.core.MongoTemplate;

public interface Migration {

  String version();

  String description();

  void apply(MongoTemplate mongoTemplate);
}
