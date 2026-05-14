
## 2024-05-19 - Missing keyboard support on custom accordion toggles
**Learning:** React components acting as accordions or collapsible section headers (like CardHeader with onClick) frequently lack keyboard accessibility and ARIA states if not explicitly provided. This completely blocks keyboard-only users from expanding or collapsing sections.
**Action:** When implementing custom interactive elements for toggling visibility, always include `role="button"`, `tabIndex={0}`, `aria-expanded`, and an `onKeyDown` handler that triggers on both 'Enter' and ' ' (Space) keys, as well as `focus-visible` styles for visual feedback.

## 2024-05-18 - Missing Utility Interactions
**Learning:** Users often need to export or reuse data within the app (like task notes), and missing utility interactions (like a "copy to clipboard" button) creates friction. Additionally, I found instances of duplicate `aria-label` attributes on complex component wrappers like `<button>` inside `<TooltipTrigger>`.
**Action:** When creating text-heavy views (notes, reports), always consider adding quick-copy or export actions. Also, carefully review `aria-label` assignments to prevent duplication which causes screen readers to redundantly announce elements.

## 2024-05-19 - Missing ARIA roles on custom tab interfaces
**Learning:** Custom tab interfaces built with regular `div` and `button` elements often lack necessary ARIA roles (`role="tablist"`, `role="tab"`, `aria-selected`), making them inaccessible to screen readers. They also frequently miss explicit focus indicators (`focus-visible`).
**Action:** When creating or modifying elements that function as tabs, ensure they include `role="tab"`, `aria-selected`, and clear `focus-visible` styling to support keyboard and screen reader navigation. Ensure the parent container has `role="tablist"`.
