## 2024-06-06 - IPv4-mapped IPv6 SSRF Bypass

**Vulnerability:** The application's SSRF protection logic (`isExternalUrl`) was vulnerable to bypass using IPv4-mapped IPv6 address formatting (e.g., `http://[::ffff:127.0.0.1]/` or `http://[::ffff:7f00:1]/`).
**Learning:** Node.js's (and Bun's) `URL` parser automatically parses encapsulated IPv4-mapped IPv6 addresses, normalizing them internally to their IPv6 hex representation (e.g., `[::ffff:7f00:1]`). Relying solely on string prefixes like `127.0.` or `10.` against the parsed `.hostname` fails to account for these normalized representations, allowing attackers to access private and loopback networks.
**Prevention:** When validating external URLs for SSRF, always explicitly include regex patterns that check for IPv4-mapped IPv6 formats (both dotted-decimal and normalized hex representations) for loopback, private, link-local, and unspecified network ranges against the parsed `.hostname`.
