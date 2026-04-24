## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.
## 2026-04-24 - Optimize Date String Formatting
**Learning:** `Intl.DateTimeFormat().formatToParts()` is significantly slower than direct formatting. When generating YYYY-MM-DD ISO-like strings in a specific timezone, using the `en-CA` locale with `.format(date)` directly outputs the desired format `YYYY-MM-DD` natively and efficiently, bypassing the need for expensive array allocations and string concatenations.
**Action:** When a raw `YYYY-MM-DD` date string is needed for local timezones, instantiate `Intl.DateTimeFormat` with the `en-CA` locale (or `sv-SE`) and use `.format(date)` directly. Avoid `formatToParts()`.
