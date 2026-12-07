---
name: "Hoškurýr"
description: "Ultra-compact, data-dense Czech parcel-tracking mobile design system with neutral graphite surfaces and semantic status-only color."
---

## Overview

Hoškurýr is a personal, high-density parcel-tracking utility designed for rapid scanning at a glance. Its visual language is **2027 Utilitarian Minimalism**: razor-thin hairline dividers, crisp geometric and neo-grotesque typography, tabular numerals, and a strictly neutral off-white and graphite palette. Color is reserved exclusively for parcel status and urgent pickup deadlines—never for decoration, illustrations, or gradients. Both light and dark modes follow the user's device preference seamlessly.

## Colors

The brand palette pairs **Tiffany** (`#0ABAB5`) for primary buttons, active navigation, selected filters, and focus outlines with **Black** (`#0B0B0C`) for light-mode ink and dark-mode background, and **Gold** (`#C9A227` / `#F6E3A1`) reserved for thin premium accents (header hairline, active tab indicator, pickup code frame). Text on Tiffany buttons is always `#0B0B0C`. For Tiffany-colored text and icons, `#05706D` is used on light surfaces and `#3FD6D0` on dark surfaces.

Status colors remain clearly distinct from brand Tiffany and are always paired with a label or icon:

- **K vyzvednutí:** Green (`#15803D` light / `#4ADE80` dark), the most prominent.
- **Na cestě:** Blue (`#2563EB` light / `#7CA8FF` dark).
- **Objednáno:** Gray (`#64748B` light / `#94A3B8` dark).
- **Urgentní termín (<= 2 days):** Red (`#C62828` light / `#FF7A7A` dark).

```yaml
colors:
  light:
    primary: "#0ABAB5"
    on-primary: "#0B0B0C"
    primary-container: "#E0F5F4"
    on-primary-container: "#05706D"
    tiffany-text: "#05706D"
    gold: "#C9A227"
    secondary: "#05706D"
    on-secondary: "#FFFFFF"
    secondary-container: "#E6F4F3"
    on-secondary-container: "#0B0B0C"
    error: "#C62828"
    on-error: "#FFFFFF"
    error-container: "#FDECEC"
    on-error-container: "#8E1B1B"
    status-pickup: "#15803D"
    on-status-pickup: "#FFFFFF"
    status-pickup-container: "#E6F4EA"
    on-status-pickup-container: "#0E5A2A"
    status-transit: "#2563EB"
    on-status-transit: "#FFFFFF"
    status-transit-container: "#E8F0FE"
    on-status-transit-container: "#1846A8"
    status-ordered: "#64748B"
    on-status-ordered: "#FFFFFF"
    status-ordered-container: "#F1F5F9"
    on-status-ordered-container: "#334155"
    background: "#F7FAFA"
    on-background: "#0B0B0C"
    surface: "#F7FAFA"
    surface-dim: "#DDE7E7"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F7FAFA"
    surface-container: "#EFF5F5"
    surface-container-high: "#E6EFEF"
    surface-container-highest: "#DDE7E7"
    on-surface: "#0B0B0C"
    surface-variant: "#DDE7E7"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#DDE7E7"
  dark:
    primary: "#0ABAB5"
    on-primary: "#0B0B0C"
    primary-container: "#0E3332"
    on-primary-container: "#3FD6D0"
    tiffany-text: "#3FD6D0"
    gold: "#F6E3A1"
    secondary: "#3FD6D0"
    on-secondary: "#0B0B0C"
    secondary-container: "#162A2A"
    on-secondary-container: "#F7FAFA"
    error: "#FF7A7A"
    on-error: "#4A0A0A"
    error-container: "#4D1616"
    on-error-container: "#FFD6D6"
    status-pickup: "#4ADE80"
    on-status-pickup: "#052E16"
    status-pickup-container: "#0B3B22"
    on-status-pickup-container: "#86EFAC"
    status-transit: "#7CA8FF"
    on-status-transit: "#0A1E47"
    status-transit-container: "#132D54"
    on-status-transit-container: "#B3CEFF"
    status-ordered: "#94A3B8"
    on-status-ordered: "#0F172A"
    status-ordered-container: "#1E293B"
    on-status-ordered-container: "#CBD5E1"
    background: "#0B0B0C"
    on-background: "#F7FAFA"
    surface: "#0B0B0C"
    surface-dim: "#0B0B0C"
    surface-bright: "#2A2A2E"
    surface-container-lowest: "#161618"
    surface-container-low: "#161618"
    surface-container: "#1E1E22"
    surface-container-high: "#26262B"
    surface-container-highest: "#2A2A2E"
    on-surface: "#F7FAFA"
    surface-variant: "#2A2A2E"
    on-surface-variant: "#B4B8C0"
    outline: "#94A3B8"
    outline-variant: "#2A2A2E"
```

## Typography

Hoškurýr pairs **Mulish** for crisp screen titles and section headers, **Instrument Sans** for dense list rows and form labels, and **Spline Sans Mono** for pickup codes, order numbers, and tracking IDs. All dates, counts, and deadlines use `tabular-nums` so columns align vertically.

```yaml
typography:
  headline-lg:
    fontFamily: "Mulish"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Mulish"
    fontSize: 17px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 1.5px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Designed mobile-first for a `390px` viewport. The layout uses tight vertical rhythm and edge-to-edge thin dividers (`1px solid outline-variant`) instead of heavy padded cards, allowing 6 to 7 active parcel rows to fit comfortably above the fold without scrolling. Every interactive control (rows, filter counters, archive checkmarks, navigation items) maintains a minimum `44px` touch target height or hit area.

```yaml
spacing:
  micro: 2px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  page-x: 16px
  nav-height: 64px
```

## Elevation & Depth

Hoškurýr pairs crisp tactile depth with flat architectural clarity. Status groups sit inside `18px` rounded cards with `1px` borders (`outline-variant`), while the floating bottom navigation bar uses a frosted-glass backdrop (`backdrop-blur`). Primary Tiffany buttons feature a soft `#3FD6D0` → `#0ABAB5` gradient, a subtle top inner highlight, and a soft Tiffany glow; secondary buttons use white or graphite glass with a thin gold-tinted border.

## Shapes

Tactile, generously rounded corners unify the system: `14px` (`DEFAULT`) for buttons, chips, and input fields; `18px` (`lg`) for grouped status cards and the floating navigation dock; and `full` (`9999px`) for the raised "Přidat" pill and circular deadline countdown rings.

```yaml
rounded:
  none: 0px
  xs: 6px
  sm: 10px
  DEFAULT: 14px
  md: 14px
  lg: 18px
  xl: 22px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and immediate, reinforcing direct manipulation (copying a pickup code, checking off a picked-up parcel, toggling filters). No decorative loops or spring bounces.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  row-dismiss:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

All UI copy is in **Czech** with proper diacritics, written in a concise, matter-of-fact tone:

- **Capitalisation:** Sentence case across all headings, section labels, and buttons (`K vyzvednutí`, `Vyzvednout do`, `Přidat zásilku`).
- **Terminology:** Always `zásilka` (parcel), `dopravce` (carrier), `výdejní místo` (pickup place), `kód` (pickup code). Carriers are plain text labels (`Zásilkovna`, `Balíkovna`, `PPL`, `DPD`) with no logos.
- **Dates & numbers:** Czech format without leading zeros (`9. 12.`, `11. 12.`), using `tabular-nums`.
- **Actions:** Clear verb labels (`Kopírovat`, `Navigovat`, `Uložit zásilku`, `Přidat`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **List** → `@components/list.html` — `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
