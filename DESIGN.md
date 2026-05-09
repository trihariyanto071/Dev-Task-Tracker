<!-- SEED — re-run /impeccable document once there's code to capture the actual tokens and components. -->
---
name: DevTrack
description: A calm, fast task tracker for small dev teams.
---

# Design System: DevTrack

## 1. Overview

**Creative North Star: "The Considered Workshop"**

A workshop, not a stage. Tools laid out in their right places, surfaces clean,
nothing on the bench that isn't being used. The work is the subject; the
furniture recedes. Density when the work calls for density (a packed kanban
mid-sprint), generous quiet when it doesn't (an empty backlog, a finished
sprint, a settings screen).

The calm comes from restraint, not from decoration. Cool slate neutrals do the
heavy lifting on every surface, and a single steel-blue accent earns its
appearances. The system rejects the enterprise reflex (Jira's nested tabs,
modal-on-modal, configuration overload) and the AI-SaaS reflex (gradient mesh
backgrounds, hero metric tiles, glassmorphism cards). It also rejects the
consumer-app reflex (cartoon empty states, bouncing checkboxes, candy palette).
It is a tool a senior engineer would choose without thinking, and that nobody
on the team would describe as "fun" or "boring" — they'd describe it as "nice
to use" and move on.

**Key Characteristics:**
- Quiet by default, expressive on purpose
- One accent, used rarely; everything else is tinted neutral
- Hierarchy through scale and weight, never through decoration
- Flat at rest; depth appears only as a response to user state

## 2. Colors

A restrained palette. Cool slate neutrals carry every surface; one steel-blue
accent earns its appearance through scarcity. Hex values are deferred to
implementation — the discipline lives in the named rules below, not the codes.

### Primary
- **Considered Steel** ([to be resolved during implementation], target oklch ≈ 55% 0.10 245):
  the single accent. Used for the active state of primary actions, the focused
  field ring, the link affordance, and the selected-state indicator. Not used
  to "brighten" the interface, not used in icons by default, not used as a
  decorative tint.

### Neutral
- **Quiet Slate** ([to be resolved during implementation], target oklch ≈ 18% 0.01 245):
  primary text on light surfaces; primary surface in dark mode.
- **Workshop Slate** ([to be resolved during implementation], target oklch ≈ 96% 0.005 245):
  default page background. Slightly cool — never `#fff`, never an untinted gray.
- **Bench Slate** ([to be resolved during implementation], target oklch ≈ 99% 0.003 245):
  raised surface for cards, panels, modals. Lighter than Workshop Slate.
- **Tool Slate** ([to be resolved during implementation], target oklch ≈ 88% 0.008 245):
  subtle border, divider, disabled control fill.
- **Graphite Slate** ([to be resolved during implementation], target oklch ≈ 45% 0.012 245):
  secondary text, muted icon, placeholder copy.

A dark mode pairing exists, mirrored across the lightness axis with the same
chroma discipline. The accent does not change hue between modes.

### Named Rules

**The 10% Rule.** Considered Steel covers no more than 10% of any rendered
screen at rest. Forbidden as a fill on cards, panels, and large surfaces;
forbidden as a gradient. Its scarcity is what makes it readable.

**The Tinted Neutral Rule.** Every neutral carries a trace of the cool-slate
hue (chroma ≥ 0.003). Pure grays (`#fff`, `#000`, `#888`) are forbidden
anywhere in the system. Tinted neutrals are why the surface reads "calm
slate" instead of "office printer".

**The No-Status-Rainbow Rule.** Status colors (success, warning, danger) exist
only on inline status indicators (a pill, a dot, an icon). They never tint a
card background, a row stripe, or a panel border. A failing test is named in
the cell that holds it; the cell does not glow red.

## 3. Typography

**Display / Body / Label Font:** [single humanist sans pairing to be chosen at
implementation] — candidates: Inter, IBM Plex Sans, Geist Sans. Whichever is
chosen, it carries every typographic role except code.

**Mono Font (deferred):** if a monospace is needed for code blocks, branch
names, task IDs (e.g. `TSK-42`), and inline `<code>`, it's introduced in a
later pass. The seed system commits to single-sans for chrome.

**Character:** Humanist sans, multi-weight, optical-spaced. The pairing is
chosen so that 13px text reads cleanly at body density, 32px reads as a
quiet headline (not a banner), and weight contrast across the hierarchy is
unmistakable without resorting to size shouts.

### Hierarchy

- **Display** (weight 600, ~32–40px, line-height 1.15): page-level titles
  rarely shown; reserved for empty states and report headers.
- **Headline** (weight 600, ~22–24px, line-height 1.2): board names, sprint
  titles, settings section heads.
- **Title** (weight 600, ~16–17px, line-height 1.35): task titles in cards
  and detail panels; menu group headers.
- **Body** (weight 400, ~14px, line-height 1.55, max 70ch): descriptions,
  comments, prose. Cap line length on prose surfaces.
- **Label** (weight 500, ~12px, letter-spacing 0.02em): metadata pills,
  property labels in the task detail panel, table column headers. Never
  uppercase; uppercase reads "corporate".

### Named Rules

**The Weight-Before-Size Rule.** Hierarchy is established by weight contrast
first (400 → 500 → 600), size second. Three steps of weight beat seven steps
of size for an interface that runs hours-long.

**The No-Italic Rule.** Italic is reserved for genuine titles of works (a
book name, a quote attribution) and the system's empty-state voice. Forbidden
for emphasis in UI copy — use weight 600 instead.

## 4. Elevation

Flat by default. Depth is a response to user state, not a decoration of
surfaces at rest.

- **Resting cards, panels, and lists** carry no shadow. They sit on the page
  via Bench Slate over Workshop Slate (a one-step lightness lift) and a
  Tool Slate hairline border.
- **Hover** lifts a card with a single ambient shadow, soft and short.
- **Focus** draws a Considered Steel ring (2px, slight inset) — never a
  shadow, never a glow.
- **Modals and dropdowns** float on a single ambient shadow, slightly larger
  than hover, plus a Tool Slate border. Backdrop is a desaturated overlay,
  not a blur.

### Named Rules

**The Flat-At-Rest Rule.** A surface gets a shadow only as a response —
hover, drag, focus, a modal opening. A card sitting still does not float.

**The No-Glass Rule.** `backdrop-filter: blur` is forbidden as a
decorative treatment. The frosted-glass card is an absolute ban; the only
permitted use is a single backdrop dim on a modal, not a blur.

## 6. Do's and Don'ts

### Do:

- **Do** lead with weight contrast for hierarchy. Body 400 → label 500 →
  title 600. Three steps, always.
- **Do** keep Considered Steel under the 10% threshold per screen. If you
  need a second emphasis color, you've found a hierarchy problem, not a
  palette problem.
- **Do** tint every neutral toward cool slate (chroma ≥ 0.003). The calm
  comes from the tint.
- **Do** transition state (hover, focus, drag) with short ease-out curves
  (120–200ms, ease-out-quart or ease-out-expo). The interface feels alive
  through state, not through entrances.
- **Do** match `prefers-reduced-motion`. State transitions become
  instantaneous; nothing else changes.
- **Do** keep keyboard focus visible at every interactive element. The
  focus ring is part of the design, not an accessibility patch.

### Don't:

- **Don't** ship a screen that resembles Jira. No nested tabs, no
  modal-on-modal flows, no configuration sprawl, no "Save and Continue"
  vs. "Save and Apply" twin-button traps.
- **Don't** ship a screen that resembles a generic AI-SaaS landing. No
  gradient mesh backgrounds, no hero metric tiles (big-number-small-label
  templates), no glassmorphism cards, no purple-to-blue gradient text.
- **Don't** ship a screen that resembles Trello / Asana consumer mode. No
  cartoon empty-state illustrations, no candy palette, no bouncing or
  elastic micro-interactions, no character mascots.
- **Don't** use `#fff`, `#000`, or any pure gray. Every neutral is tinted.
- **Don't** use gradient text (`background-clip: text` over a gradient).
  Solid color, weight contrast, scale.
- **Don't** use side-stripe borders (a thick `border-left` colored stripe
  on a card or row) as an accent. Forbidden across the system.
- **Don't** use uppercase labels or all-caps headings. They read corporate.
- **Don't** animate layout properties (`width`, `height`, `top`, `left`).
  Use `transform` and `opacity`.
- **Don't** reach for a modal as the first thought. Inline editing,
  progressive disclosure, side panels, and command palette come first.
- **Don't** add an icon next to a label that already says the thing. The
  icon earns its place by aiding scan, not by decorating.
