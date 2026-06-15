## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.
## 2024-05-24 - Race Condition in Setup API
**Vulnerability:** Concurrent POST requests to `/api/auth/setup` could bypass the `count === 0` check, allowing multiple users to be created as administrators, which breaks the initial single-admin assumption.
**Learning:** Checking the state (like the number of users) and then modifying the state asynchronously without an explicit lock or a database transaction allows race conditions in Next.js API routes when processing multiple parallel requests.
**Prevention:** Use `prisma.$transaction` to ensure atomic checks and creation logic (check the count and create the user within the same transaction closure) or rely on unique constraints to prevent concurrent duplicate creations during setup.
## 2025-04-08 - TOCTOU and CPU DoS Prevention in Admin Setup
**Vulnerability:** The admin setup endpoint (`/api/auth/setup`) had a Time-Of-Check to Time-Of-Use (TOCTOU) race condition because `prisma.user.count()` and `prisma.user.create()` were not in a transaction, allowing concurrent requests to create multiple admin users. Additionally, fixing this naively by moving the entire operation into a transaction exposed the endpoint to a CPU Denial of Service (DoS) attack if expensive operations like `bcrypt.hash()` were performed before confirming the transaction would proceed.
**Learning:** Moving logic into a transaction can introduce new vulnerabilities if expensive operations are placed before state checks.
**Prevention:** To prevent TOCTOU race conditions without introducing CPU DoS vulnerabilities in API routes (e.g., admin setup), perform a fast-path state check (e.g., `user.count() === 0`) before any expensive operations like `bcrypt.hash()`. Then, execute the strict check and write operations within a single `prisma.$transaction` configured with `{ isolationLevel: 'Serializable' }`. Defer expensive operations to occur *inside* the transaction, but *after* the strict checks pass.
## 2025-05-12 - IP Spoofing Rate Limit Bypass
**Vulnerability:** The application attempted to parse `X-Forwarded-For` and `X-Real-IP` headers to extract the client IP for rate limiting. These headers are trivially forged by attackers, allowing them to bypass IP-based rate limiting entirely and brute-force endpoints like login.
**Learning:** Never trust client-provided headers for critical security controls like rate limiting unless the application is deployed behind a trusted proxy that guarantees it sanitizes/overwrites those headers before reaching the application.
**Prevention:** In Next.js (or similar frameworks), strictly rely on the framework's verified `request.ip` property, which securely handles IP extraction depending on the deployment platform, and fallback to a default restrictive bucket if unavailable.
## 2025-05-12 - Session Fixation on Password Update
**Vulnerability:** When a user's password was changed (either by themselves or an admin), their existing sessions were not invalidated. An attacker with a stolen session token would maintain access even after the password change.
**Learning:** Updating critical credentials does not automatically invalidate active session tokens when using a custom session store in a database.
**Prevention:** Always explicitly delete existing sessions associated with a user when updating their authentication credentials (like passwords). Wrap both the credential update and session deletion in a `prisma.$transaction` array to ensure atomicity.
## 2025-05-01 - Fix TOCTOU vulnerability in User Creation
**Vulnerability:** A Time-of-Check to Time-of-Use (TOCTOU) race condition in `app/api/admin/users/route.ts` allowed duplicate accounts to be created if multiple requests arrived while the slow `bcrypt.hash()` function was executing.
**Learning:** Checking state (e.g. `findFirst` for existing users) before an expensive asynchronous operation and writing the result afterward opens a large race window.
**Prevention:** Use a three-step pattern: 1) Fast-path state check, 2) Expensive operations, 3) Execute a strict state check and write operations together within a single `prisma.$transaction`.

## 2024-05-14 - SSRF Bypass via IPv4-mapped IPv6
**Vulnerability:** URL validation (`isExternalUrl` in `lib/validation.ts`) failed to block IPv4-mapped IPv6 loopback addresses like `[::ffff:127.0.0.1]`, leading to SSRF bypass.
**Learning:** `new URL()` in Node.js normalizes obfuscated IPv4 formats (like octal or hex) to standard IPv4, but it normalizes IPv4-mapped IPv6 addresses (e.g., `[::ffff:127.0.0.1]`) to their hex representation `[::ffff:7f00:1]`, which bypasses simple `startsWith('127.')` string checks.
**Prevention:** Always verify parsed hostnames against IPv4-mapped IPv6 loopback signatures (e.g., `::ffff:7f` and `::ffff:127.`) in addition to standard loopback and private IP checks when validating user-provided external URLs.

## 2025-02-23 - SSRF Bypass via IPv4-mapped IPv6 Loopback Addresses
**Vulnerability:** The application's Server-Side Request Forgery (SSRF) protection (`isExternalUrl`) blocked IPv4 loopback variants (`127.x.x.x` ranges) and raw IPv6 loopback (`::1`), but failed to account for IPv4-mapped IPv6 addresses (e.g., `[::ffff:127.0.0.1]`).
**Learning:** `new URL()` in Node normalizes IPv4 loopbacks effectively, catching things like octal/hex/integer formats (e.g. `127.1` -> `127.0.0.1`). However, it normalizes mapped IPv6 loopbacks (e.g. `[::ffff:127.0.0.1]`) to their hex counterparts `[::ffff:7f00:1]`, which bypasses simple `startsWith('127.')` checks.
**Prevention:** Always block IPv4-mapped IPv6 ranges explicitly in custom SSRF logic by checking for `::ffff:7f` and similar prefixes (`::ffff:127.`, `::7f`, `::127.`) or by leveraging a dedicated IP parsing library.

## 2024-05-16 - SSRF Bypass via IPv4-mapped IPv6 normalization
**Vulnerability:** The application's `isExternalUrl` utility function, designed to block private IPs and prevent SSRF, could be bypassed using IPv4-mapped IPv6 loopbacks and private networks (e.g., `[::ffff:127.0.0.1]` and `[::ffff:10.0.0.1]`).
**Learning:** Node.js's `URL` normalizes IPv4-mapped IPv6 addresses to hex format (e.g., `[::ffff:7f00:1]` for `127.0.0.1` and `[::ffff:a00:1]` for `10.0.0.1`). String checks looking for standard IPv4 prefixes (`127.`, `10.`) fail against these normalized forms. Furthermore, attempting to use regex on the raw unparsed URL string to extract mapped IPs opens up a critical SSRF bypass where attackers place malicious payloads in fragments or queries (e.g. `http://127.0.0.1#?[::ffff:8.8.8.8]`).
**Prevention:** Apply SSRF protection strictly on the `new URL().hostname` property to benefit from native normalization and guarantee correctness. Protect against IPv4-mapped IPv6 addresses by writing robust regexes targeting the normalized hex forms (e.g., `/^\[::(?:ffff:)?7f/i` for `127.x.x.x` and `/^\[::(?:ffff:)?a[0-9a-f]{2}:/i` for `10.x.x.x`) on the normalized `hostname`.
## 2025-06-14 - Authorization Bypass for Deactivated Users
**Vulnerability:** The `validateSession` function did not check if the associated user was active (`!session.user.isActive`), allowing deactivated users to bypass authorization checks if they possessed an unexpired session token.
**Learning:** Checking the validity of a session token is insufficient if the underlying entity (user account) has changed state (e.g., deactivated, suspended) but existing sessions were not purged.
**Prevention:** Always verify the core authorization state of the user account retrieved from the session before validating the session itself, or enforce rigorous session invalidation on any user state change.
## 2025-05-18 - Session Fixation Race Condition Fix
**Vulnerability:** Rotating an active session upon login via `regenerateSession(userId, oldToken)` involved deleting the old session and creating a new one as two distinct sequential database queries. This lacked atomicity, exposing the process to race conditions or partial failures.
**Learning:** Sequential, non-atomic deletion and creation of sessions leaves a brief window where the system is inconsistent, which could result in a corrupted session state or unintentional forced logout if an error occurs mid-process.
**Prevention:** Always bundle related lifecycle state changes (like deleting an old session and creating a new one) into a single atomic operation. Wrapping the operations in a `prisma.$transaction` array guarantees atomicity and robust session management.
