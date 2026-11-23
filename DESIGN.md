# ArthaCheck V2 — Design System

**Status:** authoritative UI contract for the rebuild. Every UI decision must trace to this file.
**Sources (in precedence order):**
1. `docs/PRODUCT_SPEC.md` — product behavior and feature scope.
2. `docs/UI_UX_SPEC.md` — exact visual, copy, motion and accessibility rules.
3. `docs/PREMIUM_UI_GUIDE.md` — engineering workflow only (stack, three passes, Playwright loop).

**Precedence rule:** the product and UI/UX specifications override the generic examples in the premium guide. Do **not** copy the guide's dark `#0A0A0B` canvas, Geist fonts, Linear/Vercel aesthetic, blue `#3B82F6` accent, or 3-column feature grids. `docs/PRODUCT_DESIGN.md`, `BUILD_PLAN.md` and `README.md` describe the superseded V1 app and yield to these specs wherever they conflict.

---

## 1. Aesthetic direction — "Calm Clarity"

A loan decision is an anxious moment. The interface must feel like a **trusted, private financial co-pilot**: the crisp minimalism of Zerodha, the tactile warmth of Jupiter, the calm diagnostic clarity of Apple Health.

- **De-escalate anxiety.** Generous whitespace, soft hairline borders, calm language. Bold red is reserved strictly for genuine cashflow danger (EMI-bounce / CIBIL risk).
- **Progressive disclosure.** Never show 15 numbers at once. Lead with the headline truth — *Cash in Hand vs. Total Repaid* — then let users expand itemised deductions and PDF clauses.
- **Tactile and live.** Dragging a slider must visibly and smoothly change the monthly buffer in real time (60fps).
- **Mobile-first, thumb-friendly.** Most borrowers receive KFS files on WhatsApp phones. Primary actions sit in thumb reach; desktop scales to a two-column workspace.
- **Zero dark patterns.** No pre-checked boxes, no "Apply Now" affiliate links, no urgency timers, no lender ranking, no commission-driven ordering.

---

## 2. Color system

Default is **high-contrast daylight**. Obsidian mode is *optional per spec* and, if built, must remap the same semantic roles with WCAG AA+ contrast — never change meaning.

| Role | Name | Hex | Mandatory usage |
| :--- | :--- | :--- | :--- |
| App canvas | Alabaster Slate | `#F8FAFC` | Main background (softer than pure white) |
| Card surface | Pure White | `#FFFFFF` | Elevated cards, `1px solid #E2E8F0` hairline |
| Primary ink | Deep Midnight | `#0F172A` | Headings, rupee figures, high-priority labels |
| Secondary ink | Muted Slate | `#475569` | Explanatory copy, subtitles, input labels |
| Primary action | Trust Indigo | `#1E40AF` | Primary buttons, active slider tracks, PDF citation highlights |
| Safe / verified | Emerald Teal | `#059669` | FOIR < 40%, RBI protections, money saved, cash credited |
| Caution / verify | Warm Amber | `#D97706` | FOIR 40–50%, hidden fees, low-confidence OCR fields |
| Danger / trap | Coral Crimson | `#DC2626` | Negative shock surplus, FOIR > 50%, predatory clauses |
| Shock card tint | Rose | `#FEF2F2` | Shock-month card background |
| Slider container | Slate | `#F1F5F9` | Inline what-if stress sandbox background |

FOIR thresholds map **only** to safe/caution/danger: `<40%` emerald, `40–50%` amber, `>50%` crimson. Citations highlight in translucent indigo. Amber always means *verify*, never *decorative accent*.

---

## 3. Typography

- **UI & headings:** `Plus Jakarta Sans` (preferred) or `Inter`. Humanist geometric sans, open counters for small screens.
- **Financial figures:** `JetBrains Mono` (preferred) or `Inter` with `tabular-nums`. **All** currency amounts and percentages use tabular numerals so slider dragging causes zero horizontal jitter.
- Include Indian digit grouping (`₹1,00,000`), keep currency symbol attached to the number, never wrap a rupee figure from its unit.
- Sentence case everywhere. Headline truth figures dominate; supporting numbers are visually subordinate.

---

## 4. Elevation, radius, spacing

- **Radius:** `16px` primary cards, `12px` input containers, `9999px` status badges and quick-action chips.
- **Elevation:** crisp `1px` borders (`#E2E8F0`) plus ambient shadow `0 4px 20px -2px rgba(15, 23, 42, 0.04)`. No heavy or coloured shadows.
- **Spacing:** 4pt/8pt grid (`p-4`, `p-6`, `gap-4`, `gap-6`), generous vertical breathing room between decision blocks. (Grid is a guide-derived implementation default; spec copy and hierarchy always win.)

**Tailwind/shadcn token mapping** (define once, use everywhere):

```
--canvas: #F8FAFC; --surface: #FFFFFF; --border: #E2E8F0;
--ink: #0F172A; --ink-muted: #475569; --action: #1E40AF;
--safe: #059669; --caution: #D97706; --danger: #DC2626;
--shock-tint: #FEF2F2; --sandbox: #F1F5F9;
--radius-card: 16px; --radius-input: 12px; --radius-pill: 9999px;
--shadow-ambient: 0 4px 20px -2px rgba(15,23,42,0.04);
```

---

## 5. Screen 1 — Zero-Friction Loan X-Ray

**Objective:** the "Aha!" within 10 seconds, before asking for income.

1. **Top navigation:** ArthaCheck wordmark left; **Privacy Shield Pill** reading exactly `Local PII Scrubbing Active` right.
2. **Hero entry zone:** centred card with segmented switcher.
   - Tab A `Scan Loan Offer` (default): large dashed-indigo dropzone — `Drop KFS PDF, WhatsApp screenshot, or paste loan SMS.` Secondary link: `+ Compare 2 offers side-by-side (KFS Diff)`.
   - Tab B `I Only Have Rough Numbers`: three large inputs — `Loan Amount`, `Monthly EMI`, `Tenure in Months` — with instant live calculation as the user types.
3. **Loan Truth Receipt card** (on result): entry zone collapses into a compact bar at top; receipt shows:
   - **Haircut bar:** `Cash Credited to Your Bank` (bold emerald/midnight) vs `Upfront Deductions Shaved Off` (amber segment, expandable to Processing Fee + 18% GST + Bundled Insurance).
   - **Total Payback callout:** `Total You Pay Back` and `True APR`, with a subtle badge when True APR significantly exceeds the advertised rate.
   - **Confidence Verification Pill:** any low-confidence/blurry OCR field shows a soft amber outline and `Tap to verify` micro-badge; no math runs on unverified fields (product spec §3 guardrail).
4. **RBI Red-Flag Audit stack:** 2–4 cards, sorted by severity. Each = left severity accent bar + plain-English headline + one-sentence rupee explanation + `See in PDF` pill. The pill opens a **bottom sheet (mobile)** / **split-screen drawer (desktop)** showing the actual uploaded page with the exact clause highlighted in translucent indigo.
   Required flag families: Bundled Insurance Trap; Penal Charge Abuse; Foreclosure & Lock-In; Cooling-Off Escape Hatch.
5. **Sticky bottom CTA:** `Check If My Monthly Budget Can Handle ₹5,000/mo →` (amount reflects the actual confirmed EMI).

---

## 6. Screen 2 — Pocket Reality & Live Stress Sandbox

**Objective:** budgeting + debt diagnostics + stress testing on **one screen, zero extra tabs**.

1. **Context header:** pinned pill `Testing New Loan: ₹5,000 / mo EMI` with `[Edit Loan]` action (reflect actual EMI).
2. **Section A — 3-field quick pocket input:** `Monthly Take-Home Salary`, `Monthly Living Bills`, `Existing Loan EMIs`, Indian comma formatting, quick `-₹1,000` / `+₹1,000` stepper buttons. Toggle `Include Planned Savings` off/separate by default with micro-note: *"Kept separate because you can pause savings in an emergency, but you cannot pause an EMI."*
3. **Section B — verdict dashboard:**
   - **FOIR meter:** semi-circular or segmented horizontal gauge; status pill copy exactly `Safe Zone (…% of salary)` emerald / `Tight Buffer (…% of salary)` amber / `Danger Zone (…% of salary — High EMI Bounce Risk)` crimson.
   - **3 survival cards** (side-by-side desktop, swipeable mobile): `Planned Month`, `Real-World Month (+15% UPI Spend)`, `Shock Month (₹5,000 Emergency)`. Shock card tinted `#FEF2F2` with warning: *"One medical bill or repair will bounce your EMI and hurt your CIBIL score."* A 10%-pay-drop shock mode is also supported (product spec §5).
4. **Section C — stress sandbox** inside `#F1F5F9`:
   - Slider 1 `Income Change`: `-20%` to `+20%`, updating all three cards at 60fps.
   - Slider 2 `Unexpected Monthly Expense`: `₹0` to `+₹15,000`, with preset chips `Bike Repair ₹3k`, `Medical ₹5k`, `Festival ₹8k`.
5. **Contextual modules** appear at the bottom only when triggered (see §7).

---

## 7. Contextual exit & action modules

- **WhatsApp negotiation card** — shown when negotiable fees, bundled insurance or an active cooling-off window exist. WhatsApp-bubble styling, polite pre-written copy using the user's exact rupee figures, `Copy Message` and `Open in WhatsApp` buttons.
- **Government credit escape hatch** — shown **only** when True APR `> 15%` or FOIR is Amber/Red. One question: *"This loan costs ₹… extra. What do you need the money for?"* with pills `Business / Shop`, `Street Vending`, `Home Repair`, `Personal`. `Personal` collapses and hides the card. Other choices reveal 2 Yes/No toggles and a side-by-side comparison of exact monthly EMI savings across **PM Mudra, PMEGP, PM SVANidhi and PMAY** (all four; the UI guide's two-scheme example is not exhaustive).
- **Family verdict card & vernacular audio** — footer with `🔊 Listen in Hindi` / `ಕನ್ನಡ` / `தமிழ்` pills expanding an inline 20-second mini player, and `Share Verdict Image` producing a privacy-safe card for WhatsApp: hide exact salary; show only *Cash in Hand*, *Total Interest*, *Safety Rating*.

---

## 8. Motion & micro-interactions

- **Scanning choreography:** replace spinners with a 3-step checklist, ~`0.4s` per step, exact strings:
  1. `✓ Stripping PAN, Aadhaar & account numbers locally`
  2. `✓ Extracting fee structure & APR schedule`
  3. `✓ Auditing against RBI KFS borrower protections`
- **Spring-interpolated numbers** whenever figures change (screen transition or slider drag) — never snap. Guide default: `stiffness: 400, damping: 30`.
- **Haptics:** gentle ~`10ms` vibration on supported mobile browsers exactly when a slider pushes cashflow positive → negative.
- Motion must respect `prefers-reduced-motion`: disable springs/haptics, keep values correct and readable.

---

## 9. Trust, privacy and accessibility guardrails

- Client-side regex PII scrubber (Name, PAN, Aadhaar, Phone, Account No.) runs **in-browser before any network call**; privacy pill reflects real state.
- Low-confidence fields stay amber and `verify`-gated; deterministic math executes only after confirmation.
- **Jargon tooltips:** every `APR`, `FOIR`, `Cooling-Off Period`, `Foreclosure` term has a dotted underline opening a popover that explains it **using the user's own loan numbers**, never a dictionary definition.
- **WCAG AA+** contrast and minimum `48px × 48px` touch targets for sliders, steppers and pill toggles.
- Skeleton loaders instead of layout shifts; optimistic state for reversible UI only; never for financial verdicts.
- All numbers must be traceable to inputs; no claim of approval, eligibility or advice.

---

## 10. Banned anti-patterns

- Heavy or coloured drop shadows; neon palettes; violet/pink gradients.
- Generic 3-column feature grids with centred pastel icons; placeholder/lorem text — use realistic Indian loan data.
- Showing all fees/numbers simultaneously; hiding deductions inside the headline figure.
- Red used for anything except genuine cashflow danger; amber used decoratively.
- Non-tabular numerals on money; rupee figures wrapping away from their unit.
- Pre-checked boxes, affiliate CTAs, urgency timers, pushy notifications.
- One-shot mega-prompts and unaudited UI: the three-pass workflow and Playwright checks (§11) are mandatory.

---

## 11. Enforcement: stack, three passes, Playwright

- **Stack:** Next.js App Router + TypeScript, Tailwind CSS, `shadcn/ui` primitives, `motion/react`, PDF.js; FastAPI backend, PyMuPDF/pdfplumber, Gemini structured outputs, deterministic Python math, Supabase, Bhashini/Sarvam/Edge TTS.
- **Three focused passes for every major view** (no exceptions):
  1. **Structure & hierarchy** — real content, spacing grid, zero animation.
  2. **Tactile feel** — responsiveness, skeleton loaders, spring transitions, keyboard access, haptics where specified.
  3. **Subtraction audit** — audit every element against this file and remove ~30% of visual noise until only the primary action stands out.
- **Visual loop:** after each pass, capture and *inspect* Playwright screenshots at **1440px** and **390px**; fix overflow, spacing, contrast and touch-target failures before proceeding. Record evidence paths in the build log. Also stress-test long labels, zero states, error banners and slow loading.
