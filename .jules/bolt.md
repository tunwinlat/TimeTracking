## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-03-22 - Optimize date formatting logic
**Learning:** `Intl.DateTimeFormat().formatToParts(date)` is extremely slow and requires array filtering to extract the date parts, taking ~250ms for 10k iterations. Using `.format(date)` directly with the `en-CA` locale natively produces the standard `YYYY-MM-DD` ISO-like format, reducing time to ~20ms (a 10x speedup).
**Action:** When a consistent `YYYY-MM-DD` string format is required and `toISOString()` won't work (e.g., due to local timezones), instantiate `Intl.DateTimeFormat('en-CA', ...)` and call `.format(date)` instead of extracting manually via `formatToParts()`.
