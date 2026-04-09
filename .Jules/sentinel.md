## 2026-04-09 - Admin Setup TOCTOU Race Condition Mitigation

**Vulnerability:** A Time-of-Check to Time-of-Use (TOCTOU) race condition in `app/api/auth/setup/route.ts` where multiple concurrent requests could bypass the initial user count check (`count === 0`) and create multiple admin users before the first creation completes.

**Learning:** When using `prisma.$transaction` in an environment configured with SQLite (as indicated by the schema `provider = "sqlite"`), passing `{ isolationLevel: 'Serializable' }` or similar dynamic isolation levels causes a runtime exception (`PrismaClientUnknownRequestError`). SQLite does not support setting transaction isolation levels dynamically this way through Prisma. The transaction still needs to be utilized to ensure atomic creation, but the isolation level parameter must be omitted.

**Prevention:** To prevent TOCTOU race conditions without breaking the application when using SQLite:
1. Implement a "fast-path" state check (e.g., `user.count() === 0`) before performing any expensive operations like `bcrypt.hash()` to reduce DoS risk.
2. Execute a strict check and the write operations together within a single standard `prisma.$transaction` (without the `isolationLevel` option).
3. Hash passwords or perform other non-database I/O operations outside of the transaction block so the database connection isn't held open longer than necessary.
