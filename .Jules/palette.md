
## 2024-05-19 - Missing keyboard support on custom accordion toggles
**Learning:** React components acting as accordions or collapsible section headers (like CardHeader with onClick) frequently lack keyboard accessibility and ARIA states if not explicitly provided. This completely blocks keyboard-only users from expanding or collapsing sections.
**Action:** When implementing custom interactive elements for toggling visibility, always include `role="button"`, `tabIndex={0}`, `aria-expanded`, and an `onKeyDown` handler that triggers on both 'Enter' and ' ' (Space) keys, as well as `focus-visible` styles for visual feedback.

## 2024-05-18 - Missing Utility Interactions
**Learning:** Users often need to export or reuse data within the app (like task notes), and missing utility interactions (like a "copy to clipboard" button) creates friction. Additionally, I found instances of duplicate `aria-label` attributes on complex component wrappers like `<button>` inside `<TooltipTrigger>`.
**Action:** When creating text-heavy views (notes, reports), always consider adding quick-copy or export actions. Also, carefully review `aria-label` assignments to prevent duplication which causes screen readers to redundantly announce elements.

## 2024-05-19 - ARIA Tablists vs Toolbars
**Learning:** When adding `role="tablist"` to existing UI component groups, it's easy to accidentally create an invalid ARIA structure if the container holds mixed elements (like tooltips, standard buttons, or dropdowns). A true `tablist` must strictly contain `tab` elements.
**Action:** When making custom toggle button groups accessible that contain mixed elements or complex wrappers, use `role="toolbar"` on the container and `aria-pressed` on the buttons instead of forcing the `tablist`/`tab`/`aria-selected` paradigm. Always pair these with `focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none` for keyboard visibility.
