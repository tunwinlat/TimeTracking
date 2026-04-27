## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.
## 2025-02-15 - TOCTOU Race Condition in Database Initialization
**Vulnerability:** A Time-of-Check to Time-of-Use (TOCTOU) vulnerability existed in the `/api/auth/setup` admin creation endpoint. An attacker could theoretically bypass the initial `count === 0` check by sending concurrent requests before the first user was fully created.
**Learning:** Checking the database state and then mutating it in separate, disjointed database calls allows race conditions.
**Prevention:** Always wrap state-dependent write operations in a transaction (`prisma.$transaction`). Perform the state check inside the transaction callback before executing the write. Ensure appropriate error handling (e.g., throwing a specific error to be caught and returned as a `403 Forbidden`).
