package com.novagentechnology.soulmate.memberships.api;

import com.novagentechnology.soulmate.conversations.persistence.ConversationDocument;
import com.novagentechnology.soulmate.conversations.persistence.ConversationRepository;
import com.novagentechnology.soulmate.memberships.persistence.ConversationMemberDocument;
import com.novagentechnology.soulmate.memberships.persistence.ConversationMemberRepository;
import com.novagentechnology.soulmate.memberships.service.GroupCryptoMembershipHook;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/conversations/{conversationId}/members")
public class GroupMembershipController {

  private static final String STATUS_ACTIVE = "ACTIVE";
  private static final String STATUS_REMOVED = "REMOVED";
  private static final String STATUS_LEFT = "LEFT";
  private static final String ROLE_ADMIN = "GROUP_ADMIN";
  private static final String ROLE_MEMBER = "MEMBER";
  private static final Set<String> ALLOWED_ROLES = Set.of(ROLE_MEMBER, ROLE_ADMIN);

  private final ConversationRepository conversationRepository;
  private final ConversationMemberRepository memberRepository;
  private final GroupCryptoMembershipHook cryptoHook;

  public GroupMembershipController(
      ConversationRepository conversationRepository,
      ConversationMemberRepository memberRepository,
      GroupCryptoMembershipHook cryptoHook) {
    this.conversationRepository = conversationRepository;
    this.memberRepository = memberRepository;
    this.cryptoHook = cryptoHook;
  }

  public record AddMembersRequest(List<String> userIds) {}

  public record UpdateRoleRequest(String role) {}

  @GetMapping
  public ResponseEntity<Page<ConversationMemberDocument>> listMembers(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable String conversationId,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    if (page < 0 || size < 1 || size > 100) {
      throw new IllegalArgumentException("Invalid pagination parameters");
    }
    requireActiveMember(conversationId, jwt.getSubject());
    return ResponseEntity.ok(
        memberRepository.findByConversationIdAndStatusOrderByJoinedAtAsc(
            conversationId, STATUS_ACTIVE, PageRequest.of(page, size)));
  }

  @PostMapping
  @Transactional
  public ResponseEntity<List<ConversationMemberDocument>> addMembers(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable String conversationId,
      @RequestBody AddMembersRequest request) {
    if (request == null || request.userIds() == null || request.userIds().isEmpty()) {
      throw new IllegalArgumentException("userIds must not be empty");
    }
    if (request.userIds().size() > 50) {
      throw new IllegalArgumentException("Cannot add more than 50 members at once");
    }
    ConversationDocument conversation = requireGroupConversation(conversationId);
    requireGroupAdmin(conversationId, jwt.getSubject());

    Instant now = Instant.now();
    List<ConversationMemberDocument> added = new ArrayList<>();
    List<String> addedIds = new ArrayList<>();
    for (String rawUserId : request.userIds()) {
      if (rawUserId == null || rawUserId.isBlank()) {
        continue;
      }
      String targetId = rawUserId.trim();
      ConversationMemberDocument existing =
          memberRepository.findByConversationIdAndUserId(conversationId, targetId).orElse(null);
      if (existing != null && STATUS_ACTIVE.equals(existing.status())) {
        continue;
      }
      String docId = existing != null ? existing.id() : UUID.randomUUID().toString();
      ConversationMemberDocument saved =
          memberRepository.save(
              new ConversationMemberDocument(
                  docId,
                  conversationId,
                  targetId,
                  ROLE_MEMBER,
                  STATUS_ACTIVE,
                  now,
                  conversation.lastMessageSeq(),
                  0L,
                  0,
                  now));
      added.add(saved);
      addedIds.add(targetId);
    }

    if (!addedIds.isEmpty()) {
      int activeCount =
          (int) memberRepository.countByConversationIdAndStatus(conversationId, STATUS_ACTIVE);
      conversationRepository.save(
          new ConversationDocument(
              conversation.id(),
              conversation.type(),
              conversation.canonicalPrivateKey(),
              conversation.title(),
              activeCount,
              conversation.lastMessageSeq(),
              conversation.lastMessageAt(),
              conversation.e2eeEnabled(),
              conversation.createdBy(),
              conversation.createdAt(),
              now));
      cryptoHook.onMembersAdded(conversationId, addedIds);
    }

    return ResponseEntity.ok(added);
  }

  @PatchMapping("/{userId}")
  @Transactional
  public ResponseEntity<ConversationMemberDocument> updateRole(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable String conversationId,
      @PathVariable String userId,
      @RequestBody UpdateRoleRequest request) {
    if (request == null || request.role() == null || !ALLOWED_ROLES.contains(request.role())) {
      throw new IllegalArgumentException("role must be MEMBER or GROUP_ADMIN");
    }
    requireGroupConversation(conversationId);
    requireGroupAdmin(conversationId, jwt.getSubject());

    ConversationMemberDocument target = requireActiveMember(conversationId, userId);
    if (ROLE_ADMIN.equals(target.role()) && ROLE_MEMBER.equals(request.role())) {
      long adminCount =
          memberRepository.countByConversationIdAndStatusAndRole(
              conversationId, STATUS_ACTIVE, ROLE_ADMIN);
      if (adminCount <= 1) {
        throw new IllegalArgumentException("Cannot demote the last GROUP_ADMIN");
      }
    }

    ConversationMemberDocument updated =
        memberRepository.save(
            new ConversationMemberDocument(
                target.id(),
                target.conversationId(),
                target.userId(),
                request.role(),
                target.status(),
                target.joinedAt(),
                target.historyVisibleFromSeq(),
                target.lastReadSeq(),
                target.unreadCount(),
                target.lastMessageAt()));
    return ResponseEntity.ok(updated);
  }

  @DeleteMapping("/{userId}")
  @Transactional
  public ResponseEntity<Void> removeOrLeaveMember(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable String conversationId,
      @PathVariable String userId) {
    ConversationDocument conversation = requireGroupConversation(conversationId);
    String callerId = jwt.getSubject();
    boolean selfLeave = callerId.equals(userId);
    if (!selfLeave) {
      requireGroupAdmin(conversationId, callerId);
    }

    ConversationMemberDocument target = requireActiveMember(conversationId, userId);
    if (selfLeave && ROLE_ADMIN.equals(target.role())) {
      long adminCount =
          memberRepository.countByConversationIdAndStatusAndRole(
              conversationId, STATUS_ACTIVE, ROLE_ADMIN);
      long totalActive =
          memberRepository.countByConversationIdAndStatus(conversationId, STATUS_ACTIVE);
      if (adminCount <= 1 && totalActive > 1) {
        throw new IllegalArgumentException(
            "Last GROUP_ADMIN must promote another admin before leaving");
      }
    }

    memberRepository.save(
        new ConversationMemberDocument(
            target.id(),
            target.conversationId(),
            target.userId(),
            target.role(),
            selfLeave ? STATUS_LEFT : STATUS_REMOVED,
            target.joinedAt(),
            target.historyVisibleFromSeq(),
            target.lastReadSeq(),
            target.unreadCount(),
            target.lastMessageAt()));

    int activeCount =
        (int) memberRepository.countByConversationIdAndStatus(conversationId, STATUS_ACTIVE);
    conversationRepository.save(
        new ConversationDocument(
            conversation.id(),
            conversation.type(),
            conversation.canonicalPrivateKey(),
            conversation.title(),
            activeCount,
            conversation.lastMessageSeq(),
            conversation.lastMessageAt(),
            conversation.e2eeEnabled(),
            conversation.createdBy(),
            conversation.createdAt(),
            Instant.now()));
    cryptoHook.onMemberRemoved(conversationId, userId);
    return ResponseEntity.noContent().build();
  }

  private ConversationDocument requireGroupConversation(String conversationId) {
    ConversationDocument conversation =
        conversationRepository
            .findById(conversationId)
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "CONVERSATION_NOT_FOUND"));
    if (!"GROUP".equals(conversation.type())) {
      throw new IllegalArgumentException("Operation only supported for GROUP conversations");
    }
    return conversation;
  }

  private ConversationMemberDocument requireActiveMember(String conversationId, String userId) {
    ConversationMemberDocument member =
        memberRepository
            .findByConversationIdAndUserId(conversationId, userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "FORBIDDEN"));
    if (!STATUS_ACTIVE.equals(member.status())) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "FORBIDDEN");
    }
    return member;
  }

  private void requireGroupAdmin(String conversationId, String userId) {
    ConversationMemberDocument caller = requireActiveMember(conversationId, userId);
    if (!ROLE_ADMIN.equals(caller.role())) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "FORBIDDEN");
    }
  }
}
