## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2026-05-04 - Cache Intl.DateTimeFormat for High-Frequency String Generations
**Learning:** Instantiating `Intl.DateTimeFormat` within frequently called utility functions (`formatDate`, `formatTime`, `formatDateISO`) causes significant CPU overhead due to V8's slow initialization of ICU formatting objects. Additionally, generating `YYYY-MM-DD` strings via `formatToParts()` is extremely slow compared to native locale outputs.
**Action:** Always cache `Intl.DateTimeFormat` instances (e.g. using a `Map` keyed by timezone) outside the execution path of frequently-called functions. When needing specific output structures like `YYYY-MM-DD`, leverage built-in locales like `en-CA` natively with `.format()` rather than manually parsing `en-US` parts.
