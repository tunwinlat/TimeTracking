
## 2024-05-19 - Missing keyboard support on custom accordion toggles
**Learning:** React components acting as accordions or collapsible section headers (like CardHeader with onClick) frequently lack keyboard accessibility and ARIA states if not explicitly provided. This completely blocks keyboard-only users from expanding or collapsing sections.
**Action:** When implementing custom interactive elements for toggling visibility, always include `role="button"`, `tabIndex={0}`, `aria-expanded`, and an `onKeyDown` handler that triggers on both 'Enter' and ' ' (Space) keys, as well as `focus-visible` styles for visual feedback.

## 2024-05-18 - Missing Utility Interactions
**Learning:** Users often need to export or reuse data within the app (like task notes), and missing utility interactions (like a "copy to clipboard" button) creates friction. Additionally, I found instances of duplicate `aria-label` attributes on complex component wrappers like `<button>` inside `<TooltipTrigger>`.
**Action:** When creating text-heavy views (notes, reports), always consider adding quick-copy or export actions. Also, carefully review `aria-label` assignments to prevent duplication which causes screen readers to redundantly announce elements.

## 2024-05-20 - Missing focus indicators on custom interactive elements
**Learning:** Custom tabs, toggle buttons, icon buttons, and interactive dropdown triggers often omit explicit `focus-visible` styles, leading to poor keyboard accessibility because default browser focus rings may be inadequate or hidden by other styles.
**Action:** Always verify that custom interactive elements include `focus-visible:ring-2 focus-visible:ring-ring/50` (or similar design system tokens) to ensure a visible and consistent focus state for keyboard users.
