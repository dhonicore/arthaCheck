# ArthaCheck — UI & UX Design Specification

## 1. Design Philosophy: "Warm Editorial Finance"

A loan decision is an anxiety-inducing moment. ArthaCheck feels like a **trusted, private financial co-pilot**: an editorial, paper-like canvas with one near-black truth panel, not a bank spreadsheet or a commission-driven marketplace.

- **De-escalate anxiety:** warm off-white canvas, white cards, hairline borders, calm language; red only for genuine cashflow danger.
- **Lead with the truth:** the True APR and cash the borrower actually receives dominate; itemisation and comparisons appear only on demand.
- **Value before friction:** no income/budget form before the Screen 1 audit.
- **Tactile and live:** figures tween from their previous value; reduced-motion users see correct values instantly.
- **Mobile-first:** most borrowers arrive on a phone via WhatsApp; primary actions are 48px tall and in thumb reach.
- **Honest by construction:** no fabricated extraction, no simulated RBI audit, no unlabelled sample figures, no green ₹0 for unknown data.

---

## 2. Visual System

### Colour Palette (High-Contrast Daylight)

| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| App canvas | `--canvas` | `#F5F4F0` | Page background, sticky bar tint |
| Card surface | `--surface` | `#FFFFFF` | Forms, receipt, table and editor cards |
| Field fill | `--field` | `#FCFBF9` | Inputs and textareas |
| Hairline | `--hairline` | `#E8E6DF` | Card borders and control outlines |
| Divider | `--divider` | `#EEECE6` | Receipt/table row separators |
| Primary ink | `--ink` | `#14130F` | Headings, primary buttons, key figures |
| Label ink | `--label` | `#4A4840` | Field labels and table row labels |
| Muted ink | `--muted-ink` | `#6B685F` | Explanatory copy, helpers, eyebrows |
| Truth panel | `--dark` | `#0F1411` | Live/receipt True APR panel |
| Light on dark | `--light` | `#F2EFE8` | Text and button on the truth panel |
| Mint | `--mint` / `--mint-ink` | `#7DD3A8` / `#1F7A55` | Cash credited, lower APR, safe status |
| Amber | `--amber` / `--amber-ink` | `#F2B26B` / `#8A4B0F` | Deductions, quoted-rate gap, verify status |
| Danger | `--danger` | `#B42318` | Genuine cashflow/invalid-input danger |
| Shock tint | `--shock-tint` | `#FEF2F2` | Shock-month card |
| Sandbox | `--sandbox` | `#F1EFE8` | Stress sandbox, quiet hover fills |
| Tab track | `--tab-track` | `#EAE8E1` | Compact tab container |

No blue/indigo accent; the only primary action colour is ink. Status meaning is fixed: mint = verified/safe, amber = verify, danger = real cashflow danger. Unknown values render a neutral `—`.

### Typography

- **Geist** for UI copy (12/13/14/16/20px), loaded locally.
- **Instrument Serif** for editorial headings and hero figures: H1 `56px` desktop / `44px` mobile; True APR `112px` / `96px`; comparison verdict `52px` / `40px`.
- **Geist Mono** for supporting numbers: input values, receipt figures, comparison values, mobile result bar. All figures use tabular numerals with slashed zero so nothing jitters.
- Indian digit grouping (`₹1,00,000`); keep the symbol attached to the number. Unknown required data is `—`, never a coloured zero.
- Verbatim copy anchors: `Local redaction ready` / `Redacted locally`; `Scan offer` / `Rough numbers`; `Drop the offer or paste the message. Detected identifiers are redacted on this device before anything is sent.`; `Three numbers from the offer are enough to begin.`; `True APR`; `See full receipt`; `Sanctioned` / `Cash in hand` / `Deducted upfront` / `You pay back`; `See the breakdown`; `Edit loan`; `KFS Diff`; `Offer B costs 3.7 points more.`; `Cash in hand and total payback are shown for context, not ranked.`

### Elevation, radius and spacing

- Radius: `9px` active tab pill, `12px` inputs, `14px` buttons, `20px` cards, `24px` dark hero/mobile bar, `9999px` pills.
- Hairline borders and the single ambient shadow; no heavy or coloured shadows. Focus: ink border plus quiet 3px ring.
- Desktop: static `72px` header; main padding `24px 48px 0`; grid `minmax(0,1fr) 420px`, gap `40px`. Mobile: `64px` header; `16px` side padding; stacked grid.
- Every interactive control is at least `48×48px`.

---

## 3. Screen 1: Zero-Friction Loan X-Ray

**Objective:** deliver the "Aha!" within 10 seconds, before asking for income or budget details.

### Header

Static header with the ArthaCheck logomark + wordmark left and the privacy pill right. The pill reads `Local redaction ready` until a local PII check has actually run on pasted text or a document, then `Redacted locally`. A filename-only check never claims the file contents were scanned. The pill is a local-redaction state, not a claim that nothing is transmitted: only sanitized text and a locally redacted image may be sent for audit, and redaction is pattern/context based rather than guaranteed anonymisation.

### Entry hero and tabs

Eyebrow `Loan X-Ray`; H1 `What this loan` / `really costs you.`; tab-dependent subcopy:
- Scan: `Drop the offer or paste the message. Detected identifiers are redacted on this device before anything is sent.`
- Manual: `Three numbers from the offer are enough to begin.`

Compact inline tabs: `Scan offer` (default) and `Rough numbers`; active tab is a white pill with medium weight, inactive is regular weight.

### Scan path

Dashed dropzone: `Drop KFS PDF, WhatsApp screenshot, or paste loan SMS.` with `PDF, PNG, JPG · up to 10 MB`. Paste area: `Or paste the agent pitch` with `Analyze offer`. Secondary actions: `Compare two offers side-by-side (KFS Diff)` and `Try a sample offer`. The scrub checklist lists:
1. `Redacting PAN, Aadhaar, phone, email, name, address & account numbers locally`
2. `Extracting fee structure & APR schedule`
3. `Auditing against RBI KFS borrower protections`

Steps advance only when the corresponding local extraction/redaction or audit request actually runs; there is no timer or simulated progress. When an identifier cannot be located or redacted reliably, the browser sends nothing and offers manual entry or a re-paste. The status text says exactly what was checked and never claims guaranteed anonymisation.

### Manual path

Fields: `Loan amount`, `Monthly EMI`, `Tenure`, `Upfront deductions` (helper `Processing fee, GST, insurance or stamp duty.`), `Advertised rate` (helper `Optional`). Values use Geist Mono; Indian words appear under primary money fields. Deductions ≥ amount shows an inline error and blocks math; blank optional fields stay blank. Loading a sample shows a `Sample values` badge with `Clear sample`; edits do not silently remove the label.

### Live truth panel (entry)

Dark panel with `True APR`, the serif APR, the quoted-rate gap sentence (amber when above the quoted rate), and a mint/amber haircut bar with labels **below** it: `Reaches your bank` and `Deducted`. The live variant adds `Cash in hand`, `You pay back` and a `See full receipt` button. Unknown data renders `—`, a neutral track and a disabled CTA.

### Receipt

The dark panel becomes the compact hero; on mobile it is `358×292` at `x=16, y=72`, with no metrics and no CTA. The white summary card begins 12px below with four rows: `Sanctioned`, `Cash in hand`, `Deducted upfront`, `You pay back`. Below it: `See the breakdown`, optional itemised inputs with a GST row and `Unnamed remainder`, the honest budget row with `Coming next`, `Based on the figures you entered.`, a desktop `Edit loan` button, and a mobile sticky `Edit loan` bar. The receipt never changes the deterministic totals entered above.

---

## 4. Screen 2: Pocket Reality & Live Stress Sandbox

**Objective:** unify budgeting, debt ratio diagnostics and stress testing on one screen (future milestone; same tokens).

- **Context header:** pinned pill `Testing New Loan: ₹5,000 / mo EMI` with `[Edit Loan]`.
- **Quick input:** `Monthly take-home pay`, `Monthly Living Bills`, `Existing Loan EMIs`; Indian formatting and `-₹1,000` / `+₹1,000` steppers. `Include Planned Savings` is off/separate by default with: *"Kept separate because you can pause savings in an emergency, but you cannot pause an EMI."*
- **FOIR meter:** mint/amber/danger status pills: `Safe Zone (…% of take-home pay)`, `Tight Buffer (…% of take-home pay)`, `Danger Zone (…% of take-home pay — High EMI Bounce Risk)`. At zero take-home pay FOIR is undefined: neutral dash, danger label, no fabricated 0%.
- **Three survival cards:** `Planned Month`, `Usual Month` (editable everyday-small-spend buffer, default 15% of living bills, range 0–30%), `Tough Month` (`₹5,000 Emergency` or `10% Pay Drop`). The shock card uses `--shock-tint` and warns about EMI bounce/CIBIL. The buffer is a displayed assumption, not a hidden constant.
- **Stress sandbox:** inside `--sandbox`, `Income Change` `-20%` to `+20%`, `Unexpected Monthly Expense` `₹0` to `₹15,000`, with presets `Bike Repair ₹3k`, `Medical ₹5k`, `Festival ₹8k`. All three cards update live.

---

## 5. Screen 3: KFS Diff (built)

**Objective:** answer "which offer really costs more?" in one editorial verdict.

- Kicker `KFS Diff` above a serif verdict: `Offer B costs 3.7 points more.` (or `Both offers cost about the same.`). The displayed gap is the difference of the displayed one-decimal APRs, so `23.7%` vs `27.4%` reads `3.7 points`.
- Compact cost summary: `Offer A ₹26.6 per ₹100 received` / `Offer B ₹39.2 per ₹100 received`.
- A/B table rows: `True APR`, `Interest + fees per ₹100`, `Cash in hand`, `Total you pay back`, `Foreclosure penalty`. The lower APR is mint with a `Lower APR` pill; on mobile each cell carries its own `Offer A`/`Offer B` label.
- Footnote: `APR is the annualised monthly rate on the cash you actually receive. Cash in hand and total payback are shown for context, not ranked.`
- `Adjust the offers` editors: per-offer loan amount, EMI, tenure, deductions, foreclosure penalty. Each editor carries a `Sample` pill until that offer is edited. A close X returns to entry with all figures preserved.

---

## 6. Contextual Exit & Action Modules

Shown only when triggered, at the bottom of Screen 2:
- **WhatsApp negotiation card:** polite pre-written copy using the user's exact rupee figures; `Copy Message` and `Open in WhatsApp`.
- **Government credit escape hatch:** shown only when True APR > 15% or FOIR is amber/red. Question: *"This loan costs ₹… extra. What do you need the money for?"* with pills `Business / Shop`, `Street Vending`, `Home Repair`, `Personal`. `Personal` collapses the card; the other choices show screening answers (new activity, official document, annual household income band, urban/rural location) and exact EMI savings across **PM Mudra, PMEGP, PM SVANidhi and PMAY**. Published income ceilings, PMEGP rural margin money and PM SVANidhi urban coverage change the status to `Official conditions to verify`; the card never says eligible or approved.
- **Language selector:** compact header control for English, हिन्दी, ಕನ್ನಡ and தமிழ். Core financial labels and explanatory copy are translated; FOIR, EMI, True APR and scheme names stay recognisable, and all figures remain in ₹. The choice persists locally.
- **Family verdict card:** `🔊 Listen in Hindi` / `ಕನ್ನಡ` / `தமிழ்` inline 20-second player, and `Share Verdict Image` that hides exact take-home pay and shows only `Cash in Hand`, `Total Interest`, `Safety Rating`.

---

## 7. Motion & Micro-Interactions

- Figures tween over `350ms` with `cubic-bezier(.2,.8,.2,1)`; no first-paint animation; reduced motion is instant.
- Spring `stiffness: 400, damping: 30` is available for physical gestures, not the default for financial figures.
- Scanning uses the honest 3-step checklist described above, not a fake spinner.
- Tab/view changes are short cross-fades/slides. Haptics (~`10ms`) only when a stress slider pushes cashflow positive→negative, and only with reduced-motion off.

---

## 8. Trust, Privacy & Accessibility Guardrails

- Client-side PII scrubber runs in-browser before any network call; the privacy pill reflects only real checks. Raw uploads auto-delete; shared verdict images hide exact take-home pay.
- Only `extracted_uncertain` fields are amber and require one-tap confirmation; user-typed and confident fields never gate math. Itemisation never gates APR. Calculation is blocked only by unknown/invalid principal, EMI or tenure.
- Sample figures are labelled until explicitly cleared; no unlabelled sample remains after edits.
- Jargon tooltips for `APR`, `FOIR`, `Cooling-Off Period` and `Foreclosure` use the user's own numbers.
- WCAG AA+ contrast, 48px touch targets, keyboard access for tabs, editors and accordions. No approval/eligibility/advice claims. All numbers are traceable to deterministic formulas with golden-vector tests.

---

## 9. Enforcement

- Stack: Next.js App Router, TypeScript, Tailwind, `shadcn/ui`, `motion/react`, PDF.js; FastAPI + Pydantic, PyMuPDF/pdfplumber, Gemini structured outputs, deterministic Python math, Supabase, Bhashini/Sarvam/Edge TTS.
- Three passes per major view: structure (real data, zero animation), tactile feel (responsive, loaders, reversible states, spring, keyboard), subtraction audit (~30% noise removed).
- After each pass, capture and inspect Playwright screenshots at **1440px** and **390px**; check overflow, spacing, contrast, touch targets, long labels, zero/error/loading states and numeral jitter. Record evidence paths in the build log.
