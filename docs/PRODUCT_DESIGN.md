# ArthaCheck — Product Design Specification (2.1 redesign)

**Status:** design specification only. No code changed. No validation results invented.
**Source:** Impeccable dual-assessment critique (design review + detector/browser evidence), run 2026-11-23 against commit `992d0c0`, seeded demo data (income ₹40,000 · expenses ₹27,000 · EMI ₹3,000 · savings ₹4,000 · surplus ₹9,000 · confirmed EMI ₹5,000).
**Evidence:** `docs/2.0-fintech/after-*.png` (previous state); critique screenshots were captured at 1440px and 390px for Overview, Budget, Documents.

## 1. The problem with the current design

Two redesign passes restyled the container (shell, tokens, cards) but left the content architecture untouched: every metric, form, and list renders on one long scroll; KFS review is eight identical input rows; charts decorate rather than explain. The result scores **21/40** on Nielsen heuristics with **6 of 8 cognitive-load failures**. The five biggest problems:

1. **Destructive actions have no guardrails.** Delete (expense) and Remove (whole KFS document) fire on one click with no confirm and no undo; recovery is impossible. The worst error in the app is also the easiest to make.
2. **The KFS flow demands recall instead of recognition.** Eight extracted values must be verified against a PDF that is never shown beside the fields (classic memory bridge). Users will rubber-stamp the highest-stakes decision in the product.
3. **The Budget page shows everything at once.** Five metric tiles, an allocation bar, two definitions, an expense form, a 3-row list, and an income form compete in one viewport (~12 simultaneous controls at the "add an expense" decision point). There is no staged flow and no single visual anchor.
4. **Visualizations explain nothing.** The 14px allocation strip and per-row bars share a visual language but different math (income-share vs max-normalized); EMI changes color between charts; no segment is ever annotated in plain words ("rent is over a third of your income").
5. **Navigation hides the payoff.** On mobile, EMI Impact and Scheme Results — the two screens that answer "so what?" — sit behind a `More` sheet, while setup screens get top-level tabs. Labels also disagree across surfaces ("Documents" vs "Docs").

## 2. Design principles

1. **One number owns each screen.** Surplus on Overview and Budget; confirmed EMI on Documents; surplus-after-loan on Impact. Everything else supports or yields to it.
2. **Stage work; never scroll-work.** Every multi-step task (enter budget, review KFS) is an explicit 2–4 step sequence with one decision per step and a persistent anchor (the surplus band / the EMI under review).
3. **Evidence sits next to the decision.** Any value the user must verify appears beside its source — no tab-switching, no recall.
4. **Speak household, not pipeline.** No "candidate", "provenance", "user_edited", "EMI burden", or database ids in user copy. Provenance becomes "You confirmed this" / "From your document, not yet checked".
5. **Destruction is a process, not a button.** Confirm inline, then offer undo. Never silent loss.
6. **Every visual has a text twin.** All data graphics carry the same facts as nearby text or `aria-label`s, so Sam (screen-reader user) perceives exactly what sighted users see.
7. **Calm fintech surface.** Deep navy ink, off-white canvas, one restrained teal accent (kept from the current system — it works), subtle borders, minimal shadows, sharp radii. Restraint *is* the brand.

## 3. Layout structure

**Desktop (≥1024px): sidebar + contextual top bar + single-column content (max ~1080px).**
Keep the sidebar sections (Workspace: Overview, Budget, Documents; Review: EMI Impact, Schemes, Results; Privacy footer) — the IA is sound. Change: the top bar carries the screen title, one primary action relevant to the screen (e.g. Budget → "Add expense" scrolling to and focusing the form), and a persistent surplus chip once a budget exists, so the anchor number survives scrolling.

**Mobile (<1024px): compact top brand bar + 4-tab bottom bar mapped to the journey.**
Bottom tabs become **Budget, Documents, Impact, More** (Overview remains the brand/home tap target; Schemes moves into More alongside Results and Privacy). Rationale: the payoff screen (Impact) must never sit behind a sheet while setup screens sit on the bar. Labels identical to sidebar labels everywhere ("Documents", never "Docs"). `More` opens a bottom sheet with focus trap and `Esc`/backdrop close.

**Screen structure (all sizes):** hero metric band → one primary staged task → supporting detail collapsed or below. Never two forms live side-by-side; never more than four same-weight tiles in a row.

## 4. Typography

- System stack retained (no new fonts, no new dependencies): `system-ui, -apple-system, 'Segoe UI', 'Noto Sans', sans-serif`, tabular numerals for all money (`font-variant-numeric: tabular-nums`).
- Display (surplus + impact figures): 700–750 weight, −0.02em tracking, `clamp(2.4rem, 2rem + 3vw, 3.25rem)` desktop, ≥2rem mobile. One size per figure kind across screens.
- H1: `clamp(1.7rem, 1.2rem + 2vw, 2.25rem)`, −0.025em; H2 section titles 1–1.125rem; body 16px/1.55; hints/captions 0.8125–0.9375rem in `--muted` (≥4.5:1).
- Sentence case everywhere; no uppercase eyebrows larger than 0.75rem labels (replace current shouty eyebrows with quiet 13px semibold kickers or drop them).
- Money never breaks from its unit; percentages always paired with their rupee base ("38% of income · ₹15,000").

## 5. Color system

| Token | Value | Use |
|---|---|---|
| `--ink` | `#101E33` deep navy | text, headings, brand mark |
| `--ink-soft` | `#24344D` | secondary text on light |
| `--muted` | `#5A6B7D` (≥4.5:1 on surface) | hints, labels |
| `--bg` | `#F6F7F4` off-white canvas | page |
| `--surface` | `#FFFFFF` | cards, bars |
| `--line` / `--line-strong` | `#DFE5E9` / `#C9D3DC` | hairlines, dividers |
| `--accent` | `#0E6B5F` restrained teal | primary buttons, focus, links, surplus/savings segments |
| `--accent-hover` | `#0A544A` | hover state |
| `--info` | `#175CD3` | existing-EMI segment ONLY (single fixed meaning) |
| `--warn` | `#7A5200` on `#FFF4D6` | warnings, surplus segment (gold `#C28A00` in charts) |
| `--danger` | `#B42318` on `#FDECEA` | destructive actions, deficit segment |
| `--ok` | `#14532D` on `#E7F6EF` | confirmed/verified states |

Rules: one accent at a time; color never the only signal (icons + text accompany status); fixed segment→color mapping shared by every chart (essentials navy, EMIs info-blue, savings teal, surplus gold, shortfall rose); no violet/lavender anywhere.

## 6. Component patterns

- **Surplus band (persistent anchor).** Big surplus figure + income/expenses/savings/EMI facts + annotated allocation bar ("Rent 38% — over a third"). Sticky on Budget below the top bar on desktop; static on mobile.
- **Annotated allocation bar.** Height 14–16px, pill track, segments in the fixed color mapping, legend with values, and one plain-language annotation of the largest share. Screen-reader text names every segment and value (replaces the current total-only `aria-label`).
- **Staged task stepper.** Numbered steps with states (current/done/todo), one decision per step, Back preserved, progress announced via `role=status`. Used for: first budget setup, KFS review (Verify the 3 that matter → Review the rest → Confirm EMI ceremony), scheme questionnaire (already stepped — keep).
- **EMI confirmation ceremony.** A dedicated card: extracted value large, source snippet expanded by default, live delta line ("Surplus after loan would be ₹4,000 at 20% burden"), explicit checkbox "I checked this against my KFS", then Confirm. The other seven fields become "later, optionally" behind a disclosure.
- **Inline confirm + undo.** Delete becomes "Delete Rent ₹15,000? [Keep] [Delete]" inline, then an 8-second toast "Deleted. Undo." Same pattern for Remove document. Announcements visible to sighted users, mirrored to the live region.
- **Expense rows.** Keep Edit/Delete but: focus moves into the form on Edit, `Esc` cancels, per-row share bars share the allocation color semantics and are income-normalized (fix current max-normalization), delete is the two-step pattern above.
- **Result cards.** Replace the `border-left` accent bar (flagged by the detector as side-tab slop) with a full border + tinted header row carrying the status pill; keep the "Why?", missing-facts, official-checks, source-link structure.
- **Forms.** Labels stay visible; whole-rupee validation stays but the message becomes forgiving ("Whole rupees work best — e.g. 15000"); keep `inputmode="numeric"`.

## 7. Motion

150–250ms `cubic-bezier(0.2, 0.8, 0.2, 1)` for hover (lift 1–2px on linked cards, button step), 90ms press (scale 0.985), 220ms panel/sheet transitions. Hover states keyboard-reachable via `:focus-visible`. `prefers-reduced-motion`: all transitions and shimmer off, skeletons become static blocks. Nothing moves on scroll.

## 8. User journey (fictional Demo Household A)

1. **Overview (first run).** Empty-state hero: one CTA "Set up your budget". After setup: surplus band (₹9,000) → allocation with annotation → next action "Upload your KFS".
2. **Budget.** Staged: This month (metrics + annotated bar) → Spending (add/edit/delete with undo) → Income & savings rail. Definitions become contextual `?` hints.
3. **Documents.** Upload → stepper: verify principal/rate/EMI (snippets expanded) → rest optional → EMI ceremony → explicit confirm (₹5,000, "You confirmed this").
4. **Impact.** Surplus after loan ₹4,000 + 20% burden, inputs/formulas visible, "not advice" note — unchanged in logic, restyled to the band pattern.
5. **Schemes → Results.** Questionnaire unchanged; result cards adopt the tinted-header pattern; unverified-notice retained verbatim.
6. **Privacy.** Unchanged content; delete adopts inline-confirm + undo-report pattern.

## 9. Acceptance criteria

**Desktop (1440px):**
- [ ] Each screen has exactly one visually dominant figure; secondary tiles ≤4 per row and visually subordinate.
- [ ] Budget setup and KFS review run as explicit steppers; only one decision visible per step.
- [ ] KFS EMI confirmation shows snippet + live surplus delta before Confirm; other fields reachable but not competing.
- [ ] Delete/Remove anywhere requires inline confirm and offers ≥8s undo; nothing is destroyed on one click.
- [ ] Allocation + category bars share one color semantics; max segment annotated in plain words; every chart has a text twin readable by a screen reader.
- [ ] No "candidate/provenance/user_edited/EMI burden/Saved budget · #N" wording in UI copy.
- [ ] `impeccable detect` reports zero `side-tab`-class findings on touched files; typecheck, 71+ tests, and build pass.

**Mobile (390px):**
- [ ] Bottom bar: Budget, Documents, Impact, More (Overview via brand tap); labels identical to sidebar; no payoff screen hidden while setup is exposed.
- [ ] Single column; primary actions full-width ≥44px; Edit/Delete never full-width adjacent thumb targets (keep compact, separated ≥8px).
- [ ] Income form reachable without scrolling past the whole expense list (rail collapses above the list or into a disclosure).
- [ ] No horizontal overflow at 390px and 320px; sheets trap focus and close on `Esc`/backdrop.
- [ ] Full keyboard + screen-reader pass: focus into edit mode, `Esc` cancels, stepper progress announced, chart values perceivable as text, contrast ≥4.5:1 (3:1 large text).

**Out of scope for this spec:** OCR, Kannada UI, new financial features or advice, backend/API changes, dependency additions. Scheme rules stay as verified today (5 verified / 10 `information_only`); no validation claims are made.
