# Power Shift design rules

These are the rules for how the site looks and reads. Check new work against this file before adding it.

## Colors

All colors live as CSS custom properties on `:root` in `css/style.css`. The fuel colors are also in `js/fuels.js`, because the map and charts use them. If a color changes, change it in both places.

### Interface

| Token        | Hex       | Use |
|--------------|-----------|-----|
| `--sky`      | `#e9edef` | Page background (overcast New England sky) |
| `--paper`    | `#f7f9fa` | Map and table surfaces |
| `--ink`      | `#1c2530` | Text, rules, year marker |
| `--ink-soft` | `#56616c` | Secondary text, axes |
| `--line`     | `#c6ced4` | Dividers, input borders |
| `--live`     | `#f5c400` | Only on things you can touch: buttons, slider thumbs, focus ring, selected scenario underline |

Yellow means "you can touch this." Don't use it for decoration, highlights in text, or chart data.

### Fuels (data palette)

Listed in stack order, bottom to top. This order was checked for colorblind separation, so keep it.

| Fuel     | Token              | Hex       |
|----------|--------------------|-----------|
| Nuclear  | `--fuel-nuclear`   | `#6a4ce2` |
| Imports  | `--fuel-imports`   | `#ee7fac` |
| Hydro    | `--fuel-hydro`     | `#257de0` |
| Wind     | `--fuel-wind`      | `#008a17` |
| Solar    | `--fuel-solar`     | `#f2a600` |
| Other    | `--fuel-other`     | `#00b894` |
| Gas      | `--fuel-gas`       | `#f47230` |
| Closed plant | `--closed`     | `#8f8f8f` (dashed outline, low opacity) |

A fuel always keeps its color, even when other fuels are toggled off.

### Scenarios

| Path | Hex |
|------|-----|
| Current Trends | `#f47230` |
| State Plan On Track | `#257de0` |
| Accelerated Wind + Solar | `#00b894` |

## Type

Both fonts are self-hosted from `/fonts` (files from @fontsource). Don't link to Google Fonts.

- **Barlow Condensed** (500, 600, 700): wordmark, headings, numbers, buttons, chart text, table text. It's based on highway signage, which fits an infrastructure topic.
- **Source Serif 4** (400, 400 italic, 600): body text. About `1.125rem`, line-height `1.6`, max line length about `40rem`.
- Title: big and confident, `clamp()` up to about `13rem`, tight line-height (about 0.85).
- Headings are sentence case.

## Layout

- Scroll story, desktop: text steps on the left (about 40%), pinned stage on the right (about 60%).
- Scroll story, phone: stage pinned at the top (about 50vh). Text scrolls up underneath it, not over it.
- Works from 360px wide phones up to wide desktops.
- Buttons get a 2 to 3px radius. Nothing else is rounded.
- No box shadows.

## Maps

- Basemap: CARTO `light_nolabels` when a key is set in `js/plants.js`; otherwise OpenStreetMap tiles faded to gray (`.tiles--fallback`). Credit OpenStreetMap, plus CARTO when it's used.
- Circle area tracks net summer capacity (MW). Circles grow a little as you zoom in.
- Operating plants: fuel color, thin paper-colored outline. Closed plants: gray dashed outline, faint fill.
- Story map labels are plain text with a paper-colored halo, no boxes.
- The state outline is hidden at zoom 9 and closer because it's low detail.

## Motion

Only these things move:

1. The guess bar reveal
2. Map fly-tos
3. Crossfades between stage layers
4. Charts growing as you scroll

With `prefers-reduced-motion: reduce`, there are no fly animations and no transitions. Things jump straight to their end state.

## Charts

- Label bands and lines directly at their right edge. Nudge labels apart so they don't overlap, and skip bands too thin to label. Use a legend only where direct labels won't fit.
- Recessive grid with few ticks (about 6 on the y-axis), a dark baseline, axis text in `--ink-soft`.
- Hover tooltips on every chart (Plot `tip` with `pointer` or `pointerX`).
- Every chart has a text alternative: a readout sentence or a data table.
- Scenario charts keep the same axes everywhere: x from 2025 to 2050, y from 0 to about 240 TWh.

## Writing voice

- Plain, specific, conversational. Like a student explaining it to a friend.
- Short paragraphs, active voice, sentence case headings.
- No hype words, no filler ("Explore the future of energy!", "Get started").
- No slogan-style fragments ("Pick a future. Drag to 2050.").
- Avoid em dashes. Use commas or periods.
- Buttons say exactly what they do: "Check my guess", "Zoom to Boston", "Play".
- Every number has a source on `sources.html`. Don't invent numbers.

## Accessibility

- Visible keyboard focus: 3px `--live` outline.
- Every control works from the keyboard. Radio buttons and checkboxes are real `<input>`s with `<label>`s.
- `aria-live` on the guess result and the sandbox readout.
- No console errors.

## Hard bans

These are the usual signs of an AI-generated site. None of them should appear.

- Inter, Roboto, or a system font as the main font
- Purple/blue gradients, gradient text, gradient blob backgrounds
- Warm cream background with a terracotta/orange accent
- Grids of identical rounded cards with soft shadows, or cards inside cards. Put facts in sentences and comparisons in a table.
- Emoji anywhere, including the logo
- ALL-CAPS eyebrow labels above headings
- "A · B · C" meta strings
- "→" added to the end of buttons or links
- Fade-in or slide-up animation on every section
- Box shadows
- Filler copy
- Invented statistics
