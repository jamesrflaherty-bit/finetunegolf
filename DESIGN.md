# Fine Tune Golf: design system ("Clubhouse")

A small father-and-son fitting shop in Wadsworth, Ohio. The site should feel calm, exact and personal: the
people and the green are the proof, and the one job is getting a fitting booked by call, text or the form.

Direction A, "Clubhouse", chosen 2026-12-03. It refines the existing look ("The Build Sheet"): deep green and
champagne, a serif for headings, a plain sans for reading. Compared against True Spec, Club Champion, Cool Clubs,
Spargo Golf, Precision Golf (UK) and SuperSwings (screenshots in the review folder). The UXKIN library wasn't connected.

**Premium polish, 2026-12-26.** Same colours, fonts and identity, set more quietly: clean photo edges, no boxes round words,
hairlines instead of heavy bars, one link style, one paper tone, one section rhythm. It is the last block in `site.css`.
Where it differs from an older block, the last block is right.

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
| `--paper` | `#f6f3ec` | The one light background besides white, on every page (page tops, alternate sections, closing band) |
| `--white` | `#fff` | The header, alternate sections, the booking form |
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
| H1 (home) | clamp(2.3rem, 3.7vw, 3.65rem) | 1.08 |
| H1 (inner pages) | clamp(2.5rem, 4.3vw, 3.9rem) | 1.07 |
| H2 (section) | clamp(1.95rem, 3.3vw, 2.9rem) | 1.1 |
| H3 (card) | clamp(1.25rem, 1.6vw, 1.5rem) | 1.15 |
| Lead | clamp(1.1rem, 1.3vw, 1.25rem) | 1.5 |
| Body | 1.0625rem (17px) | 1.6 |
| Small / meta | 0.94rem on wide screens, never under 16px on phones | 1.45 |
| Line under the home heading | Source Serif, clamp(1.2rem, 1.55vw, 1.42rem), sentence case, champagne | 1.35 |

No small spaced capitals.

Reading lines stay 45 to 70 characters (`max-width: 60ch` on paragraphs).

## Spacing and layout

- An 8-based scale: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Section padding `--section: clamp(64px, 7.4vw, 108px)` on every page. Two sections of the same colour in a row share one gap.
- Inner pages: heading, then its paragraph under it (`.section-head`). Questions sit beside their heading from 1000px.
- Content width `--wrap: 1280px` with `--gutter: clamp(20px, 4vw, 48px)`.
- **Home-page rule: no section longer than a short paragraph.** Longer detail lives on service pages or in `<details>` FAQs.
- Every section starts left-aligned. Nothing is centered except single buttons on narrow screens.

## Shape and depth

- Radius: `--radius: 2px` for buttons, inputs and photos. No pills.
- No shadows on the layout (the page dims under the open menu). Lists and columns open with a 1px rule, not a box or a heavy bar.

## Components

- **Book button** (`.btn` + booking link): champagne fill, green-950 text, 52px tall (48px minimum tap target), 2px radius. No border. Hover `--champagne-hover`; press scales to .97; focus ring 2px green-700 on light, champagne on dark.
- **Secondary button** (`.btn-outline`, `.btn-outline-light`): 1.5px border, transparent fill. Used for Call / Text / Directions.
- **Quiet link** (`.link-arrow`): semibold green with a thin underline that darkens on hover. No arrow.
- **Inputs**: 48px tall, 1px `--steel-300` border, 2px radius, a visible label above, the error message below in `--danger`.
- **Service** (`.h-card`): a 3:2 photo, H3, one sentence, one quiet link. No box. Fitting leads, large, with its words beside it.
- **Quote** (`.h-quote`): serif text, a full review only, never trimmed; the first is large, two sit beside it.
- **Steps**: serif numbers in `--champagne-ink`, no squares. **Facts strip** (`.titleblock`): four columns, no dividers; a label-and-value list on phones.
- **Map**: one slim row with its button until someone asks for the map.
- **Header**: sticky white with a frosted layer, logo left, 4 links, phone, the Book button. Under 1140px it's a menu button.
- **Phone bar**: fixed at the bottom under 1140px: Call (white) · Text (green) · Book (champagne).
- **Footer**: `--green-950` background, `--on-green` links, champagne focus ring; three short columns (Services · Visit · Follow), hours in the exact wording. No wordmark.

## Imagery

- Real photos only: the team on the green, the bench, the Steelclub machine, the outdoor green. No stock, no illustrations.
- The home photo shows all three men head to toe on wide screens; never crop off feet or putters there. Phones and tablets come in closer.
- WebP, with `srcset` and `sizes`; the hero photo `fetchpriority="high"`, everything else `loading="lazy"`; always `width` and `height`.
- Video: a poster image in the HTML (never added by script alone), a text fallback link, `preload="none"`.
- The putting green photo was taken at a tilt; `fitting-green-wide-*` and `fitting-green-square-*` are the same photo turned level and cropped. Use those.
- Movement: buttons press in, photos and links answer the mouse, FAQs open. Nothing fades in on arrival, and text and photos never wait for scrolling.
- Icons: simple inline SVG strokes (pin, phone, star) in `currentColor`. No emoji.

## Fixed wording

- Hours, everywhere (site and schema): **"Open Friday–Monday, 11–4:30. Appointments recommended."**
- Facts as they stand: 30+ years building clubs · Mitchell Golf certified · KZG Authorized Fitter · 5.0 on Google (15 reviews on the site as of 2026-12-26).
- No fitting prices in public. No Build Your Set, no Service Estimator.
