## 2024-03-12 - Missing ARIA Labels on Icon-Only Buttons
**Learning:** Destructive actions and responsive icon-only buttons (like mobile navigation toggles or delete icons) frequently miss accessibility labels in this application. These are critical for screen reader compatibility, especially on important actions like "Delete".
**Action:** When working on UI components or reviewing pages, specifically search for icon-only `<Button>` elements (e.g., ones lacking a text node or a `<span>` containing text) and ensure they have an explicit `aria-label` attribute.
