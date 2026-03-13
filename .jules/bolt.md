## 2024-05-24 - [Avoid unnecessary server polling for live updates]
**Learning:** Polling the backend (via `setInterval` and `fetchTasks` in `app/page.tsx`) every 5 seconds to update the active task's duration causes unnecessary network requests, database load, and parent component re-renders.
**Action:** Remove the `setInterval` in `app/page.tsx`. The `TaskHeader` component already independently ticks its visual display timer, so the continuous server polling is redundant and can be safely eliminated without breaking the live timer for the user.
