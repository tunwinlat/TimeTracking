## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2025-02-14 - TOCTOU Vulnerability in Setup API
**Vulnerability:** A Time-of-Check to Time-of-Use (TOCTOU) vulnerability existed in the `/api/auth/setup` endpoint where `userCount` was checked initially, but multiple concurrent requests could bypass this check before the first admin user was created in the database, potentially allowing multiple initial admin accounts to be created.
**Learning:** Checking state prior to an expensive operation (like bcrypt hashing) leaves a window where the state can change before a subsequent update/create operation.
**Prevention:** To prevent TOCTOU without creating CPU exhaustion (from hashing during an active transaction or unnecessarily), perform fast-path state checks before the expensive operation, and then wrap the final strict check and write operations within a single database transaction.
