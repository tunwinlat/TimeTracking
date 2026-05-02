## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-05-18 - Optimize Intl.DateTimeFormat Instantiation and YYYY-MM-DD Formatting
**Learning:** `Intl.DateTimeFormat` instantiation is notoriously slow. Repeating it in loops or frequently called functions degrades performance. Furthermore, parsing the output of `.formatToParts()` to construct a `YYYY-MM-DD` string is computationally expensive.
**Action:** Always cache `Intl.DateTimeFormat` instances (e.g., using a module-level `Map` keyed by locale and options). When native `YYYY-MM-DD` ISO-like formatting is needed, leverage the `en-CA` locale with `.format(date)` instead of parsing `en-US` parts.
