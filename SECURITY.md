# Security Policy — SoulMate (NovaGen Technology)

## Public Visibility & Secret Hygiene

The SoulMate repository (`https://github.com/novagentechnology/SoulMate.git`) is currently **public** by explicit founder decision during early development. Public visibility **never** permits committing sensitive material.

### Strictly Prohibited in Git
Never commit any of the following to any branch, commit, PR, or issue:
- Environment files containing real values (`.env`, `.env.local`)
- Android signing keystores (`*.keystore`, `*.jks`) or keystore passwords
- Firebase Admin service-account keys or `google-services.json` / `GoogleService-Info.plist`
- SMS/OTP provider credentials, TURN shared secrets, S3/cloud keys, JWT signing private keys, or AI provider API keys
- Customer/user personal data, real phone numbers, or production database dumps
- Machine-specific absolute paths (e.g., local JDK or SDK paths)

Use gitignored local environment files templated by committed `*.example` files containing safe placeholders only.

---

## Reporting a Vulnerability

If you discover a security vulnerability in SoulMate:
1. **Do not** open a public GitHub Issue containing exploit details, credentials, or sensitive payloads.
2. Report it privately using **GitHub Security Advisories** ("Report a vulnerability" under the **Security** tab of `novagentechnology/SoulMate`, once enabled by the organization owner), or contact the NovaGen Technology co-founders directly through verified private channels.
3. Include a clear description, reproduction steps, affected component/commit, and potential impact.

---

## Proprietary Notice

All code, specifications, and assets in this repository are proprietary to **NovaGen Technology**. Public visibility does not grant an open-source license.
