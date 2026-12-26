package com.novagentechnology.soulmate.contacts.api;

import com.novagentechnology.soulmate.contacts.persistence.BlockDocument;
import com.novagentechnology.soulmate.contacts.persistence.BlockRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/blocks")
public class BlockController {

  private final BlockRepository blockRepository;

  public BlockController(BlockRepository blockRepository) {
    this.blockRepository = blockRepository;
  }

  @GetMapping
  public ResponseEntity<List<String>> listBlocked(@AuthenticationPrincipal Jwt jwt) {
    List<String> blockedIds =
        blockRepository.findByBlockerId(jwt.getSubject()).stream()
            .map(BlockDocument::blockedId)
            .toList();
    return ResponseEntity.ok(blockedIds);
  }

  @PostMapping("/{targetUserId}")
  public ResponseEntity<Void> blockUser(
      @AuthenticationPrincipal Jwt jwt, @PathVariable String targetUserId) {
    String blockerId = jwt.getSubject();
    if (blockerId.equals(targetUserId)) {
      throw new IllegalArgumentException("Cannot block yourself");
    }
    if (!blockRepository.existsByBlockerIdAndBlockedId(blockerId, targetUserId)) {
      blockRepository.save(
          new BlockDocument(UUID.randomUUID().toString(), blockerId, targetUserId, Instant.now()));
    }
    return ResponseEntity.noContent().build();
  }

  @DeleteMapping("/{targetUserId}")
  public ResponseEntity<Void> unblockUser(
      @AuthenticationPrincipal Jwt jwt, @PathVariable String targetUserId) {
    blockRepository.deleteByBlockerIdAndBlockedId(jwt.getSubject(), targetUserId);
    return ResponseEntity.noContent().build();
  }
}
