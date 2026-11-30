# Declared diffs: what the skin seam moved on purpose

The seam puts Workshop on the shared token set and cuts the shop's chrome into
skin slots. A step that moves pixels on purpose is listed here; a state not
listed as moved must still match its baseline. Linux baselines are made again
in the Playwright image (`mcr.microsoft.com/playwright:v1.62.1-noble`) only for
the steps below.

## 1. The sheets onto tokens

Every `border-radius`, `font-size`, `font-weight` and `font-family` in the
customer sheets (`src/shop/*.css`, `src/styles/base.css`) now reads a token, and
every colour they typed reads a named one (`src/styles/sheets.test.ts` holds
it). Weights and faces were already on the scale (400/600/700/800; Manrope and
JetBrains Mono): **they moved nothing**. Sizes and radii merged onto a 10-step
and a 4-step scale, each by at most 2px:

| What | Before | After |
|---|---|---|
| Half-pixel sizes, rounded up | 10.5, 11.5, 12.5, 13.5, 14.5 px | 11, 12, 13, 14, 15 px |
| Sizes onto the next step | 15.5; 16, 17.5, 1.05rem; 19 px | 15; 17; 20 px |
| Below and beyond the scale, kept exact as an offset from a step | 8, 9, 9.5, 10; 22, 27, 29 px | the same |
| Radii, chip | 5, 6, 8, 9 px | 7 px |
| Radii, control | 10, 12 px | 11 px |
| Radii, card | 14 px | 16 px |

**Colours:** light `--pos`, `--warn` and `--danger` are 3% darker (`#0b7956`,
`#a45500`, `#c8263a`): on the kit's derived chip (the tone at 12% over
`--surface`) they read 4.34 to 4.37:1, under AA (`src/styles/tokens.test.ts`).
The studio reads the same tokens, so its chips darken the same 3%. Every shadow
is `--shadow-color` mixed to the alpha it had: no pixel moves.

**States moved:** all 132 (every screen shows the header's nav and a card).

## 2. The slots, the hosts, the kit and the per-install keys

The header, the footer and the piece card are drawn through skin slots by
Workshop, from typed props, with the search, the basket, the nav and the theme
switch as the shop's own hosts; the kit is wired in; the browser keys carry the
install's name on a shared host. **None of it moved a pixel**: the Mac's run
matched every baseline after each step, axe included.

## The Linux baselines made again

Made in the PC's Playwright image (`mcr.microsoft.com/playwright:v1.62.1-noble`)
with `--update-snapshots=changed` after step 1, then the whole run again
against them: **132 passed**, axe included. All 132 moved (step 1's sizes and
radii); step 2 moved none.
