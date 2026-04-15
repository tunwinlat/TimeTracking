## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-03-22 - Optimize Date Formatting with Intl.DateTimeFormat
**Learning:** Using `Intl.DateTimeFormat().formatToParts()` to manually extract and combine year, month, and day into a `YYYY-MM-DD` string is extremely slow due to array creation and multiple `.find()` operations.
**Action:** When a standard `YYYY-MM-DD` format is needed (especially in loops or hot paths), use the `sv-SE` or `en-CA` locale directly with the `.format(date)` method, which natively outputs `YYYY-MM-DD` string and avoids the overhead of `.formatToParts()`.
