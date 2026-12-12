# ArthaCheck V2 — Design System

**Status:** authoritative UI contract for the rebuild. Every UI decision must trace to this file.
**Sources (in precedence order):**
1. `docs/PRODUCT_SPEC.md` — product behaviour and feature scope.
2. `docs/UI_UX_SPEC.md` — exact copy, layout, motion and accessibility rules.
3. `docs/references/ArthaCheck redesign.pdf` and `.html` — visual authority for Screens 1–3 (entry, receipt, KFS Diff).
4. `docs/PREMIUM_UI_GUIDE.md` — engineering workflow only (stack, three passes, Playwright loop).

**Precedence rule:** the product and UI/UX specifications override the generic examples in the premium guide. The reference redesign overrides the superseded V2 "Calm Clarity"/Inter/indigo visual system. The V1 design and plan documents were removed from the tree during the repository-hygiene pass (see `CHANGELOG.md`; history remains in Git) and yield wherever they conflict. No feature in the product spec may be removed to simplify the redesign.

---

## 1. Aesthetic direction — "Warm Editorial Finance"

A loan decision is an anxious moment. The interface must feel like a **trusted, private financial co-pilot**: an editorial, paper-like canvas with a near-black truth panel; mint for money that reaches the borrower; amber for verification; red only for genuine cashflow danger.

- **De-escalate anxiety.** Warm off-white canvas, white cards, hairline borders, calm language. No blue fintech gradients, no dark app canvas.
- **One hero truth.** The Instrument Serif APR dominates the dark panel; supporting figures are Geist Mono and visually subordinate.
- **Progressive disclosure.** Show the three input fields and the headline truth first; deductions, itemisation and offer editors stay behind explicit controls.
- **Lead with value before friction.** No budget form before the Screen 1 audit. The budget CTA is honest: `Coming next` while no route exists.
- **Tactile and live.** Figures interpolate on change; reduced-motion users see correct values instantly.
- **Mobile-first, thumb-friendly.** Primary actions are 48px tall and sit in thumb reach; desktop uses a fluid `1fr / 420px` workspace.
- **Zero dark patterns.** No pre-checked boxes, no affiliate CTAs, no urgency timers, no lender ranking, no fabricated extraction or RBI audit.

---

## 2. Colour system

Default is **high-contrast daylight**; the only large dark surface is the True APR/verdict panel.

| Role | Token | Hex | Mandatory usage |
| :--- | :--- | :--- | :--- |
| App canvas | `--canvas` | `#F5F4F0` | Page background; sticky bar tint at 92% opacity |
| Card surface | `--surface` | `#FFFFFF` | Receipt/form/table cards, 1px `#E8E6DF` hairline |
| Field fill | `--field` | `#FCFBF9` | Inputs and textareas, 1px `#E1DFD7` border |
| Primary ink | `--ink` | `#14130F` | Headings, primary buttons, high-priority figures |
| Label ink | `--label` | `#4A4840` | Field labels, table row labels |
| Muted ink | `--muted-ink` | `#6B685F` | Helpers, eyebrows, secondary copy |
| Action | `--action` | `#14130F` | Primary buttons and links; not a coloured accent |
| Truth panel | `--dark` | `#0F1411` | Live/receipt APR panel background |
| Light on dark | `--light` | `#F2EFE8` | Text and primary button on the truth panel |
| Mint fill | `--mint` | `#7DD3A8` | Cash credited segment, positive signal |
| Mint ink | `--mint-ink` | `#1F7A55` | Lower-APR pill, cash-in-hand figure |
| Amber fill | `--amber` | `#F2B26B` | Deductions segment, quoted-rate gap, verify |
| Amber ink | `--amber-ink` | `#8A4B0F` | Deduction amounts and amber text on light |
| Danger | `--danger` | `#B42318` | Genuine cashflow/invalid-input danger only |
| Shock tint | `--shock-tint` | `#FEF2F2` | Shock-month/contact card tint |
| Sandbox/what-if | `--sandbox` | `#F1EFE8` | Stress sandbox and quiet hover fills |
| Hairline | `--hairline` | `#E8E6DF` | Card borders and dividers between blocks |
| Divider | `--divider` | `#EEECE6` | Receipt/table row dividers |
| Tab track | `--tab-track` | `#EAE8E1` | Compact inline tab container |
| APR muted | `--apr-muted` | `#9BA39B` | Labels and `%` on the dark panel |

FOIR thresholds map **only** to mint/amber/danger: `<40%` mint, `40–50%` amber, `>50%` danger. Amber always means *verify*, never decoration. Unknown values are neutral `—`; never a green ₹0, never a filled bar. PDF clause citation highlights (later milestone) use a translucent ink wash `rgba(20, 19, 15, 0.14)`, not indigo.

---

## 3. Typography

- **UI:** locally loaded **Geist** (400/500/600/700). Sizes: `12 / 13 / 14 / 16 / 20px`.
- **Editorial figures and headings:** locally loaded **Instrument Serif** (400 + italic). Hero H1 `56px/1.02` desktop and `44px/1.02` mobile; True APR `112px` desktop and `96px` mobile; comparison verdict `52px` desktop and `40px` mobile.
- **Supporting figures:** locally loaded **Geist Mono**, tabular numerals with slashed zero. Used for input values, receipt amounts, comparison table values, mobile result bar and all helper numbers. No figure may jitter during a tween or slider drag.
- Never letterspace body copy. Use Indian digit grouping (`₹1,00,000`), keep the rupee symbol attached to the number, and never wrap a rupee figure from its unit.
- Unknown required data renders `—` in muted ink. Optional fields left blank stay blank; they never fabricate a zero.

**Verbatim copy anchors:** `Local redaction ready` / `Redacted locally`; `Scan offer` / `Rough numbers`; `Drop the offer or paste the message. Detected identifiers are redacted on this device before anything is sent.`; `Three numbers from the offer are enough to begin.`; `True APR`; `See full receipt`; `Sanctioned` / `Cash in hand` / `Deducted upfront` / `You pay back`; `See the breakdown`; `Edit loan`; `KFS Diff`; `Offer B costs 3.7 points more.`; `Cash in hand and total payback are shown for context, not ranked.` Any privacy line must state that redaction is pattern/context based, not guaranteed anonymisation, and that manual entry is always available.

---

## 4. Elevation, radius, spacing

- **Radius:** `9px` active tab pill, `12px` input/textarea, `14px` button, `20px` card, `24px` dark hero and mobile bar, `9999px` pills.
- **Elevation:** hairline borders plus `0 1px 2px rgba(20,19,15,.04), 0 12px 32px -12px rgba(20,19,15,.1)`. Dark panel uses a soft dark shadow. No heavy or coloured shadows.
- **Focus:** 2px transparent outline plus a 3px ink ring at 12% opacity; border changes to ink.
- **Spacing:** 4pt/8pt grid. Desktop main padding `24px 48px 0`, grid `minmax(0,1fr) 420px`, gap `40px`; mobile padding `16px`, gap `12–24px`.
- **Touch targets:** every interactive control is at least `48×48px`, including tabs, close button and inline links.

---

## 5. Screen 1 — Zero-Friction Loan X-Ray (built)

**Objective:** the "Aha!" within 10 seconds, before asking for income.

1. **Header:** static `72px` desktop / `64px` mobile; ArthaCheck logomark + wordmark left; privacy pill right. No sticky border.
2. **Entry hero:** eyebrow `Loan X-Ray`; two-line H1; tab-dependent subcopy. Compact inline tabs: `Scan offer` (default) and `Rough numbers`.
3. **Scan path:** dashed dropzone (`Drop KFS PDF, WhatsApp screenshot, or paste loan SMS.`), paste area, `Analyze offer`, `Compare two offers side-by-side (KFS Diff)` and `Try a sample offer`. Only the local PII scrub step completes; extraction and RBI audit remain honestly pending until the backend exists. No fabricated document read.
4. **Manual path:** `Loan amount`, `Monthly EMI`, `Tenure`, `Upfront deductions`, `Advertised rate`. Values use Geist Mono; helpers use Geist. Inline errors; deductions ≥ amount blocks math. Sample figures carry a `Sample values` badge until `Clear sample`; the badge survives edits so sample numbers are never unlabelled.
5. **Live truth panel:** `True APR` label, serif APR, quoted-rate gap sentence, proportional mint/amber haircut bar with labels **below** the bar. Live variant adds `Cash in hand`, `You pay back` and `See full receipt`. Receipt variant hides those on mobile so the hero is exactly the compact reference panel.
6. **Receipt:** four-row white card (`Sanctioned`, `Cash in hand`, `Deducted upfront`, `You pay back`), optional `See the breakdown`, honest budget row (`Coming next`), desktop `Edit loan` button and a mobile sticky `Edit loan` bar. Itemisation never changes the deterministic total.
7. **KFS Diff (Screen 3):** full-width verdict `Offer B costs 3.7 points more.`, compact cost-per-₹100 summary, A/B table (True APR, interest + fees per ₹100, cash in hand, total payback, foreclosure), `Lower APR` pill, per-offer editors with `Sample` pills removed only when that offer is edited, and a close X that returns to entry. The displayed gap is derived from the displayed one-decimal APRs so `23.7%` vs `27.4%` reads `3.7 points`, not `3.6`.

**Later milestone, still in scope:** RBI red-flag audit cards with clause quotes, rupee impact and `See in PDF`; confidence verification pill for `extracted_uncertain` fields. Neither is simulated in the M2/M3 shell.

---

## 6. Screen 2 — Pocket Reality & Live Stress Sandbox (future milestone)

**Objective:** budgeting + debt diagnostics + stress testing on one screen, zero extra tabs. Use the same tokens: warm canvas, white cards, mint/amber/danger status only, Geist Mono figures.

1. **Context header:** pinned pill `Testing New Loan: ₹5,000 / mo EMI` with `[Edit Loan]`; reflects the actual confirmed EMI.
2. **Quick pocket input:** `Monthly Take-Home Salary`, `Monthly Living Bills`, `Existing Loan EMIs`; Indian formatting and `-₹1,000` / `+₹1,000` steppers. `Include Planned Savings` is off/separate by default with the micro-note about pausing savings but not EMI.
3. **Verdict dashboard:** FOIR meter with mint/amber/danger status pills (`Safe Zone`, `Tight Buffer`, `Danger Zone — High EMI Bounce Risk`) and three survival cards: `Planned Month`, `Real-World Month (+15% UPI Spend)`, `Shock Month (₹5,000 Emergency)`. Shock card uses `--shock-tint` and the bounce/CIBIL warning. A 10%-pay-drop shock mode is also supported.
4. **Stress sandbox:** `#F1EFE8` container; Income Change slider `-20%` to `+20%`; Unexpected Monthly Expense `₹0` to `₹15,000` with `Bike Repair ₹3k`, `Medical ₹5k`, `Festival ₹8k` presets. Figures update at 60fps; haptics only at the positive→negative boundary.
5. **Contextual modules:** WhatsApp negotiation card; government credit escape hatch (question + `Business / Shop`, `Street Vending`, `Home Repair`, `Personal` pills and exact EMI comparison across **PM Mudra, PMEGP, PM SVANidhi, PMAY**); family verdict card with Hindi/Kannada/Tamil audio and a privacy-safe share image that hides exact salary.

---

## 8. Motion & micro-interactions

- Figures tween from their previous value over `350ms` with `cubic-bezier(.2,.8,.2,1)` via `requestAnimationFrame`; no first-paint animation. Spring `stiffness: 400, damping: 30` is reserved for physical gestures.
- Scanning choreography is a 3-step checklist (~`0.4s` per step), but only the local scrub step may show complete until real extraction/audit exists.
- Tabs and view transitions are short cross-fades/slides; never animate financial verdicts as optimistic states.
- Motion respects `prefers-reduced-motion`: all tweens/springs/haptics stop, values remain correct.

---

## 9. Trust, privacy and accessibility guardrails

- Regex PII scrubber (Name, PAN, Aadhaar, Phone, Account No.) runs in-browser before any network call. Privacy pill reflects only the check that actually ran; a file upload that checks only the filename never claims the contents were scanned.
- Calculation is blocked only by unknown/invalid principal, EMI or tenure. Itemisation and advertised rate never gate the headline math.
- Sample figures are always labelled; clearing removes both values and label. User-entered values are never labelled sample.
- All displayed numbers trace to stored inputs and deterministic formulas. No approval, eligibility or advice claims.
- Jargon tooltips use the user's own numbers. WCAG AA+ contrast; 48px touch targets; keyboard access for all tabs, editors and accordions.
- Skeleton loaders instead of layout shifts; optimistic reversibility only for UI state, never for verdicts.

---

## 10. Banned anti-patterns

- Blue/indigo accents, dark app canvas, violet/pink gradients, neon palettes, generic dashboard chrome.
- Heavy or coloured drop shadows; decorative amber; red outside genuine cashflow danger.
- Monospaced hero headings (hero APR/verdict are Instrument Serif); non-tabular money; rupee figures wrapped from their unit.
- Showing every fee at once; hiding deductions inside the headline; green ₹0 or a filled bar for unknown data.
- Fabricated extraction/RBI audit, unlabelled sample figures, pre-checked boxes, affiliate CTAs, urgency timers.
- One-shot mega-prompts and unaudited UI: the three-pass workflow and Playwright checks are mandatory.

---

## 11. Enforcement: stack, three passes, Playwright

- **Stack:** Next.js App Router + TypeScript, Tailwind CSS, `shadcn/ui` primitives, `motion/react`, PDF.js; FastAPI backend, PyMuPDF/pdfplumber, Gemini structured outputs, deterministic Python math, Supabase, Bhashini/Sarvam/Edge TTS.
- **Three focused passes for every major view:** (1) structure with real data and zero animation; (2) tactile feel — responsive layout, loaders, reversible states, spring transitions, keyboard access; (3) subtraction audit — cut ~30% of noise until the primary action stands out.
- **Visual loop:** after each pass, capture and inspect Playwright screenshots at **1440px** and **390px**. Check overflow, spacing, contrast, touch targets, long labels, zero/error/loading states and numeral jitter. Fix every finding and record evidence paths in the build log.
