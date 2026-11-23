# Guide to Designing Premium UI with AI Coding Agents

Getting a premium look and feel out of terminal coding agents like **OpenCode** comes down to **removing aesthetic guesswork** before a single component is generated. Left without constraints, LLMs average out the internet—producing generic layouts, heavy drop shadows, and cluttered interfaces.

This guide outlines the exact stack, files, decision frameworks, and iteration passes used to build high-craft web applications.

---

## 1. Lock In a Composable Tech Stack

Never ask an AI agent to invent custom CSS widgets from scratch. Pre-install a verified, accessible component foundation so the agent focuses on assembly and layout:

* **Framework:** Next.js or Vite + React
* **Styling:** Tailwind CSS
* **UI Primitives:** `shadcn/ui` (built on Radix / Base UI), optionally supplemented with registries like Magic UI or Aceternity
* **Motion & Physics:** `motion` (`motion/react`) for spring-based transitions and micro-interactions

---

## 2. Anchor Your Repo with `DESIGN.md` & `AGENTS.md`

Before prompting for any screens, create two files in the root of your repository to enforce visual discipline.

### `AGENTS.md` (The Enforcement Rule)
OpenCode automatically reads `AGENTS.md` in your project root. Add a strict directive pointing it to your design system:

```markdown
# UI & Design Rules
Before creating or editing any UI component or page, you MUST read `DESIGN.md`.
- Build exclusively using `shadcn/ui` primitives and Tailwind CSS.
- Use `motion/react` for transitions and interactive states.
- Strictly adhere to all color tokens, typography rules, spacing scales, and banned anti-patterns defined in `DESIGN.md`.
```

### `DESIGN.md` (Starter Template)
Customize this template and place it in your project root:

```markdown
# Design System Specification

## 1. Aesthetic Direction
- High-craft, restrained, functional interface inspired by Linear and Vercel.
- Rely on tonal surface shifts and `1px` hairline borders rather than heavy drop shadows.

## 2. Color System (90/10 Rule)
- **90% Neutral Surfaces:**
  - Page Background: `#0A0A0B` (dark) / `#FAFAFA` (light)
  - Elevated Card Surface: `#121215` (dark) / `#FFFFFF` (light)
  - Hairline Borders: `1px solid` at 8–10% opacity (`border-border`)
- **10% Functional Accent:**
  - Primary Accent: `#3B82F6` (reserved strictly for primary CTAs, active tabs, and focus rings).

## 3. Typography
- **Font Family:** Geist Sans (UI) + Geist Mono (code, IDs, shortcuts).
- **Headings:** Tight letter-spacing (`tracking-tight`) and crisp hierarchy.
- **Metrics & Data:** Always apply `tabular-nums` so numbers align cleanly in tables and counters.

## 4. Layout & Spacing
- Strict `4pt` / `8pt` spacing grid (`p-4`, `p-6`, `gap-4`, `gap-6`).
- Consistent border radii (`rounded-md` for inputs/buttons, `rounded-lg` for cards/modals).

## 5. Banned Anti-Patterns
- NO heavy or colored drop shadows.
- NO decorative rainbow or purple/pink gradients.
- NO generic 3-column feature grids with centered pastel icons.
- NO placeholder "Lorem ipsum" text; use realistic domain data.
```

---

## 3. How to Decide Your Constraints

You don't need to be a senior designer to write a great `DESIGN.md`. Use these three shortcuts to choose your tokens:

1. **Reverse-Engineer 1–2 Benchmark Apps:** Pick products that match your target vibe (e.g., **Linear** for dense workflows, **Vercel** for minimal developer UI, **Stripe** for clean financial/data tables). Inspect them in Chrome DevTools or feed screenshots to an LLM to extract their exact surface hex codes, border opacities, and padding ratios.
2. **Generate Theme Variables Visually:** Use **[tweakcn.com](https://tweakcn.com)** or **[ui.shadcn.com/themes](https://ui.shadcn.com/themes)** to dial in a palette in two minutes, then paste the generated CSS variables straight into your project.
3. **Apply the 90/10 Restraint Rule:** Lock **one** font family, **two** neutral surface shades (background + elevated card separated by a `1px` border), and **one** accent color for primary actions.

---

## 4. Close the Visual Loop with Playwright MCP

Coding blind leads to broken alignment, text overflow, and poor mobile responsiveness. Connect **Playwright MCP** (`@playwright/mcp`) in your `opencode.json` configuration so OpenCode can see what it builds.

Once a screen is generated, run a visual verification prompt:

> *"Start the dev server, capture screenshots of `localhost:3000` at desktop (`1440px`) and mobile (`390px`) viewports using Playwright, inspect the images, and fix any overflow, spacing, or contrast issues."*

---

## 5. Build in Three Focused Passes

Avoid one-shot mega-prompts. Build every major view in three distinct passes:

1. **Pass 1 — Structure & Hierarchy:** Build the core layout, spacing grid, and real data hierarchy with **zero animations**.
2. **Pass 2 — Tactile Feel:** Layer in responsiveness and polish:
   * `Cmd+K` command palettes and keyboard shortcuts
   * Skeleton loaders (instead of jarring layout shifts)
   * Optimistic UI state updates
   * Snappy spring transitions (`stiffness: 400, damping: 30`) on drawers, modals, and tabs
3. **Pass 3 — The Subtraction Audit:** Run a dedicated cleanup prompt to strip out AI clutter:
   > *"Audit every component on this page against `DESIGN.md`. Cut 30% of the visual noise—remove redundant borders, extra status badges, and secondary colors until only the primary action stands out."*

---

## 6. Quick Habits for Top-Tier Results

* **Prompt with Screenshots:** Paste a screenshot of an interface you admire alongside your prompt and instruct OpenCode to match its layout density, whitespace rhythm, and typographic contrast.
* **Stress-Test with Messy Edge Cases:** Test your UI with unusually long titles, zero-item empty states, error banners, and slow loading states. Premium interfaces hold their structure when data isn't ideal.