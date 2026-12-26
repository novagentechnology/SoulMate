package com.novagentechnology.soulmate.outbox.persistence;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface OutboxEventRepository extends MongoRepository<OutboxEventDocument, String> {
  List<OutboxEventDocument> findByAggregateId(String aggregateId);
}
