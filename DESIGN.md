# Fine Tune Golf: design system ("Clubhouse")

A small father-and-son fitting shop in Wadsworth, Ohio. The site should feel calm, exact and personal: the
people and the green are the proof, and the one job is getting a fitting booked by call, text or the form.

Direction A, "Clubhouse", chosen 2026-12-03. It refines the existing look ("The Build Sheet"): deep green and
champagne, a serif for headings, a plain sans for reading. Compared against True Spec, Club Champion, Cool Clubs,
Spargo Golf, Precision Golf (UK) and SuperSwings (screenshots in the review folder). The UXKIN library wasn't connected.

Tokens live in `assets/css/site.css` (`:root`). Pages use the variable names, never raw values.

## Color

| Token | Value | Role |
|---|---|---|
| `--green-950` | `#0a2016` | The darkest bands, text on champagne |
| `--green-900` | `#0f2e1f` | Hero background, headings on light, primary buttons other than Book |
| `--green-800` | `#14402b` | Links on light backgrounds |
| `--green-700` | `#1a5236` | Hover for green buttons; focus ring on light |
| `--green-400` | `#58a77a` | Small accents on dark green only (step numbers, stars) |
| `--champagne` | `#DCC690` | **Book a fitting** buttons, and accents on dark green only |
| `--champagne-hover` | `#E6D5A8` | Book button hover |
| `--champagne-ink` | `#7A6330` | Champagne-toned text on light backgrounds (5.4:1 on white) |
| `--paper` | `#f6f3ec` | Light section background (warmer than white) |
| `--white` | `#fff` | Cards, the header, alternate sections |
| `--ink` | `#0d1a12` | Body text on light |
| `--ink-2` | `#2c3a31` | Secondary text on light |
| `--steel-700` | `#4b544e` | Captions, meta text on light (7.8:1 on white) |
| `--steel-300` | `#c8cdc8` | Rules and borders |
| `--steel-100` | `#f1f3f0` | Quiet fills, hover tints |
| `--on-green` | `#eef3ef` | Body text on green |
| `--on-green-2` | `#b9c9be` | Secondary text on green (8:1 on green-900) |
| `--danger` | `#a12b2b` | Form errors |

Rules: one action color, champagne, and only for Book a fitting. Champagne text never sits on a light background;
use `--champagne-ink` there. All text meets 4.5:1 (large text 3:1). There's no dark mode.

## Typography

- **Source Serif 4** (`--font-stamp`), weight 400: headings, the address, large numbers. Sentence case, tight tracking (-0.02em).
- **Libre Franklin** (`--font-body`), weights 400 to 700: everything else.
- Both self-hosted WOFF2, preloaded, `font-display: swap`. No third-party font requests.

| Use | Size | Line height |
|---|---|---|
| H1 (hero) | clamp(2.4rem, 4.6vw, 4.2rem) | 1.04 |
| H2 (section) | clamp(1.9rem, 3.2vw, 2.8rem) | 1.08 |
| H3 (card) | clamp(1.25rem, 1.6vw, 1.5rem) | 1.15 |
| Lead | clamp(1.1rem, 1.3vw, 1.25rem) | 1.5 |
| Body | 1.0625rem (17px) | 1.6 |
| Small / meta | 0.875rem (14px) | 1.45 |
| Eyebrow | 0.8125rem, caps, +0.14em | 1.2 |

Reading lines stay 45 to 70 characters (`max-width: 60ch` on paragraphs).

## Spacing and layout

- An 8-based scale: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Section padding `--section-tight: clamp(64px, 8vw, 112px)` on the home page; inner pages keep `--section`.
- Content width `--wrap: 1280px` with `--gutter: clamp(20px, 4vw, 48px)`.
- **Home-page rule: no section longer than a short paragraph.** Longer detail lives on service pages or in `<details>` FAQs.
- Every section starts left-aligned. Nothing is centered except single buttons on narrow screens.

## Shape and depth

- Radius: `--radius: 2px` for buttons and inputs, 4px for cards and media. No pills.
- One shadow, only on the open menu: `0 18px 32px -18px rgba(10,32,22,.35)`. Cards use a 1px `--steel-300` border, not a shadow.

## Components

- **Book button** (`.btn` + booking link): champagne fill, green-950 text, 52px tall (48px minimum tap target), 2px radius. Hover `--champagne-hover`; press scales to .97; focus ring 2px green-700 on light, champagne on dark.
- **Secondary button** (`.btn-outline`, `.btn-outline-light`): 1.5px border, transparent fill. Used for Call / Text / Directions.
- **Quiet link** (`.link-arrow`): bold green text with a fixed arrow; an underline shows on hover, with no animation.
- **Inputs**: 48px tall, 1px `--steel-300` border, 2px radius, a visible label above, the error message below in `--danger`.
- **Card** (`.svc`): white, 1px border, 4:3 photo on top, H3, one sentence, one quiet link.
- **Quote** (`.h-quote`): serif text, a full review only, never trimmed; name and job in small meta text.
- **Header**: sticky white with a frosted layer, logo left, 4 links, phone, the Book button. Under 1140px it's a menu button.
- **Phone bar**: fixed at the bottom under 1140px: Call (white) · Text (green) · Book (champagne).
- **Footer**: `--steel-200` background with a 2px `--green-900` top rule; three short columns (Services · Visit · Follow), hours in the exact wording. No wordmark.

## Imagery

- Real photos only: the team on the green, the bench, the Steelclub machine, the outdoor green. No stock, no illustrations.
- WebP, with `srcset` and `sizes`; the hero photo `fetchpriority="high"`, everything else `loading="lazy"`; always `width` and `height`.
- Video: a poster image in the HTML (never added by script alone), a text fallback link, `preload="none"`.
- Icons: simple inline SVG strokes (pin, phone, star) in `currentColor`. No emoji.

## Fixed wording

- Hours, everywhere (site and schema): **"Open Friday–Monday, 11–4:30. Appointments recommended."**
- Facts as they stand: 30+ years building clubs · Mitchell Golf certified · KZG Authorized Fitter · 5.0 on Google (13 reviews).
- No fitting prices in public. No Build Your Set, no Service Estimator.
