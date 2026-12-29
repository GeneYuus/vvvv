# Pass 91 - Geist Composite Typography & NumberFlow Engine

```xml
<objective>
Upgrade typography to offline Geist Variable + Geist Mono Variable using BoardUI 13-family x 4-weight composite tokens, replace all numeric tickers with @number-flow/react (plus Jetpack Compose parity), and rebuild Web, Windows .EXE, and Android .APK.
</objective>

<priority_1>
1. Offline Geist + Geist Mono Swap & Prune:
   - Bundle @fontsource-variable/geist and @fontsource-variable/geist-mono offline for Web and Base64-inlined .EXE, plus matching variable .ttf files in android/app/src/main/res/font/.
   - Remove unused DM Sans and Azeret Mono packages/binaries. Enforce tabular-nums on all numeric surfaces.
2. BoardUI Composite Typography Tokens:
   - Create src/styles/typography.css with 13 families x 4 weights (400/500/600/700): large-title (64/80), display-1 (56/72), display-2 (48/64), display-3 (40/54), display-4 (32/44), title-1 (24/34), title-2 (20/26), title-3 (18/25), headline (16/22), body (14/20), body-2 (13/18), caption-1 (12/16 +0.15px), caption-2 (11/15 +0.2px).
   - Register every text-{family}-{weight} token in src/utils/cx.ts using extendTailwindMerge (tailwind-merge) so semantic color classes never strip size/leading metrics. Mirror the scale in Android Compose Typography.
   - Keep mineral emerald text colors (#f2f8f6 primary, #b9cfc5 secondary) intact.
3. @number-flow/react Integration:
   - Install @number-flow/react and create src/components/pwa/PwaNumberFlow.tsx wrapping NumberFlow, NumberFlowGroup, and continuous.
   - Default to willChange={false}, respectMotionPreference={true}, forwarded CSP nonce, Intl.NumberFormatOptions, directional trend, and ~360ms ease-out timings.
   - Replace all custom numeric animations across Home, Products, Detail, Margins, Buyers, and KPIs. Verify Shadow DOM styles pass active Web and Windows .EXE CSP with zero console errors.
   - Implement 1:1 Android Compose PwaNumberFlowText using per-digit vertical AnimatedContent slides with tnum and reduced-motion support.
</priority_1>

<non_goals>
- Do NOT set willChange={true} on NumberFlow or exceed 4 CSS will-change declarations.
- Do NOT load external font CDNs or alter layout geometry or Android pinned bottom nav.
</non_goals>

<verification>
- Pass tsc --noEmit, cx() merge + CSP + zero-legacy-ticker + naming/CBOM tests, 1440x900 and 390x844 overflow checks, and clean rebuilds for Web, Windows .EXE, and Android .APK. Update pwa_pass_ledger.md.
</verification>
```
