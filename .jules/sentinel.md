## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2025-02-14 - Fix TOCTOU vulnerability in User Creation
**Vulnerability:** A Time-of-Check to Time-of-Use (TOCTOU) race condition in `app/api/auth/setup/route.ts` and `app/api/admin/users/route.ts` allowed duplicate accounts to be created if multiple requests arrived while the slow `bcrypt.hash()` function was executing.
**Learning:** Checking state (e.g. `findFirst` for existing users) before an expensive asynchronous operation and writing the result afterward opens a large race window.
**Prevention:** Use a three-step pattern: 1) Fast-path state check, 2) Expensive operations, 3) Execute a strict state check and write operations together within a single `prisma.$transaction`. Do not pass `{ isolationLevel: 'Serializable' }` since SQLite does not support dynamically setting it.
