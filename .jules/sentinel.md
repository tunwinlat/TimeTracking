## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2025-02-14 - Session Invalidation on Password Change
**Vulnerability:** Changing a user's password did not invalidate other existing sessions, allowing an attacker to maintain persistent access to a compromised account even after the password was changed.
**Learning:** This is a classic Time-of-Check to Time-of-Use logic gap where changing credentials successfully updates the database but doesn't immediately flush the cached/active token states across devices.
**Prevention:** Whenever critical authentication credentials (like passwords) or user roles change, actively delete all existing active sessions (except potentially the current valid one initiating the change) to forcefully challenge all ongoing sessions.
