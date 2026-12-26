package com.novagentechnology.soulmate.privacy.persistence;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface UserSettingsRepository extends MongoRepository<UserSettingsDocument, String> {}
