package com.novagentechnology.soulmate.devices.persistence;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface DeviceRepository extends MongoRepository<DeviceDocument, String> {
  List<DeviceDocument> findByUserIdAndStatus(String userId, String status);
}
