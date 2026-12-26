package com.novagentechnology.soulmate.infrastructure.redis;

import java.time.Duration;
import java.util.List;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

@Component
public class RedisRateLimiter {

  private static final DefaultRedisScript<Long> INCREMENT_WITH_TTL_SCRIPT =
      new DefaultRedisScript<>(
          "local current = redis.call('INCR', KEYS[1]) "
              + "if current == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end "
              + "return current",
          Long.class);

  private final StringRedisTemplate redisTemplate;

  public RedisRateLimiter(StringRedisTemplate redisTemplate) {
    this.redisTemplate = redisTemplate;
  }

  public boolean tryAcquire(String scope, String key, int maxRequests, Duration window) {
    String scopedKey = "soulmate:rl:" + scope + ":" + key;
    Long count =
        redisTemplate.execute(
            INCREMENT_WITH_TTL_SCRIPT, List.of(scopedKey), String.valueOf(window.toMillis()));
    return count != null && count <= maxRequests;
  }
}
