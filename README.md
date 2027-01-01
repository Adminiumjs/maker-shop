# Maker Shop

A made-to-order shop and its studio, installed into [Adminium](https://adminium.dev).
Shoppers choose a piece, its material, size and finish, make it their own in the
Customiser (their words, their logo, a ready-made design), and see the day it will
be posted; the studio proofs every piece with words on it, batches pieces from
different orders onto one sheet of a machine, and posts them. Adminium decides
every price, quantity break, postage rate, post-by date, order number and status —
the pages only ask.

**Nothing is held in stock.** Every order is made after it is placed. The only
stock is the studio's materials: sheets, blanks, filament and glaze.

The demo is dressed as **Birch Row**, a fictional two-person studio in Settle that
sells laser-engraved coasters, slate house signs, 3D-printed pieces and stoneware
mugs. Its clock stands at **Thursday 6 August 2026, 16:40** — twenty minutes before
the five o'clock cut-off — and the studio works Tuesday to Saturday.

**Live demo → [adminium.dev/demo/maker-shop](https://adminium.dev/demo/maker-shop)**

## What it needs

- Adminium **0.4.34** or later, on SQLite, Postgres or MySQL.
- The **Customiser** add-on (1.0.26 or later): it is where a shopper makes a piece
  their own, and the order line names the design they made. Adminium installs it
  with the app.
- Nothing else. Eight add-ons are offered at install, and the app is whole without
  any of them:
  - **DHL shipping** — book a collection for a parcel from the post office run,
    with the service the shopper chose already picked, print its label, and send
    the shopper the tracking number. Without it, the "on its way" e-mail names the
    service and has no tracking number.
  - **Barcode labels** — a label for each piece on the cut list, and one for each
    parcel.
  - **Inventory** — the sheets, blanks, filament and glaze each batch takes, kept
    as stock.
  - **Invoices & Receipts** — a receipt for an order, e-mailed and printed.
  - **Holiday calendars** — the coming public holidays on the studio's Machines
    screen, each added as a closure in a tap.
  - **Deliveries** (1.0.59 or later) — the studio's own van: rounds for whoever
    plans them, a phone for the driver, a page for the customer (see "The
    studio's own van" below).
    Without it, everything goes by post or courier.

## What it does

**For shoppers** (the app's customer side):
- The shop and a piece's page: its options, its quantity breaks, the price for
  each quantity and the post-by date, all worked out by Adminium before anything
  is placed.
- "Customise" opens the Customiser's editor on the page: the shopper's words, a
  logo or a ready-made design, checked for what the machine can make.
- The basket and the checkout: name, e-mail, address and a postage service. One
  write places the order, its lines, their designs and the shopper, checked
  against the total the shopper saw.
- An e-mail with the order's own link; the order's page with its timeline and its
  proofs, each answered there ("Yes, make it" or "Ask for a change"); finding an
  order by its number and a code e-mailed to the shopper; their designs; ordering
  again.
- Asking for something made, and telling the studio something went wrong with an
  order — each copied back to the shopper by e-mail.
- Paying online, once the studio takes payments (see "Paying online" below):
  the checkout places the order and takes the shopper to pay on the Stripe or
  PayPal page; back on the shop, the order says it is paid, or offers "Pay now"
  again. Until then the checkout says, as it always has, "We'll send an invoice
  with your order. Nothing is charged now."
- Postage and the studio's calendar, looking after a piece, About us, search.

**For the studio** (the app's staff side): Today's board with the proof gate (a
piece with words goes to the bench only once its proof is approved), one order,
proofs, the post office run, customers, products and their lettering settings,
batches and the cut list, machine time, materials and the stock count. The
Customiser's own panel opens on these screens in a sheet: a line's design as it
will be made, where the proof and the machine's files are made, and a product's
base. A proof can also be a PDF or a picture made elsewhere, sent as it is. The
name chip signs out. Roles: **owner** (everything, including setting up what
shoppers customise on the Customiser's set-up page, finding and erasing a
customer on Adminium's privacy page and choosing the studio's closed days in
Holiday calendars), **maker** (the bench, proofs and the Customiser's panel,
batches, stock; never a price or a customer's details beyond the order) and
**packer** (posting what is ready; no panel).

**In the dashboard** (the Maker Shop section): orders, proofs, requests, problems,
the catalogue (products, options, postage), the workshop (materials, stock,
machines, bookings, batches, closures), customers, the e-mails sent, and the
studio's settings. A proof added on the Proofs page answers the line's proof
still out, as one sent from the studio's screens does: Adminium marks the
earlier one "Sent again" in the same save, and an approved proof stays approved.

**Paying online.** Adminium installs the app with its payments switched off:
the shop and the studio read as they always did. Someone who manages payments
connects the studio's own Stripe or PayPal account and switches Maker Shop on
in Studio → Payments. Then:

- the checkout's main button places the order and pays it ("Place the order and
  pay £71.50"); the shopper pays on the Stripe or PayPal page, through
  Adminium's pay page, and comes back to the shop's order page. Adminium decides
  the amount, records the payment once in the app's `maker_payments` table, and
  never sees a card number. The order is placed whether or not it is paid;
- the order's e-mail goes when the shopper comes back paid, and is the receipt.
  Still unpaid an hour after it was placed, it goes with a "Pay online" button
  instead, and the one reminder follows the next studio day;
- in the studio, an order shows Paid · Online · Stripe (or Not paid), its
  Payment card, "Copy pay link" for an unpaid one, and "Refund" for the owner,
  who may give back money paid online for the studio's orders (shown when the
  app is installed). The owner may cancel an order nobody paid. The Orders list
  says each order's total, with Paid or Not paid;
- **Settings** in the studio (for the owner, once payments are on) holds "Take
  payment before making": when it is on, nothing of an order is cut until it is
  paid. Such an order's post-by counts from its payment, and it is never late
  while it waits for it. An order keeps the setting as it was when it was
  placed; the owner may untick "Payment before making" on one order in the
  dashboard.

**E-mails.** Order received (or, paying online, its paid and unpaid
versions and the one payment reminder), proof ready and the one proof reminder (each with
the proof's picture, unless the proof is a PDF), order posted, and the copies of
a request or a problem go to the shopper, in the language the order was placed
in (eight languages); a request, a problem and a change asked to a proof are
copied to the studio's own address. All of them are service mail:
the do-not-email list never stops them, none has an unsubscribe line, and a reply
reaches the studio's e-mail.

## Installing it

Install Maker Shop from Adminium's app catalog and pick the database it should
use. Adminium creates the app's tables (each named `maker_…`), installs the
Customiser, and makes the dashboard pages, the three roles, the shop's browser
keys and the e-mails. Tick sample data at the install step to start with Birch
Row's Thursday, or add it later from the app's settings.

Give the studio's people their roles under Staff. **Owner** also sets up what
shoppers customise (the bases, ready-made designs, fonts, finishes and priced
features) on the Customiser's set-up page, `/add-ons/customiser/customiser`,
with no Customiser role beside it: Birch Row's own set-up only, so with another
shop app on the same Adminium its bases and designs are neither listed nor
changed there, and **Owner** and **Maker** reach Birch Row's own customers'
designs alone. The starter fonts are the owner's to use and upload, never to
remove. The owner also sets the shop's Customiser settings there (Customiser
1.0.23 and later), the one-colour line among them, which **Maker** reads so a
proof cuts a one-colour logo at the line the shopper saw.

Once installed, the studio's screens are served at `/apps/maker/staff/` and the
shop at `/apps/maker/customer/`. A studio can also give the shop a domain of its
own.

**A second studio on the same Adminium.** Install Maker Shop again and pick
another database. That copy has its own tables, roles, settings, keys and
e-mails, and its own Customiser, installed with it in its database. Its
screens are served too: the studio's at `/apps/maker/<slug>/staff/` and the
shop at `/apps/maker/<slug>/customer/`, where `<slug>` is the short name
Adminium made from the database's name. Its owner sets up its shop on its own
Customiser's set-up page, `/add-ons/customiser~<slug>/customiser`; the
dashboard's menu lists that page once for each copy you can open, with its
database's name beside it. Every copy runs the same version of Maker Shop.

**Updating to 0.2.23 (from 0.2.22).** Update Adminium to 0.4.34 or
later first. The update keeps every row and asks you to allow what the shop's
public page newly reads (the VAT rate, and an order's VAT and currency): tick
it, without it the update does not run. With Invoices & Receipts, update that to
1.0.33 or later. Then:

- **Did you write your own version of an order e-mail?** Adminium keeps yours.
  Take the line "Made to your design: no right of withdrawal" out of it, or it
  goes on telling every buyer so, and add the line with the VAT.
- **Do you charge VAT?** Set "VAT in your prices (%)" in the settings. It is
  empty after the update, and the shop says nothing of VAT until then. An order
  placed before has no rate and never gets one.
- **Will you change Adminium's currency one day?** An order paid online before
  the update takes the currency of its payment. An order from before the update
  that was never paid online has no currency of its own written down: it follows
  Adminium's. What a customer "spent" adds up all their orders, whatever the
  currency. **An order still waiting to be paid online follows the new currency
  with the same figures:** let open orders be paid before you change it.
- **Look at the points to check** in Adminium's Studio, beside your legal texts.

**Updating to 0.2.22 (from 0.2.21).** Update Adminium to 0.4.17 or later first,
then Maker Shop in place; every row stays, and orders on the bench, ready or in
the post go on as they were. The update asks you to allow what the shop's public
page newly shows: whether an order goes with the studio's own van, its day, and
how far it is. It also says that visitors could "delete more of what is kept
about them", which is the removal below. Allow it, or keep 0.2.21. Deliveries
(1.0.59 or later) is suggested, never needed.

**Updating to 0.2.21 (from 0.2.20).** Adminium 0.4.0-rc.8 or later, as for
0.2.20. The update changes no table and keeps every row. 0.2.21 is the first
version licensed under MIT (earlier versions stay AGPL-3.0).

**Updating to 0.2.20 (from 0.2.19).** Update Adminium to 0.4.0-rc.8 or later
first, then update Maker Shop in place; every row stays. The update changes no
review: one waiting still waits, one published stays up. It adds two settings
and writes no row of its own. **After an update the studio checks each new
review first**, as before; the Reviews screen shows a one-time note offering to
publish each at once instead, holding the ones Adminium's filter flags (a phone
number, a web address, abuse and the like). Whichever is chosen applies to
reviews sent after it. A new install starts the other way: asking customers on,
and each review published at once unless the filter flags it. The Reviews
screen now says why a review waits, and the Super Admin and the Admin can
delete one for good, with a reason. In the dashboard, allow what the update
asks: the wider public columns (the settings `reviews_publish`, which the shop
reads to say how reviews go up). If Forms & surveys was already on this server
for another app, press Connect on this app's page (Studio › Apps › Maker Shop).

**Updating to 0.2.19 (from 0.2.18).** Update Maker Shop in place on Adminium
0.3.99 or later; every row stays. The shop can now ask a customer for a review
a week after their piece is posted, by e-mail, with one reminder. **Asking
starts off, after an update and on a new install alike:** the owner turns it
on in the studio's Reviews screen ("Ask customers for a review"). Forms &
surveys keeps the reviews (a suggested add-on, ticked). In the dashboard, allow
what the update asks: the owner role's access to Forms & surveys' reviews and
review totals, and the wider public columns (the settings `reviews_on`,
`reviews_public` and `review_link`, and the checkout's `no_review_request`).
Nothing is published unless the owner publishes it on the Reviews screen while
"Show reviews on the shop" is on.

**Coming from 0.1.x?** The 0.1 Maker Shop was an example with its own database,
and the Live personalizer add-on in place of the Customiser. 0.2 is a different
app on new tables:

1. **Detach and remove Live personalizer** from the app on its Add-ons page. It is
   retired; the Customiser does what it did, and more.
2. **Then install Maker Shop 0.2** on the same database. Its tables are all named
   `maker_…`, so the old `products`, `orders`, `customers` and the rest stay
   exactly as they are, row for row, and nothing is carried over from them.
   Drop them yourself once you no longer need them.

## The studio's own van

With **Deliveries** installed and connected, the owner sets the van up in the
studio's Settings: its name, its price, and the postcodes it goes to (`BS1, BS3`,
or `37`; none is everywhere at home). It is then one of the postage services at
the checkout for a shopper whose postcode is one of them, with the day it is
likely to come. The days it drives are the app's setting "Our own van's days".

- **An order goes to Deliveries when its last piece is ready**, with its address
  and what to hand over. Pieces ready earlier wait for the rest. The words on a
  piece and the shopper's note are left out: they may be a child's name.
- **Moved back to the bench, or cancelled, it is taken back.** Until the driver
  has heard of it, it may still be handed over; the studio says so, and shows it
  if it happened.
- **A corrected address reaches the driver**, by the owner, until the driver has
  set off for the door; and again after a failed try.
- **The order turns to Posted by itself** when the driver sets off for the door,
  or when it was handed over or could not be; its pieces follow within minutes.
  The studio's own "on its way" e-mail stays unsent for these orders, because
  Deliveries writes to the customer.
- **A delivery that failed decides nothing.** Today and the order say what
  happened and whether the van comes again; the studio sends it again or gives
  the money back.
- **Deliveries switched off or removed**, the van is not offered, and an order
  under way is posted from the post run like any other. Its address can still be
  corrected as long as Deliveries has no stop of it; otherwise once Deliveries is
  back.
- **Handed over only in part**, the order says how much ("3 of 6"), and Today
  names it until money went back or a month has passed.
- **Someone whose details are removed** (Adminium's Privacy page) is removed
  from Deliveries too, while it is switched off as well: their name and address,
  who took the parcel, and the photos. That it was delivered stays. A stop still
  to be driven stays on its round without a name or an address. The owner reads
  so on the order, where the address still is, and tells the driver. An order
  that is ready only after the removal is a new stop with the order's address:
  once the van is done with it, the owner is reminded, on the order and on
  Today, to remove it there.

A studio without Deliveries sees none of this.

## This app's words

Every word the app shows is in `translations/`, the folder Adminium reads from
0.3.99 (format `adminium-translations/1`), in eight languages: English (US),
German, French, Danish, Czech, Arabic (Egypt) and Chinese (Simplified and
Traditional). On a server, the people who run it can change any of these
words, add a language of their own, and switch one off; the app reads what
they wrote over its own words, offers the server's languages on both sides,
and shows English for a word nobody wrote in a language. Adminium is updated
first: an older one never names a change, and the app's own words stand.

- **The parts.** `translations/customer/<tag>.json` holds the shop's words,
  `staff/` the studio's, `shared/` the words both show (and any word no screen
  names in its source), and `manifest/` the dashboard's labels for this app,
  keyed by their English. A key is in one part only.
- **Changing a word.** Edit it in every language's file and run `npm test`.
  The build writes `manifest.json`'s labels from `translations/manifest`
  (`npm run manifest`), and a test fails when the two differ.
- **A new key.** Add it to every language's file of a part, then run
  `npm run words`: it moves the key to the part its screens name (a key the
  shop and the studio both name goes to `shared`), and `npm run words
  -- --check` says whether a file would change.
- **Plurals.** A word that counts is written `{count} piece|{count} pieces`:
  one form for each of the language's plural categories as `Intl` names them,
  in the order zero, one, two, few, many, other. English, German and Danish
  take two forms, French three, Czech four, Arabic six and Chinese one.
- **No locked words.** The one sentence Adminium's consent log keeps, the
  newsletter tick's at checkout, is the tick's own wording, versioned with it
  in `src/manifest/people.ts`, and not a word of the folder; so `index.json`
  locks nothing, and a test fails if that sentence ever turns up in it.
- **The legal lines.** The order button, the checkout's fixed lines, the
  made-to-design line, the guarantee box and the model withdrawal form are the
  legal kit's, locked in its eight languages and never in `translations/`. In
  a language the server added they read the words written there for the kit,
  else the English.
- **The add-ons' words.** DHL Shipping and the shipping kit, vendored under
  `src/add-ons/vendor/`, keep their own words there, as their releases ship
  them; a connected add-on brings its own.
- **Who has read them.** No word is added, changed or removed in any language
  unless somebody reads it: `translations/status/<tag>.json` pins each of that
  language's words, and `src/i18n/reviewedCopy.test.ts` fails, naming the
  language and the key, until a person has read the new word and run it with
  `UPDATE_COPY_LEDGER=1`. The status files are not shipped.
- **Checking it.** `adminium words check .` reads the folder as a server does;
  `src/i18n/translations-folder.test.ts` runs a copy of the server's reader
  over it.

`npm run words` (`adminium-app words`, from `@adminiumjs/app-kit`) files
each word in the part of the side that shows it; `scripts/words/config.mjs`
says which source files are the shop's and which the studio's.

## Local development

```bash
npm install
npm run dev        # the demo: the shop and the studio on Birch Row's sample, in the browser
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server on the in-browser demo. |
| `npm run dev:staff` | The dev server on the studio's hosted side (it reads its session from the Adminium that serves it). |
| `npm run build` | Write `manifest.json`, type-check and build to `dist/` (the demo). |
| `npm run build:demo` | Build the website's demo, at base `/demo/maker-shop/app/`, with its `demo.json`. |
| `npm run build:surface` | Write `manifest.json` and build the two sides Adminium serves (`dist-surface/maker/`). |
| `npm run manifest` | Write `manifest.json` from `src/manifest/`. A test fails when the two disagree. |
| `npm run manifest:check` | Validate `manifest.json` with the published validator (`@adminiumjs/manifest`, pinned to the floor). |
| `npm run words` | File each key of `translations/` in the part its screens name; `-- --check` only compares. |
| `npm run sample` | Write the sample bundle (`seeds/`) from `src/sample/`. |
| `npm run sync:customiser` | Vendor the Customiser's editor from its release (`vendor/customiser/`). |
| `npm test` | Run the suite. |
| `npm run contract` | Run the contract against a built Adminium (`ADMINIUM_REPO`) and add-ons (`ADD_ONS_REPO`) checkout, on SQLite and, with `TEST_POSTGRES_URL` / `TEST_MYSQL_URL`, Postgres and MySQL. |

## Project structure

```
manifest.json  what Adminium installs (written from src/manifest/)
translations/  every word the app shows, by part and language (see "This app's words")
seeds/         the sample bundle, the app's rows and the Customiser's (written from src/sample/)
src/
  manifest/    the tables and their rules, the pages, the roles, the shop's doors,
               the e-mails in eight languages, the people, the add-ons
  shop/        the shopper's side: its screens and its door (the public API)
  studio/      the studio's side: its screens and its door (the staff session)
  add-ons/     the host the studio mounts DHL's dispatch flow with: the client half
               Adminium serves for the app (`connected.ts`), or in the demo a
               vendored copy that answers from its demo carrier
  demo/        the in-browser demo for the website's card (never in a hosted build)
  sample/      Birch Row's Thursday, which both the bundle and the demo are made from
  contract/    the contract with a built Adminium (`npm run contract`)
  i18n/        the 8-locale runtime: the shipped words, the words changed in Adminium
  styles/      design tokens and base styles
  testing/     the suites' own helpers (the manifest validator is `@adminiumjs/manifest`)
vendor/        the Customiser's editor, as its release ships it
```

## License

[MIT](LICENSE) © 2026 Maker Shop. An example app for Adminium.

## Building on this app with a coding agent

The Adminium skills teach Claude Code, Codex and other agents to build and change an app:
`npx skills add Adminiumjs/skills` — https://github.com/Adminiumjs/skills
