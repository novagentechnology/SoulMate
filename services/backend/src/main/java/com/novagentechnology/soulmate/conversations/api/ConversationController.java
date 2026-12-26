package com.novagentechnology.soulmate.conversations.api;

import com.novagentechnology.soulmate.conversations.persistence.ConversationDocument;
import com.novagentechnology.soulmate.conversations.persistence.ConversationRepository;
import com.novagentechnology.soulmate.memberships.persistence.ConversationMemberDocument;
import com.novagentechnology.soulmate.memberships.persistence.ConversationMemberRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/conversations")
public class ConversationController {

  private final ConversationRepository conversationRepository;
  private final ConversationMemberRepository memberRepository;

  public ConversationController(
      ConversationRepository conversationRepository,
      ConversationMemberRepository memberRepository) {
    this.conversationRepository = conversationRepository;
    this.memberRepository = memberRepository;
  }

  public record PrivateConversationRequest(String targetUserId) {}

  @GetMapping
  public ResponseEntity<List<ConversationDocument>> listConversations(
      @AuthenticationPrincipal Jwt jwt) {
    List<String> ids =
        memberRepository
            .findByUserIdAndStatusOrderByLastMessageAtDesc(jwt.getSubject(), "ACTIVE")
            .stream()
            .map(ConversationMemberDocument::conversationId)
            .toList();
    return ResponseEntity.ok(conversationRepository.findAllById(ids));
  }

  @PostMapping("/private")
  @Transactional
  public ResponseEntity<ConversationDocument> getOrCreatePrivate(
      @AuthenticationPrincipal Jwt jwt, @RequestBody PrivateConversationRequest request) {
    if (request == null || request.targetUserId() == null || request.targetUserId().isBlank()) {
      throw new IllegalArgumentException("targetUserId is required");
    }
    String userId = jwt.getSubject();
    String targetId = request.targetUserId().trim();
    if (userId.equals(targetId)) {
      throw new IllegalArgumentException("Cannot create private conversation with self");
    }
    String canonicalKey =
        userId.compareTo(targetId) < 0 ? userId + ":" + targetId : targetId + ":" + userId;

    ConversationDocument existing =
        conversationRepository.findByCanonicalPrivateKey(canonicalKey).orElse(null);
    if (existing != null) {
      return ResponseEntity.ok(existing);
    }

    Instant now = Instant.now();
    String convId = UUID.randomUUID().toString();
    ConversationDocument created =
        conversationRepository.save(
            new ConversationDocument(
                convId, "PRIVATE", canonicalKey, null, 2, 0L, now, true, userId, now, now));
    memberRepository.save(
        new ConversationMemberDocument(
            UUID.randomUUID().toString(), convId, userId, "MEMBER", "ACTIVE", now, 0L, 0L, 0, now));
    memberRepository.save(
        new ConversationMemberDocument(
            UUID.randomUUID().toString(),
            convId,
            targetId,
            "MEMBER",
            "ACTIVE",
            now,
            0L,
            0L,
            0,
            now));
    return ResponseEntity.ok(created);
  }
}
