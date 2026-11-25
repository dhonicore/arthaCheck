# M3 — Loan Truth Receipt: documented assumptions

Scope: M3 only (`BUILD_PLAN_V2.md:52-60`). No M4+ features were implemented.

1. **No ingestion in M3.** Every figure comes from the M2 inputs the user typed. No KFS extraction, OCR, LLM result or confidence label is fabricated. The "Mark amounts as from my KFS" control records a *user assertion* that a number was copied from a document; it is not an extraction claim.
2. **GST base.** `GST = round(0.18 × processing fee)`, applied to the processing fee only and rounded to whole rupees. If a future KFS states GST applies to other charges, this assumption must be revisited before M8 ingestion.
3. **Authoritative haircut.** The M2 "Upfront deductions" input remains the total deduction used by the engine. Itemised amounts *describe* it. GST is derived from the processing fee, and any remainder is shown as "Other / unspecified" rather than guessed. If itemised amounts exceed the entered total, a calm inline message reports the excess and the engine still uses the user-entered total.
4. **Shared engine.** All arithmetic delegates to `web/src/lib/math.ts` (`calculateLoan` / `solveTrueApr`). M3 adds no second implementation of IRR, net disbursal or payback.
5. **Advertised rate.** M2 has no advertised-rate input, so no comparison is invented. `ReceiptCard` accepts an optional `advertisedRate`; the badge appears only when a real value is supplied and True APR exceeds it by more than 1 percentage point. The receipt states that no advertised rate was supplied.
6. **Confidence gating.** Fields default to `high` (user-entered). After the user marks them as document-sourced, each becomes `verify` with an amber outline and a `Tap to verify` control; results are withheld (`—`) until every such field is confirmed. This implements AC-M3.4 without claiming any AI result.
7. **Bar proportions.** Widths use sanctioned principal as the denominator. If deductions exceed principal, the bar clamps to 100% and a note explains the clamp rather than rendering a misleading overflow segment.
8. **Motion.** Springs use `motion/react` `stiffness: 400, damping: 30`; reduced-motion users get immediate values. The entry zone collapses into the compact bar with a spring fade/slide.
