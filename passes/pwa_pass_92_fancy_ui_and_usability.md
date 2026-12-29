# Pass 92 - Restrained Fancy Microinteractions & Usability Polish

```xml
<objective>
Add restrained copy-paste microinteractions inspired by fancycomponents.dev alongside a visual hierarchy and usability refinement across Web, Windows .EXE, and Native Android .APK, then execute full clean builds.
</objective>

<priority_1>
1. Copy-Paste Motion Primitives (src/components/pwa/motion/):
   - Wrap app motion usage in LazyMotion (domAnimation, strict) or pure CSS transforms to keep bundles lean and 120Hz lagless:
   - PwaVerticalCutReveal: one-shot initial-mount masked reveal on top-level page and modal titles (never replayed on scroll).
   - PwaLetterSwapHover: subtle desktop hover swap on rail links and secondary Razor Ghost triggers (disabled on touch devices and prefers-reduced-motion).
   - PwaUnderlineHover: crisp 1px hairline underline on inline links and filter tabs.
   - PwaTextRotate: smooth compact state label swap (Locked/Ready, Active/Archived, Saved).
   - Mirror restrained one-shot header reveal and tactile tap feedback natively in Android Compose without elastic bounce.
2. Visual Elegance & Usability Polish:
   - Enforce a clear 3-tier contrast hierarchy (primary #f2f8f6, secondary #b9cfc5, muted sage tertiary) so titles and NumberFlow KPIs lead cleanly.
   - Normalize spacing onto a 4px/8px grid across cards, filter bars, dense tables, and modal footers; remove redundant dividers where whitespace already groups content.
   - Guarantee 44px-48px mobile/Android touch targets, crisp desktop focus-visible rings, and concise single-action labels.
</priority_1>

<non_goals>
- Do NOT add physics/gravity toys, pixel/image trails, screensavers, SVG gooey/pixelate filters, or Fancy Basic Number Ticker.
- Do NOT attach hover/reveal motion to the stationary Login Portal (transform: none).
- Do NOT break 4px/6px/10px radius precision, pinned Android bottom nav, Touch-Scroll Yield Gate, or <= 4 will-change cap.
</non_goals>

<verification>
- Pass tsc --noEmit, unit/naming/CBOM gates, 1440x900 and 390x844 checks (0 console errors, 0 overflow, 0 scroll-replay), and clean rebuilds for Web, Windows .EXE, and Android .APK. Update pwa_pass_ledger.md.
</verification>
```
