---
name: AccordPay 约付
description: Deep green, warm paper and serif hierarchy for milestone agreements.
colors:
  green: "#173f32"
  ink: "#203c35"
  background: "#f5f5ee"
  paper: "#fcfcf6"
  muted: "#52665b"
  line: "#d8ded3"
  sage-surface: "#e7ebdd"
  hover-green: "#2b5947"
  focus: "#9b5d25"
  escrow: "#728269"
  developer-pending: "#b78b35"
  client-pending: "#8f624d"
  developer-withdrawn: "#245b44"
  client-withdrawn: "#426c83"
typography:
  display:
    fontFamily: '"Libre Caslon Display", Georgia, serif'
    fontSize: "clamp(2.8rem, 5.3vw, 5.3rem)"
    fontWeight: 400
    lineHeight: 1.03
    letterSpacing: "-0.025em"
  headline:
    fontFamily: '"Libre Caslon Display", Georgia, serif'
    fontSize: "clamp(1.8rem, 3vw, 2.65rem)"
    fontWeight: 400
    lineHeight: 1.15
  body:
    fontFamily: '"DM Sans", Arial, sans-serif'
    fontSize: "13px"
    lineHeight: 1.7
  lead:
    fontFamily: '"DM Sans", Arial, sans-serif'
    fontSize: "18px"
    lineHeight: 1.65
rounded:
  field: "4px"
  button: "5px"
  panel: "6px"
  public-surface: "12px"
spacing:
  control-gap: "14px"
  panel: "27px"
  section: "46px"
components:
  button-primary:
    backgroundColor: "{colors.green}"
    textColor: "white"
    rounded: "{rounded.button}"
    padding: "12px 19px"
  button-primary-hover:
    backgroundColor: "{colors.hover-green}"
  panel:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.panel}"
    padding: "{spacing.panel}"
---

# Design System: AccordPay 约付

## Overview

The implemented identity pairs deep green with warm paper and serif headings. Preserve the bilingual AccordPay 约付 wordmark, restrained controls and document-like reading surfaces across public pages and the operating workspace.

**Key Characteristics:**
- Warm tonal surfaces and fine dividing rules.
- Serif public headings above compact sans-serif detail.
- Visible provenance and clearly named funds states.

## Colors

### Primary
Green anchors the brand, primary actions and active navigation. Hover green provides the primary action hover state.

### Secondary
Sage surface groups explanatory material and demo controls. The five ledger colors identify unallocated escrow, each participant’s pending allocation and each participant’s cumulative withdrawal; written labels and amounts accompany color.

### Neutral
Background is the page canvas; paper is the bordered panel surface. Ink carries body text, muted carries secondary detail, and line separates records. Focus is a distinct brown outline rather than a funds status.

## Typography

Libre Caslon Display with Georgia fallback gives public headlines their editorial character. DM Sans with Arial fallback supports controls and dense evidence. Monospace identifies hashes and raw ledger values. Public paragraphs cap at 72ch; public hero headings cap at 16ch. Public display type becomes 2.9rem and leads 16px below 600px. The workspace retains its smaller sans-serif section headings.

## Layout

The shared main container caps at 1320px with 5% horizontal padding. Public pages use generous ruled sections, a two-column hero and paired text sections; the workspace uses denser panels. At 850px, the demo’s 210px checkpoint sidebar moves above its content, checkpoints form two columns and header navigation wraps onto its own row. Below 600px, public content grids and provenance rows become single columns; the process list stacks. Long receipts and identifiers wrap within their container.

## Elevation & Depth

Surfaces use tonal contrast, thin borders and spacing rather than shadows. The workspace modal uses a translucent green scrim and 3px backdrop blur. Button background transitions take 0.15s; reduced-motion preference removes transitions and animations.

## Shapes

Controls have modest corners, panels slightly softer corners, and public explanatory blocks the broadest corners. Ledger bars clip to a small rounded rectangle. Dividers and ledger rows remain straight and quiet.

## Components

Primary buttons use green with white text; secondary buttons use transparent backgrounds and fine green-gray borders. Public link buttons use 14px text and 14px × 20px padding. Inputs have warm white fills, fine borders and compact labels. Keyboard focus has a visible outline; disabled buttons use 0.4 opacity. Navigation uses muted text and a bold green selected state.

Funds allocation combines a proportional bar, labeled amounts, per-step deltas and expandable raw conservation detail. Missing or invalid funds render an unavailable state, never zero balances. Settlement and withdrawal are separate states.

Public data modes must remain explicit: `/` contains a synthetic teaching agreement, `/demo` selects archived checkpoints, `/verify` reads historical evidence, and linked order pages can read current Testnet state. `/projects` remains the operating workspace. Demo perspective and checkpoint controls require no wallet, login or signature, grant no permissions and send no transaction. Historical records do not attest to current chain state or live CI.

## Do's and Don'ts

- Do preserve deep green, warm paper, serif hierarchy and the bilingual wordmark.
- Do accompany ledger color with explicit labels and amounts.
- Do keep source, data mode and unavailable states visible.
- Don't present synthetic terms as historical contract terms.
- Don't present archived checkpoints as live state or demo controls as signing actions.
- Don't merge settlement with withdrawal in labels or totals.
