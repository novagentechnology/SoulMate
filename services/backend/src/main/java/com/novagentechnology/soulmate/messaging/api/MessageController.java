package com.novagentechnology.soulmate.messaging.api;

import com.novagentechnology.soulmate.messaging.persistence.MessageDocument;
import com.novagentechnology.soulmate.messaging.persistence.MessageRepository;
import com.novagentechnology.soulmate.messaging.service.MessagingService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/conversations/{conversationId}/messages")
public class MessageController {

  private final MessagingService messagingService;
  private final MessageRepository messageRepository;

  public MessageController(MessagingService messagingService, MessageRepository messageRepository) {
    this.messagingService = messagingService;
    this.messageRepository = messageRepository;
  }

  public record SendMessageRequest(String clientMessageId, String messageType, String ciphertext) {}

  @PostMapping
  public ResponseEntity<MessageDocument> send(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable String conversationId,
      @RequestBody SendMessageRequest request) {
    if (request == null
        || request.clientMessageId() == null
        || request.messageType() == null
        || request.ciphertext() == null) {
      throw new IllegalArgumentException(
          "clientMessageId, messageType, and ciphertext are required");
    }
    return ResponseEntity.ok(
        messagingService.sendMessage(
            conversationId,
            jwt.getSubject(),
            request.clientMessageId(),
            request.messageType(),
            request.ciphertext()));
  }

  @GetMapping
  public ResponseEntity<List<MessageDocument>> list(@PathVariable String conversationId) {
    return ResponseEntity.ok(
        messageRepository.findByConversationIdOrderBySequenceDesc(conversationId));
  }
}
