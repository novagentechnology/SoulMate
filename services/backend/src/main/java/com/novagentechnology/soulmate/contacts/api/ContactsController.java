package com.novagentechnology.soulmate.contacts.api;

import com.novagentechnology.soulmate.contacts.persistence.BlockDocument;
import com.novagentechnology.soulmate.contacts.persistence.BlockRepository;
import com.novagentechnology.soulmate.users.persistence.UserRepository;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ContactsController {

  private final UserRepository userRepository;
  private final BlockRepository blockRepository;

  public ContactsController(UserRepository userRepository, BlockRepository blockRepository) {
    this.userRepository = userRepository;
    this.blockRepository = blockRepository;
  }

  public record DiscoverRequest(List<String> phoneHashes) {}

  public record ContactMatch(String userId, String username, String displayName) {}

  @PostMapping("/contacts/discover")
  public ResponseEntity<List<ContactMatch>> discover(
      @AuthenticationPrincipal Jwt jwt, @RequestBody DiscoverRequest request) {
    if (request == null || request.phoneHashes() == null || request.phoneHashes().size() > 500) {
      throw new IllegalArgumentException("phoneHashes must contain at most 500 items");
    }
    Set<String> blocked =
        blockRepository.findByBlockerId(jwt.getSubject()).stream()
            .map(BlockDocument::blockedId)
            .collect(Collectors.toSet());

    List<ContactMatch> matches =
        request.phoneHashes().stream()
            .distinct()
            .map(userRepository::findByPhoneHash)
            .flatMap(java.util.Optional::stream)
            .filter(u -> !u.id().equals(jwt.getSubject()) && !blocked.contains(u.id()))
            .map(u -> new ContactMatch(u.id(), u.username(), u.displayName()))
            .toList();
    return ResponseEntity.ok(matches);
  }

  @GetMapping("/users/search")
  public ResponseEntity<List<ContactMatch>> search(
      @AuthenticationPrincipal Jwt jwt, @RequestParam String q) {
    if (q == null || q.trim().length() < 3) {
      throw new IllegalArgumentException("Query must be at least 3 characters");
    }
    String needle = q.trim().toLowerCase();
    Set<String> blocked =
        blockRepository.findByBlockerId(jwt.getSubject()).stream()
            .map(BlockDocument::blockedId)
            .collect(Collectors.toSet());

    List<ContactMatch> results =
        userRepository.findAll().stream()
            .filter(u -> !u.id().equals(jwt.getSubject()) && !blocked.contains(u.id()))
            .filter(
                u ->
                    (u.username() != null && u.username().startsWith(needle))
                        || needle.equals(u.phoneE164()))
            .limit(20)
            .map(u -> new ContactMatch(u.id(), u.username(), u.displayName()))
            .toList();
    return ResponseEntity.ok(results);
  }
}
