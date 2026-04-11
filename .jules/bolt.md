## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-03-22 - Avoid formatToParts for Simple Date Formatting
**Learning:** `Intl.DateTimeFormat.prototype.formatToParts()` creates significant overhead by allocating an array of objects which then need to be iterated over (e.g., via `.find()`). Benchmarks show it can be up to ~19x slower than native string generation for simple date extractions.
**Action:** When needing a `YYYY-MM-DD` ISO-like date string that respects timezones, do not use `formatToParts()`, and do not use `.split()` on `en-US` locales (as it's brittle). Instead, use `Intl.DateTimeFormat` with a locale that natively outputs ISO-8601 formats, such as `en-CA` or `sv-SE`, and return `formatter.format(date)` directly.
