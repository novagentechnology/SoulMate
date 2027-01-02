package com.novagentechnology.soulmate.memberships.service;

import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Extension point for J2 group E2EE membership events. No-op until J2 protocol is approved.
 */
public interface GroupCryptoMembershipHook {

  void onMembersAdded(String conversationId, List<String> addedUserIds);

  void onMemberRemoved(String conversationId, String removedUserId);

  @Component
  class NoOpGroupCryptoMembershipHook implements GroupCryptoMembershipHook {
    @Override
    public void onMembersAdded(String conversationId, List<String> addedUserIds) {}

    @Override
    public void onMemberRemoved(String conversationId, String removedUserId) {}
  }
}
