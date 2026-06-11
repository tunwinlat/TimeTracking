
## 2024-05-19 - Missing keyboard support on custom accordion toggles
**Learning:** React components acting as accordions or collapsible section headers (like CardHeader with onClick) frequently lack keyboard accessibility and ARIA states if not explicitly provided. This completely blocks keyboard-only users from expanding or collapsing sections.
**Action:** When implementing custom interactive elements for toggling visibility, always include `role="button"`, `tabIndex={0}`, `aria-expanded`, and an `onKeyDown` handler that triggers on both 'Enter' and ' ' (Space) keys, as well as `focus-visible` styles for visual feedback.

## 2024-05-18 - Missing Utility Interactions
**Learning:** Users often need to export or reuse data within the app (like task notes), and missing utility interactions (like a "copy to clipboard" button) creates friction. Additionally, I found instances of duplicate `aria-label` attributes on complex component wrappers like `<button>` inside `<TooltipTrigger>`.
**Action:** When creating text-heavy views (notes, reports), always consider adding quick-copy or export actions. Also, carefully review `aria-label` assignments to prevent duplication which causes screen readers to redundantly announce elements.

## 2024-06-11 - Avoid native `title` on Tooltip elements
**Learning:** Adding a native HTML `title` attribute to an element or its children within a custom `<TooltipTrigger asChild>` (like Radix UI's) causes screen readers to redundantly announce the text twice—once from the custom tooltip and once from the native attribute.
**Action:** Always remove native `title` attributes when wrapping interactive elements inside a `<Tooltip>` or `<TooltipTrigger asChild>` component. Rely on the tooltip's `TooltipContent` or a dedicated `aria-label` for screen reader accessibility.
