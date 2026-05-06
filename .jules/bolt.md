## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-05-06 - Optimize repetitive Intl.DateTimeFormat instantiation
**Learning:** `Intl.DateTimeFormat` instantiation is notoriously slow, particularly in V8 engines. When a date formatter is called repeatedly (such as inside a loop, when iterating tasks to get their YYYY-MM-DD grouping key, or recursively formatting content blocks), re-instantiating the formatter object significantly degrades performance.
**Action:** Always instantiate `Intl.DateTimeFormat` outside of loops. For utility functions used across the application, implement a module-level cache (e.g., a `Map` keyed by locale and stringified options) to reuse formatter instances and drastically reduce overhead. Additionally, use the `en-CA` locale with native `.format(date)` instead of splitting arrays from `en-US`'s `formatToParts()` when outputting ISO-like YYYY-MM-DD formats.
