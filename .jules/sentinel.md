## 2025-06-20 - Fix SSRF bypass for IPv4-mapped IPv6 loopback addresses
**Vulnerability:** The regex checking for SSRF via loopback addresses (`127.0.0.1`) only checked the `127.0.x.x` subnet when evaluating IPv4-mapped IPv6 IPs (`/^\[::(?:ffff:)?(7f00:|127\.)/i`), allowing addresses like `127.1.0.1` (`::ffff:7f01:1`) to bypass the check.
**Learning:** The entire `127.0.0.0/8` block maps to `7f00:0000` through `7fff:ffff` in IPv6 hex notation. Hardcoding `7f00` leaves the rest of the block vulnerable.
**Prevention:** Use `7f[0-9a-f]{2}:` instead of `7f00:` in regexes validating IPv4-mapped IPv6 loopback addresses to correctly block the entire `127.0.0.0/8` subnet.
