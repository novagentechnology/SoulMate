# SoulMate Backend (`services/backend`)

Enterprise Spring Boot backend for **SoulMate** (NovaGen Technology).

## Technology Baseline (`BE-01` + `BE-02`)
- **Java:** Eclipse Temurin JDK `21` LTS
- **Spring Boot:** `4.2.1`
- **Build Tool:** Maven Wrapper (`./mvnw` / `.\mvnw.cmd`) — no global Maven required
- **Code Formatting:** Spotless Maven Plugin `2.44.3` (`google-java-format` `1.25.2`)
- **Static Analysis:** Maven Checkstyle Plugin `3.6.0` (`checkstyle` `10.21.4`, `config/checkstyle/checkstyle.xml`)
- **Architecture Enforcement:** ArchUnit JUnit 5 `1.4.0` (`test` scope, `ModularArchitectureTest`)

## Modular Monolith Architecture (`BE-03`)
- **Base Package:** `com.novagentechnology.soulmate` (`SoulMateBackendApplication` resides here).
- **Enforced Rules:** Feature-module slices must be cycle-free; `..domain..` must not depend on `..infrastructure..` or `org.springframework..`.
- **Negative Fixture:** `ModularArchitectureTest#negativeFixtureDetectsModuleCycle` verifies ArchUnit fails on deliberate cycles.

## Local Quality & Build Commands

Set `JAVA_HOME` to your local Eclipse Temurin 21 JDK installation.

### Formatting (Spotless)
- **Apply formatting (Windows / Linux):** `.\mvnw.cmd spotless:apply` / `./mvnw spotless:apply`
- **Check formatting (Windows / Linux):** `.\mvnw.cmd spotless:check` / `./mvnw spotless:check`

### Checkstyle
- **Check style (Windows / Linux):** `.\mvnw.cmd checkstyle:check` / `./mvnw checkstyle:check`

### Full Verification (`clean verify`)
- **Windows:** `.\mvnw.cmd -B clean verify`
- **Linux / macOS:** `./mvnw -B clean verify`
  *(Runs compilation, JUnit 5 tests, `spotless:check`, `checkstyle:check`, and JAR packaging.)*

### Run Locally
- **Windows:** `.\mvnw.cmd spring-boot:run`
- **Linux / macOS:** `./mvnw spring-boot:run`
- **Health Endpoint:** `GET http://127.0.0.1:8080/actuator/health` -> `200 OK` `{"status":"UP"}`

## CI Workflow (`.github/workflows/backend-ci.yml`)
- **Triggers:** `pull_request` and `push` on `dev` and `main`, plus `workflow_dispatch`.
- **Changed-Path Detection:** Runs `backend-verify` only when `services/backend/**`, `.github/workflows/backend-ci.yml`, or `contracts/**` change (conservative fallback to `true` if diff cannot be determined).
- **Required Check Name:** `Backend CI Gate` (always-reporting aggregation job; passes when backend changes pass `clean verify` or when non-backend PRs cleanly skip `backend-verify`; fails on any build/test/change-detection failure).
- **Branch Protection Recommendation:** Configure `Backend CI Gate` as a required status check on `dev` and `main` with `contents: read` least-privilege permissions.
