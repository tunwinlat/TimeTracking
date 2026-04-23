## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.
## 2025-04-23 - Task Notes Length Validation
**Vulnerability:** The `updateTaskSchema` allowed unbounded string length for the `notes` field, which posed a Denial of Service (DoS) and database storage exhaustion risk.
**Learning:** While `notesSchema` correctly limited the length to 10,000 characters, the `updateTaskSchema` missed it, indicating a risk of inconsistent validation between related schemas.
**Prevention:** Always verify that input length limits are consistently applied across all schemas referencing the same underlying data entity field.
