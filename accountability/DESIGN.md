---
name: Accountability
description: Discipline-first task execution tracker with proof-of-work validation
colors:
  background: "#051424"
  surface-container: "#122131"
  surface-variant: "#273647"
  surface-elevated: "#0b1c2e"
  surface-interactive: "#1c3c60"
  on-surface: "#d4e4fa"
  on-surface-variant: "#c6c6cb"
  primary: "#c6c6cc"
  secondary: "#44e2cd"
  tertiary: "#bdc2ff"
  secondary-container: "#03c6b2"
  on-secondary-fixed: "#00201c"
  secondary-fixed-dim: "#3cddc7"
  label-muted: "#a4c4ea"
  placeholder: "#6484a4"
  danger: "#f43f5e"
  proof-submit: "#e0a96d"
typography:
  display:
    fontFamily: "Inter"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1
  title:
    fontFamily: "Inter"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Geist"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.4px"
  caption:
    fontFamily: "Geist"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.background}"
    rounded: "{rounded.full}"
    padding: "16px 24px"
  button-primary-hover:
    backgroundColor: "{colors.secondary-container}"
  button-ghost:
    backgroundColor: "rgba(255,255,255,0.05)"
    textColor: "{colors.on-surface-variant}"
    rounded: "{rounded.xl}"
    padding: "12px 16px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    padding: "14px 20px"
  card-surface:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: "20px"
  card-elevated:
    backgroundColor: "{colors.surface-interactive}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: "24px"
  input-field:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: "16px"
  status-chip:
    backgroundColor: "rgba(255,255,255,0.05)"
    textColor: "{colors.on-surface-variant}"
    rounded: "{rounded.full}"
    padding: "6px 12px"
---

# Design System: Accountability

## Overview

**Creative North Star: "The Stealth Dashboard"**

Covert-ops aesthetic. Information-dense, low-glow, teal status indicators like cockpit instruments. Deep navy canvas (#051424) recedes; task data + status signals command attention. Color = meaning: teal (positive), amber (in-progress), rose (urgency), emerald (verified).

High density. Glassmorphic layering via translucent surfaces + white/5 borders. Command-and-control surface, not lifestyle app.

**Key Characteristics:**
- Dark canvas, surgical teal accent (#44e2cd)
- Information-dense, minimal negative space
- Status-driven color coding
- Glassmorphic card layering, translucent borders
- Inter (headlines) + Geist (body/labels)

## Colors

Cold, operational. Color = meaning, never decoration.

### Primary
- **Steel Silver** (#c6c6cc): Inactive tab icons, weekday labels.

### Secondary
- **Stealth Teal** (#44e2cd): Active tabs, today indicator, verified badges, primary CTAs. ≤15% of screen.
- **Deep Teal** (#03c6b2): Secondary container fill.

### Tertiary
- **Instrument Lavender** (#bdc2ff): Supplementary accent where teal over-saturates.

### Neutral
- **Abyss** (#051424): Background canvas.
- **Surface Container** (#122131): Tab bar bg at 92% opacity.
- **Surface Variant** (#273647): Interactive zones.
- **Surface Elevated** (#0b1c2e): Task card bg.
- **Surface Interactive** (#1c3c60): Profile cards, avatar bg, edit buttons.
- **On-Surface** (#d4e4fa): Primary text.
- **On-Surface Variant** (#c6c6cb): Secondary text, labels.
- **Label Muted** (#a4c4ea): Goal labels, section subheadings.
- **Placeholder** (#6484a4): Input placeholder text.

### Semantic Status
- **Danger Rose** (#f43f5e): Carried-forward, block-apps FAB, destructive.
- **Amber 400/500**: In-progress, start-task CTAs.
- **Cyan 400/500**: Verification-pending, proof-submission CTAs.
- **Emerald 400/500**: Completed/verified.
- **Orange 400/500**: Proof-needed.
- **Proof Submit Gold** (#e0a96d): Submit button when input valid.

### Named Rules
**The Signal-to-Noise Rule.** Teal/amber/rose/emerald reserved for task-status. No decorative use. No status → no accent.

**The Five-Percent Danger Rule.** Rose (#f43f5e) only for urgency. ≤5% of viewport.

## Typography

**Display:** Inter | **Body/Label:** Geist

Inter = dense, geometric, authoritative headlines. Geist = clean operational text at small sizes.

### Hierarchy
- **Display** (Inter bold, 32px, lh 1.0): Screen titles.
- **Title** (Inter bold, 20px, lh 1.3): Card headers, view labels.
- **Body** (Geist regular, 16px, lh 1.5): Goal text, descriptions.
- **Caption** (Geist regular, 13px, lh 1.4): Task descriptions, proof labels.
- **Label** (Geist bold, 11px, lh 1.2, ls 0.4px): Status chips, tab labels. Uppercase badges only.

### Named Rules
**The Two-Font Rule.** Inter ≥20px. Geist ≤16px. No mixing.

**The 11px Floor Rule.** Min 11px except calendar task strips (8px, max 3 visible).

## Layout

Safe-area-aware. 24px horizontal padding (20px profile). Tab bar fixed-bottom: 56px + safe-area inset, rgba(5,20,36,0.92) bg, 1px white/10 top border.

Calendar: 7-col × 6-row flex grid, white/10 borders. Task list: ScrollView, 24px padding, 80px bottom for FAB.

Spacing: 4-8-16-24-32 scale. Card padding: 16-20-24. Task card gap: 16px. Section gap: 24px.

FAB anchor: bottom 32, right 24, full radius.

## Elevation & Depth

Tonal layering base. Shadows only on floating elements.

Depth tiers: background (#051424) → surface-elevated (#0b1c2e) → surface-interactive (#1c3c60).

### Shadows
- **Tab Bar:** `0 -8px 24px rgba(0,0,0,0.15)` — upward diffusion.
- **FAB:** `0 4px 6px rgba(0,0,0,0.3)`, elevation 8.
- **Subtle:** `shadow-sm` — avatar circles, settings button.

**The Earned Shadow Rule.** Only floating elements (FAB, tab bar, modals, sheets) get shadows. Scroll-flow cards use tonal layering only.

## Shapes

Progressive radius: 8px (chips) → 12px (inputs, task cards) → 16px (cards) → 24px (profile cards) → full (buttons, pills, FAB).

Borders: white/5 (cards), white/10 (grid cells), white/20 (active chips). Calendar task strips: 2px left border in task color.

Min radius 8px for all interactive elements. No sharp corners.

## Components

### Buttons
- **Primary:** bg-secondary, text-background, full pill, 16×24px pad. Press: `active:bg-secondary-container`.
- **Ghost:** bg-white/5, border-white/10, text-on-surface-variant, 12px radius.
- **Status CTA:** bg-{status}-500/25, border-{status}-500/30, text-{status}-400, 12px radius.
- **Danger FAB:** bg-danger, white text, bold 700, full pill, shadow + elevation 8, icon left.

### Cards
- **Task:** bg-surface-elevated, border-white/5, 16px radius, 20px pad. Status chip top-right.
- **Profile:** bg-surface-interactive, 24px radius, 24px pad. Icon + title header.
- **Border:** 1px white/5 default. State panels: emerald/15, cyan/15, amber/30.

### Inputs
- bg-background, text-on-surface, 12px radius, 16px pad. Placeholder: #6484a4 (profile), rgba(255,255,255,0.25) (proof). Focus: add border-secondary/50. Multiline: min-h 80px, top-aligned.

### Status Chips
Full pill. 11px bold Geist. Status-colored text + border + translucent bg.
Variants: PENDING (white/5), IN_PROGRESS (amber/10), PROOF_NEEDED (orange/10), VERIFYING (cyan/10), COMPLETED (emerald/10), FAILED (rose/10).

### Tab Bar
bg rgba(5,20,36,0.92), 1px white/10 top border. Active: #44e2cd. Inactive: rgba(198,198,203,0.55). Geist 11px/500/0.4px. MaterialCommunityIcons 24px, filled active / outline inactive. Height: 56px + safe-area.

### Calendar Day Cell
Today: bg-secondary circle 24px, shadow-secondary/50, text #00201c. Task strips: 2px left border (task color), bg at 30%, 8px text, max 3. Grid: white/10, 1px. Press: bg-white/5.

## Do's and Don'ts

### Do:
- Status color map consistent — one color family per state.
- Cards: border-white/5, bg-surface-elevated for scroll-flow.
- Inter ≥20px, Geist ≤16px.
- FAB at (bottom: 32, right: 24), full pill.
- Safe-area insets on all edge elements.

### Don't:
- Teal only for positive states, active nav, primary actions.
- No shadows on scroll-flow cards.
- No font mixing within hierarchy level.
- Opacity ≥0.3 on out-of-month day numbers.
- No background gradients. Depth = discrete surface tiers only.
