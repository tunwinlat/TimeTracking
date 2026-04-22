## 2025-02-14 - SSRF Prevention in URL Validation
**Vulnerability:** A basic Zod `z.string().url()` check was used for user-provided URLs that trigger server-side requests (Craft API integration), which is insufficient to prevent SSRF as it allows local and private network addresses.
**Learning:** The initial fix attempt only blocked `127.0.0.1` and `localhost`, completely missing the rest of the `/8` loopback subnet, the `0.0.0.0` wildcard address, and the `[::1]` IPv6 loopback.
**Prevention:** Always check the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 equivalents when implementing an SSRF blocklist based on parsed hostnames. Also, always add unit tests to the project's standard test suite (`.test.ts`) instead of creating floating scratch scripts.

## 2025-02-14 - IP Spoofing Rate Limit Bypass
**Vulnerability:** The application attempted to parse `X-Forwarded-For` and `X-Real-IP` headers to extract the client IP for rate limiting. These headers are trivially forged by attackers, allowing them to bypass IP-based rate limiting entirely and brute-force endpoints like login.
**Learning:** Never trust client-provided headers for critical security controls like rate limiting unless the application is deployed behind a trusted proxy that guarantees it sanitizes/overwrites those headers before reaching the application.
**Prevention:** In Next.js (or similar frameworks), strictly rely on the framework's verified `request.ip` property, which securely handles IP extraction depending on the deployment platform, and fallback to a default restrictive bucket if unavailable.
