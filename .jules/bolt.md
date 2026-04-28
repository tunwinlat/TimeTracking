## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-04-28 - Optimize repetitive date formatting to ISO string
**Learning:** Instantiating `Intl.DateTimeFormat` inside frequently called loops or API route handlers introduces unnecessary object creation overhead. Additionally, coercing its output to a `YYYY-MM-DD` string via `.formatToParts()` and array iteration is computationally expensive and brittle compared to native locale-based formatting.
**Action:** When a standard `YYYY-MM-DD` output is needed (e.g., for grouping keys or filenames), use the `en-CA` locale natively with `.format(date)` and explicit options `{ year: 'numeric', month: '2-digit', day: '2-digit' }`. Furthermore, cache instances of `Intl.DateTimeFormat` outside of loops or in a module-level `Map` keyed by timezone to reuse them across multiple calls.
