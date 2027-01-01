/**
 * `manifest.json`, assembled from the modules beside this file.
 *
 * The manifest is what Adminium installs: the tables and their rules, the
 * pages, the roles, the shop's doors, the e-mails, the add-ons. It is
 * written from typed modules rather than by hand because it is long and says
 * many things more than once; the modules say each thing once. The file
 * itself is still the product's input, checked in, and
 * `manifest-drift.test.ts` fails when it and the modules disagree
 * (`npm run manifest` writes it again).
 */
import { POINTS_TO_CHECK } from "../legal/points-to-check.ts";
import { ADD_ONS } from "./add-ons.ts";
import { AUTOMATIONS } from "./automations.ts";
import { DOCUMENTS } from "./documents.ts";
import { emailTemplates } from "./emails.ts";
import { KINDS, OUTBOX } from "./outbox.ts";
import { NAV_GROUPS, pages } from "./pages.ts";
import { PAYMENTS } from "./payments.ts";
import { PEOPLE } from "./people.ts";
import { PUBLIC_ACCESS, PUBLIC_KEYS } from "./public.ts";
import { ROLES } from "./roles.ts";
import { SETTINGS } from "./settings.ts";
import { SHIPPING } from "./shipping.ts";
import { SEEDS, TABLES } from "./tables.ts";

/** The skin contract the customer side speaks (`public/skin-contract.json`). */
export const SKIN_CONTRACT = "1.4";

export const VERSION = "0.2.23";

/**
 * The Adminium release that first reads everything below: quantity breaks
 * and postage rates picked by band, post-by dates in studio days, the
 * Customiser's design checked and snapshotted by an order line, its copies
 * of a person and its panels on a record; a role's grant of those panels
 * (opened to a role that sees only the app's screens), a lettering held to
 * its product's limit, a person's copies in the versions of their designs,
 * a proof's picture in its e-mail; and a role's personal-column read and
 * delete on the Customiser's tables, more than twelve of them, and the
 * owner's right to find and erase a customer; and the Customiser 1.0.19 it
 * bundles, whose tables open to an app's roles (a proof made on the studio's
 * screens). 0.3.49 installs the app once per database
 * (`frontends[].instances`) and tells each install's screens which install
 * they are. 0.3.50 answers a line's proof still out when a new one is made,
 * wherever it is made (`states.supersedes`), and erases a remade proof's
 * earlier picture with its customer. 0.3.51 adds the files the sample's rows for the Customiser ship
 * (its photos, models and cut files); an older Adminium drops them, and the
 * sample cannot be added; it bundles the Customiser 1.0.22, whose set-up page
 * opens to the app's owner. 0.3.52 bundles the Customiser 1.0.23, whose
 * tables let each shop app's roles reach only their own customers' designs
 * and set-up rows, and the owner set the shop's settings; it names a proof's
 * order by its number, and makes a related list's new proof with the
 * Proofs page's own form (its picture field among them). 0.3.53 bundles the
 * Customiser 1.0.25, whose two designs in one order are labelled apart,
 * and offers only the chosen order's lines in the proofs form's picker
 * (`reference.scope`). 0.3.54 bundles the Customiser 1.0.26, whose shop
 * editor takes a ready-made design again, and numbers at every update the
 * lines added by hand before their place was numbered. 0.3.60 takes an
 * order's payment online at checkout (`payments.payables`, a create that
 * answers its pay link, an app role that gives the money back) and works an
 * order's post-by out again when its payment lands. 0.3.61 tells the shop
 * how an order's payment stands when the shopper comes back from paying
 * (`payments.state`): with the bank, did not finish, or ran out of time.
 * 0.3.62 places an order by whether the studio takes payments online right
 * now (`requirePayments`), as Adminium judges it, and sends the order's
 * e-mails by the same (`producers[].payments`). 0.3.72 reads where an
 * order's address and label live (`shipping`) and an app role's right to
 * buy a label (`shipping:@:book`). 0.3.74 reads where an order's goods are for
 * a customs form (`shipping.orders[].customs`). 0.3.80 draws a `page-settings`
 * bound to a table as that table's one row (the studio's settings); an older
 * one draws it as the person's notification settings. 0.3.82 reads the skin
 * contract the customer side speaks (`frontends[].skin`), serves an
 * install's own skin package to it and checks the package against it; an
 * older one refuses the manifest. 0.3.83 serves an install several customer
 * surfaces and reads `publicAccess[].everySurface` (the legal texts and
 * "Cancel a contract" stay open on every one); an older one refuses the
 * manifest. 0.3.86 keeps the legal texts for each install (`legal`), copies
 * the studio's own numbered versions into it once, records the version an
 * order was placed under (`rules.legalVersion`), sends at most so many
 * withdrawal receipts a day (`dailyCap`) and keeps the legal lines in an
 * e-mail the owner edited (`mustCarry`); an older one refuses the manifest.
 * 0.3.87 keeps the state a writer saw on a table with a before hook (every
 * order, through `legalVersion`), so an undo of an order's move and the
 * "moved on since" check work again, and copies the studio's own versions
 * after the update's starting rows are written. 0.3.91 is the floor the
 * plan's apps share: its legal kit words "How your contract is made"
 * (`contractSteps`, from 0.3.88) as the shop draws it. 0.3.93's skin kit
 * reads the contract's 1.2 minor (the order button's own corner, the tints
 * worked out per theme), and its served config marks a skin the server's
 * admin chose for every shop (`set: "server"`). 0.3.96's skin kit (kit 1.3)
 * reads the contract's 1.3 minor, and on a server with sites serves the
 * owner's Landing pages in the site page format to a shop that asks for it
 * (`?pages=2`); an older one refuses a kit 1.3 contract. 0.3.98 counts
 * what shoppers look at, for the owner's Visitors tab: a look at one of the
 * shop's pieces (`publicAccess[].counted`; an older one refuses the word),
 * the shop's own screens by their route names (`pageSeen`), and the visit
 * banner the skin kit draws from the server's own words. 0.3.99 serves
 * the words people changed in Adminium for this app, read by its screens over
 * its own (the config's `translations: { v, base }` and
 * `_words/<part>/<tag>.json`), offers the server's own languages on both sides
 * (the config's `languages`), and the legal kit's words written there in a
 * language the kit does not ship (`_words/legal`, read through the kit's
 * `kitWordsIn`, first in the 0.3.99 kit). 0.4.0-rc.5 sends a review out
 * as the studio's settings say (`review.publish`: checked first, published
 * at once with flagged ones held, or published at once), keeps no review
 * and no total readable while the shop shows none, holds what its filter
 * finds, deletes a review with a reason, stamps a signed-in shopper's order
 * as proved (`stamp.set.proved`), and draws a dashboard field's help in the
 * reader's language, shown on a condition (`help` by locale, `showWhen`).
 * 0.4.0-rc.7 also asks to allow public access when Connect attaches an add-on
 * another app had first, which the update needs for the published reviews of
 * an install that had Forms & surveys before. 0.4.0-rc.8 finds a review's
 * holds and its Delete by the reviews table's real name, as the studio knows it.
 * 0.4.15 lets an add-on answer the row that asked it (`hears` on a posting):
 * how an order learns from Deliveries that the studio's own van brought it.
 * 0.4.17 removes a customer from the rows an add-on made of their orders
 * (`people[].copies` naming a posting), and saves an order's correction while
 * an add-on is switched off, wherever that add-on has nothing of it.
 * 0.4.34 lists the app's points to check in Studio (`points`), draws a
 * receipt's delivery and its tax rate, and ships the EU's own notice on the
 * legal guarantee with its legal kit.
 */
export const MIN_ADMINIUM = "0.4.34";

const ENV = {
  VITE_ADMINIUM_API_BASE_URL: { required: false, example: "https://admin.example.com" },
  VITE_ADMINIUM_PUBLISHABLE_KEY: { required: false, example: "adm_pub_..." },
};

/** The studio's screens open on one address; their tabs are its own. */
export const STAFF_ROUTES = { studio: "/" };

/** The shop's side. An order's own link lands on `/order`, its code in the fragment. */
export const CUSTOMER_ROUTES = {
  home: "/",
  // The catalogue: the home page's own address while its sections are off, and the one "Shop" opens while they are on.
  pieces: "/pieces",
  product: "/piece",
  basket: "/basket",
  checkout: "/checkout",
  order: "/order",
  // The sign-in link Adminium e-mails lands here, its token in the fragment.
  link: "/c",
  find: "/find",
  ask: "/ask",
  problem: "/something-wrong",
  postage: "/postage",
  care: "/care",
  about: "/about",
  // B0: the legal notice, the terms, privacy, the withdrawal information, and "Cancel a contract".
  legalNotice: "/legal-notice",
  terms: "/terms",
  privacy: "/privacy",
  withdrawal: "/withdrawal",
  withdraw: "/withdraw",
  // A saved design's link: the key the Customiser's own e-mail looks for.
  customiserDesign: "/design",
  // The screens the shop counts for the owner's Visitors tab by these names (Adminium 0.3.98), beside those above: the
  // search, the confirmation (the checkout's last step, at its address), a piece's Customise screen (under its page,
  // `/piece/<code>/customise`) and one of the owner's pages (`/p/<address>`).
  search: "/search",
  confirm: "/checkout",
  customise: "/piece",
  page: "/p",
  // Every published review, and the page a review mail's link opens (`/review#<token>`, the outbox's
  // `reviewLinks.page`).
  reviews: "/reviews",
  review: "/review",
};

export function buildManifest(): Record<string, unknown> {
  return {
    kind: "app",
    manifestVersion: 1,
    key: "maker",
    name: "Maker Shop",
    version: VERSION,
    publisher: { id: "adminium", name: "Adminium", url: "https://adminium.dev" },
    license: "MIT",
    description: {
      key: "mft.maker.desc",
      fallback:
        "A maker's studio, front and back. Shoppers choose a piece, its material, size and finish, make it their own in the Customiser, and see when it will be posted; the studio proofs every piece with words on it, batches pieces onto the machines and posts them — every price and date decided by your own database.",
    },
    categories: ["commerce"],
    compatibility: {
      minAdminiumVersion: MIN_ADMINIUM,
      engines: ["sqlite", "postgres", "mysql"],
    },
    capabilities: ["email-delivery", "file-storage"],
    frontends: [
      { side: "staff", kind: "spa", entry: "index.html", env: ENV, placement: "external", routes: STAFF_ROUTES, instances: true },
      { side: "customer", kind: "spa", entry: "index.html", env: ENV, routes: CUSTOMER_ROUTES, instances: true, skin: { contract: SKIN_CONTRACT } },
    ],
    settings: SETTINGS,
    addOns: ADD_ONS,
    documents: DOCUMENTS,
    navGroups: NAV_GROUPS,
    requiredSchema: { prefixed: true, tables: TABLES },
    seeds: [...SEEDS, ...LEGAL_SEEDS],
    pages: pages(),
    roles: ROLES,
    publicKeys: PUBLIC_KEYS,
    publicAccess: PUBLIC_ACCESS,
    outbox: OUTBOX,
    automations: AUTOMATIONS,
    people: PEOPLE,
    emailTemplates: emailTemplates(KINDS),
    payments: PAYMENTS,
    shipping: SHIPPING,
    legal: LEGAL,
    points: POINTS_TO_CHECK,
    sampleData: { file: "seeds/maker.sample.json", addOns: { customiser: { file: "seeds/maker.customiser.sample.json" } } },
  };
}

/**
 * THE LEGAL TEXTS, KEPT BY ADMINIUM FOR EACH INSTALL (0.3.86, Studio › Legal texts): the legal notice, privacy, the
 * terms and the withdrawal information, the last needed only while the studio sells to consumers in the EU (`eu_on`,
 * worked out from the owner's switch and the studio's country). The business named on the legal notice, the model
 * form and the receipts is the studio's own settings while the owner has written none in Studio.
 *
 * The update copies the versions the studio published before (`legal_versions`) into Adminium once, each with its own
 * number, date and publisher, so the record of what an old order was shown stays what it was. Those rows stay, read
 * only, for the orders that name them; a new order names Adminium's version (`orders.legal_version`).
 */
export const LEGAL = {
  kinds: ["legal_notice", "privacy", "terms", "withdrawal_info"],
  whenEu: ["withdrawal_info"],
  eu: { table: "settings", column: "eu_on" },
  identity: { table: "settings", name: "studio_name", address: ["address"], email: "email", phone: "phone" },
  import: {
    versions: {
      table: "legal_versions",
      number: "version",
      publishedAt: "published_at",
      publishedBy: "published_by",
      columns: { legal_notice: "legal_notice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal_info" },
    },
  },
};

/**
 * The rows the app's tables start with: the first version of the legal texts, written once into an empty table, at an
 * install and at the update that brings the table. Each text is filled from its draft in the settings as it stands
 * then (`default`), so a studio that wrote its texts before keeps them, published as version 1.
 */
const LEGAL_SEEDS = [{ table: "legal_versions", rows: [{ version: 1 }] }];

/** The file's text: two-space JSON and a final newline. */
export function manifestText(): string {
  return `${JSON.stringify(buildManifest(), null, 2)}\n`;
}
