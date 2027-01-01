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

## 3. The home page and the announcement (skin contract 1.1)

The website's demo now opens on Birch Row's home page: its sections on (the
hero, four featured pieces drawn by the piece card, the three reasons to order,
the studio's story) and the announcement above the header. **No state from
before moved**: each opens with `?home=off`, the shop as an update leaves it
(the catalogue-only home, no announcement), which the demo reads once as the
page opens. The Mac's run of the new build matched all 132 baselines made from
the build before it.

**States added:** 23.

| State | Looks | What it shows |
|---|---|---|
| `home` | FULL (8) | `/` with the sections on and the announcement |
| `announcement` | REDUCED (5) | the announcement over a piece's page |
| `pieces` | REDUCED (5) | the catalogue at `/pieces`, headed "Everything we make" |
| `home-catalogue` | REDUCED (5) | `?home=catalogue`: the catalogue-only home under the announcement |

**Departures from P4, forced by the token guard:** the hero's heading is
`--text-4xl` (44 px) where P4 drew 56 px, and 35 px on a phone where it drew
36 px; the scale stops at 44 px and a size may sit at most 3 px off a step.
The owner's words (announcement, hero, story) keep their own direction
(`dir="auto"`), so English typed by an owner reads left to right on an Arabic
page.

**Known flake, not a diff:** the long Arabic phone pages (`shop`, `pieces` at
390 px) now and then change height between two screenshots under four busy
workers; alone, or at CI's two, they match.

## 4. The merges, then the categories on the home and the text page slot

Measured on the Mac in two steps: the merge commit of the categories and the
legal-editor branches (1fe42e3) against §3's baselines, then this branch's
build against the merge's.

**What the merges moved (19 states), not this branch:**

| States | Why |
|---|---|
| `legal-notice`, `terms`, `privacy` at 390 (light, dark, Arabic: 9) and `withdrawal` (390 ×3, 1280 light and dark: 5) | the legal editors' text page: its head, the date and Print, its numbered parts |
| `shop` at 390 in Arabic (light, dark), `pieces` and `home-catalogue` at 390 in Arabic, `postage` at 390 in Arabic (5) | the categories are the studio's own rows, named as the install wrote them (in English in the demo), where the closed list was said in the shopper's language |

**What this branch moved (8 states):** `home` in all eight looks. The
studio's categories with a piece in the shop sit second, after the hero:
six tiles at 1280, two to a row at 390, each with a picture (the demo gives
each starter category one of its pieces' photos) and opening `/pieces?category=<slug>`.

**The text page slot moved nothing.** The legal pages now draw through
`page.text` (Workshop's drawing is the same markup, the Print button the
shop's `print` host, the model form the shop's block after the text): every
legal state matched the merge's baselines.

## 5. The owner's pages, and the hero heading at P4's size

**States added:** `page-story` (REDUCED, 5): "Our story", a live Landing page
of the demo's, drawn at `/p/our-story` inside the shop's header and footer.

**States moved (28):** every state that opens as the website's demo does
(`home` ×8, `announcement` ×5, `pieces` ×5, `home-catalogue` ×5) now names
"Our story" in the nav and the footer; the `home` states also draw the hero's
heading at 56 px at 1280, P4's size, as an allowed offset in
`src/styles/sheets.test.ts` (`calc(var(--text-4xl) + 12px)`, the one display
size above the scale's last step). `?home=off` serves no pages, as an update
from 0.2.x without a pages add-on leaves the shop: **every state from before
the home page matched** (132). Several of the moves are under the run's
threshold (one nav word on a long phone page); their baselines were written
again all the same, so each says what the page is now.

## 6. Maker 0.2.12: the three looks, the owner's theme, the surfaces' gate

**States added (224):** Soft, Editorial and Poster each over home, shop, product,
basket and checkout (8 each), and the page story, terms, withdrawal, too-long,
pieces and announcement states (5 each); the owner's theme (`theme-*`: the Look
screen, the preview, Workshop's and Soft's home with the owner's colours). Every
one passes axe with contrast and target size on.

**States moved (17), each explained:**
- `legal-notice`, `privacy`, `terms` at 390 (9): the Print button draws at the
  theme's control size (A4's shape tokens), so it and the line under it sit
  slightly higher. Nothing else on the page moved.
- `withdrawal` (5): the model form's card is 5 px shorter for the same reason.
- `postage--light-390-ar-EG` and `shop--{light,dark}-390-ar-EG` (3): the lead
  times and the category chips now name the studio's own categories (W6's
  `categories` table, the owner's words), so the Arabic page shows the sample
  studio's English names where it used to show the built-in groups' Arabic
  ones, as it already did for the pieces' names.

## 7. Plan 91: the review requests (skin contract 1.4)

**States added (18):** `reviews` (8: every customer review, both themes, 390 and
1280, en-US and ar-EG), `piece-reviews` (5: the slate markers' page with its
reviews under the piece) and `review-link` (5: the review e-mail's page, opened
on the fourth star as the e-mail's star link opens it). Each passes axe with
contrast and target size on. Their baselines were made in the PC's Playwright
image with `--update-snapshots -g "(reviews|review-link)--"` and nothing else.

**States moved: none.** The demo's sample reviews are of the pieces its sample
posted, and none is of the walnut or ply coasters, the pieces the existing
states draw; the checkout's "Don't ask me to review this order" box shows only
while the studio asks for reviews, which a new install and the demo do not.

## 8. The review screens a shopper and the owner see once asking is on

**States added (18):** `studio-reviews` (8: the studio's Reviews screen as an
install opens it, asking off with its setup note, the waiting review with
Publish, Hide and Reply; both themes, 390 and 1280, en-US and ar-EG),
`studio-reviews-hide` (5: asking on, the Published tab, a review's "Why hide
it?" reasons open) and `checkout-reviews` (5: the checkout while the studio
asks, the notice and "Don't ask me to review this order" under the e-mail
field). Each is reached the way the owner and the shopper reach it: the
studio's sidebar, its "Ask customers for a review" switch, then the shop.
Each passes axe with contrast and target size on. Their baselines were made in
the PC's Playwright image with `--update-snapshots=missing` and nothing else.

**States moved: none.**

## 9. How new reviews go out, why one waits, and Delete (0.2.20)

**States added (5):** `studio-reviews-delete` (5: the studio's Reviews screen, the
waiting review's Delete opened, as the Super Admin and the Admin have it: the
five fixed reasons, "This can't be undone", Cancel and "Delete for good"),
reached from the studio's sidebar and the card's last move. It passes axe with
contrast and target size on.

**States moved (30), each explained:**
- `studio-reviews` (8) and `studio-reviews-hide` (5): the settings card gains
  "New reviews", its three ways and the line saying a change applies to
  reviews sent after it; every card gains Delete (the demo's person is the
  Admin).
- `reviews` (8) and `piece-reviews` (4): the line on how reviews are checked
  now says truly how they go up, in the studio's way (the demo's: published at
  once, flagged ones held), after the sentence on who sends them. The Arabic
  `piece-reviews` state matched its baseline unchanged and was not rewritten.
- `review-link` (5): the page promises the review goes on the site now, as the
  name it shows, where it said it would be checked first.

Their baselines were made in the PC's Playwright image with
`--update-snapshots=changed -g "reviews|review-link"` and nothing else.

## 10. Postage beside a price, and "I've changed my mind" (after 0.2.22)

**States moved (55), each explained:**
- `product`, `poster-product`, `editorial-product`, `soft-product` (8 each),
  `product-words`, `piece-reviews`, `announcement`, `editorial-announcement`
  (5 each), `editorial-too-long` (dark 390, English) and `soft-too-long` (light
  390, Arabic): a piece's page says "Plus postage" under the price, one line of
  about 20px with a link to what postage costs; everything below it moves down
  by that line. The two `too-long` states show it blurred behind the dialog;
  the others of that state stay within the tolerance.
- `problem` (light 390, Arabic): the line under "I've changed my mind" no
  longer says that made-to-order pieces can't be resold, and is one line there
  instead of two. In the other languages and widths the words changed within
  the tolerance.

The EU's notice, the VAT line and the made-to-design words show only where the
studio sells into the EU or names a VAT rate, which the demo does not: no state
holds them. Their baselines were made in the PC's Playwright image with
`--update-snapshots=changed` and nothing else.
