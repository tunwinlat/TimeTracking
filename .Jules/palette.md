
## 2024-05-19 - Missing keyboard support on custom accordion toggles
**Learning:** React components acting as accordions or collapsible section headers (like CardHeader with onClick) frequently lack keyboard accessibility and ARIA states if not explicitly provided. This completely blocks keyboard-only users from expanding or collapsing sections.
**Action:** When implementing custom interactive elements for toggling visibility, always include `role="button"`, `tabIndex={0}`, `aria-expanded`, and an `onKeyDown` handler that triggers on both 'Enter' and ' ' (Space) keys, as well as `focus-visible` styles for visual feedback.
