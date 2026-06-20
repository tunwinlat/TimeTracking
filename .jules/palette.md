## 2025-01-14 - Add ARIA Labels to Icon-Only and Template Buttons
**Learning:** Reusable UX pattern for icon-only and interactive element buttons within this design system: when using smaller UI elements like circular templates, tab selectors, or tag suggestions without clear textual context, always apply aria-label attributes for better screen-reader accessibility.
**Action:** Consistently review new additions of icon-centric components (like Sparkles/Plus icons or template buttons) and manually enforce ARIA descriptions to ensure full accessibility support.
## 2025-02-28 - Add htmlFor mapping to loose labels and missing group accessibility
**Learning:** Reusable UX pattern for loose labels next to Select/Input inputs, or a group of options. Found instances across dialogs and modal components.
**Action:** Add htmlFor mapped to their target ids, and role='group' with aria-labelledby mapped to the label's id to ensure full accessibility support.
