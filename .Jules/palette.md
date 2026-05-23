
## 2024-05-19 - Missing keyboard support on custom accordion toggles
**Learning:** React components acting as accordions or collapsible section headers (like CardHeader with onClick) frequently lack keyboard accessibility and ARIA states if not explicitly provided. This completely blocks keyboard-only users from expanding or collapsing sections.
**Action:** When implementing custom interactive elements for toggling visibility, always include `role="button"`, `tabIndex={0}`, `aria-expanded`, and an `onKeyDown` handler that triggers on both 'Enter' and ' ' (Space) keys, as well as `focus-visible` styles for visual feedback.

## 2024-05-18 - Missing Utility Interactions
**Learning:** Users often need to export or reuse data within the app (like task notes), and missing utility interactions (like a "copy to clipboard" button) creates friction. Additionally, I found instances of duplicate `aria-label` attributes on complex component wrappers like `<button>` inside `<TooltipTrigger>`.
**Action:** When creating text-heavy views (notes, reports), always consider adding quick-copy or export actions. Also, carefully review `aria-label` assignments to prevent duplication which causes screen readers to redundantly announce elements.

## 2024-05-20 - Redundant tooltips and interactive wrappers
**Learning:** When using custom tooltip components (like Radix UI's `<TooltipTrigger asChild>`), having a native `title` attribute on nested elements causes screen readers to redundantly announce the tooltip text twice. Additionally, replacing native `<button>` elements with `div role="button"` is an accessibility anti-pattern.
**Action:** Always remove native `title` attributes when a custom tooltip or `aria-label` provides the same context. Never replace native semantic buttons with `divs` to solve nesting issues; instead, restructure the DOM or use `role="toolbar"` with `aria-pressed` on native buttons.
