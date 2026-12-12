# ArthaCheck — Adversarial Loan Auditor & Cashflow Survival Simulator

## 1. Product Vision & Problem Statement

**ArthaCheck** is a borrower-first financial circuit breaker designed to answer one critical question before a user signs a loan contract:  
> *"What does this loan actually cost after hidden deductions, and will my household cashflow survive a bad month if I take it?"*

### Core Philosophy
* **Value Before Friction:** Never force users to fill out a budget form upfront. Expose the true cost and red flags of the bank's loan offer in under 10 seconds; ask for household numbers only when the user wants to test affordability.
* **Firewalled AI & Math:** LLMs read messy documents, extract clauses, and translate jargon; deterministic code handles 100% of financial calculations. Zero AI involvement in arithmetic.
* **Test for Bad Months, Not Good Ones:** Static monthly surplus (`₹4,000 left`) is an illusion. Real households face untracked UPI micro-spends and sudden emergencies. ArthaCheck models cashflow survival under stress to prevent EMI bounces and CIBIL damage.

### Competitive Differentiation

| Existing Solutions | Structural Flaw | How ArthaCheck Beats Them |
| :--- | :--- | :--- |
| **Loan Aggregators** *(Paisabazaar, BankBazaar)* | Commission-driven lead-gen; incentivized to push approvals and highlight low headline rates. | **Zero-conflict auditor** built strictly on the borrower's side with no lender commissions. |
| **Standard EMI Calculators** *(Banks, Groww)* | Assumes `₹1,00,000` sanctioned = `₹1,00,000` in bank; ignores upfront fee deductions and living expenses. | **Net-disbursal & survival math** showing exact cash credited after fees and household impact. |
| **Expense Trackers** *(Jupiter, Fi, Fold)* | Backward-looking; tracks historical spending rather than multi-year contract risk. | **Forward-looking stress simulator** modeling pay dips and emergency shocks. |
| **Raw LLM Chat** *(ChatGPT PDF upload)* | Hallucinates IRR/APR math, lacks Indian RBI regulatory context, and gives generic definitions. | **Hybrid engine** combining client-side PII redaction, RBI KFS rules, and deterministic math. |

---

## 2. End-to-End User Workflow (2-Screen Experience)

### Screen 1: Zero-Friction Loan X-Ray
**Goal:** Deliver immediate insight into the loan's true cost before asking for personal income details.

1. **Flexible Entry (3 Paths):**
   * **Upload KFS PDF / Image:** Supports digital RBI Key Fact Statements (KFS), scanned pages, or WhatsApp screenshots.
   * **Paste Agent Pitch:** Paste raw SMS or WhatsApp text (*"₹1L pre-approved, ₹5,000 EMI for 24m"*).
   * **Manual Quick Mode:** 3 inputs (`Loan Amount`, `Monthly EMI`, `Tenure in Months`) for early-stage quotes before a KFS is issued.
   * *(Optional)* **KFS Diff Mode:** Upload 2 loan offers side-by-side to compare Net Cash, True APR, and Foreclosure penalties.

2. **Instant Loan Audit Output:**
   * **Net-Disbursal Haircut:** Displays `Sanctioned Amount` vs. `Actual Cash Credited to Bank` (after deducting processing fees, 18% GST, stamp duty, and bundled insurance) vs. `Total Amount Repaid`.
   * **True APR vs. Advertised Rate:** Recalculates effective annual cost factoring in upfront fee deductions.
   * **RBI KFS Red-Flag Audit:** Highlights clause-backed warnings with **"See in PDF"** bounding-box citations:
     * *Bundled Insurance Trap:* Flags optional credit-life/health insurance added to the principal.
     * *Penal Charge Abuse:* Checks compliance with RBI mandates (penal charges cannot compound as penal interest).
     * *Foreclosure & Lock-In:* Flags lock-in periods and prepayment penalties (noting zero foreclosure charges on floating-rate individual loans).
     * *Cooling-Off Escape Hatch:* Checks sanction date to alert borrowers if they are still within the mandatory RBI look-up/cooling-off window to cancel penalty-free.

---

### Screen 2: Pocket Reality & Live Stress Sandbox
**Goal:** Combine budgeting, loan impact, and what-if simulation into a single interactive view.

1. **Minimalist Financial Inputs (3 Fields + 1 Toggle):**
   * `Monthly take-home pay` (e.g., ₹40,000)
   * `Monthly Living Expenses` (Rent, groceries, utilities — e.g., ₹24,000)
   * `Existing Loan EMIs` (e.g., ₹3,000)
   * *Optional Toggle:* `Include Planned Savings` (e.g., ₹4,000 — kept separate because savings can pause in an emergency, whereas EMIs cannot).

2. **The Verdict & 3-State Survival Bar:**
   * **FOIR Debt Gauge (Fixed Obligation to Income Ratio):**
     * `Under 40%` → **Green (Safe Zone)**
     * `40% – 50%` → **Amber (Tight Buffer)**
     * `Over 50%` → **Red (High Debt-Trap / EMI Bounce Risk)**
   * **3-State Monthly Cashflow Survival:**
     * **Planned Month:** `₹4,000` surplus *(Paper budget)*
     * **Usual Month (editable small-spend buffer, default 15% of living bills):** `₹400` surplus *(Accounts for untracked micro-spends; the user can change the percentage)*
     * **Shock Month (₹5,000 Emergency or 10% Pay Drop):** `-₹4,600` *(Flags high risk of NACH bounce & CIBIL penalty)*
   * **Inline Interactive Sliders:** Live sliders for `Pay change` (`-20%` to `+20%`) and `Unexpected Expense` (`₹0` to `+₹15,000`) updating the verdict in real time.

3. **Actionable Exit & Negotiation Layer:**
   * **1-Tap WhatsApp Negotiation / Cancellation Script:** Generates a ready-to-copy message based on exact KFS findings (e.g., requesting waiver of processing fees or removal of optional insurance, or invoking the RBI cooling-off clause).
   * **Save-Instead Counterfactual:** For small personal loans (`< ₹1,00,000`), shows how many months of saving the proposed EMI buys the item outright without interest.
   * **Contextual Government Credit Matcher:** Triggered *only* when the loan has high APR (`> 15%`) or puts the user in the Amber/Red zone. Asks one question (*"What is this loan for?"*) plus published screening conditions (new activity, official document, annual household income band, urban/rural location):
     * `Personal` → Hides immediately (no govt subsidy schemes apply).
     * `Business / Shop` · `Street Vending` · `Home Repair` → Runs a 2-question eligibility check against **4 credit-linked schemes** (**PM Mudra**, **PMEGP**, **PM SVANidhi**, **PMAY**) showing exact monthly EMI savings.
   * **Family Verdict Card & Vernacular Voice:** Exports a shareable WhatsApp summary image + 20-second audio explanation in Hindi, Kannada, or Tamil.

---

## 3. System Architecture

    +-----------------------------------------------------------------------------------+
    |                        CLIENT LAYER (Next.js / Browser)                           |
    |  1. PDF.js Renderer + Bounding-Box Citation Highlighter                           |
    |  2. Local-First PII Redaction (name, PAN, Aadhaar, phone, email,         |
    |     address, account & related identifiers; residual check fails closed)  |
    |  3. Live Interactive Stress Sliders & Shareable Verdict Card Generator            |
    +-----------------------------------------+-----------------------------------------+
                                              | Sanitized text / locally redacted image
                                              v
    +-----------------------------------------------------------------------------------+
    |                     API & ORCHESTRATION LAYER (FastAPI)                           |
    |                                                                                   |
    |   +-----------------------------------+   +-----------------------------------+   |
    |   |   HYBRID DOCUMENT INGESTION       |   |   DETERMINISTIC MATH ENGINE       |   |
    |   |   • Dev-only Tier 1: PyMuPDF /     |   |   • Net Disbursal & Fee Haircut   |   |
    |   |     pdfplumber (prod rejects raw)  |-->| • True APR (nominal IRR × 12)     |   |
    |   |   • Tier 2: Gemini (sanitized)     |   |   • FOIR & 3-State Survival Math  |   |
    |   |     (Scans/Screenshots -> JSON)   |   |   • Govt Scheme EMI Delta Calc    |   |
    |   +-----------------+-----------------+   +-----------------+-----------------+   |
    |                     |                                       |                     |
    |                     v                                       |                     |
    |   +-----------------------------------+                     |                     |
    |   |   REGULATORY GROUNDING AUDITOR    |                     |                     |
    |   |   • LLM + RBI KFS Checklist       |                     |                     |
    |   |   • Clause Quote + Rupee Impact   |                     |                     |
    |   |   • Confidence Score (`verify`)   |                     |                     |
    |   +-----------------+-----------------+                     |                     |
    |                     |                                       |                     |
    |                     +-------------------+-------------------+                     |
    |                                         |                                         |
    |                                         v                                         |
    |                        Merged Verified Audit JSON Response                        |
    +-----------------------------------------------------------------------------------+

### Key Architectural Guardrails
1. **Client-Side PII Redaction:** Detected identifiers (name, PAN, Aadhaar, phone, email, address, account, card, passport, voter ID, driving licence and customer/loan identifiers) are redacted in-browser before network transmission. Only sanitized text and a locally redacted image may leave the device; a residual-identifier check fails closed and manual entry is always available. This is pattern/context redaction, not guaranteed anonymisation, and the UI must never claim otherwise.
2. **Strict Schema Enforcement:** Vision/text extraction uses Structured Outputs (JSON Schema) with field-level confidence flags (`high` vs. `verify`). Low-confidence fields highlight in amber for one-tap user confirmation before math execution.
3. **Rule-Backed Compliance Engine:** Versioned RBI rule registry with `rule_id`, primary `source_url`, `effective_date`, `last_verified`, `applicability`, `conditions` and `severity`. Deterministic checks cover tenor-dependent KFS validity (3 working days for tenor ≥ 7 days, 1 working day for shorter tenors), cooling-off disclosure, unstated charges, APR reconciliation, flat-rate patterns and repayment-structure wording, alongside LLM semantic clause analysis. Statuses distinguish `pass`, `potential`, `confirmed`, `insufficient_info`, `not_applicable` and `outside_scope`; a missing clause is never treated as compliance.

---

## 4. Recommended Tech Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend** | **Next.js (App Router), TypeScript, Tailwind CSS** | Fast SSR, strong type safety for financial models, mobile-first responsive UI. |
| **Client PDF & Privacy** | **PDF.js + context-aware sanitizer** | Renders KFS pages, extracts digital text and locates clause quotes with local bounding-box highlights, and redacts detected identifiers in the browser. Redaction is pattern/context based, not guaranteed anonymisation; residual identifiers block transmission. |
| **Backend API** | **Python + FastAPI** | High-performance async endpoints, native Pydantic schema validation, clean separation for financial math. |
| **Document Parsing** | **PDF.js (client) + dev-only PyMuPDF (`fitz`) / `pdfplumber`** | Production citation boxes are located locally by PDF.js; the backend PyMuPDF/pdfplumber path exists for development and never receives raw PDF bytes in production. |
| **AI / Vision Layer** | **Gemini 2.5 Flash (Structured Outputs)** | Low-latency multimodal parsing for scanned PDFs/screenshots, RBI clause auditing, and vernacular translation. |
| **Financial Math** | **NumPy / `numpy-financial` (or custom IRR solver)** | Exact deterministic computation of True APR (IRR), amortization schedules, and stress scenarios. |
| **Database & Storage** | **Supabase (PostgreSQL)** | Stores anonymized KFS benchmarks, hardcoded govt credit scheme rules, and optional user session snapshots (auto-deleting raw uploads). |
| **Vernacular TTS** | **Bhashini API / Sarvam AI / Edge TTS** | Generates natural Hindi, Kannada, and Tamil audio summaries for family decision-making. |

---

## 5. Core Deterministic Formulas

### 1. Net Disbursal ("Cash in Hand")
$$\text{Net Disbursal} = P - \left(F_{\text{proc}} + \text{GST}_{18\%} + I_{\text{bundled}} + C_{\text{other}}\right)$$

Where $P$ = Sanctioned Principal, $F_{\text{proc}}$ = Processing Fee, $I_{\text{bundled}}$ = Upfront Insurance, $C_{\text{other}}$ = Stamp Duty / Documentation Charges.

### 2. True APR (Effective Annual Cost)
Calculated as the annualized Internal Rate of Return ($\text{IRR}$) where the borrower receives $\text{Net Disbursal}$ at $t = 0$ and pays $\text{EMI}$ for $n$ months:

$$\text{Net Disbursal} = \sum_{t=1}^{n} \frac{\text{EMI}}{(1 + r_{\text{monthly}})^t}, \quad \text{True APR} = r_{\text{monthly}} \times 12$$

### 3. FOIR & 3-State Survival Surplus
$$\text{FOIR} = \frac{\text{EMI}_{\text{existing}} + \text{EMI}_{\text{new}}}{\text{Net Monthly Take-Home Pay}} \times 100$$

* **Affordability amount:** $S_{\text{afford}} = \text{Take-home pay} - (\text{Expenses} + \text{EMI}_{\text{existing}} + \text{EMI}_{\text{new}})$. This is the money left after living bills and all EMIs, before optional savings or a simulated shock. "Left" in the usual-month view means this amount after the usual-month small-spend assumption.
* **Planned Surplus:** $S_{\text{planned}} = S_{\text{afford}} - \text{Savings} - \text{Unexpected Expense}$
* **Usual-Month Surplus:** $S_{\text{real}} = S_{\text{planned}} - (\text{buffer\%} \times \text{Expenses})$, where the buffer is a displayed, editable assumption (default 15%).
* **Shock Surplus:** $S_{\text{shock}} = S_{\text{real}} - \text{ShockBuffer}$ *(Default: `₹5,000` emergency or `10%` income drop)*