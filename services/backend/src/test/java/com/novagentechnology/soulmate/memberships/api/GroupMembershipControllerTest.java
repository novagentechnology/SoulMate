package com.novagentechnology.soulmate.memberships.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.novagentechnology.soulmate.conversations.persistence.ConversationDocument;
import com.novagentechnology.soulmate.conversations.persistence.ConversationRepository;
import com.novagentechnology.soulmate.memberships.persistence.ConversationMemberDocument;
import com.novagentechnology.soulmate.memberships.persistence.ConversationMemberRepository;
import com.novagentechnology.soulmate.memberships.service.GroupCryptoMembershipHook;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

class GroupMembershipControllerTest {

  private ConversationRepository conversationRepository;
  private ConversationMemberRepository memberRepository;
  private GroupCryptoMembershipHook cryptoHook;
  private GroupMembershipController controller;

  @BeforeEach
  void setUp() {
    conversationRepository = mock(ConversationRepository.class);
    memberRepository = mock(ConversationMemberRepository.class);
    cryptoHook = mock(GroupCryptoMembershipHook.class);
    controller =
        new GroupMembershipController(conversationRepository, memberRepository, cryptoHook);
  }

  private Jwt jwt(String subject) {
    return Jwt.withTokenValue("test-token")
        .header("alg", "none")
        .subject(subject)
        .build();
  }

  private ConversationDocument groupConv(String id, int memberCount) {
    Instant now = Instant.now();
    return new ConversationDocument(
        id, "GROUP", null, "Team", memberCount, 5L, now, false, "admin-1", now, now);
  }

  private ConversationMemberDocument member(
      String convId, String userId, String role, String status) {
    Instant now = Instant.now();
    return new ConversationMemberDocument(
        "m-" + userId, convId, userId, role, status, now, 0L, 0L, 0, now);
  }

  @Test
  void listMembersDeniesNonMember() {
    when(memberRepository.findByConversationIdAndUserId("c1", "outsider"))
        .thenReturn(Optional.empty());

    ResponseStatusException ex =
        assertThrows(
            ResponseStatusException.class,
            () -> controller.listMembers(jwt("outsider"), "c1", 0, 20));
    assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
  }

  @Test
  void listMembersReturnsPaginatedActiveMembers() {
    when(memberRepository.findByConversationIdAndUserId("c1", "u1"))
        .thenReturn(Optional.of(member("c1", "u1", "MEMBER", "ACTIVE")));
    Page<ConversationMemberDocument> page =
        new PageImpl<>(List.of(member("c1", "u1", "MEMBER", "ACTIVE")));
    when(memberRepository.findByConversationIdAndStatusOrderByJoinedAtAsc(
            "c1", "ACTIVE", PageRequest.of(0, 10)))
        .thenReturn(page);

    var response = controller.listMembers(jwt("u1"), "c1", 0, 10);
    assertEquals(1, response.getBody().getContent().size());
  }

  @Test
  void addMembersDeniesNonAdmin() {
    when(conversationRepository.findById("c1")).thenReturn(Optional.of(groupConv("c1", 2)));
    when(memberRepository.findByConversationIdAndUserId("c1", "u1"))
        .thenReturn(Optional.of(member("c1", "u1", "MEMBER", "ACTIVE")));

    ResponseStatusException ex =
        assertThrows(
            ResponseStatusException.class,
            () ->
                controller.addMembers(
                    jwt("u1"), "c1", new GroupMembershipController.AddMembersRequest(List.of("u2"))));
    assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
  }

  @Test
  void addMembersSucceedsForAdminAndInvokesCryptoHook() {
    when(conversationRepository.findById("c1")).thenReturn(Optional.of(groupConv("c1", 1)));
    when(memberRepository.findByConversationIdAndUserId("c1", "admin-1"))
        .thenReturn(Optional.of(member("c1", "admin-1", "GROUP_ADMIN", "ACTIVE")));
    when(memberRepository.findByConversationIdAndUserId("c1", "u2")).thenReturn(Optional.empty());
    when(memberRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(memberRepository.countByConversationIdAndStatus("c1", "ACTIVE")).thenReturn(2L);

    var response =
        controller.addMembers(
            jwt("admin-1"), "c1", new GroupMembershipController.AddMembersRequest(List.of("u2")));
    assertEquals(1, response.getBody().size());
    assertEquals("u2", response.getBody().get(0).userId());
    verify(cryptoHook).onMembersAdded("c1", List.of("u2"));
  }

  @Test
  void updateRolePreventsDemotingLastAdmin() {
    when(conversationRepository.findById("c1")).thenReturn(Optional.of(groupConv("c1", 2)));
    when(memberRepository.findByConversationIdAndUserId("c1", "admin-1"))
        .thenReturn(Optional.of(member("c1", "admin-1", "GROUP_ADMIN", "ACTIVE")));
    when(memberRepository.countByConversationIdAndStatusAndRole("c1", "ACTIVE", "GROUP_ADMIN"))
        .thenReturn(1L);

    assertThrows(
        IllegalArgumentException.class,
        () ->
            controller.updateRole(
                jwt("admin-1"),
                "c1",
                "admin-1",
                new GroupMembershipController.UpdateRoleRequest("MEMBER")));
  }

  @Test
  void removeOrLeaveAllowsSelfLeaveAndInvokesCryptoHook() {
    when(conversationRepository.findById("c1")).thenReturn(Optional.of(groupConv("c1", 2)));
    when(memberRepository.findByConversationIdAndUserId("c1", "u2"))
        .thenReturn(Optional.of(member("c1", "u2", "MEMBER", "ACTIVE")));
    when(memberRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(memberRepository.countByConversationIdAndStatus("c1", "ACTIVE")).thenReturn(1L);

    var response = controller.removeOrLeaveMember(jwt("u2"), "c1", "u2");
    assertEquals(HttpStatus.NO_CONTENT, response.getStatusCode());
    verify(cryptoHook).onMemberRemoved("c1", "u2");
  }
}
