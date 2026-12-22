# NASAQ — UI quality backlog (for a future UI sprint; nothing changed in Phase 0)

## 1. Top bar overflows the page at tablet width (768 px)
- **Where:** every page using `AppLayout`, measured on `/c/:id/overview` (Playwright, Chromium, `deviceScaleFactor` 1).
- **Measured:** page is wider than the viewport by **~9 px in Arabic (RTL)** and **~22 px in English (LTR)**; phones (390 px) have no overflow.
- **Cause (observed):** the right-side action group in the header — `div.ms-auto.flex.min-w-0.shrink-0.items-center…` — has `shrink-0`, so at 768 px its content (client picker, search, quick-create, notifications, language, theme, shortcuts) does not fit next to the title area and pushes past the edge.
- **Suggested fix (later):** let the group wrap or collapse secondary buttons into an overflow menu between `md` and `lg`; remove `shrink-0` from the group or give the title area `min-w-0 truncate`.
- **Guard:** `e2e/responsive.spec.ts` allows ≤ 32 px at 768 px and **0–1 px at 390 px**. When fixed, tighten the 768 limit to 1 px.
- **Not changed** because Phase 0 forbids visual changes.
