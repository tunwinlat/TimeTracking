## 2026-03-13 - Prevent Unnecessary API Polling for Live Timers
**Learning:** Next.js parent components that poll backend APIs just to update a visual timer cause excessive network requests, DB load, and full re-renders, especially when child components can independently manage local visual state.
**Action:** Always avoid setting up polling intervals in parent components for live visual updates; instead, use local state and intervals in the specific child component responsible for displaying the timer.

## 2024-03-22 - Optimize sequential DB calls with Promise.all and $transaction
**Learning:** Sequential, independent database queries (e.g., fetching a target record and a current record separately) introduce unnecessary network and database round-trips. Similarly, executing multiple independent updates sequentially adds overhead.
**Action:** When data fetching is independent, use `Promise.all` to parallelize queries. When performing multiple updates in the same logical operation (e.g., updating related tasks and then archiving a project), batch them into a single `prisma.$transaction()` to minimize round-trips.

## 2024-04-12 - Avoid formatToParts for YYYY-MM-DD Date Formatting
**Learning:** Using `Intl.DateTimeFormat().formatToParts()` to extract year, month, and day and manually concatenate them into a `YYYY-MM-DD` string introduces significant performance overhead, especially inside loops (e.g., grouping tasks by date). This manual extraction was 3-4x slower in benchmarks than native string formatting.
**Action:** When a reliable `YYYY-MM-DD` output is needed, change the locale from `'en-US'` to `'en-CA'` (or `'sv-SE'`) and return `formatter.format(date)` directly. This natively outputs the ISO 8601-like format efficiently without manual parsing.

## 2026-05-04 - Cache Intl.DateTimeFormat for High-Frequency String Generations
**Learning:** Instantiating `Intl.DateTimeFormat` within frequently called utility functions (`formatDate`, `formatTime`, `formatDateISO`) causes significant CPU overhead due to V8's slow initialization of ICU formatting objects. Additionally, generating `YYYY-MM-DD` strings via `formatToParts()` is extremely slow compared to native locale outputs.
**Action:** Always cache `Intl.DateTimeFormat` instances (e.g. using a `Map` keyed by timezone/options) outside the execution path of frequently-called functions. When needing specific output structures like `YYYY-MM-DD`, leverage built-in locales like `en-CA` natively with `.format()` rather than manually parsing `en-US` parts.
## 2026-05-15 - Redundant Nested Includes in findMany cause N+1 Overhead
**Learning:** Using `include: { user: { include: { craftConfig: true } } }` on a `findMany` query (e.g. fetching all tasks for a specific user) forces Prisma and the database to redundantly process, allocate, and serialize the exact same parent `user` and `craftConfig` objects for every single child record returned.
**Action:** Always decouple parent/config data lookups from child list queries when the parent is common. Use `Promise.all` to fetch the child list (e.g. `activeTasks`) and the shared configuration (e.g. `craftConfig`) in parallel independent queries to minimize memory footprint and database serialization overhead.

## 2024-05-15 - Optimize Timezone Formatting
**Learning:** Using `Intl.DateTimeFormat().formatToParts()` inside frequently called utilities introduces major overhead, and instantiating `Intl.DateTimeFormat` on every call is a significant V8 CPU bottleneck.
**Action:** Always cache `Intl.DateTimeFormat` instances in a `Map` keyed by `timeZone` (and other options) in utility modules. For specific layouts like `YYYY-MM-DDTHH:mm`, rely on native locales like `sv-SE` using `.format()` and string replacements rather than expensive `.formatToParts()` mappings.
