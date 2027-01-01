# Changelog

## 0.2.23 (January 2027)

Needs Adminium **0.4.34** or later (0.2.22 needed 0.4.17): update Adminium
first. The update takes an install on 0.2.22 in place and keeps every row. It
asks you to allow what the shop's public page newly reads: the VAT rate in the
settings, and an order's VAT and currency. Tick it: without it the update does
not run. **If you wrote your own version of an order e-mail,** Adminium keeps
yours: take the line "Made to your design: no right of withdrawal" out of it, or
it goes on telling every buyer so, and add the line with the VAT.

- **Points to check.** Adminium lists, in Studio beside your legal texts, 24
  matters where the law or the tax office may ask something of a studio like
  yours: what the app does, why it can matter, and what we chose. Each says
  whether to ask a lawyer or a tax adviser, and for which countries it is. In
  eight languages.
- **The EU's own notice on the legal guarantee.** While the EU parts are on, it
  opens whole and in colour with one press: from every page, from a piece's page
  and above the order button. The order's e-mail has the link to it.
- **VAT in your prices.** Set the rate in the settings ("VAT in your prices
  (%)"). The shop then says at each piece that the price includes it, and names
  the VAT in the basket, on the order, in the order's e-mails and on the receipt
  from Invoices & Receipts. Without a rate nothing is said of VAT, as before. An
  order keeps the rate it was placed with. A piece's page also says that postage
  comes on top, with a link to what it costs.
- **An order keeps its currency.** Until now every order, old ones too, changed
  its sign when you changed the currency in Adminium. Now an order's amounts stay
  in the currency it was paid or placed in, on the pages, in the e-mails and on
  the studio's screens. An order still waiting to be paid online is the
  exception: it asks for the same figures in the new currency, so let open orders
  be paid before you change it.
- **Who may send a piece back.** The shop called every piece made to order, and
  told whoever changed their mind that it could not be sold again. Only a piece
  with the buyer's own words, or a design put together in the Customiser (also a
  ready-made one with only a colour chosen), is said to have no right of
  withdrawal. The page,
  the checkout and the e-mail now say so of those pieces only, and "I've changed
  my mind" names the 14 days while the EU parts are on.
- **The tick for news** waits for a click in an e-mail where the studio is in the
  EU or the EEA, as in the other apps. Whoever said yes before stays.
- **A cancelled or refunded order sends no e-mail.** It never did; the studio now
  says so where you do it, so that you write to the customer.
- **A customer's request, problem report and note** are emptied too when you
  remove their details on Adminium's Privacy page.
- On a wide page beside other content the shop follows the room it has, not the
  width of the window.

## 0.2.22 (December 2026)

Needs Adminium **0.4.17** or later (0.2.21 needed 0.4.0-rc.8): update Adminium
first. The update takes an install on 0.2.21 in place and keeps every row. It
asks you to allow what the shop's public page newly shows: whether an order goes
with the studio's own van, its day, and how far it is. It also says that
visitors could "delete more of what is kept about them": that is the removal
below. Leave the tick for the shop's public access on, too: without it the
checkout waits for your yes.

- **The studio's own van**, with the add-on Deliveries (1.0.59 or later),
  offered at install and not ticked. A postage service marked "Our own van",
  with the postcodes it goes to and its price, is offered at the checkout to a
  shopper who lives there, with the day it is likely to come. An order goes to
  Deliveries when its last piece is ready, comes back when it is moved back to
  the bench or cancelled, and follows a corrected address. The studio reads on
  the order, in the post run and on Today how far it is, and the customer on the
  order's own page: the day and the time, on its way, at the door, with a
  neighbour, only a part of it, or not delivered. An order the van takes is
  posted by itself, and only one "on its way" e-mail is sent.
- **The van is set up in the studio's Settings**: its name, its price, its
  postcodes. The days it drives are the app's setting "Our own van's days".
- **The address of a van order can be corrected** by the owner until the driver
  has set off for it.
- **Removing a customer reaches Deliveries too** (Adminium's Privacy page): the
  name, the address, who took the parcel and the photos go, while Deliveries is
  switched off as well. That it was delivered stays. The owner reads on an order
  still to be driven that its stop names nobody any more, and is reminded to
  remove the details in Deliveries by hand where an order was ready only after
  the removal. A storefront of your own that lets a customer delete their
  details does the same, and then also empties the picture of their proof and
  what they wrote on it.
- **Deliveries switched off**: orders are made, posted and paid as ever, and the
  studio says which part waits for an add-on that is off.
- A studio without Deliveries works as before.

## 0.2.21 (December 2026)

Needs Adminium **0.4.0-rc.8** or later, as 0.2.20 did. The update takes an
install on 0.2.20 in place, changes no table and keeps every row.

- Licensed under MIT from this version (earlier versions stay AGPL-3.0); built
  on Adminium's MIT packages 0.4.4.

## 0.2.20 (December 2026)

Needs Adminium **0.4.0-rc.8** or later (it was 0.3.99): update Adminium first.
The update takes an install on 0.2.19 in place and keeps every row; it changes
no review, publishing nothing and hiding nothing, and writes no row of its own.

- **How new reviews go out.** A new setting on the Reviews screen: check each
  first, publish at once and hold the ones Adminium's filter flags, or publish
  at once with no filter. A change applies to reviews sent after it. **After the
  update the studio checks each first, as before**, and the Reviews screen
  offers the change once in a note. A new install starts asking customers and
  publishes each review at once, holding flagged ones.
- **Why a review waits.** The Reviews screen says what the filter found (a phone
  number, a web address, abuse, shouting and the like): as the reason it is
  held, or as advice while the studio checks each first. A review sent while
  the shop showed no reviews says so, and is never published.
- **Delete for good.** The Super Admin and the Admin can delete a review, with
  a reason from a fixed list; the screen says it can't be undone, and the line
  it was about never takes another.
- **What the customer is told.** "How was it?" says whether the review goes up
  now or is read first, and the thank-you says which happened, as Adminium
  answered. A piece's reviews say truly how they go up.
- **Proved orders.** Adminium marks an order proved when the customer signed in
  with their code, or when the studio made it for a customer it named.
- **The dashboard's order form** shows the sentence to read out beside "Told
  about the review e-mail" in the eight languages, and shows the tick only on
  an order made by staff.
- **The hosted shop and studio read their Adminium from the page.** Neither
  build carries a server address or a key of its own any more: each reads them
  from the config Adminium serves beside it, as every other app does.
- **Allow the update in the dashboard.** It asks for one thing: the wider
  public column, the setting `reviews_publish` the shop reads.
- **Forms & surveys on another app first?** Press Connect on this app's page
  (Studio › Apps › Maker Shop).

## 0.2.19 (December 2026)

Needs Adminium **0.3.99** or later, as 0.2.18 did. The update takes an install
on 0.2.18 in place and keeps every row: orders, customers, the owner's pages
and the shop's look stay as they were. It adds columns to orders, order lines,
messages and the settings; no order from before the update is ever asked for a
review, and the update queues no e-mail.

- **Ask for a review a week after a piece is posted.** At 10:00 seven days
  after an order is posted, its customer gets one e-mail asking how the
  dearest piece of the order went, with five stars to tap, and one reminder
  four days later only if no review came. Each e-mail has a one-click link to
  stop review requests (or, where Adminium can make none, the studio's address
  to write to instead) and the studio's postal address, in the eight languages.
- **Asking starts off.** After the update, and on a new install too, nobody is
  asked until the owner turns on "Ask customers for a review" on the studio's
  new Reviews screen (or in the dashboard's settings). Then an order placed
  through the shop is asked, unless the shopper ticked "Don't ask me to review
  this order" at checkout, where the notice beside it says what comes. An
  order made on the dashboard is asked only when staff ticked "Told about the
  review e-mail" after reading out the sentence beside it.
- **Forms & surveys keeps the reviews.** It is suggested and ticked, from
  1.0.34. Without it no review e-mail goes out and the Reviews screen does not
  show.
- **Nothing is published by itself.** Every review waits on the Reviews screen
  until the owner publishes it; the owner can also hide one with a reason, or
  reply under it. "Show reviews on the shop" (on unless turned off) decides
  whether the shop shows any, and a review sent while it is off is never
  published. Legal pages says what the privacy text should add while the
  studio asks for reviews.
- **On the shop.** A piece's page shows its published reviews, and `/reviews`
  lists every one, newest first, with filters by stars and by piece from ten
  reviews on. The e-mail's link opens "How was it?", which takes one review of
  that piece; a second is refused.
- **Allow the update in the dashboard.** It asks for two things, and both must
  be allowed: the owner role's access to Forms & surveys' reviews and review
  totals (read, and publish, hide or reply), and wider public columns: the
  settings `reviews_on`, `reviews_public` and `review_link` the shop reads, and
  the checkout's `no_review_request` box.

## 0.2.18 (December 2026)

Needs Adminium **0.3.99** or later (it was 0.3.98): update Adminium first. The
update takes an install on 0.2.17 in place and changes no table; orders, the
owner's pages, the shop's look and the words the shop shows stay as they were.

- **Change the shop's and the studio's words on the server.** In Adminium's
  Studio › Translations, a word the shop or the studio shows can be changed for
  this install or for every install, in any of the eight languages. The change
  stays across updates of Maker Shop.
- **Languages the server adds.** A language added on the server is offered on
  the shop and the studio too, with the server's name and reading direction for
  it. A word nobody has written there yet reads in English, never as a blank or
  a code.
- **The law's lines stay the law's.** The order button, the checkout's lines on
  delivery, payment and the total, the made-to-design line, the legal-guarantee
  box and the model withdrawal form keep their fixed wording in the eight
  languages, whatever is changed on the server. In a language the server added
  they read the words written there for them, or else English.
- **The newsletter tick is not a word to change.** The sentence beside it at
  checkout is the one Adminium's consent log keeps with each yes, so it reads
  as the shop ships it.
- **Counted words in French and Czech** follow the plural forms the language
  itself has (French three, Czech four). Every count reads as it did.

## 0.2.17 (December 2026)

Needs Adminium **0.3.98** (it was 0.3.96): update Adminium first. The update
changes no table; orders, the owner's pages and the shop's look stay as they
were.

- **Visits for the owner's Visitors tab.** The shop tells Adminium which screen
  a shopper is on, by the screen names in the manifest's customer routes (the
  search, the confirmation, a piece's Customise screen and the owner's pages
  are named now too). Nothing is sent for an address that names nothing.
- **A look at a piece is counted under Products.** Opening a piece's page reads
  that piece's own row, which Adminium counts as a view; the catalogue's lists
  are never counted.
- **The visit banner and "Visit counting".** Where the server counts visits,
  the shop draws the skin kit's visit banner, in the shop's language with the
  server's words, and a "Visit counting" link in the legal band, where a
  shopper can change their answer or delete their history. The shop keeps no
  consent of its own; Adminium decides what is asked and counted.
- `/p` alone opens the shop's pieces, as `/piece` alone does.

## 0.2.16 (December 2026)

Needs Adminium **0.3.96** (it was 0.3.93): update Adminium first. The update
changes no table; orders, the owner's pages and the shop's look stay as they
were.

- **Landing pages in the site page format.** The shop asks Adminium for the
  pages the owner makes with Landing pages in the new site page format, and
  draws them with the renderer Adminium draws its own pages with. A server that
  still sends the older page format is drawn as before, so the pages keep
  showing whichever one Adminium serves.
- **Skin contract 1.3** only says the shop takes its pages in the site format
  (kit 1.3). A skin written for 1.1 or 1.2 works unchanged, and a skin's own
  pages may now be written in the site format too.
- A page may show any of the site format's icons, the arrows, menu, search,
  bag, cutlery, coffee, scissors, camera, music, gift, home and info among
  them.

## 0.2.15 (December 2026)

Needs Adminium **0.3.93** (it was 0.3.91): update Adminium first. The update
changes no table; orders, their legal texts and the shop's look stay as they
were.

- **Skins on the published contract may be under any licence.** The Maker
  Shop is AGPL-3.0, with a permission under section 7 of that licence: a skin
  that uses only the published skin contract is its own work and may carry
  any licence. The built-in skin files (tokens and faces) are MIT.
- **The Look screen says when a skin package is worn or chosen.** When the
  server's admin has chosen a skin package in Adminium, the screen says so
  and links to Studio > Skins instead of offering a choice that would change
  nothing.
- **Skin contract 1.2** only adds: the order button's corner is pinned at the
  shop's own, and a skin may tint a colour per theme (the soft and hover
  accent). A skin written for 1.1 works unchanged.
- **Built-in looks, listed for copies.** The skin contract names the four
  built-in looks (Workshop, Soft, Editorial and Poster) so a copy of the shop
  can show and wear them. A preview tab's unsaved look wins over the served one.
- Studio's tab is named "Skins", as the dashboard names it, in every language.

## 0.2.14 (December 2026)

Needs Adminium **0.3.91** (it was 0.3.87): update Adminium first. The update
changes no table and asks nothing new: orders, their legal texts versions and
the shop's look stay as they were. Product research, not legal advice.

- **"How your contract is made"** above the order's main points and total in
  the checkout, folded to its title and opened with one press, and open on the
  terms page after your terms. The words are Adminium's legal kit's, in every
  language the shop speaks: the steps to the contract and the button's own
  words, that the studio keeps every order, that the confirmation e-mail
  carries its terms, how to correct an entry before the press, the languages,
  and that the studio follows no code of conduct.
- The withdrawal form's title in French and Traditional Chinese in the order
  e-mails follows Adminium's legal kit ("Modèle de formulaire de rétractation",
  "撤銷表格範本").

## 0.2.13 (December 2026)

Needs Adminium 0.3.87, which keeps each shop's legal texts (0.3.86) and keeps
an order's undo and its "changed meanwhile" check working with them (0.3.87). Product research,
not legal advice: the legal texts are the studio's own, and the app writes none
of them.

- **Adminium keeps your legal texts now.** You write and publish the legal
  notice, privacy notice, terms and withdrawal information in Adminium's
  **Studio › Legal texts** (`/studio/legal`), not on the studio's Legal pages
  any more: those pages keep the "Sells to consumers in the EU" switch and link
  you there. The update copies the versions you published before into
  Adminium once, with the same numbers, dates and names, so every order keeps
  the version it was placed under. Those earlier versions stay readable on the
  studio's Legal pages. (A version the install wrote with no date of its own,
  the first one, takes the moment of the update; an empty one is not copied.
  Updating straight from 0.2.11 or earlier copies the first version the update
  writes from your settings.)
- **New orders record Adminium's version.** The checkout names the version of
  the texts it showed; Adminium keeps it and the moment the shopper accepted
  it. If you publish while a shopper is at the checkout, they are told the
  terms changed, read them again and press again. An order's e-mails print the
  texts it was placed under, never ones published later, also for orders
  placed before the update.
- **The business on your legal notice, model form and receipts** is the one in
  Studio › Legal texts, or while you have written none there, your studio's
  name, address, e-mail and phone from Maker Shop › Settings.
- **The withdrawal form's words, the order button's and the checkout's fixed
  lines come from Adminium's shared legal kit**, in all eight languages. The
  made-to-design line now says plainly that such a piece carries no right of
  withdrawal, and the German order button reads "Zahlungspflichtig bestellen".
  The order e-mails' legal parts use the kit's words; an e-mail template you
  edited still carries the terms, the withdrawal information and the form.
- **"Cancel a contract" is capped the shared way:** two a day per address, three
  an hour per visitor, thirty an hour for the shop; at most 50 receipts go out a
  day, and one past that waits as "Held" in the e-mails until you release it. A
  cancellation's name and address are now found, downloaded and kept with a
  person's data on a privacy request.
- **Skins:** the order button is drawn the same in every look, and a worn skin
  can no longer change its face, its case or its outline. On the screens with
  rules (the basket, the legal pages, an order), a skin's heading face gives way
  to the shop's own. Every built-in look and Fernlight otherwise draw as before.

**After updating:** open Studio › Legal texts, check each text reads as you
want, and check the business identity (name, address, e-mail) customers see.
If you run several copies of Maker Shop on one server, update them back to
back: a copy not yet updated keeps its own texts and keeps taking orders.

## 0.2.12 (1 December 2026)

Needs the Adminium release that turns a retired column into links (0.3.83).
The update adds two tables (categories, and the legal texts' versions), two
pages, twelve columns to the studio's settings, three to its products and
two to an order, all empty or filled from what was there: nothing a shopper
sees changes until the owner switches the home page on, and every product
stays filed as it was. It asks to open the legal versions to the shop's key:
allow it, or the shop keeps drawing the settings' texts and its orders name
no version. Product research, not legal advice: the legal texts are the
studio's own, and the app writes none of them.

- **The shop can open on a home page.** Switch on "Home sections" in Maker
  Shop › Settings, and the shop's address opens on a heading and a line of
  your own with a picture, four featured pieces, three reasons to order from
  you and your studio's story with its picture. Tick "Featured on the home
  page" on up to four products to choose them; with none ticked the home shows
  the newest four. The quickest piece's studio days and the date it would be
  posted by if ordered today are worked out by the shop, never typed. A section
  you leave empty is not shown.
- **The catalogue has its own address, `/pieces`.** While the home page is on,
  "Shop" in the menu and "All pieces" on a piece go there; while it is off, the
  shop's address is the catalogue, as before, and `/pieces` shows the same.
- **An announcement above the header.** One line of your own words, on every
  page but the checkout, with an optional link: one of the shop's pages by name
  (`postage`, `pieces`, `about`, `care`, `ask`, `order`, `again`, `wrong`,
  `shop`) or an `https:` address. A link the shop cannot check is left out; the
  line itself still shows. Empty, there is no bar.
- **The home page shows the studio's categories**, second after the heading:
  those with a piece in the shop, in the studio's order, each with its picture
  and opening the catalogue standing on it (`/pieces?category=<slug>`, an
  address a shopper can share). With no category in use the section is left out.
- **Skin contract 1.1.** A skin may now draw the announcement, the home page's
  sections (categories among them, each linking as `category:<slug>`) and a
  text page (`page.text`, with the shop's own Print button), and link to
  `pieces`; it shows the owner's pages at `/p/` (kit 1.1), and the header and
  footer are given them. A 1.0 skin still fits and the shop draws the new parts
  in its own look. The legal pages draw through the text page in the shop's own look,
  never a skin's, and the EU's model form stays the shop's. Fernlight stays a
  1.0 skin.
- **The owner's Landing pages inside the shop.** With a Landing pages add-on
  attached to the shop (Adminium 0.3.83 serves it to the shop's own address),
  each live page shows at `/p/<address>` inside the shop's header and footer,
  in the look the shop wears, its title in the browser tab; the menu and the
  footer name every live page. A page that is a draft, switched off or never
  made shows the shop's "That page isn't here". A form on a Landing page is
  left out inside the shop: a page whose point is its form stays at its own
  address. A skin written for kit 1.1 may bring pages of its own; where the
  owner made a Landing page at the same address, the owner's wins.
- The home page's heading is drawn at 56 px on a wide screen, as designed.
- The website's demo opens on Birch Row's home page; the sample carries its
  words and four featured pieces, with the home page left off.
- **As many categories as the studio wants.** Maker Shop › Categories lists
  the shop's own categories: a name, the name it has in the shop's address
  (`?category=bags`), a position and an optional picture. The owner adds,
  renames, reorders and deletes them; a maker reads them, as they read the
  products. A product is filed under one of them on its own page, or under
  none.
- **The shop's filter lists the studio's categories**, in their order, and
  only those with a piece in the shop: a new category is offered as soon as a
  product is filed under it. A piece filed under none is shown under
  "Everything". A category is shown by the name the studio gave it, the same
  in every language the shop speaks.
- **The update files every product as it was.** The six crafts of the closed
  list (Coasters, Signs, Keyrings, Desk pieces, Pots, Mugs) become the shop's
  first six categories, named in the language of the person who runs the
  update and in the order the shop showed them, and each product is filed
  under the one it had. The old column stays in the database, no longer
  required. A new install starts with the same six, which the owner may
  rename or delete; Birch Row's sample files its pieces under them.
- **The legal texts are published as locked versions.** The four texts in
  Settings (legal notice, terms of sale, privacy, withdrawal information)
  are now drafts. Publishing makes the next version, numbered 1, 2, 3: Adminium
  fills it from the drafts as they stand, stamps when and by whom, and never
  lets it be changed or deleted after. The update publishes the texts a
  studio already had as version 1, so the shop shows what it showed.
- **An order keeps the version it was shown.** The checkout names the
  version on the order, Adminium refuses one that is not there and stamps when
  the terms were accepted. The order's confirmation carries that version's
  terms and withdrawal information, whatever is published after.
- **Legal pages in the studio** (for whoever may write the settings): each
  text written in a small Markdown (headings, paragraphs, lists, links) with a
  preview, saved as a draft and published, its versions listed with the one
  customers see; the switch "Sells to consumers in the EU" with "Back to the
  default"; and a reminder that a shop with more than ten staff must say
  whether it takes part in consumer arbitration (VSBG § 36). Today says when
  a draft is not published yet, and opens the Legal pages.
- **The shop's legal pages** draw the published text in parts at its
  headings, numbered, with "On this page" from five parts on, when it last
  changed, and Print on every one of them (the shop's header and footer stay
  off the paper).
- **Safety and maker** (GPSR): one optional text per product, shown on its
  page under the care text.
- **Soft, a built-in look for gift and keepsake shops.** Choose "Soft" as the
  Look in Maker Shop › Settings: a cream page with a rose accent and a sage
  second one, rounded cards and round-ended buttons and fields, the studio's
  name centred in Pacifico and every other word in Nunito (Baloo Bhaijaan 2 on
  Arabic pages); prices, dates and sizes stay in JetBrains Mono. Soft draws
  its own header (on a phone the search, the menu and the light or dark switch
  sit behind a menu button, which keeps the keyboard inside until it is
  closed), a footer in three columns, the piece card, the announcement on the
  sage, the home page (the heading on a scrim over its photograph, the
  categories as circles, the reasons to order on the sage, the story beside a
  round picture) and the legal texts on one rounded sheet; every other screen
  wears its colours and faces. Its faces ship with the shop under the SIL Open
  Font License, their texts beside them in `fonts/soft/`, and load only while
  the shop wears Soft.
- **Editorial, a built-in look**: a magazine about the work, for the studio
  that sells on pictures and story. Paper grounds, an oxblood accent with a
  navy second one, square corners and rules instead of boxes; Fraunces for
  headings, Libre Franklin for text and Markazi Text for Arabic, served from
  the shop's own files (OFL 1.1, licences beside them), with every price, count
  and date still in the shop's mono face. The header is a masthead, the
  footer a colophon with the studio's name across it, a piece's card runs edge
  to edge, and the home page reads as a spread: the picture to the window's
  edges over the headline, a numbered list of what the studio makes, one large
  piece beside three small, the reasons to order between rules, and the story
  in two columns with a pull quote. The legal texts read as a long read with
  their parts listed. Every pair of colours reads at AA in both themes, and an
  owner's own accent from Settings still takes the place of the look's. The
  demo shows it at `?look=editorial`.

- **A built-in look: Poster.** Loud and modern, screen-printed, for signs,
  stickers and young brands: electric blue on a warm white page with a tomato
  second accent, 2 px ink outlines, hard offset shadows that press in, sticker
  badges and colour-block category tiles; Bricolage Grotesque for headings and
  DM Sans for text, with Changa for Arabic, all served by the shop itself
  (SIL Open Font Licence, each licence beside its files). It draws its own
  header, footer, piece card, home sections (the hero carries the quickest
  piece's studio days on a sticker) and legal text pages, with the shop's
  search, basket, menu, theme switch and Print where they always are; every
  other screen takes its colours. Every text, border and focus pair reads at
  AA in both themes, and the shadows mirror right to left.
- **A Look screen in the studio** (for whoever may write the settings), to
  set what customers see without touching any code: the skin (Workshop, Soft,
  Editorial or Poster, each thumbnail drawn in your colours); an accent, a
  second accent, the page background and the surface, each a light value and
  an optional dark one; a heading face and a text face from the chosen skin's
  own list; square, slightly rounded or round corners; the home page's
  sections in your order, each shown or not, with its words; the
  announcement (now with an on/off switch that keeps the line); contact lines
  and social links in the footer; and which live Landing pages the nav and
  the footer list, in your order. Nothing changes for customers until "Make
  it live". The dashboard's Settings page still edits the same values.
- **Colours stay readable whatever is typed.** Each colour is held to AA
  against every text colour of the skin it sits under, in both themes: one
  that would make text hard to read is shown as the nearest colour that
  reads, and the Look screen says "Shown as #… so text stays readable". The
  words on the accents are worked out too. A value that is not a six-digit
  hex colour can't be saved, and a script face is never offered for text.
- **Preview before it is live.** Preview opens the shop in a new tab with your
  unsaved choices, marked "Preview: not live", with its own "Make it live".
  The values go from the studio to that tab inside your browser only: nothing
  is saved or sent, and a customer opening the same address sees the live
  shop.
- **Skin contract 1.2.** The footer slot is also given the studio's contact
  lines (`contact`) and its links (`links`, each checked: a page of the
  shop's, an `https:` or a `mailto:` address). A 1.0 or 1.1 skin still fits.
- The update adds eleven columns to the studio's settings and three small
  lists (the home page's order, the footer's links, the pages in the nav),
  all empty, and opens them to the shop's key: nothing a shopper sees changes
  until the owner sets them.
- **Several customer surfaces** (Adminium 0.3.83): the shop knows which of
  the install's surfaces it is drawn on (its own, or one the owner added in
  Studio, such as a trade shop on a domain of its own) and keeps it where
  later per-surface content and looks can read it. A surface may keep the
  shop from a visitor, and the shop then draws why, in the visitor's
  language, in place of the screen they asked for:
  - **switched off, or its key taken back**: "This shop is closed";
  - **open to customers who sign in, or only to those the studio invited**:
    the shop's own sign-in, an e-mail address and then the 6-digit code (or
    the link) Adminium e-mails to it; once in, the shop opens;
  - **signed in with an address the studio has not invited**: "This shop is
    for invited customers", with a link to write to the studio when it gives
    an address, and a way to sign in with another.
  Whatever the surface, the legal notice, terms, privacy, withdrawal
  information, shipping and payment and "Cancel a contract" still open without
  signing in, and the legal band under every page is unchanged; the search,
  the basket and the nav draw nothing while the shop is kept from the visitor.
  Shipping and payment then shows the post's services, their rates and the
  days the studio is closed, but not how long each piece takes, since the
  pieces stay closed. A sign-in link
  (or its code) used on another surface's domain spends nothing there and
  sends the shopper to the surface it belongs to, where the same link opens.
- The manifest keeps the studio's settings, the legal texts as published,
  the post's services, their rates, the studio's closures and "Cancel a
  contract" open on every surface (`everySurface`), and so needs Adminium
  0.3.83. The settings carry the legal texts as drafted and the studio's name
  and look, which a closed shop is drawn with.
- The shop's name, logo and look show on a closed or invited-only surface
  too, as they do on the shop's own.
- **Skin contract 1.1** names the gate as a rules screen (`gate`): the shop
  draws it, never a skin.

## 0.2.11 (1 December 2026)

Needs Adminium **0.3.82**, the engine release that serves an install's own
skin package to its shop and checks the package against the shop's skin
contract. The update adds no table and no column.

- **A studio can give its shop a look of its own.** The shop's header, footer
  and piece cards are now drawn through skin slots, the parts a skin package
  may draw, from plain values the shop hands them (the studio's name and logo,
  a piece's name, price, size and days to make). The search, the basket, the
  nav and the theme switch stay the shop's own controls, which a skin only
  places. A package is uploaded in Adminium (Studio › Add-ons) as data and CSS
  only, never code, and Adminium checks it before the shop wears it; anything
  it cannot draw, the shop draws in its own look. `?skin=off` on the address
  shows the shop without it. The checkout never takes a skin; the basket,
  your order, the request pages and the legal pages keep the shop's own
  faces in their content.
- **The legal band stays the shop's**, after the footer on every page, in
  every look.
- **The shop's skin contract 1.0** is published with the shop
  (`skin-contract.json`): the slots, their values, the controls and the
  routes a skin may use. Fernlight, a made-up studio's skin, ships in the
  repository as the example.
- **Two shops opened on the dashboard's address keep their baskets apart.**
  Served for one install at `/apps/maker/<name>/customer/`, the shop now keeps
  its basket, its signed-in session, its language and its theme under that
  install's name. The shop on its own address keeps what it kept.
- **The studio's own colour and typeface follow the look the shop wears.** The
  accent from Settings is darkened or lightened until it reads on the worn
  look's surfaces, and the typeface from Settings is the shop's text and
  headings again (it had stopped reaching them); prices, sizes and dates stay
  in the shop's own mono face.
- The shop's sizes and corners are on one scale, each moved by at most 2 px;
  the green, amber and red of status chips are 3% darker in the light theme,
  so they read at AA on their chips.
- The fonts' licence texts ship beside the fonts.

## 0.2.10 (30 November 2026)

Needs Adminium **0.3.80**, as 0.2.9 does. The update adds one table
(cancellations), six columns to the studio's settings and one to its e-mails,
all empty. A studio
whose country is in the EU (Settings › Studio's country, also set by the
ship-from address) gets the EU parts below as soon as it updates; it can turn
them off. While neither the country nor the switch says, Today asks. Orders are never paused. Product research, not legal
advice: the texts are the studio's own, and the app writes none of them.

- **"Cancel a contract" on every page** (EU). A band under the footer links
  the studio's legal notice, terms of sale, privacy, withdrawal information and
  shipping, and, while the EU parts are on, the withdrawal button "Cancel a
  contract" ("Vertrag widerrufen"). It needs no sign-in: the shopper gives
  their name, the order number, the whole order or some items, and an e-mail,
  checks it on a second step and sends it. Nothing is looked up, so every case
  gets the same answer and the same receipt e-mail, with a reference and the
  time Adminium received it.
- **Cancellations to check on Today** (the owner's). Each cancellation as the
  shopper typed it, oldest first, with "Receipt not delivered" when the e-mail
  did not go. Shown to whoever may check a cancellation. Link it to an order (the same number, the same e-mail or a
  similar name are suggested) and mark it checked. Maker Shop › Cancellations
  lists them all.
- **The order button says "Order and pay"** ("zahlungspflichtig bestellen"),
  whatever the way to pay. Above it: what is being ordered and how many, the
  postage and the total, the EU's legal-guarantee notice (EU), and links to
  the terms, privacy and withdrawal pages. The start of the checkout says where
  the studio delivers and how one can pay.
- **The order e-mails carry the contract.** The confirmation ends with the
  studio's terms, and while the EU parts are on with its withdrawal
  information, the EU's model withdrawal form and the line "Made to your
  design: a piece with your words or your own design on it can't be returned
  once we start making it". A piece that takes words or a design says the same
  on its page.
- **Legal texts in Maker Shop › Settings**: the studio's country, legal
  notice, terms of sale, privacy and withdrawal information, and the switch
  "Sells to consumers in the EU" (left empty it follows the studio's country). Today warns the owner while
  the legal notice is empty, and, while the EU parts are on, the terms and the
  withdrawal information.

## 0.2.9 (29 November 2026)

Needs Adminium **0.3.80**, the engine release that draws a settings page for a
table. An older Adminium would draw Maker Shop › Settings as the person's own
notification settings, so this version is not offered to it. It also carries
0.2.8, which was not released on its own.

- **Maker Shop › Settings is a settings page.** It showed the studio's
  settings as a list of one row, with search, New and Delete. It now opens
  straight on the studio's settings with a Save button, and nothing to add or
  delete. The fields and sections are the same as in 0.2.8, the shop's look
  included. A studio with no settings row yet makes it by saving the form.

## 0.2.8 (released inside 0.2.9)

Written for Adminium **0.3.74**, as 0.2.7 is; it ships in 0.2.9, which needs
0.3.80. The update adds five columns to the
studio's settings, all empty, so a shop looks as it did until its owner fills
them.

- **A shop can look like its studio without a build of its own.** Maker Shop ›
  Settings has a new section for the shop's look, and the customer pages take
  it from there:
  - **Logo**: a PNG, JPEG or WebP picture of up to 5 MB, shown in the header in
    place of the tree and used as the browser tab's icon. Adminium serves it to
    visitors as it serves a product's photo. An SVG is not taken: Adminium
    never serves one to visitors.
  - **Tagline**: the line under the studio's name, in place of "MADE TO ORDER ·
    TUE–SAT". It is shown as typed, in every language.
  - **Accent colour** as `#rrggbb`, and optionally **Accent colour, dark
    theme**. The shop keeps both readable (AA contrast) in both themes: a light
    accent too pale for white text on it is darkened, and the dark one is
    lightened until it reads on the dark pages. A dark accent left empty is
    worked out from the light one. A colour that already reads is used
    exactly as typed.
  - **Typeface**: Manrope as shipped, the device's own sans-serif, a serif or a
    rounded face. Each is a font the device already has, so nothing is loaded
    from anywhere.
- **The browser tab shows the studio's name** in place of "Maker Shop" once the
  shop has loaded, and its logo as the icon when it has one.
- **A studio whose name is empty** shows "Birch Row" in the header, as one
  with no settings row does. Before, it showed nothing.
- Birch Row, the sample studio, fills none of these, so the sample and the demo
  look as they did.

## 0.2.5 (11 November 2026)

Needs Adminium **0.3.54** and asks for the add-ons at **1.0.26**.

- **A shopper can order a ready-made design again.** With the Customiser 1.0.24
  and 1.0.25 the shop's editor refused every ready-made design ("This design
  can't be made as it is"); 1.0.26 takes them. Plain pieces were not affected.
- **What 0.2.4 said about numbering order lines, put right.** 0.2.4 said its
  update numbers the order lines already there. It did not: a line added to an
  order on the dashboard before 0.2.4 kept no place on its order, so its label
  code read the order's number alone ("BR-2291") and its proof "BR-2291 #1".
  Adminium **0.3.54** numbers them at every update: each order's lines with no
  number take the next numbers after the ones it has, in the order they were
  added ("BR-2291/3"), the numbers already there stay, and their proofs follow
  ("BR-2291/3 #1"). This update does it for a studio already on 0.2.4 too.
- **A line moved to another order keeps its number.** Its label code takes the
  new order's number with the line's old place ("BR-2287/4" on an order of
  one line), and a move into an order that already has a line in that place is
  refused. 0.2.4 said only that a proof follows its line when the line moves.
- **Each proof e-mail names its piece.** Two pieces of one order proofed
  together gave two identical "Proof 1 for BR-2291 is ready" e-mails. The
  proof, reminder and change e-mails now name the piece by its label code in
  the subject ("Proof 1 for BR-2291/1 is ready") and by its code and what it is
  in the e-mail, in all eight languages. The studio's Proofs page and an
  order's proofs name each piece the same way.
- **The sample's parcels go on days the studio is open.** Posted orders were
  dated back from the day the sample was added, so BR-2252 and BR-2260 could
  be posted on a Sunday. A posted order's dates now keep their weekdays, as
  the planned days do, and stay in the past whatever day the sample is added.
- **"Send a proof" looks unavailable while it is.** With no proof made yet its
  button was drawn in the accent colour, dimmed; it is now drawn plain.
- The demo's "A proof waiting for you" sends its proof with a picture, as the
  studio does.

## 0.2.4 (10 November 2026)

Needs Adminium **0.3.53** and asks for the add-ons at **1.0.25**. The update
numbers the order lines already there.

- **The Customiser's panel draws on the studio's screens again.** With the
  Customiser 1.0.24 a line's panel stayed on "Loading"; 1.0.25 draws it.
- **Two customised pieces in one order.** With the Customiser 1.0.24, an order
  that holds two pieces a shopper made their own is taken: each design's
  version is labelled by its design, where two were refused as the same.
- **A proof is made with its picture.** A proof added on the dashboard without
  a picture replaced the one the customer had at once, so their order page lost
  its answer buttons until the picture came. A proof made on the dashboard or
  in the studio now needs its picture, and the Proofs form marks it as needed;
  imported proofs and the sample's are kept as they come. A proof's "Sent" is now when it
  really went.
- **A piece made but not yet posted counts as late.** Studio Today said
  "0 pieces late" beside a card marked late in Ready to post; a piece counts as
  late until it is posted.
- **Machine time booked counts a run past midnight.** A batch or a firing that
  runs on past midnight now counts its hours on each day it runs, so Today and
  Machines no longer say "0h 0m" while it runs.
- **Order lines are named by their label code.** Pickers and links name a line
  "BR-2291/1", with what it is under it in the Proofs and stock forms, so two
  orders' coasters read apart. Adminium numbers each line's place on its order,
  a line added on the dashboard too. A proof is named by its line and number,
  "BR-2291/1 #3", not by how it was drawn, and follows its line if the line
  moves to another order.
- **The sample posts every order by its post-by.** BR-2241, BR-2247 and BR-2258
  came in after the five o'clock cut-off, so they are posted on their post-by
  day, not a day after it.
- **The New Proof form offers only the chosen order's lines** in its line
  picker (Adminium 0.3.53).
- **The pages import only the add-on code that fills a slot.** From Adminium
  0.3.53 the add-ons list also names add-on pages and record panels, and their
  code is never taken for a slot's.

## 0.2.3 (10 November 2026)

Needs Adminium **0.3.52** and the add-ons **1.0.23**.

- **The maker's proofs use the shop's own one-colour line.** The **Maker**
  role now reads the Customiser's settings, so a one-colour logo on a proof is
  cut at the line the shopper saw, not at 50 %.
- **The owner sets the Customiser's settings.** The set-up page's new "Shop
  settings" keeps the one-colour line, the bleed, the safe line, the smallest
  line and the lowest picture quality, and **Owner** changes them there. They
  are one set for the whole Adminium: with Print Shop installed too, both
  shops share them, and a change by either owner applies to both.
- **Each shop keeps to its own Customiser rows.** With another shop app on the
  same Adminium, **Owner** no longer lists, changes or removes its bases and
  designs, and gives every new set-up row Birch Row's name. The Customiser's
  starter fonts stay the owner's to use and upload, never to remove, and no
  font of the shop's is made a starter. **Owner** and **Maker** read, proof and
  make files for Birch Row's own customers' designs only.
- **A proof is e-mailed only once it has its picture.** A proof added on the
  dashboard without one was e-mailed with nothing to look at; it is now
  e-mailed when its picture is added, and until then the customer's order page
  doesn't offer a design's proof for an answer.
- **A proof sent again reads as replaced on the studio's order page.** The
  order's Proofs card said an earlier proof was still "waiting on a reply"
  after the next one went; it now says which proof replaced it.
- The dashboard's Proofs form shows each order by its number, the customer's
  name under it. A proof added from an order's own page uses the same form,
  its picture field included (Adminium 0.3.52).
- **No sample date lands in the future.** Added early in the week, the sample
  said an order was placed "in 19h" and a proof sent on a day still to come.
  Orders, proofs, answers and stock now count back from the day the sample is
  added, and so do a posted order's post-by and the running batch's booking;
  the other post-by dates, bookings and the closure keep their weekdays.
- **The sample holds one proof out per piece.** BR-2262's and BR-2288's first
  proofs, a change asked on each, now read "Sent again" by their second, as
  Adminium moves them when a proof is made; the change asked stays on them.
- The Customiser's "Make the proof" waits until the design has loaded, and
  every card on "Choose a design" shows its own design (Customiser 1.0.23).

## 0.2.2 (8 November 2026)

Needs Adminium **0.3.51** and the add-ons **1.0.22**.

- **The sample shows the shop's own photos, models and cut files.** Birch Row's
  pieces carry a photo each, the 3D-printed ones their models and the laser-cut
  ones their cut files, and the sample adds a box kit, a layered sign, three
  prints and a batch. The website's demo shows them too.
- **The owner sets the shop up with no Customiser role beside Owner.** The
  Customiser's set-up page (`/add-ons/customiser/customiser`) reads and saves
  for **Owner** alone: the bases, pieces, areas, ready-made designs and their
  parts, fonts, palettes, colours and priced features. The Customiser's own
  settings are read there and stay with its **Customiser designer** role.
  Upgrading from 0.2.1, an owner who was given that role only to set up may
  have it taken away.
- **A proof sent again answers the one before it, wherever it is made.** A
  proof added on the dashboard's Proofs page now marks the line's proof still
  out "Sent again" in the same save, as one sent from the studio's screens
  does; an approved proof stays approved. The studio's screens no longer make
  that move themselves, and the maker's role no longer changes a proof's
  answer.
- **Erasing a customer takes every proof picture.** A proof made again leaves
  the picture it replaced in the bin; erasing the customer now takes that one
  too, and Adminium's privacy page counts the same files to find as erasing
  takes.
- The Customiser's 3D models are seen from above, a printed piece's preview in
  the plastic the shopper picked (Customiser 1.0.22).

Earlier releases are described in the git history and the tags.
