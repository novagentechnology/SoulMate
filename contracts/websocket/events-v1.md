# SoulMate — WebSocket / STOMP Event Contract (`v1`)

| Field | Value |
| :--- | :--- |
| **Product** | SoulMate |
| **Organization** | novagentechnology |
| **Protocol Version** | `1.0` (`protocolVersion: "1.0"`) |
| **Document Status** | **PROPOSED** (Shared Contract — Joint Ownership: Developer A & Developer B) |

---

## 1. Standard Event Envelope

Every inbound (`/app/*`) and outbound (`/user/queue/*`) STOMP JSON payload **must** conform to this envelope:

```json
{
  "protocolVersion": "1.0",
  "eventId": "01940b12-8b9a-7c3d-9e1f-4a2b3c4d5e6f",
  "correlationId": "f9a1c2d3-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  "eventType": "MESSAGE_DELIVERY",
  "timestamp": "2026-12-25T15:00:00.123Z",
  "payload": {}
}
```

- `eventId`: Server-generated UUIDv7 (or client UUIDv4 on inbound) used for deduplication.
- `correlationId`: Propagated from inbound command to ack/error/delivery events for end-to-end tracing.
- `timestamp`: Authoritative UTC ISO-8601 timestamp (server overwrites on outbound events).

---

## 2. Client-to-Server Commands (`/app/*`)

| Destination | `eventType` | Payload Fields (Required) | Authz & Behavior |
| :--- | :--- | :--- | :--- |
| `/app/chat.send` | `MESSAGE_SEND` | `clientMessageId`, `conversationId`, `messageType`, `encryptionVersion`, `ciphertext`, `encryptionHeader?`, `replyToMessageId?`, `attachmentId?` | Verifies membership & blocks; persists atomically with outbox; emits `MESSAGE_ACK` only after DB commit. |
| `/app/chat.receipt` | `RECEIPT_UPDATE` | `conversationId`, `messageId`, `upToSequence`, `status` (`DELIVERED` \| `READ`) | Verifies membership; enforces monotonic transition; respects `readReceiptsEnabled` for `READ`. |
| `/app/chat.typing` | `TYPING_STATE` | `conversationId`, `isTyping` (boolean) | Ephemeral (Redis Pub/Sub only); throttled max 1 event / 2s per conversation. |
| `/app/presence.heartbeat` | `PRESENCE_HEARTBEAT` | `state` (`ACTIVE` \| `BACKGROUND`) | Refreshes Redis TTL (45s); emits presence delta if visibility permits. |
| `/app/call.invite` | `CALL_INVITE` | `callId` (UUIDv7), `calleeId`, `conversationId`, `callType` (`AUDIO`\|`VIDEO`), `sdpOffer` | Verifies non-blocked & callee not busy; stores 45s ringing lock; notifies via WS + high-priority FCM. |
| `/app/call.accept` | `CALL_ACCEPT` | `callId`, `sdpAnswer` | Verifies caller/callee match & call still `RINGING`; transitions to `CONNECTING`. |
| `/app/call.reject` | `CALL_REJECT` | `callId`, `reason` (`DECLINED` \| `BUSY`) | Callee only; transitions to `REJECTED` / `BUSY`; notifies caller. |
| `/app/call.ice` | `CALL_ICE_CANDIDATE` | `callId`, `candidate`, `sdpMid`, `sdpMLineIndex` | Active participant only; relays directly via Redis Pub/Sub to peer. |
| `/app/call.end` | `CALL_END` | `callId`, `reason` (`HANGUP` \| `CANCELLED` \| `FAILED` \| `TIMEOUT`) | Active participant only; finalizes `calls` record & duration; notifies peer. |
| `/app/sync.resume` | `SYNC_RESUME` | `lastKnownEventId?` | Signals client ready for real-time delivery after REST delta sync completes. |

---

## 3. Server-to-Client Events (`/user/queue/*`)

| Queue Destination | `eventType` | Payload Summary | Delivery Guarantee |
| :--- | :--- | :--- | :--- |
| `/user/queue/acks` | `MESSAGE_ACK` | `clientMessageId`, `messageId`, `conversationId`, `sequence`, `status: "SENT"`, `serverCreatedAt` | Emitted **only** after MongoDB commit. |
| `/user/queue/messages` | `MESSAGE_DELIVERY` | Full `MessageRecord` (ciphertext + metadata) | At-least-once (client deduplicates by `messageId`). |
| `/user/queue/messages` | `MESSAGE_UPDATED` | `messageId`, `conversationId`, `editedAt`, `ciphertext`, `deletedForEveryoneAt?` | At-least-once. |
| `/user/queue/messages` | `REACTION_UPDATED` | `conversationId`, `messageId`, `userId`, `emoji` (null if removed) | At-least-once. |
| `/user/queue/receipts` | `RECEIPT_EVENT` | `conversationId`, `messageId`, `upToSequence`, `recipientId`, `status`, `updatedAt` | At-least-once. |
| `/user/queue/presence` | `TYPING_EVENT` | `conversationId`, `userId`, `isTyping`, `expiresInMs: 5000` | Best-effort ephemeral. |
| `/user/queue/presence` | `PRESENCE_EVENT` | `userId`, `online` (boolean), `lastSeenAt?` | Best-effort ephemeral (privacy-filtered). |
| `/user/queue/conversations` | `CONVERSATION_UPDATED` | `conversationId`, `changeType` (`CREATED`\|`METADATA`\|`MEMBER_ADDED`\|`MEMBER_REMOVED`\|`TIMER`), `summary` | At-least-once. |
| `/user/queue/calls` | `CALL_INCOMING` | `callId`, `callerId`, `callerDisplayName`, `conversationId`, `callType`, `sdpOffer`, `expiresAt` | Real-time + FCM fallback. |
| `/user/queue/calls` | `CALL_ACCEPTED` | `callId`, `sdpAnswer`, `acceptedAt` | Real-time. |
| `/user/queue/calls` | `CALL_REJECTED` | `callId`, `reason` | Real-time. |
| `/user/queue/calls` | `CALL_ICE_CANDIDATE` | `callId`, `candidate`, `sdpMid`, `sdpMLineIndex` | Real-time ephemeral. |
| `/user/queue/calls` | `CALL_ENDED` | `callId`, `reason`, `durationSeconds` | Real-time. |
| `/user/queue/errors` | `ERROR` | `code`, `message`, `retryable` (boolean), `refCorrelationId` | Synchronous error feedback. |

---

## 4. Error Handling & Retry Rules

- **Non-retryable (`retryable: false`):** `CONVERSATION_FORBIDDEN`, `USER_BLOCKED`, `INVALID_PAYLOAD`, `CALL_EXPIRED`, `UNAUTHORIZED` -> Client marks outbound item failed or triggers token refresh/re-auth.
- **Retryable (`retryable: true`):** `RATE_LIMIT_EXCEEDED`, `TEMPORARY_UNAVAILABLE` -> Client backs off exponentially (`1s, 2s, 4s, 8s, 16s, max 30s` + jitter) and retries with identical `clientMessageId`.
- **Reconnection Sync Protocol:** On any WebSocket drop -> (1) reconnect with fresh JWT, (2) flush local SQLite outbound queue via `/app/chat.send`, (3) fetch missed conversations/messages via `GET /api/v1/conversations/{id}/messages?afterSeq=...`, (4) emit `DELIVERED` receipts.

