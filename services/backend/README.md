# SoulMate Backend (`services/backend`)

Enterprise Spring Boot backend for **SoulMate** (NovaGen Technology).

## Technology Baseline (BE-01)
- **Java:** Eclipse Temurin JDK `21` LTS
- **Spring Boot:** `4.2.1`
- **Build Tool:** Maven Wrapper (`./mvnw` / `.\mvnw.cmd`) — no global Maven installation required
- **Dependencies:** `spring-boot-starter-webmvc`, `spring-boot-starter-actuator`, `spring-boot-starter-webmvc-test`, `spring-boot-starter-actuator-test`

## Local Development Setup

Set `JAVA_HOME` in your shell or IDE to your local Eclipse Temurin 21 JDK installation before running Maven Wrapper commands.

### Build & Test
- **Windows:**
  ```powershell
  .\mvnw.cmd --version
  .\mvnw.cmd clean verify
  ```
- **Linux / macOS:**
  ```bash
  ./mvnw --version
  ./mvnw clean verify
  ```

### Run Locally
- **Windows:** `.\mvnw.cmd spring-boot:run`
- **Linux / macOS:** `./mvnw spring-boot:run`

### Health Endpoint
- `GET http://127.0.0.1:8080/actuator/health` -> `200 OK` `{"status":"UP"}`
- `management.endpoint.health.show-details=never` (no sensitive environment/config endpoints exposed).

## Environment Variables
| Variable | Default | Description |
| :--- | :--- | :--- |
| `SERVER_PORT` | `8080` | HTTP server port |
| `SERVER_ADDRESS` | `127.0.0.1` | Bind address (loopback default for local dev) |

## Known Limitations & Excluded Scope (BE-01)
- Unauthenticated bootstrap only; **not** production-ready or safe for public deployment.
- Deferred to dedicated PRs: Docker Compose (`BE-04`), MongoDB, Redis, Spring Security/JWT, OTP, WebSocket/STOMP, S3 media, WebRTC, E2EE, and CI (`BE-02`).
