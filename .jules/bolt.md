## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-03-22 - Optimize repetitive Intl.DateTimeFormat instantiations
**Learning:** Functions like `formatDateISO` or `formatDate` that instantiate a new `Intl.DateTimeFormat` object on every call create a severe performance bottleneck, especially when called inside loops (like syncing multiple tasks). `Intl.DateTimeFormat` instantiation is notoriously expensive in JavaScript/Node.js. Furthermore, using `en-US` with `.formatToParts()` to manually extract and concatenate `YYYY-MM-DD` is slow and brittle compared to native ISO-like locales.
**Action:** Always implement a module-level dictionary (`Map`) to cache `Intl.DateTimeFormat` instances keyed by their configuration options (e.g., timezone and format type) to reuse them across frequent utility function calls. Also, leverage locales like `en-CA` or `sv-SE` with `.format(date)` to natively and safely output `YYYY-MM-DD` instead of manual extraction.
