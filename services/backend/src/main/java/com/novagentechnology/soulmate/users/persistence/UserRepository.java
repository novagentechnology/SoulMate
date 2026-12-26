package com.novagentechnology.soulmate.users.persistence;

import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface UserRepository extends MongoRepository<UserDocument, String> {
  Optional<UserDocument> findByPhoneE164(String phoneE164);

  Optional<UserDocument> findByPhoneHash(String phoneHash);
}
