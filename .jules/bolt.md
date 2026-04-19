## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-03-22 - Avoid Memoizing Intl.DateTimeFormat in React Root
**Learning:** Moving \`Intl.DateTimeFormat\` instantiations that only execute on discrete user interactions (like a button click) to a \`useMemo\` hook at the root of a React component shifts the execution cost from a deferred, async event handler to the critical path of the initial render. This degrades initial load performance while providing no measurable benefit during the event execution.
**Action:** Do not "optimize" by hoisting deferred formatting calls or lightweight sync lookups into root-level React hooks unless they are actively causing expensive re-renders during the normal lifecycle.

## 2024-03-22 - Optimize Intl.DateTimeFormat in Utility Modules
**Learning:** Re-instantiating `Intl.DateTimeFormat` within frequently called utility functions (like those used for data synchronization or rendering lists) incurs significant CPU overhead.
**Action:** Implement a module-level dictionary or `Map` to cache `Intl.DateTimeFormat` instances keyed by their configuration options (e.g., timezone and format type). This allows the application to reuse the expensive formatter objects across multiple function calls, improving throughput during batch operations or renders.
