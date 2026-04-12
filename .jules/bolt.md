## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-04-12 - Avoid formatToParts for YYYY-MM-DD Date Formatting
**Learning:** Using `Intl.DateTimeFormat().formatToParts()` to extract year, month, and day and manually concatenate them into a `YYYY-MM-DD` string introduces significant performance overhead, especially inside loops (e.g., grouping tasks by date). This manual extraction was 3-4x slower in benchmarks than native string formatting.
**Action:** When a reliable `YYYY-MM-DD` output is needed, change the locale from `'en-US'` to `'en-CA'` (or `'sv-SE'`) and return `formatter.format(date)` directly. This natively outputs the ISO 8601-like format efficiently without manual parsing.
