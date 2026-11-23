# ArthaCheck — UI & UX Design Specification

## 1. Design Philosophy: "Calm Clarity"

Taking a loan is an anxiety-inducing moment. Most financial apps either look like intimidating bank spreadsheets or flashy, commission-driven marketplaces filled with banners and pop-ups. 

ArthaCheck’s interface should feel like a **trusted, private financial co-pilot**—inspired by the crisp minimalism of **Zerodha**, the tactile warmth of **Jupiter**, and the calm diagnostic clarity of **Apple Health**.

### Core UX Principles
* **De-escalate Anxiety:** Use generous whitespace, soft borders, and calm language. Reserve bold red strictly for genuine cashflow danger (like an EMI bounce risk).
* **Progressive Disclosure:** Never overwhelm the user with 15 numbers at once. Show the big headline truth first (*Cash in Hand vs. Total Repaid*), and let curious users tap to expand itemized breakdowns or PDF clauses.
* **Tactile & Live:** Static numbers feel abstract; dragging a slider and watching a monthly buffer shrink in real time creates immediate, visceral understanding.
* **Mobile-First, Thumb-Friendly:** Over 80% of borrowers receive loan KFS documents on WhatsApp on their phones. Every primary action must sit comfortably within thumb reach, scaling cleanly into a two-column workspace on desktop.

---

## 2. Visual System & Aesthetics

### Color Palette (High-Contrast Daylight & Optional Obsidian Mode)
The palette avoids aggressive neon hues in favor of refined, editorial tones that signal financial precision.

| Role | Color Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **App Canvas** | Alabaster Slate | `#F8FAFC` | Main background; softer on the eyes than pure white. |
| **Card Surface** | Pure White | `#FFFFFF` | Elevated content cards with `1px solid #E2E8F0` hairline borders. |
| **Primary Ink** | Deep Midnight | `#0F172A` | Primary headings, rupee figures, and high-priority labels. |
| **Secondary Ink** | Muted Slate | `#475569` | Explanatory copy, subtitles, and input labels. |
| **Primary Action** | Trust Indigo | `#1E40AF` | Primary buttons, active slider tracks, and PDF citation highlights. |
| **Safe / Verified** | Emerald Teal | `#059669` | Healthy FOIR (`< 40%`), RBI protections, and money saved. |
| **Caution / Verify** | Warm Amber | `#D97706` | Tight cashflow (`40%–50%`), hidden fees, and low-confidence OCR fields. |
| **Danger / Trap** | Coral Crimson | `#DC2626` | Negative shock-month surplus, bounce risk (`> 50%` FOIR), predatory clauses. |

### Typography System
* **Primary UI & Headings (`Plus Jakarta Sans` or `Inter`):** Clean, humanist geometric sans-serif with open counters for effortless reading on small mobile screens.
* **Financial Figures (`JetBrains Mono` or `Inter` with `tabular-nums`):** All currency amounts (`₹1,00,000`) and percentages (`18.4%`) must use **tabular (monospaced) numerals**. When a user drags the live stress sliders, digits stay locked in vertical alignment without horizontal jitter.

### Elevation, Radius & Spacing
* **Border Radius:** `16px` for primary cards, `12px` for input containers, and `9999px` (full pill) for status badges and quick-action chips.
* **Elevation:** Rely on crisp `1px` borders (`#E2E8F0`) and subtle ambient shadows (`0 4px 20px -2px rgba(15, 23, 42, 0.04)`) rather than heavy drop shadows.

---

## 3. Screen 1: Zero-Friction Loan X-Ray

**Objective:** Deliver the "Aha!" moment within 10 seconds of arrival—before asking for income or budget details.

### Top Navigation Bar
* Minimalist header: **ArthaCheck** wordmark on the left; a subtle **Privacy Shield Pill** (`"Local PII Scrubbing Active"`) on the right.

### Hero Entry Zone (Two Seamless Paths)
A centered, clean card with a segmented switcher at the top:
1. **Tab A — "Scan Loan Offer" (Default):**
   * Large, inviting dropzone with a subtle dashed indigo border: *"Drop KFS PDF, WhatsApp screenshot, or paste loan SMS."*
   * Secondary subtle link right below: `"+ Compare 2 offers side-by-side (KFS Diff)"`.
2. **Tab B — "I Only Have Rough Numbers":**
   * Three clean, large input boxes (`Loan Amount`, `Monthly EMI`, `Tenure in Months`) with instant live calculation as the user types.

### The "Loan Truth" Receipt Card (Instant Output)
Once a document is parsed or numbers are entered, the entry zone smoothly collapses into a compact bar at the top, revealing a **crisp digital receipt card**:
* **The Visual Haircut Bar:** A horizontal proportional bar comparing:
  * **Cash Credited to Your Bank:** `₹94,800` (Bold Emerald/Midnight)
  * **Upfront Deductions Shaved Off:** `-₹5,200` (Amber segment — expandable to show *Processing Fee + 18% GST + Bundled Insurance*)
* **Total Payback Callout:** A clean two-column stat row:
  * `Total You Pay Back: ₹1,20,000` | `True APR: 21.8%` *(with a subtle badge if True APR is significantly higher than the bank's advertised rate)*.
* **Confidence Verification Pill:** If the AI flagged any blurry OCR number, that specific field displays a soft amber outline with a `"Tap to verify"` micro-badge.

### RBI Red-Flag Audit Stack
Directly below the receipt, display 2–4 clean alert cards sorted by severity:
* **Card Structure:** Left severity accent bar (Crimson or Amber) + Plain-English Headline (e.g., *"₹2,200 Optional Insurance Bundled"*) + One-sentence rupee explanation.
* **"See in PDF" Action Pill:** Tapping this opens a smooth **Bottom Sheet (mobile)** or **Split-Screen Drawer (desktop)** showing the actual uploaded KFS page with the exact clause highlighted in translucent indigo.
* **Primary Bottom CTA:** A sticky, thumb-friendly button: **`Check If My Monthly Budget Can Handle ₹5,000/mo →`**

---

## 4. Screen 2: Pocket Reality & Live Stress Sandbox

**Objective:** Unify monthly budgeting, debt-ratio diagnostics, and interactive stress testing on one single screen—zero extra tabs.

### Context Header
A compact, pinned pill at the top reminding the user what they are testing:  
`Testing New Loan: ₹5,000 / mo EMI` · `[Edit Loan]`

### Section A: 3-Field Quick Pocket Input
Designed for 10-second completion with Indian comma formatting (`₹40,000`) and quick `-₹1,000` / `+₹1,000` stepper buttons:
1. **Monthly Take-Home Salary** (`₹40,000`)
2. **Monthly Living Bills** *(Rent, groceries, utilities)* (`₹24,000`)
3. **Existing Loan EMIs** (`₹3,000`)
* **Subtle Toggle Switch:** `Include Planned Savings (₹4,000/mo)` — turned *off* or clearly separated by default, with a micro-note: *"Kept separate because you can pause savings in an emergency, but you cannot pause an EMI."*

### Section B: The Debt Health & 3-State Survival Dashboard

#### 1. FOIR Debt-Load Meter
* A sleek, semi-circular or segmented horizontal gauge showing total EMIs as a percentage of take-home pay (`20%` → `40%` → `50%+`).
* Dynamic status pill:
  * **Under 40%:** `Safe Zone (20% of salary)` — Emerald
  * **40% – 50%:** `Tight Buffer (45% of salary)` — Amber
  * **Over 50%:** `Danger Zone (55% of salary — High EMI Bounce Risk)` — Crimson

#### 2. The 3-State Cashflow Survival Cards
Instead of one misleading surplus number, display three side-by-side (or swipeable) scenario cards showing what remains at month-end:
* **Card 1 — Planned Month:** `₹4,000 left` *(Your ideal paper budget)*
* **Card 2 — Real-World Month (+15% UPI Spend):** `₹400 left` *(Accounts for untracked daily micro-expenses)*
* **Card 3 — Shock Month (₹5,000 Emergency):** `-₹4,600 (Shortfall)` — Card background tints soft rose (`#FEF2F2`) with a clear warning: *"One medical bill or repair will bounce your EMI and hurt your CIBIL score."*

### Section C: Inline "What-If" Stress Sliders (The Live Simulator)
Integrated directly below the 3-State cards inside a soft slate container (`#F1F5F9`):
* **Slider 1 — Income Change:** `-20%` to `+20%` (e.g., dragging to `-₹3,000` instantly updates all three survival cards above at 60fps).
* **Slider 2 — Unexpected Monthly Expense:** `₹0` to `+₹15,000` (with one-tap preset chips: `Bike Repair ₹3k`, `Medical ₹5k`, `Festival ₹8k`).

---

## 5. Contextual Exit & Action Modules

Rather than cluttering the screen, these modules appear intelligently at the bottom of Screen 2 based on the user's audit results:

### 1. 1-Tap WhatsApp Negotiation / Cancellation Card
* **When shown:** Whenever negotiable fees, bundled insurance, or an active RBI cooling-off window are detected.
* **UI:** A clean card styled like a WhatsApp message bubble containing pre-written, polite text customized with the user's exact rupee figures, paired with a **`Copy Message`** and **`Open in WhatsApp`** button.

### 2. Contextual Government Credit Escape Hatch
* **When shown:** *Only* when the bank loan has a high APR (`> 15%`) or pushes the user into the Amber/Red survival zone.
* **UI:** A calm, non-intrusive card asking one question via 4 pill buttons:
  > *"This loan costs ₹20,000 extra. What do you need the money for?"*  
  > `[Business / Shop]` · `[Street Vending]` · `[Home Repair]` · `[Personal]`
* **Interaction:** Tapping `Personal` smoothly collapses and hides the card. Tapping `Business / Shop` expands 2 quick Yes/No toggles and reveals a side-by-side comparison card against **PM Mudra / PMEGP**, highlighting exact monthly EMI savings.

### 3. Shareable "Family Verdict Card" & Vernacular Audio
* **UI:** A compact footer bar with two high-utility actions:
  * **Regional Audio Explainer Pill:** `🔊 Listen in Hindi` / `ಕನ್ನಡ` / `தமிழ்` — expands an inline mini audio player summarizing the loan's safety in 20 seconds so the user can play it for their spouse or parents.
  * **Share Verdict Image:** Generates a clean, privacy-safe summary card (hiding exact salary, showing only *Cash in Hand*, *Total Interest*, and *Safety Rating*) ready to share on WhatsApp.

---

## 6. Motion, Micro-Interactions & Tactile Polish

* **Transparent Scanning Choreography:** When a user uploads a KFS PDF, replace generic spinning loaders with a 3-step live progress checklist (`0.4s` per step) that builds trust:
  1. `✓ Stripping PAN, Aadhaar & account numbers locally`
  2. `✓ Extracting fee structure & APR schedule`
  3. `✓ Auditing against RBI KFS borrower protections`
* **Spring-Interpolated Numbers:** When switching between Screen 1 and Screen 2 or dragging sliders, rupee values animate smoothly rather than snapping abruptly.
* **Subtle Mobile Haptics:** On supported mobile browsers, trigger a gentle micro-vibration (`10ms`) the exact moment a stress slider pushes the user's cashflow from positive into negative territory—reinforcing the risk boundary tactfully.

---

## 7. Trust, Privacy & Accessibility Guardrails

* **Zero Dark Patterns:** No pre-checked boxes, no "Apply Now" affiliate links, and no pushy urgency timers. The visual hierarchy stays strictly neutral and analytical.
* **Jargon-Free Tooltips:** Every financial term (`APR`, `FOIR`, `Cooling-Off Period`, `Foreclosure`) has a subtle dotted underline. Tapping it opens a lightweight popover explaining the concept using **the user's own loan numbers** rather than dictionary definitions.
* **WCAG AA+ Contrast & Large Touch Targets:** All interactive sliders, stepper buttons, and pill toggles maintain a minimum `48px × 48px` touch target for effortless one-handed mobile use.