/**
 * The studio's tables, as the manifest asks Adminium to make them.
 *
 * Every figure a shopper or the studio reads is decided here, by Adminium,
 * never by a page:
 *
 *   - a line's price is its product's price plus the differences of the
 *     options it names (each option a row of that product's own, held to it
 *     by `linkable.same`), less the product's quantity break (`band` over the
 *     quantity, among its offered breaks only), plus each priced customising feature at its own flat
 *     price a piece, never lowered by the break;
 *   - an order's postage is its service's rate for the parcel's weight (a
 *     `band` over the lines' weight, scoped to the service), its total the
 *     pieces plus the postage;
 *   - each line's post-by is so many studio days after the order came in
 *     (`addWorkingDays`: the studio's days and its five o'clock cut-off are
 *     settings, its closures a table), and the order's is its latest line's;
 *   - an order's number runs without gaps, `BR-2291` and on, from the
 *     settings' first number and prefix;
 *   - a line naming a design in the Customiser has the design checked inside
 *     the save (`check`) and snapshotted when the order is made (the
 *     `design` posting), and a line with words on it waits for its proof.
 *
 * Stock is materials, not finished goods. With Inventory on it is kept
 * there; without it, `stock_movements` keeps it here, a count among its
 * kinds.
 */
import { withdrawalsTable } from "@adminiumjs/legal-kit/manifest";

import { categoryLabel, STARTER_CATEGORIES } from "./categories.ts";
import { l, type Labels } from "./labels.ts";
import { KIND_NAMES } from "./outbox.ts";
import { DESIGN_POSTING, CUSTOMISER } from "./postings.ts";
import { HOW, STAGES as VAN } from "../van.ts";
import { CUTOFF, STUDIO_DAYS, VAN_DAYS } from "./settings.ts";
import { DELIVERY_STATES, HEARD, VAN_ADDRESS, VAN_ON_LINES, VAN_ON_ORDERS, VAN_RECEIPT } from "./van.ts";

type Tone = "pos" | "warn" | "danger" | "info" | "neutral" | "accent";

export interface Column {
  ref: string;
  type: "int" | "text" | "decimal" | "money" | "bool" | "enum" | "date" | "timestamptz" | "fk" | "json";
  role?: "pk" | "created_at";
  semantic?: "name" | "email" | "image" | "money";
  nullable?: true;
  enum?: string[];
  references?: string;
  default?: string | number | boolean;
  maxLength?: number;
  unique?: true;
  index?: true;
  scale?: number | "currency";
  rules?: Record<string, unknown>;
  /** A figure the app works with, left out of Adminium's pages until somebody asks for it. */
  hidden?: true;
  label?: Labels | Record<string, string>;
}

export interface Table {
  ref: string;
  label: Labels | Record<string, string>;
  labelPlural: Labels | Record<string, string>;
  keyField?: string;
  unique?: string[][];
  states?: Record<string, unknown>;
  postings?: Record<string, unknown>[];
  check?: Record<string, unknown>;
  keep?: { law: "tax" | "health" | "contract" | "safety" };
  occupies?: Record<string, unknown>;
  /** What a review of a row is about, kept by an add-on (Forms & surveys). */
  review?: Record<string, unknown>;
  /** Columns the app no longer declares, kept in the table: made optional and turned into links by the update that retires them. */
  retired?: Record<string, unknown>[];
  columns: Column[];
}

/**
 * Whether an order is asked for a review (`orders.review_ask`): every condition, nested, since a formula has no
 * "not". Written after the update (`review_ask_from`), a customer's, with a piece to ask about (`line_id`), the box at
 * checkout left unticked, posted, and made through the shop or by staff who told the buyer (`told_reviews`). 1 while
 * posted only, so the review word's `when` reads it alone.
 */
const REVIEW_ASK = {
  if: [
    { isNull: "review_ask_from" },
    0,
    {
      if: [
        { isNull: "customer_id" },
        0,
        {
          if: [
            { isNull: "line_id" },
            0,
            {
              if: [
                { eq: ["no_review_request", true] },
                0,
                // Posted: what the review e-mails hear, and what the review word's `when` reads (one path, so it is here).
                // One the studio's own van brings, once it was delivered.
                { if: [{ and: [{ eq: ["status", "posted"] }, { or: [{ eq: ["channel", "online"] }, { eq: ["told_reviews", true] }] }, { or: [{ isNull: "van_tells" }, { eq: ["delivery_stage", VAN.delivered] }] }] }, 1, 0] },
              ],
            },
          ],
        },
      ],
    },
  ],
};

/** Nothing, in a formula: a division by zero is empty. */
const NOTHING = { div: [0, 0] };
const ONE_IF = (when: unknown) => ({ if: [when, 1, NOTHING] });
const BY_VAN = { eq: ["by_van", true] };
const stageIs = (...stages: number[]) => (stages.length === 1 ? { eq: ["delivery_stage", stages[0]!] } : { or: stages.map((stage) => ({ eq: ["delivery_stage", stage] })) });

/** The ends a shopper's page tells apart: 1 for the first. One that was delivered in any other word came in part ("3/6"). */
export const DELIVERY_HOWS = ["door", "neighbour", "left", "counter", "nobody_there"] as const;
const IN_PART = { if: [stageIs(VAN.delivered), { if: [{ isNull: "delivery_note" }, NOTHING, HOW.part] }, NOTHING] };
const DELIVERY_HOW = DELIVERY_HOWS.reduceRight<unknown>((rest, how, i) => ({ if: [{ eq: ["delivery_note", how] }, i + 1, rest] }), IN_PART);
/** Its stop was made and stands (one that was taken out says 0): Deliveries writes to the customer. */
const VAN_TELLS = { if: [BY_VAN, { if: [{ isNull: VAN_RECEIPT }, NOTHING, { if: [stageIs(VAN.stopped), NOTHING, 1] }] }, NOTHING] };
/** Until it has left; and one with the van, while the driver is not at its door: before, and after a failed try. */
const ADDRESS_OPEN = {
  if: [
    { eq: ["status", "cancelled"] },
    0,
    {
      if: [
        { eq: ["status", "posted"] },
        { if: [{ and: [BY_VAN, stageIs(VAN.waiting, VAN.onVan, VAN.failed)] }, 1, 0] },
        { if: [{ and: [{ eq: ["status", "ready"] }, BY_VAN, stageIs(VAN.onWay, VAN.delivered)] }, 0, 1] },
      ],
    },
  ],
};
/** A part of an order's address: changed only while `address_open` says so, by any writer. */
const whileOpen = { changes: [{ while: { column: "address_open", in: [1] } }] };

/** The record of a sale and its money, kept for the tax years whoever asks to be forgotten. */
const KEPT_FOR_TAX = { law: "tax" } as const;

// ── column makers ───────────────────────────────────────────────────────────

const id: Column = { ref: "id", type: "int", role: "pk" };
const opt = { nullable: true } as const;

function text(ref: string, maxLength: number, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "text", maxLength, label: l(label), ...more };
}
function int(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "int", label: l(label), ...more };
}
function bool(ref: string, label: string, value: boolean): Column {
  return { ref, type: "bool", default: value, label: l(label) };
}
function fk(ref: string, references: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "fk", references, label: l(label), ...more };
}
function date(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "date", label: l(label), ...more };
}
function at(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "timestamptz", label: l(label), ...more };
}
function num(ref: string, scale: number, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "decimal", scale, label: l(label), ...more };
}
/** A price somebody types: the studio's, in the connection's currency. */
function price(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "decimal", scale: "currency", label: l(label), ...more };
}
/** Money Adminium works out: empty until it has what it needs. */
function money(ref: string, label: string, rules: Record<string, unknown>): Column {
  return { ref, type: "decimal", scale: "currency", nullable: true, label: l(label), rules };
}
/** A whole number or decimal Adminium works out. */
function figure(ref: string, type: "int" | "decimal", label: string, rules: Record<string, unknown>, scale?: number): Column {
  return { ref, type, nullable: true, label: l(label), rules, ...(scale === undefined ? {} : { scale }) };
}
/** An enum, each value labelled, with tones where a list shows it as a chip. */
function choice(
  ref: string,
  label: string,
  values: Record<string, string>,
  more: Partial<Column> & { tones?: Record<string, Tone> } = {},
): Column {
  const { tones, rules, ...rest } = more;
  return {
    ref,
    type: "enum",
    enum: Object.keys(values),
    label: l(label),
    ...rest,
    rules: {
      ...rules,
      enumLabels: {
        labels: Object.fromEntries(Object.entries(values).map(([value, word]) => [value, l(word)])),
        ...(tones === undefined ? {} : { tones }),
      },
    },
  };
}
/** The add-on that keeps the public holidays a closure may come from. */
export const HOLIDAYS = "holiday-calendars";

/** A row of the Customiser's, by its key. No database link: the add-on keeps its own tables. */
function link(ref: string, table: string, label: string, rules: Record<string, unknown> = {}): Column {
  return { ref, type: "int", nullable: true, label: l(label), rules: { addOnLink: { addOn: CUSTOMISER, table }, ...rules } };
}
/** What a proof may be: the kinds and size of the Customiser's proof of a design's version (`design_versions.proof_file`), and the studio's PNG. */
export const PROOF_KINDS = ["png", "jpeg", "webp", "pdf"] as const;
export const PROOF_MAX_BYTES = 26214400;
/** A picture somebody uploads for the row, shown on the shop where an entry says so. */
function picture(ref: string, label: string): Column {
  return { ref, type: "text", maxLength: 64, nullable: true, semantic: "image", label: l(label), rules: { file: { accept: ["png", "jpeg", "webp"], maxBytes: 5242880 } } };
}
const stamp = (set: unknown, on: unknown) => ({ stamp: { set, on } });
const onCreate = "create";
const onState = (column: string, ...values: string[]) => ({ column, values });
const setting = (column: string) => ({ table: "settings", column });
/**
 * The day after a date: the van drives after the day a piece is ready, never on it. Counted as a working day of a week
 * of seven: working-day stamps are worked out in turn, each from the one before it, and after every other stamp.
 */
const dayAfter = (from: string) => ({ addWorkingDays: { from, days: 1, weekdays: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] } });
/** The van's first day from a date on: one of its own days, the studio's closures left out. */
const vanDays = (from: string, cutoff?: string) => ({ addWorkingDays: { from, days: 0, weekdays: VAN_DAYS, ...(cutoff === undefined ? {} : { cutoff }), closures: { table: "closures", from: "from_date", to: "to_date", active: "active" } } });

// ── the words the tables share ──────────────────────────────────────────────

/** The eight languages an order or a request may be written in, by their own names. */
export const LANGUAGES: Record<string, string> = {
  "en-US": "English",
  "de-DE": "Deutsch",
  "fr-FR": "Français",
  "da-DK": "Dansk",
  "cs-CZ": "Čeština",
  "ar-EG": "العربية",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

/** A language column: the emails read their language from it. */
function language(ref: string): Column {
  return {
    ref,
    type: "text",
    maxLength: 16,
    nullable: true,
    label: l("Language"),
    rules: { options: { values: Object.entries(LANGUAGES).map(([value, label]) => ({ value, label })) } },
  };
}

/** One starter category as a row: its name in every language the app speaks (written in the installing person's). */
export function starterRow(category: { slug: string; name: string }, index: number): Record<string, unknown> {
  return { name: { "@t": l(category.name) }, slug: category.slug, position: index + 1 };
}

/**
 * The rows the app's tables start with: the six starter categories, the
 * owner's own from the first second (renamed, reordered or deleted as they
 * like; "Remove sample data" never takes one). The sample's products are
 * filed under them by their labels.
 */
/** How new reviews go out (`settings.reviews_publish`), as Adminium names the three. */
export const REVIEW_MODES: Record<string, string> = { check: "Check each first", hold: "Publish at once, hold flagged ones", open: "Publish at once, no filter" };

/**
 * The settings row of a new install, written by Adminium when the app is installed (never on an update, whose row is
 * the owner's): asking for reviews on, and new reviews published at once with flagged ones held. Every other column
 * takes its default or stays empty: nothing here names the studio or says where it is.
 */
export const SETTINGS_SEED = { reviews_on: true, reviews_publish: "hold", reviews_publish_asked: true };

export const SEEDS = [{ table: "settings", rows: [SETTINGS_SEED] }, { table: "categories", rows: STARTER_CATEGORIES.map((category, index) => ({ "@label": categoryLabel(category.slug), ...starterRow(category, index) })) }];

/**
 * The old closed list on `products.category`, retired: the update makes it
 * optional (nothing fills it any more), writes the six starter categories
 * while the table is empty, and links each product to the one its old value
 * names. A fresh install has no such column and never runs it.
 */
const CATEGORY_RETIRED = {
  column: "category",
  link: { to: "category_id", by: "slug", rows: STARTER_CATEGORIES.map(starterRow) },
};

/** The studio's machines, by kind: what a batch is cut, printed or fired on. */
export const MACHINE_KINDS: Record<string, string> = { laser: "Laser", printer: "3D printer", kiln: "Kiln" };

/**
 * The kinds of a product's own options. A feature is a priced customising
 * part, flat a piece. A break is the product's price off from a quantity on:
 * coasters 4, 8 and 12, a sign one at a time.
 */
export const OPTION_KINDS: Record<string, string> = { material: "Material", size: "Size", finish: "Finish", feature: "Customising feature", break: "Quantity break" };

/** Where a line is on the bench. */
export const STAGES = ["make", "making", "finishing", "ready", "posted", "cancelled"] as const;

/** A proof's answer. A proof sent again supersedes the one before it. */
export const PROOF_STATES = ["sent", "approved", "change_asked", "superseded"] as const;

/** How stock moves. A count says what is on the shelf; the rest move it by an amount. */
export const MOVEMENT_KINDS: Record<string, string> = {
  received: "Received",
  used: "Used",
  spoiled: "Spoiled",
  committed: "Committed to a batch",
  released: "Released from a batch",
  count: "Counted",
};

const LINE_STAGE_LABELS: Record<string, string> = {
  make: "To make",
  making: "Making",
  finishing: "Finishing",
  ready: "Ready",
  posted: "Posted",
  cancelled: "Cancelled",
};

const ORDER_STATUSES: Record<string, string> = {
  placed: "Placed",
  making: "Making",
  ready: "Ready to post",
  posted: "Posted",
  cancelled: "Cancelled",
};

// ── formulas ────────────────────────────────────────────────────────────────

/** An option's quantity as a break: only an offered break has one (an empty `div` is no value). */
const BREAK_FROM = { if: [{ and: [{ eq: ["kind", "break"] }, { eq: ["active", true] }] }, "min_qty", { div: [0, 0] }] };
/** A line's price of one, before the break: the product's price and its options' differences. */
const BASE_EACH = {
  add: ["unit_price", { coalesce: ["material_delta", 0] }, { coalesce: ["size_delta", 0] }, { coalesce: ["finish_delta", 0] }],
};
/** The price of one after the product's quantity break, to the penny: £34 at 8 % off is £31.28. */
const EACH = { round: [{ div: [{ mul: ["base_each", { sub: [100, { coalesce: ["percent_off", 0] }] }] }, 100] }, 2] };
/** Customising features are flat a piece, never broken: "+£1.50 a piece" on a set of four is £6.00 a set. */
const FEATURES_TOTAL = { mul: [{ coalesce: ["features_each", 0] }, "pieces"] };
const LINE_TOTAL = { add: [{ mul: ["each", "qty"] }, { coalesce: ["features_total", 0] }] };
/** A unit's price with its features: the features a piece times the pieces a unit, so `qty` times it is the line total exactly. */
const EACH_WITH_FEATURES = { add: ["each", { mul: [{ coalesce: ["features_each", 0] }, { coalesce: ["pieces_per_unit", 1] }] }] };
/**
 * 1 for a piece made with the buyer's own words or design, empty for one only chosen from the studio's options: what the
 * law of withdrawal tells apart (Directive 2011/83/EU, Article 16(c)), so the e-mail says it of these pieces alone.
 */
const OWN_WORDS = { if: [{ and: [{ isNull: "lettering" }, { isNull: "design_id" }] }, { div: [0, 0] }, 1] };
/** The order's VAT rate as a figure: none is nothing. */
const RATE = { coalesce: ["vat_rate", 0] };
/** A price with VAT in it, without. */
const withoutVat = (gross: string) => ({ round: [{ div: [{ mul: [{ coalesce: [gross, 0] }, 100] }, { add: [100, RATE] }] }, 2] });
/** The VAT in the order's total, at the rate it was placed with: nothing where the studio charges none. */
const VAT_IN_TOTAL = { round: [{ div: [{ mul: [{ coalesce: ["total", 0] }, RATE] }, { add: [100, RATE] }] }, 2] };
/**
 * What the order's amounts are in, kept when the studio changes its currency: what it was paid in, else what it was
 * placed in. One that waits to be paid online names none, so its page, its e-mail and the payment page all ask for the
 * studio's currency of today; so does an order from before these columns that was never paid online.
 */
const ITS_CURRENCY = {
  // (Joined of nothing, a text is empty: a formula has no empty text of its own.)
  if: [{ isNull: "paid_in" }, { if: [{ eq: ["pay_online", true] }, { join: ["paid_in", "paid_in"] }, "placed_in"] }, "paid_in"],
};
/**
 * Whether a line may go to the bench: one with nothing on it to proof goes;
 * one with words or a design goes once its latest proof is approved.
 */
const PROOF_OK = {
  if: [{ and: [{ isNull: "lettering" }, { isNull: "design_id" }] }, 1, { if: [{ eq: ["proof_state", "approved"] }, 1, 0] }],
};
/** A count sets what is on the shelf: its change is what was counted less what the shelf held. */
const ON_HAND_CHANGE = {
  if: [
    { eq: ["kind", "received"] },
    "qty",
    {
      if: [
        { eq: ["kind", "used"] },
        { sub: [0, "qty"] },
        {
          if: [
            // A spoil takes what the spoiled pieces took: an amount typed, or so many units of the line's product.
            { eq: ["kind", "spoiled"] },
            { sub: [0, { coalesce: ["qty", { mul: [{ coalesce: ["units", 0] }, { coalesce: ["per_unit", 0] }] }] }] },
            { if: [{ eq: ["kind", "count"] }, { sub: ["counted", { coalesce: ["on_hand_before", 0] }] }, 0] },
          ],
        },
      ],
    },
  ],
};
/**
 * How an order is paid, as it was placed: 0 as it always was (an invoice with
 * the order), 1 online at checkout, 2 online at checkout with nothing made
 * until it is paid ("Take payment before making", as the setting stood).
 */
const PAY_MODE = { if: [{ eq: ["pay_online", true] }, { if: [{ eq: ["waits_pay", true] }, 2, 1] }, 0] };
/** What is left to pay: the total less what was paid. A refund is money given back, never asked for again. */
const PAY_DUE = { max: [0, { sub: [{ coalesce: ["total", 0] }, { coalesce: ["paid", 0] }] }] };
/** 1 while the order waits for its payment before anything is made; 0 otherwise. */
const PAY_HOLD = { if: [{ and: [{ eq: ["pay_mode", 2] }, { gt: ["pay_due", 0] }] }, 1, 0] };
/** 1 for an order of one way of paying, empty for the others: what an e-mail block shows itself by (`onlyWith`). */
const ONLY_MODE = (mode: number) => ({ if: [{ eq: ["pay_mode", mode] }, 1, { div: [0, 0] }] });
const COMMITTED_CHANGE = { if: [{ eq: ["kind", "committed"] }, "qty", { if: [{ eq: ["kind", "released"] }, { sub: [0, "qty"] }, 0] }] };

/**
 * With Inventory keeping the stock (the feature `stock`), what a batch's
 * sheets and a spoil take off the shelf is used from Inventory too, in the
 * same save: the material is the row Inventory links to its item. A delivery
 * and a count are Inventory's own to record on its own pages.
 */
const STOCK_POSTINGS = [
  {
    id: "used",
    into: { addOn: "inventory", ledger: "stock", action: "use" },
    needs: "stock",
    post: { on: { create: true } },
    only: { column: "kind", eq: "used" },
    map: { what: "material_id", quantity: "taken", kind: { value: "used" } },
  },
  {
    id: "spoiled",
    into: { addOn: "inventory", ledger: "stock", action: "use" },
    needs: "stock",
    post: { on: { create: true } },
    only: { column: "kind", eq: "spoiled" },
    map: { what: "material_id", quantity: "taken", kind: { value: "written_off" } },
  },
];

// ── the tables ──────────────────────────────────────────────────────────────

// ── the legal duties of a shop that sells to consumers ──────
// Product research, not legal advice (`workplan/83-research/D-outside.md`). The texts are the studio's own: the app
// writes no legal prose, and an empty text is a placeholder its owner fills (CD4). The Online Shop's OS-L is the
// pattern; B2 brings the locked terms versions and the editors.

/** The EU's member states (ISO 3166-1 alpha-2): a studio whose country is one of them sells to EU consumers unless it says not. */
export const EU_COUNTRIES = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"] as const;

/**
 * The settings' legal columns. "Sells to consumers in the EU" is the owner's yes or no; left empty it follows the
 * studio's country (`home_country`), and `eu_on` is what everything reads: 1 while the EU parts show (the withdrawal
 * button and page, the legal-guarantee box, the made-to-design line, the withdrawal parts of the order e-mails), empty
 * while they do not. Worked out by Adminium on every write of the row, never typed. The texts carry no length: long
 * texts (MySQL `MEDIUMTEXT`).
 */
const LEGAL_SETTINGS: Column[] = [
  { ref: "sells_eu", type: "bool", nullable: true, label: l("Sells to consumers in the EU") },
  { ref: "eu_on", type: "int", nullable: true, label: l("EU consumer parts shown"), rules: { personal: false, formula: euOnFormula() } },
  { ref: "legal_notice", type: "text", nullable: true, label: l("Legal notice") },
  { ref: "terms", type: "text", nullable: true, label: l("Terms of sale") },
  { ref: "privacy", type: "text", nullable: true, label: l("Privacy") },
  { ref: "withdrawal_info", type: "text", nullable: true, label: l("Withdrawal information") },
];

/**
 * The shop's home page and its announcement: the owner's own words and pictures, each empty until written. With
 * `home_sections` off (or empty, as an update leaves it) the shop's address opens on the catalogue, as it always did;
 * on, it opens on the hero, the featured pieces, the three reasons to order and the studio's story, and the catalogue
 * moves to `/pieces`. The announcement is one line of plain text above the header on every page but the checkout, with
 * an optional link: one of the shop's own pages by name (`postage`, `pieces`) or an `https:` address, checked by the
 * shop before it is drawn.
 */
const HOME_SETTINGS: Column[] = [
  { ref: "home_sections", type: "bool", nullable: true, label: l("Home sections") },
  text("announcement_text", 160, "Announcement", opt),
  text("announcement_link", 300, "Announcement link", opt),
  text("announcement_link_label", 40, "Announcement link label", opt),
  text("hero_heading", 80, "Home heading", opt),
  text("hero_line", 200, "Home line", opt),
  picture("hero_picture", "Home picture"),
  text("hero_alt", 160, "Home picture description", opt),
  text("story_title", 60, "Story title", opt),
  text("story_text", 1000, "Story", opt),
  picture("story_picture", "Story picture"),
  text("story_alt", 160, "Story picture description", opt),
];

/** Every face a look may offer, by the theme layer's id: which a look allows is the shop's to check. */
const FACE_CHOICES: Record<string, string> = {
  manrope: "Manrope",
  system: "The device's own",
  serif: "Serif",
  rounded: "Rounded",
  nunito: "Nunito",
  pacifico: "Pacifico",
  fraunces: "Fraunces",
  "libre-franklin": "Libre Franklin",
  bricolage: "Bricolage Grotesque",
  "dm-sans": "DM Sans",
};

/**
 * The theme layer over the chosen look (Maker Shop's studio › Look), each empty until the owner sets it, so the look
 * decides and nothing a shopper sees changes on an update. The colours are `#rrggbb`, a light value and an optional
 * dark one, each held to AA by the shop against the look's own text before it is drawn (`theme/hold.ts`); a value
 * that is no colour is no colour. The faces are the look's own list only, never a script face as text; the corners
 * are square, soft or round. The footer's contact lines are plain lines, one a line. The announcement shows while
 * written unless the owner switched it off (empty is shown, as before).
 */
const THEME_SETTINGS: Column[] = [
  text("accent_2", 7, "Second accent", opt),
  text("accent_2_dark", 7, "Second accent, dark theme", opt),
  text("page_bg", 7, "Page background", opt),
  text("page_bg_dark", 7, "Page background, dark theme", opt),
  text("surface_bg", 7, "Surface colour", opt),
  text("surface_bg_dark", 7, "Surface colour, dark theme", opt),
  choice("heading_face", "Heading face", FACE_CHOICES, opt),
  choice("text_face", "Text face", FACE_CHOICES, opt),
  choice("shape", "Corners", { square: "Square", soft: "Slightly rounded", round: "Round" }, opt),
  text("footer_contact", 400, "Footer contact lines", { ...opt, rules: { personal: false } }),
  { ref: "announcement_shown", type: "bool", nullable: true, label: l("Announcement shown") },
];

/**
 * The theme layer's lists, each a small child table of the settings row with a typed `position`: the home page's
 * sections in the owner's order (each shown or not), the footer's links (words and an `https:` or `mailto:`
 * address, or one of the shop's pages by name, checked by the shop), and the owner's Landing pages in the header
 * and the footer (by address). An update adds them empty: the shop then draws as it did.
 */
const THEME_LISTS: Table[] = [
  {
    ref: "look_sections",
    label: l("Home section"),
    labelPlural: l("Home sections"),
    keyField: "section",
    columns: [
      id,
      fk("settings_id", "settings", "Settings"),
      choice("section", "Section", { hero: "Hero", categories: "Categories", featured: "Featured pieces", benefits: "Reasons to order", story: "Story" }),
      bool("shown", "Shown", true),
      int("position", "Position", opt),
    ],
  },
  {
    ref: "footer_links",
    label: l("Footer link"),
    labelPlural: l("Footer links"),
    keyField: "label",
    columns: [
      id,
      fk("settings_id", "settings", "Settings"),
      text("label", 40, "Label"),
      text("url", 300, "Link address", { rules: { personal: false } }),
      int("position", "Position", opt),
    ],
  },
  {
    ref: "nav_pages",
    label: l("Page in the nav"),
    labelPlural: l("Pages in the nav"),
    keyField: "page",
    columns: [
      id,
      fk("settings_id", "settings", "Settings"),
      text("page", 120, "Page address"),
      bool("in_nav", "In the nav", true),
      bool("in_footer", "In the footer", true),
      int("position", "Position", opt),
    ],
  },
];

/** On while the owner says yes, or while they said nothing and the studio's country is in the EU. */
function euOnFormula(): Record<string, unknown> {
  const chunks: string[][] = [];
  for (let i = 0; i < EU_COUNTRIES.length; i += 8) chunks.push(EU_COUNTRIES.slice(i, i + 8));
  const inTheEu = { or: chunks.map((chunk) => ({ or: chunk.map((code) => ({ eq: ["home_country", code] })) })) };
  const yes = { or: [{ eq: ["sells_eu", true] }, { and: [{ isNull: "sells_eu" }, inTheEu] }] };
  return { if: [yes, 1, { div: [0, 0] }] };
}

/**
 * "Cancel a contract" (§ 356a BGB, in force since 19 June 2026): what the shopper typed, as typed, and when Adminium
 * received it. NO LOOKUP of the order: every declaration gets the same answer and the same receipt, and the studio
 * links it to an order and marks it checked. The order row is never written from here. Legal-kit's table, the same in
 * every app (the order number at most 8 digits, "which items" at most 6, so a receipt never quotes a phone number).
 */
const WITHDRAWALS = withdrawalsTable() as unknown as Table;

/**
 * The legal texts as published: each row one version of all four (the legal notice, the terms, privacy and the
 * withdrawal information), numbered 1, 2, 3 without gaps, locked from the moment it is written and never deleted. The
 * settings' four texts are the drafts; publishing writes a row with nothing in it, and Adminium fills each text from
 * its draft as it stands at that moment, stamps when and by whom. The shop draws the newest; an order records the one
 * its checkout showed (`orders.legal_version_id`) and its e-mails read that one, whatever is published after.
 *
 * An update gives a studio its first version (`seeds` in `build.ts`): the texts it had, as version 1. A new install
 * starts at an empty version 1, the texts not written yet.
 *
 * FROM 0.2.13 ADMINIUM KEEPS THE TEXTS (`legal` in `build.ts`, Studio › Legal texts): the update copies these versions
 * into it once, with the same numbers, dates and publishers. This table is kept as it is, read-only, for the orders
 * that name one of its versions (`orders.legal_version_id`) and for a shop whose Adminium has none published yet.
 */
const LEGAL_TEXT_COLUMNS: [string, string][] = [
  ["legal_notice", "Legal notice"],
  ["terms", "Terms of sale"],
  ["privacy", "Privacy"],
  ["withdrawal_info", "Withdrawal information"],
];
const LEGAL_VERSIONS: Table = {
  ref: "legal_versions",
  keep: { law: "contract" },
  label: l("Legal texts version"),
  labelPlural: l("Legal texts versions"),
  keyField: "version",
  states: { column: "status", initial: "published", moves: { published: [] }, lock: { when: ["published"] }, noDelete: { when: "numbered" } },
  columns: [
    id,
    int("version", "Version", { ...opt, rules: { sequence: { gapless: true, start: 1 } } }),
    choice("status", "Status", { published: "Published" }, { default: "published" }),
    // The shop's own words, not a person's: a linked row's text reaches the order e-mails only when it says so.
    ...LEGAL_TEXT_COLUMNS.map(([ref, label]): Column => ({ ref, type: "text", nullable: true, label: l(label), rules: { personal: false, default: { from: setting(ref) } } })),
    at("published_at", "Published", { ...opt, rules: { stamp: { set: "now", on: onCreate, strict: true } } }),
    text("published_by", 80, "Published by", { ...opt, rules: { stamp: { set: "user-name", on: onCreate, strict: true } } }),
  ],
};

export const TABLES: Table[] = [
  {
    ref: "settings",
    label: l("Studio settings"),
    labelPlural: l("Studio settings"),
    keyField: "studio_name",
    columns: [
      id,
      // Empty until the studio names itself: a new install's row is written by Adminium with no name (nobody may invent
      // one), and the sample's row fills only what is empty.
      text("studio_name", 80, "Studio name", opt),
      // A business's own address, phone and e-mail, shown on its shop: not a person's.
      text("address", 160, "Address", { ...opt, rules: { personal: false } }),
      text("phone", 32, "Phone", { ...opt, rules: { personal: false, validation: { format: "phone" } } }),
      text("email", 254, "Studio e-mail", { ...opt, rules: { personal: false, validation: { format: "email" } } }),
      text("about", 400, "About the studio", opt),
      // The shop's About page in the studio's own words, a blank line between paragraphs, and its note on the materials.
      text("about_page", 1000, "About page", opt),
      text("materials_note", 600, "A word about the materials", opt),
      // The order number: its prefix and the first number of the series.
      text("ref_prefix", 8, "Order number prefix", { default: "BR-" }),
      int("first_order_number", "First order number", { default: 1001, rules: { validation: { min: 1 } } }),
      // A proof waiting this many studio days is worth a reminder.
      int("proof_reminder_days", "Remind about a proof after (days)", { default: 3, rules: { validation: { min: 1, max: 30 } } }),
      // What the box and its packing weigh, added to every parcel.
      int("packaging_grams", "Packing weight (g)", { default: 120, rules: { validation: { min: 0, max: 5000 } } }),
      // The country the studio delivers inside, as a two-letter code: what a new order's country starts as. Never guessed.
      text("home_country", 2, "Studio's country", { ...opt, rules: { personal: false, normalize: "code" } }),
      bool("taking_orders", "Taking orders", true),
      // The VAT in the studio's prices, in percent. Empty: it charges none, and nothing in the shop says VAT.
      num("vat_rate", 2, "VAT in your prices (%)", { ...opt, rules: { personal: false, validation: { min: 1, max: 50 } } }),
      // With online payments on: a line goes on the machine only once its order is paid. The app's own admin sets it.
      bool("pay_first", "Take payment before making", false),
      // The shop's look (brand.ts): its logo in the header and the browser tab, the line under its name, its accent
      // colour in each theme and its typeface. Each empty keeps what the shop is drawn with (the tree, Manrope, walnut).
      // The built-in look the customer pages wear; empty is Workshop, the look the shop was drawn with.
      choice("look", "Look", { workshop: "Workshop", soft: "Soft", editorial: "Editorial", poster: "Poster" }, opt),
      picture("logo", "Logo"),
      text("tagline", 60, "Tagline", opt),
      // A colour as #rrggbb. The shop darkens it until white text on it reads (AA); the dark theme's, when left empty,
      // is worked out from it, and one entered is lightened until it reads on the dark pages.
      text("accent", 7, "Accent colour", opt),
      text("accent_dark", 7, "Accent colour, dark theme", opt),
      choice("font", "Typeface", { manrope: "Manrope (as shipped)", system: "The device's own", serif: "Serif", rounded: "Rounded" }, opt),
      // ── reviews ──
      // Off on an updated install until the owner turns it on; a new install's row is written with it on (`SEEDS`).
      bool("reviews_on", "Ask customers for a review", false),
      // The shop's pages show the studio's published reviews. Off, Adminium serves none of them and publishes none.
      bool("reviews_public", "Show reviews on the shop", true),
      // How a new review goes out: checked first (an updated install, as its customers were told), or published at once
      // with what the filter flags held for the studio (a new install's, `SEEDS`), or published at once.
      choice("reviews_publish", "New reviews", REVIEW_MODES, { default: "check" }),
      // Whether the owner has answered the Reviews screen's one-time note offering "publish at once". Yes on a new
      // install, which starts there.
      bool("reviews_publish_asked", "Asked how new reviews go out", false),
      // When the switch was last turned on: a review taken before it was taken while the shop showed none, and is not
      // offered for publishing. Empty: on since the install.
      at("reviews_public_since", "Reviews shown since", { ...opt, rules: { personal: false, ...stamp("now", { column: "reviews_public", values: [true] }) } }),
      // The studio's own page on a review site, offered to everyone who sent a review, whatever their stars.
      text("review_link", 400, "Review us elsewhere (link)", { ...opt, rules: { personal: false, validation: { format: "url" } } }),
      ...HOME_SETTINGS,
      ...THEME_SETTINGS,
      ...LEGAL_SETTINGS,
    ],
  },
  ...THEME_LISTS,
  {
    ref: "machines",
    label: l("Machine"),
    labelPlural: l("Machines"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      choice("kind", "Kind", MACHINE_KINDS),
      text("detail", 120, "Detail", opt),
      text("icon", 32, "Icon", opt),
      // How long one sheet, one print or one firing keeps the machine: what a batch books it for, a sheet at a time.
      int("run_minutes", "A run takes (min)", { default: 60, rules: { validation: { min: 1, max: 1440 } } }),
      // What the cut list tells the bench: the machine's power and its settings for a run, as the studio writes them.
      text("power", 16, "Power", opt),
      text("cut_settings", 120, "Cut settings", opt),
      text("engrave_settings", 120, "Engrave settings", opt),
      text("air_settings", 120, "Air", opt),
      // What the machine does, in a sentence for the shop's About page: a machine without one is not shown there.
      text("shop_note", 200, "What it does, on the About page", opt),
      bool("active", "In use", true),
      int("position", "Position", opt),
    ],
  },
  {
    ref: "materials",
    label: l("Material"),
    labelPlural: l("Materials"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      // Walnut, ply, slate, PLA: what the product page and the care notes call it.
      text("family", 32, "Material"),
      choice("group", "Kind of stock", { sheet: "Sheet stock", blank: "Blanks", filament: "Filament", glaze: "Glaze" }),
      num("thickness_mm", 1, "Thickness (mm)", opt),
      text("size_note", 80, "Size", opt),
      // A sheet's size: what the batch sheet packs its pieces onto.
      int("sheet_w_mm", "Sheet width (mm)", { ...opt, rules: { validation: { min: 1, max: 5000 } } }),
      int("sheet_h_mm", "Sheet height (mm)", { ...opt, rules: { validation: { min: 1, max: 5000 } } }),
      choice("unit", "Counted in", { sheets: "Sheets", blanks: "Blanks", g: "Grams", tubs: "Tubs" }),
      fk("machine_id", "machines", "Machine", opt),
      text("tint", 16, "Tint", opt),
      // What is on the shelf and what batches have spoken for: from the stock movements.
      figure("on_hand", "decimal", "On hand", { rollup: { from: "stock_movements", via: "material_id", sum: "on_hand_change" } }, 2),
      figure("committed", "decimal", "Committed", { rollup: { from: "stock_movements", via: "material_id", sum: "committed_change" } }, 2),
      figure("available", "decimal", "Available", { formula: { sub: [{ coalesce: ["on_hand", 0] }, { coalesce: ["committed", 0] }] } }, 2),
      num("reorder_at", 2, "Reorder at", opt),
      num("cost", 4, "Cost a unit", opt),
      text("care", 600, "Looking after it", opt),
      bool("active", "In use", true),
      int("position", "Position", opt),
    ],
  },
  {
    // The shop's own categories, as many as the studio wants: the shop's filter lists them by position, each with a
    // product in the shop. The slug is the category's name in the shop's address (`?category=coasters`).
    ref: "categories",
    label: l("Category"),
    labelPlural: l("Categories"),
    keyField: "name",
    columns: [
      id,
      text("name", 80, "Name"),
      text("slug", 64, "Name in the shop's address", { unique: true, rules: { normalize: "trim" } }),
      int("position", "Position", opt),
      picture("picture", "Picture"),
    ],
  },
  {
    ref: "products",
    label: l("Product"),
    labelPlural: l("Products"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      // One of the shop's own categories; a product with none is in the shop under "Everything" only.
      fk("category_id", "categories", "Category", opt),
      text("unit", 32, "Sold as"),
      // A set of four coasters is four pieces: a customising feature is priced a piece.
      int("pieces", "Pieces a unit", { default: 1, rules: { validation: { min: 1, max: 100 } } }),
      price("price", "Price", { rules: { validation: { min: 0 } } }),
      // Studio days from the order coming in to the piece going in the post.
      int("lead_days", "Lead (studio days)", { default: 3, rules: { validation: { min: 0, max: 60 } } }),
      choice("machine_kind", "Made on", MACHINE_KINDS),
      fk("material_id", "materials", "Material", opt),
      int("grams", "Weight a unit (g)", { default: 100, rules: { validation: { min: 0, max: 30000 } } }),
      // How much of its material one unit takes, in the material's own unit: a share of a sheet, one blank, grams of filament.
      num("stock_per_unit", 3, "Stock a unit takes", { ...opt, rules: { validation: { min: 0, max: 100000 } } }),
      text("size_text", 64, "Size", opt),
      int("width_mm", "Width (mm)", opt),
      int("height_mm", "Height (mm)", opt),
      text("finish_label", 32, "The finish is called", opt),
      text("made_from", 400, "Made from", opt),
      text("finished_with", 400, "Finished with", opt),
      text("care", 400, "Care", opt),
      text("icon", 32, "Icon", opt),
      picture("photo", "Photo"),
      // Words on a plain piece: whether it takes them, how many, and what the shopper is told.
      bool("takes_lettering", "Takes lettering", false),
      int("lettering_limit", "Lettering up to (characters)", { ...opt, rules: { validation: { min: 1, max: 80 } } }),
      text("lettering_prompt", 120, "Lettering prompt", opt),
      text("lettering_hint", 400, "Lettering hint", opt),
      // The Customiser's base this product is made on: set, the product page opens "Customise".
      link("base_id", "bases", "Customiser base"),
      bool("published", "In the shop", true),
      // The owner's picks for the home page's featured pieces; with none picked the home shows the newest four.
      { ref: "featured", type: "bool", nullable: true, label: l("Featured on the home page") },
      int("position", "Position", opt),
      // Product safety (GPSR): who made it and how to use it safely, in the studio's own words, under the care text.
      text("safety", 1000, "Safety and maker", { ...opt, rules: { personal: false } }),
    ],
    retired: [CATEGORY_RETIRED],
  },
  {
    // One table for every option of a product: its materials, sizes, finishes, priced customising features and quantity breaks.
    ref: "options",
    label: l("Option"),
    labelPlural: l("Options"),
    keyField: "name",
    unique: [["product_id", "kind", "code"]],
    columns: [
      id,
      fk("product_id", "products", "Product"),
      choice("kind", "Kind", OPTION_KINDS),
      text("code", 32, "Code", { rules: { normalize: "trim" } }),
      text("name", 80, "Name"),
      // A material, size or finish: the difference to the product's price. A feature: its price a piece.
      price("price", "Price", { default: 0 }),
      fk("material_id", "materials", "Material", opt),
      text("swatch", 16, "Swatch", opt),
      // A feature names the Customiser's feature it pays for, by its code, which the design check compares.
      text("feature_code", 40, "Feature code", { ...opt, rules: { requiredWhen: { column: "kind", in: ["feature"] } } }),
      link("feature_id", "features", "Customiser feature"),
      // A break: from how many, and the percentage off.
      int("min_qty", "From (quantity)", { ...opt, rules: { validation: { min: 1, max: 1000 }, requiredWhen: { column: "kind", in: ["break"] } } }),
      num("percent_off", 2, "Off (%)", { ...opt, rules: { validation: { min: 0, max: 90 } } }),
      bool("active", "Offered", true),
      // Where a line's quantity break is picked from: an offered break's quantity, and empty on any other option (one
      // switched off, or a material, size, finish or feature with a quantity typed on it), so the band never picks it.
      figure("break_from", "int", "Break picked from (quantity)", { formula: BREAK_FROM }),
      int("position", "Position", opt),
    ],
  },
  {
    ref: "postage_services",
    label: l("Postage service"),
    labelPlural: l("Postage services"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      text("detail", 160, "What it says", opt),
      bool("tracked", "Tracked", false),
      // The DHL product this service books when DHL shipping is on.
      text("dhl_product", 32, "DHL product", opt),
      bool("active", "Offered", true),
      int("position", "Position", opt),
      // A delivery abroad: the one country it goes to, as a two-letter code. "Countries we deliver to" makes it with its
      // one price, and an order that names it is going there. Empty, and not abroad, for the studio's own post.
      text("country", 2, "Delivers to", { ...opt, rules: { personal: false } }),
      { ...bool("abroad", "Goes abroad", false), rules: { changes: [{ to: [true], while: { column: "both_ways", in: [0] } }] } },
      // Brought by the studio itself: offered while Deliveries is there, and an order that names it is a stop there once
      // it is ready. Never abroad too: `both_ways` is worked out before either is judged.
      { ...bool("own_van", "Our own van", false), rules: { changes: [{ to: [true], while: { column: "both_ways", in: [0] } }] } },
      // Where it goes: beginnings of postcodes, "37, BS3". Empty, it goes everywhere at home.
      text("van_area", 400, "Postcodes the van goes to", { ...opt, rules: { personal: false } }),
      figure("both_ways", "int", "Abroad and van at once", { formula: { if: [{ and: [{ eq: ["abroad", true] }, { eq: ["own_van", true] }] }, 1, 0] } }),
    ],
  },
  {
    ref: "postage_rates",
    label: l("Postage rate"),
    labelPlural: l("Postage rates"),
    keyField: "min_grams",
    unique: [["service_id", "min_grams"]],
    columns: [
      id,
      fk("service_id", "postage_services", "Service"),
      int("min_grams", "From (g)", { default: 0, rules: { validation: { min: 0 } } }),
      int("max_grams", "Up to (g)", { ...opt, rules: { validation: { min: 0 } } }),
      price("price", "Price", { rules: { validation: { min: 0 } } }),
    ],
  },
  {
    ref: "closures",
    label: l("Closure"),
    labelPlural: l("Closures"),
    keyField: "reason",
    columns: [
      id,
      // The public holiday from Holiday calendars this closure was added for ("Add as a closure" in the studio
      // writes its day and name in; they stay the studio's to change).
      { ref: "holiday_id", type: "int", nullable: true, label: l("Public holiday"), rules: { addOnLink: { addOn: HOLIDAYS, table: "holidays" } } },
      date("from_date", "From"),
      date("to_date", "To"),
      text("reason", 120, "Reason", opt),
      // Switched off, a closure is kept but no longer closes the studio.
      bool("active", "In effect", true),
    ],
  },
  {
    ref: "customers",
    label: l("Customer"),
    labelPlural: l("Customers"),
    keyField: "email",
    columns: [
      id,
      text("email", 254, "E-mail", { ...opt, unique: true, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      text("name", 80, "Name", opt),
      language("language"),
      // "News from the workshop": kept in step with Adminium's consent log, set by the tick at checkout.
      bool("may_email", "News from the workshop", false),
      at("forgotten_at", "Details deleted", opt),
      at("created_at", "First order", { ...opt, rules: stamp("now", onCreate) }),
      // What the studio's Customers screen shows of them: how many orders, and what they were charged in all. A
      // cancelled order is neither: it is left out from the moment it is cancelled (`cancelled_at` is stamped then).
      figure("order_count", "int", "Orders", { rollup: { from: "orders", via: "customer_id", count: true, unlessSet: "cancelled_at" } }),
      money("spent", "Charged in all", { rollup: { from: "orders", via: "customer_id", sum: "total", unlessSet: "cancelled_at" } }),
    ],
  },
  {
    ref: "orders",
    keep: KEPT_FOR_TAX,
    label: l("Order"),
    labelPlural: l("Orders"),
    keyField: "number",
    states: {
      column: "status",
      initial: "placed",
      moves: {
        placed: ["making", "cancelled"],
        // On to posted from the bench only where the van had handed it over all the same: it was taken back too late.
        making: ["ready", "cancelled", { to: "posted", requires: { where: [{ column: "in_person", eq: 1 }] } }],
        ready: ["posted", "making"],
      },
      // The address is held by a guard of its own (`address_open`): one that left with the studio's van may still be put right.
      lock: { when: ["posted", "cancelled"], except: ["link_stopped", "tracking", "carrier", "label_tracking", "label_carrier", "number_told_at", ...HEARD, ...VAN_ADDRESS] },
    },
    postings: VAN_ON_ORDERS,
    columns: [
      id,
      int("number_seq", "Number (running)", { ...opt, rules: { sequence: { gapless: true, startSetting: setting("first_order_number") } } }),
      text("number", 16, "Number", { ...opt, unique: true, rules: { format: { from: "number_seq", prefixSetting: setting("ref_prefix") } } }),
      // The number as a typed code is read: what "Something's wrong" finds the order by.
      text("number_code", 16, "Number as typed", { ...opt, unique: true, rules: { formula: { join: ["number", " "] }, normalize: "code" } }),
      choice("status", "Status", ORDER_STATUSES, {
        default: "placed",
        tones: { placed: "info", making: "warn", ready: "accent", posted: "pos", cancelled: "danger" },
      }),
      // Who it goes to: the shopper's own details, kept with the order. The address is kept trimmed and in lower
      // case, as the customer's is, so a problem typed in another case still finds the order.
      text("name", 80, "Name", { semantic: "name", rules: whileOpen }),
      text("email", 254, "E-mail", { semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      text("address_line1", 120, "Address", { rules: whileOpen }),
      text("address_line2", 120, "Address, second line", { ...opt, rules: whileOpen }),
      text("town", 80, "Town", { rules: whileOpen }),
      text("postcode", 16, "Postcode", { rules: whileOpen }),
      // Where the parcel goes, as a two-letter code: where its delivery goes, or else the studio's own country. A
      // shopper never types it, so a parcel cannot be priced for one country and sent to another.
      text("country", 2, "Country", { ...opt, rules: { copy: { via: "service_id", from: "country", mode: "default" }, default: { from: setting("home_country") } } }),
      // Whether the order's delivery leaves the country: a carrier needs a phone number for those.
      { ref: "abroad", type: "bool", nullable: true, label: l("Going abroad"), rules: { copy: { via: "service_id", from: "abroad", mode: "always" } } },
      // Given at checkout for a parcel abroad, for the carrier; or, if they like, for the driver of the studio's own
      // van. Nothing else is done with it, and no public read shows it.
      text("phone", 32, "Phone", { ...opt, rules: { requiredWhen: { column: "abroad", in: [true] }, validation: { format: "phone" }, ...whileOpen } }),
      text("note", 200, "Note for the studio", opt),
      language("language"),
      fk("customer_id", "customers", "Customer", opt),
      // The postage service the shopper picked, and its rate for the parcel's weight.
      fk("service_id", "postage_services", "Postage"),
      figure("item_count", "int", "Items", { rollup: { from: "order_lines", via: "order_id", sum: "qty" } }),
      // The parcel's weight: its pieces and the packing, as the settings say it weighs.
      // How many of its lines are made with the buyer's words or design, and 1 when any is: the e-mail's line about them.
      { ...figure("own_words_lines", "int", "Lines with the customer's words", { personal: false, rollup: { from: "order_lines", via: "order_id", sum: "own_words" } }), hidden: true },
      { ...figure("with_own_words", "int", "Has the customer's words", { personal: false, formula: ONE_IF({ gt: [{ coalesce: ["own_words_lines", 0] }, 0] }) }), hidden: true },
      figure("pieces_weight_g", "int", "Pieces' weight (g)", { rollup: { from: "order_lines", via: "order_id", sum: "weight_g" } }),
      figure("packing_g", "int", "Packing (g)", { default: { from: setting("packaging_grams") } }),
      figure("weight_g", "int", "Weight (g)", { formula: { add: [{ coalesce: ["pieces_weight_g", 0] }, { coalesce: ["packing_g", 0] }] } }),
      fk("postage_rate_id", "postage_rates", "Postage rate", {
        ...opt,
        rules: { band: { table: "postage_rates", min: "min_grams", max: "max_grams", value: "weight_g", scope: [{ column: "service_id", equals: "service_id" }], over: "refuse" } },
      }),
      money("postage", "Postage", { copy: { via: "postage_rate_id", from: "price", mode: "always" } }),
      money("pieces_total", "Pieces", { rollup: { from: "order_lines", via: "order_id", sum: "line_total" } }),
      money("total", "Total", { formula: { add: [{ coalesce: ["pieces_total", 0] }, { coalesce: ["postage", 0] }] } }),
      // The studio's prices include any tax: nothing is added on top. The rate is the one the order was placed with; the
      // figure is the VAT in its total, and the receipt's two rows above it are before tax, so the three add up.
      num("vat_rate", 2, "VAT (%)", { ...opt, rules: { personal: false, default: { from: setting("vat_rate") } } }),
      money("tax", "Tax", { formula: VAT_IN_TOTAL }),
      { ...money("receipt_postage", "Postage before tax", { personal: false, formula: withoutVat("postage") }), hidden: true },
      { ...money("receipt_pieces", "Pieces before tax", { personal: false, formula: { sub: [{ coalesce: ["total", 0] }, { add: [{ coalesce: ["tax", 0] }, { coalesce: ["receipt_postage", 0] }] }] } }), hidden: true },
      // What its amounts are in, also after the studio has changed its currency: e-mails and papers read it on the row.
      { ...text("placed_in", 3, "Currency when it was placed", { ...opt, rules: { personal: false, default: { from: "connection.currency" } } }), hidden: true },
      { ...text("paid_in", 3, "Currency it was paid in", { ...opt, rules: { personal: false, rollup: { from: "payments", via: "order_id", latest: { of: "currency", by: "paid_at" } } } }), hidden: true },
      text("currency", 3, "Currency", { ...opt, rules: { personal: false, formula: ITS_CURRENCY } }),
      at("placed_at", "Placed", { ...opt, rules: stamp("now", onCreate) }),
      // The day the last of its pieces goes in the post: its latest line's.
      date("post_by", "Post by", { ...opt, rules: { rollup: { from: "order_lines", via: "order_id", latest: { of: "post_by", by: "post_by" } } } }),
      at("posted_at", "Posted", { ...opt, rules: stamp("now", onState("status", "posted")) }),
      text("posted_by", 80, "Posted by", { ...opt, rules: stamp("user-name", onState("status", "posted")) }),
      // What the shopper is told, once staff hand the parcel over: a bought label's number and company, copied here then.
      text("tracking", 64, "Tracking number", opt),
      text("carrier", 80, "Carrier", opt),
      // What a bought label says, written by Adminium at purchase. Staff only: buying a label tells the shopper nothing.
      text("label_tracking", 64, "Label's tracking number", opt),
      text("label_carrier", 80, "Label's carrier", opt),
      // Staff told the shopper a parcel's new number: stamping it sends the short e-mail.
      at("number_told_at", "Told of a new number", opt),
      at("cancelled_at", "Cancelled", { ...opt, rules: stamp("now", onState("status", "cancelled")) }),
      text("cancel_reason", 160, "Why it was cancelled", opt),
      // The order's own link, e-mailed to the shopper: no staff screen reads or copies it.
      text("link_token", 16, "Link code", { ...opt, rules: { code: { length: 16, hiddenFromStaff: true } } }),
      // The link works for a year after the order.
      at("link_expires", "Link works until", { ...opt, rules: stamp({ moment: { column: "placed_at", plus: { days: 365 } } }, { columns: ["placed_at"] }) }),
      bool("link_stopped", "Link stopped", false),
      // The shopper's retry key: a retried order lands on the same row.
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // The tick the shopper gave at checkout: theirs, written by nobody else.
      bool("may_email", "News from the workshop", false),
      // ── paying online ──
      // Asked at checkout by the shop's page while the studio takes payments online. An order placed with payments off
      // reads as it always did: the studio sends an invoice, and nothing here is asked of it.
      bool("pay_online", "Asked to pay online", false),
      // "Take payment before making", as the studio's setting stood when the order was placed. The owner may untick it.
      { ref: "waits_pay", type: "bool", nullable: true, label: l("Payment before making"), rules: { default: { from: setting("pay_first") } } },
      figure("pay_mode", "int", "How it is paid", { formula: PAY_MODE }),
      // The money taken for it online, and what was given back; a refund never asks for the money again.
      money("paid", "Paid", { rollup: { from: "payments", via: "order_id", sum: "amount" } }),
      money("refunded", "Refunded", { rollup: { from: "payments", via: "order_id", sum: "refunded" } }),
      money("pay_due", "To pay", { formula: PAY_DUE }),
      at("paid_at", "Paid at", { ...opt, rules: { rollup: { from: "payments", via: "order_id", latest: { of: "paid_at", by: "paid_at" } } } }),
      // Whether the bench waits for the payment: every line's move onto the machine asks it (`order_lines.states`).
      figure("pay_hold", "int", "Waiting for payment", { formula: PAY_HOLD }),
      figure("mode_free", "int", "Paid online, made at once", { formula: ONLY_MODE(1) }),
      figure("mode_hold", "int", "Paid online, made once paid", { formula: ONLY_MODE(2) }),
      // An order that waits for its payment is made from the day it is paid: its post-by counts from then, its
      // longest piece's studio days after the payment came in, worked out again when the payment lands.
      figure("lead_max", "int", "Longest lead (studio days)", { rollup: { from: "order_lines", via: "order_id", latest: { of: "lead_days", by: "lead_days" } } }),
      date("paid_post_by", "Post by, from the payment", {
        ...opt,
        rules: stamp(
          {
            addWorkingDays: {
              from: "paid_at",
              days: "lead_max",
              weekdays: STUDIO_DAYS,
              cutoff: CUTOFF,
              closures: { table: "closures", from: "from_date", to: "to_date", active: "active" },
            },
          },
          { columns: ["paid_at", "lead_max"] },
        ),
      }),
      // The studio day after the order came in: the one reminder of an unpaid order goes then.
      date("remind_on", "Payment reminder", {
        ...opt,
        rules: stamp(
          { addWorkingDays: { from: "now", days: 1, weekdays: STUDIO_DAYS, cutoff: CUTOFF, closures: { table: "closures", from: "from_date", to: "to_date", active: "active" } } },
          onCreate,
        ),
      }),
      // The legal texts the checkout showed and the shopper accepted with the order button: a published version (the
      // foreign key holds it to a real one), and the moment, stamped by Adminium. Written by the shop's checkout only.
      fk("legal_version_id", "legal_versions", "Terms accepted", opt),
      at("terms_accepted_at", "Terms accepted at", { ...opt, rules: { stamp: { set: "now", on: { column: "legal_version_id", filled: true }, strict: true } } }),
      // From 0.2.13 Adminium keeps the legal texts: the version the checkout showed, accepted with the order button.
      // Adminium keeps that version's id (only the newest, or the one it replaced within two hours), stamps the moment,
      // and marks a version it took for the shopper (an old tab). Written once, never by the studio. An order placed
      // before keeps `legal_version_id` above.
      { ref: "legal_version", type: "text", maxLength: 30, nullable: true, label: l("Legal texts version"), rules: { legalVersion: { acceptedAt: "legal_accepted_at", assumed: "legal_assumed" } } },
      at("legal_accepted_at", "Legal texts accepted at", opt),
      { ref: "legal_assumed", type: "bool", nullable: true, label: l("Legal texts taken for the shopper") },
      // ── the review request ──
      // Where it was made: through the shop's own pages, or by staff (the dashboard). Adminium's, never typed. Empty on
      // an order from before, which is never asked.
      choice("channel", "Made", { online: "Online", desk: "By staff" }, { ...opt, rules: { personal: false, stamp: { set: { byOrigin: { public: "online", staff: "desk" } }, on: onCreate, strict: true } } }),
      // Set when it is written, so an order from before the update (empty) is never asked for a review.
      at("review_ask_from", "Review request possible from", { ...opt, rules: { personal: false, stamp: { set: "now", on: onCreate, strict: true } } }),
      // An order made by staff is asked only when they told the buyer about the review e-mail (said when it is made).
      bool("told_reviews", "Told about the review e-mail", false),
      // The checkout's box, "Don't ask me to review this order": the shopper's own, for this order only.
      bool("no_review_request", "No review request", false),
      // Whether the customer proved who they are when the order was made: signed in with their code at the checkout, or
      // named by staff on the dashboard. Yes lets the order's own link take a review; a guest's typed address proves
      // nothing. Empty on an order from before, which its own link never reviews.
      { ref: "customer_proved", type: "bool", nullable: true, label: l("Signed in when ordering"), rules: { personal: false, stamp: { set: { proved: "customer_id" }, on: onCreate, strict: true } } },
      // The line a review request is about: the dearest of the order, a cancelled piece left out.
      { ref: "line_id", type: "int", nullable: true, label: l("Line a review is asked for"), rules: { personal: false, rollup: { from: "order_lines", via: "order_id", latest: { of: "id", by: "line_total" }, unlessSet: "cancelled_at" } } },
      // 1 when the order may be asked for a review: written after the update, a customer's, with a piece, not refused,
      // and made online or by staff who told the buyer. What both review e-mails wait on.
      { ref: "review_ask", type: "int", nullable: true, label: l("Asked for a review"), rules: { personal: false, formula: REVIEW_ASK } },
      // ── our own van ──
      // Brought by the studio itself, as the postage service said when the order was placed.
      { ref: "by_van", type: "bool", nullable: true, label: l("Our own van"), rules: { personal: false, copy: { via: "service_id", from: "own_van", mode: "always" } } },
      // The van's day, the studio's closures left out: its first after the day the last piece is to be ready (each piece
      // works out its own when it is ordered) or, of an order made once it is paid, after that day; and, once the order
      // is ready, its first after that.
      date("est_van_day", "Van's day, if made in time", { ...opt, rules: { rollup: { from: "order_lines", via: "order_id", latest: { of: "est_van_day", by: "est_van_day" } } } }),
      date("paid_van_after", "Van's day counted from, from the payment", { ...opt, rules: stamp(dayAfter("paid_post_by"), { columns: ["paid_at", "lead_max"] }) }),
      date("paid_van_day", "Van's day, from the payment", { ...opt, rules: stamp(vanDays("paid_van_after"), { columns: ["paid_at", "lead_max"] }) }),
      // Counted from its last piece and not written with the order's own move: Deliveries is told this day, and a save that
      // changes what it is told is refused while Deliveries is switched off, when an order must still be made ready.
      // (Nothing is before midnight, so "before 00:00" is never today: the van's next day after that one.)
      at("last_made_at", "Last piece made", { ...opt, rules: { rollup: { from: "order_lines", via: "order_id", latest: { of: "made_at", by: "made_at" } } } }),
      date("van_day", "Van's day", { ...opt, rules: stamp(vanDays("last_made_at", "00:00"), { columns: ["last_made_at"] }) }),
      // What Deliveries says of its stop, and the receipt of the posting that made it: Adminium's to write.
      { ref: VAN_RECEIPT, type: "int", nullable: true, label: l("Handed to Deliveries"), rules: { personal: false } },
      choice("delivery_state", "Delivery", DELIVERY_STATES, { ...opt, rules: { personal: false }, tones: { waiting: "neutral", planned: "info", on_way: "accent", in_doubt: "warn", delivered: "pos", failed: "danger", withdrawn: "neutral", cancelled: "neutral" } }),
      int("delivery_stage", "How far the delivery is", { ...opt, rules: { personal: false } }),
      at("delivered_at", "Delivery ended", { ...opt, rules: { personal: false } }),
      // `door`, `neighbour`, `left`, `counter`, how much of it ("3/6"), a reason's code, or the studio's own words for a reason of its own.
      text("delivery_note", 120, "How the delivery ended", { ...opt, rules: { personal: false } }),
      at("window_from", "Delivery from", { ...opt, rules: { personal: false } }),
      at("window_to", "Delivery until", { ...opt, rules: { personal: false } }),
      date("delivery_day", "Day of the round", { ...opt, rules: { personal: false } }),
      date("again_on", "Comes again on", { ...opt, rules: { personal: false } }),
      // The same end as a figure, for the shopper's page: a reason the studio wrote for itself stays with the studio.
      figure("delivery_how", "int", "How the delivery ended (figure)", { personal: false, formula: DELIVERY_HOW }),
      // For its e-mails, which name the van's day of an order the studio brings itself and the day any other is posted.
      // (Several figures, for a block of an e-mail asks one thing: there, or not there.)
      figure("van_order", "int", "Goes with our own van", { personal: false, formula: ONE_IF(BY_VAN) }),
      figure("van_free", "int", "Our own van, made at once", { personal: false, formula: ONE_IF({ and: [BY_VAN, { eq: ["pay_mode", 1] }] }) }),
      figure("van_hold", "int", "Our own van, made once paid", { personal: false, formula: ONE_IF({ and: [BY_VAN, { eq: ["pay_mode", 2] }] }) }),
      figure("post_free", "int", "By post, made at once", { personal: false, formula: { if: [BY_VAN, NOTHING, ONLY_MODE(1)] } }),
      figure("post_hold", "int", "By post, made once paid", { personal: false, formula: { if: [BY_VAN, NOTHING, ONLY_MODE(2)] } }),
      // 1 while Deliveries has the order and tells the customer: the studio's own "posted" e-mail then stays unsent.
      figure("van_tells", "int", "Deliveries tells the customer", { personal: false, formula: VAN_TELLS }),
      // 1 while the address may be corrected, and once the van has handed the order over: what the guard on the address
      // and the move above read.
      figure("address_open", "int", "Address may be corrected", { personal: false, formula: ADDRESS_OPEN }),
      figure("in_person", "int", "Handed over by the van", { personal: false, formula: { if: [{ and: [BY_VAN, stageIs(VAN.delivered)] }, 1, 0] } }),
      // When the van set off with it: its pieces are posted from then on (`order_lines.states.timed`).
      at("van_left_at", "Left with our own van", { ...opt, rules: { personal: false } }),
    ],
  },
  {
    ref: "order_lines",
    keep: KEPT_FOR_TAX,
    label: l("Order line"),
    labelPlural: l("Order lines"),
    // A line is named by the code on its label, its order's number and its place on it ("BR-2291/1"): two orders'
    // lines of the same product read apart.
    keyField: "label_code",
    states: {
      column: "stage",
      initial: "make",
      moves: {
        // A line with words or a design goes to the bench only once its proof is approved.
        // And, for an order that takes payment before making, once the order is paid.
        make: [{ to: "making", requires: { where: [{ column: "proof_ok", eq: 1 }], linked: [{ via: "order_id", where: [{ column: "pay_hold", eq: 0 }] }] } }, "cancelled"],
        making: ["finishing", "ready", { to: "make", roles: ["owner", "maker"] }],
        finishing: ["ready", { to: "make", roles: ["owner", "maker"] }],
        ready: ["posted", { to: "make", roles: ["owner", "maker"] }],
      },
      // An order the studio's own van set off with is posted by Adminium, and its pieces after it.
      timed: [{ from: "ready", to: "posted", at: { column: "van_left_at" } }],
    },
    check: { by: { addOn: CUSTOMISER }, design: "design_id", paid: { table: "order_line_features", via: "line_id", feature: "feature" } },
    postings: [DESIGN_POSTING, ...VAN_ON_LINES],
    // A posted piece may be reviewed once, by its customer, kept by Forms & surveys. Only an order the studio
    // may ask (`review_ask`, which holds the posting too), so an order from before the update is never reviewed.
    review: {
      by: { addOn: "forms" },
      needs: "reviews",
      about: { link: "product_id", name: "product_name", detail: "summary" },
      when: { path: ["order_id", "review_ask"], in: [1] },
      person: ["order_id", "customer_id"],
      // A guest's order typed in somebody's address proves nothing: its own link reviews only a proved order.
      proved: ["order_id", "customer_proved"],
      shownName: { full: "name" },
      stamp: "reviewed_at",
      // How it goes out, as the studio's settings say when it is taken: checked first, published at once with flagged
      // ones held, or published at once; none while the shop shows no reviews.
      publish: { mode: { table: "settings", column: "reviews_publish" }, site: { table: "settings", column: "reviews_public" } },
    },
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      // The order's customer, so the words on the line are found with them (people.ts).
      fk("customer_id", "customers", "Customer", { ...opt, rules: { copy: { via: "order_id", from: "customer_id", mode: "always" } } }),
      // Its place on the order, numbered by Adminium per order however the line is made (the shop's order, the
      // dashboard): the label code reads "BR-2291/2", never "BR-2291" for every line added by hand.
      int("position", "Position", { ...opt, rules: { sequence: { gapless: true, scope: "order_id", sample: true } } }),
      fk("product_id", "products", "Product", { rules: { linkable: { where: [{ column: "published", eq: true }] } } }),
      text("product_name", 80, "Product name", { ...opt, rules: { copy: { via: "product_id", from: "name", mode: "always" } } }),
      int("qty", "Quantity", { default: 1, rules: { validation: { min: 1, max: 50 } } }),
      // The product's own options, each held to the line's product.
      fk("material_id", "options", "Material", { ...opt, rules: { linkable: { where: [{ column: "kind", eq: "material" }, { column: "active", eq: true }], same: [{ column: "product_id", as: "product_id" }] } } }),
      fk("size_id", "options", "Size", { ...opt, rules: { linkable: { where: [{ column: "kind", eq: "size" }, { column: "active", eq: true }], same: [{ column: "product_id", as: "product_id" }] } } }),
      fk("finish_id", "options", "Finish", { ...opt, rules: { linkable: { where: [{ column: "kind", eq: "finish" }, { column: "active", eq: true }], same: [{ column: "product_id", as: "product_id" }] } } }),
      // Words on a plain piece, as the shopper wrote them.
      text("lettering", 80, "Lettering", opt),
      // The options' names as they were when the line was made, and the line in a few words: what its e-mail lists.
      text("material_name", 80, "Material name", { ...opt, rules: { copy: { via: "material_id", from: "name", mode: "always" } } }),
      text("size_name", 80, "Size name", { ...opt, rules: { copy: { via: "size_id", from: "name", mode: "always" } } }),
      text("finish_name", 80, "Finish name", { ...opt, rules: { copy: { via: "finish_id", from: "name", mode: "always" } } }),
      text("summary", 330, "In a few words", { ...opt, rules: { formula: { join: ["material_name", " · ", "size_name", " · ", "finish_name", " · ", "lettering"] } } }),
      // A design in the Customiser, found by its code: the shopper types the code, Adminium fills the link.
      text("design_code", 40, "Design code", opt),
      link("design_id", "designs", "Design", { lookup: { from: "design_code", table: { addOn: CUSTOMISER, table: "designs" }, column: "code" } }),
      { ...figure("own_words", "int", "With the customer's words", { personal: false, formula: OWN_WORDS }), hidden: true },
      // Its order's currency: an e-mail prints the line's price by its own row.
      { ...text("currency", 3, "Currency", { ...opt, rules: { personal: false, copy: { via: "order_id", from: "currency", mode: "always", follow: true } } }), hidden: true },
      // The price, copied from the product and its options as they were when the line was made.
      { ref: "unit_price", type: "decimal", scale: "currency", nullable: true, label: l("Price"), rules: { copy: { via: "product_id", from: "price", mode: "always" } } },
      money("material_delta", "Material difference", { copy: { via: "material_id", from: "price", mode: "always" } }),
      money("size_delta", "Size difference", { copy: { via: "size_id", from: "price", mode: "always" } }),
      money("finish_delta", "Finish difference", { copy: { via: "finish_id", from: "price", mode: "always" } }),
      money("base_each", "Each before the break", { formula: BASE_EACH }),
      // The product's quantity break, picked by Adminium from the quantity.
      fk("break_id", "options", "Quantity break", {
        ...opt,
        rules: { band: { table: "options", min: "break_from", value: "qty", scope: [{ column: "product_id", equals: "product_id" }] } },
      }),
      figure("percent_off", "decimal", "Off (%)", { copy: { via: "break_id", from: "percent_off", mode: "always" } }, 2),
      money("each", "Each", { formula: EACH }),
      figure("pieces_per_unit", "int", "Pieces a unit", { copy: { via: "product_id", from: "pieces", mode: "always" } }),
      figure("pieces", "int", "Pieces", { formula: { mul: ["qty", { coalesce: ["pieces_per_unit", 1] }] } }),
      money("features_each", "Features a piece", { rollup: { from: "order_line_features", via: "line_id", sum: "price" } }),
      money("features_total", "Features", { formula: FEATURES_TOTAL }),
      money("line_total", "Line total", { formula: LINE_TOTAL }),
      // One unit with its features: what a receipt prints as "each", so its quantity times it is the line's total.
      money("each_with_features", "Each with its features", { formula: EACH_WITH_FEATURES }),
      figure("grams", "int", "Weight a unit (g)", { copy: { via: "product_id", from: "grams", mode: "always" } }),
      figure("weight_g", "int", "Weight (g)", { formula: { mul: ["qty", { coalesce: ["grams", 0] }] } }),
      // What the line takes off the shelf, in its material's unit.
      figure("stock_per_unit", "decimal", "Stock a unit takes", { copy: { via: "product_id", from: "stock_per_unit", mode: "always" } }, 3),
      figure("stock_use", "decimal", "Stock it takes", { formula: { mul: ["qty", { coalesce: ["stock_per_unit", 0] }] } }, 3),
      // When the post-by is counted from, and how many studio days the product takes.
      at("placed_at", "Placed", { ...opt, rules: { copy: { via: "order_id", from: "placed_at", mode: "always" } } }),
      figure("lead_days", "int", "Lead (studio days)", { copy: { via: "product_id", from: "lead_days", mode: "always" } }),
      date("post_by", "Post by", {
        ...opt,
        rules: stamp(
          {
            addWorkingDays: {
              from: "placed_at",
              days: "lead_days",
              weekdays: STUDIO_DAYS,
              cutoff: CUTOFF,
              closures: { table: "closures", from: "from_date", to: "to_date", active: "active" },
            },
          },
          { columns: ["placed_at", "lead_days"] },
        ),
      }),
      // The first day of the studio's own van after that; the order takes its last piece's (`orders.est_van_day`).
      date("van_after", "Van's day counted from", { ...opt, rules: stamp(dayAfter("post_by"), { columns: ["placed_at", "lead_days"] }) }),
      date("est_van_day", "Van's day, if made in time", { ...opt, rules: stamp(vanDays("van_after"), { columns: ["placed_at", "lead_days"] }) }),
      choice("stage", "Stage", LINE_STAGE_LABELS, {
        default: "make",
        tones: { make: "info", making: "warn", finishing: "accent", ready: "pos", posted: "neutral", cancelled: "danger" },
      }),
      // The latest proof's answer, and whether the line may go to the bench.
      choice("proof_state", "Proof", { sent: "Waiting", approved: "Approved", change_asked: "Change asked", superseded: "Sent again" }, {
        ...opt,
        rules: { rollup: { from: "proofs", via: "line_id", latest: { of: "state", by: "version" } } },
      }),
      figure("proof_ok", "int", "Ready for the bench", { formula: PROOF_OK }),
      fk("batch_id", "batches", "Batch", opt),
      // The code on a piece's label: its order's number and its place on the order, "BR-2291/1".
      text("order_number", 16, "Order number", { ...opt, rules: { copy: { via: "order_id", from: "number", mode: "always" } } }),
      text("label_code", 24, "Label code", { ...opt, rules: { formula: { join: ["order_number", "/", "position"] } } }),
      // When the line last went on the bench and into finishing: the shopper's timeline shows each.
      at("started_at", "Started", { ...opt, rules: stamp("now", onState("stage", "making")) }),
      at("finishing_at", "Into finishing", { ...opt, rules: stamp("now", onState("stage", "finishing")) }),
      at("made_at", "Made", { ...opt, rules: stamp("now", onState("stage", "ready")) }),
      text("made_by", 80, "Made by", { ...opt, rules: stamp("user-name", onState("stage", "ready")) }),
      int("spoiled", "Spoiled and remade", { default: 0, rules: { validation: { min: 0 } } }),
      // When the line was cancelled: a cancelled piece is never the one a review request asks about.
      at("cancelled_at", "Cancelled", { ...opt, rules: { personal: false, ...stamp("now", onState("stage", "cancelled")) } }),
      // Stamped by Adminium when its review is taken: a line is reviewed once.
      at("reviewed_at", "Reviewed", opt),
      // What the driver of the studio's own van reads of a piece: what it is made of, never the words on it.
      text("made_of", 250, "Made of", { ...opt, rules: { personal: false, formula: { join: ["material_name", " · ", "size_name", " · ", "finish_name"] } } }),
      // When its order left with the van: the piece is posted then.
      at("van_left_at", "Left with our own van", { ...opt, rules: { personal: false, copy: { via: "order_id", from: "van_left_at", mode: "always", follow: true } } }),
    ],
  },
  {
    // The priced customising features a line pays for: one a row, each a flat price a piece.
    ref: "order_line_features",
    keep: KEPT_FOR_TAX,
    label: l("Feature on a line"),
    labelPlural: l("Features on lines"),
    keyField: "feature",
    unique: [["line_id", "option_id"]],
    columns: [
      id,
      fk("line_id", "order_lines", "Order line", { index: true }),
      fk("option_id", "options", "Option", {
        rules: { linkable: { where: [{ column: "kind", eq: "feature" }, { column: "active", eq: true }], same: [{ column: "product_id", as: "line_id.product_id" }] } },
      }),
      text("feature", 40, "Feature", { ...opt, rules: { copy: { via: "option_id", from: "feature_code", mode: "always" } } }),
      // The Customiser's feature itself, for the studio's screens: a link into an add-on is a person's to name,
      // never a copy. (It is also what lets the sample's rows for the Customiser carry a line's features.)
      link("feature_id", "features", "Customiser feature"),
      text("name", 80, "Name", { ...opt, rules: { copy: { via: "option_id", from: "name", mode: "always" } } }),
      money("price", "Price a piece", { copy: { via: "option_id", from: "price", mode: "always" } }),
    ],
  },
  {
    // A proof of a line: a picture of what will be made, numbered per line. The shopper approves it or asks for a change.
    ref: "proofs",
    label: l("Proof"),
    labelPlural: l("Proofs"),
    // A proof is named by its line's label code and its number on the line ("BR-2291/1 #3"), never by how it was drawn.
    keyField: "title",
    states: {
      column: "state",
      initial: "sent",
      moves: {
        sent: ["approved", "change_asked", "superseded"],
        change_asked: ["superseded"],
      },
      // A proof sent again answers the line's proof still out, in the same write, wherever it is made: the studio's
      // screens, the dashboard's Proofs page, an add-on. An approved proof stays approved.
      supersedes: { by: "line_id", from: ["sent", "change_asked"], to: "superseded" },
      // So a proof is made with its picture, at every door but history (an import, the sample): a new one supersedes
      // the proof the customer has, which only one they can look at and answer may do, and its "Sent" is when it went.
      create: { requires: { where: [{ column: "picture", isNull: false }] } },
    },
    columns: [
      id,
      // The order is the line's own: a proof can name no other.
      fk("order_id", "orders", "Order", { ...opt, rules: { copy: { via: "line_id", from: "order_id", mode: "always" } } }),
      fk("line_id", "order_lines", "Order line", { index: true }),
      // The line's customer, so the picture of their words and what they asked to change go with them (people.ts).
      fk("customer_id", "customers", "Customer", { ...opt, rules: { copy: { via: "line_id", from: "customer_id", mode: "always" } } }),
      int("version", "Proof", { ...opt, rules: { sequence: { gapless: true, scope: "line_id", sample: true } } }),
      // Kept in step with the line's: a line moved to another order renames its proofs.
      text("line_code", 24, "Label code", { ...opt, rules: { copy: { via: "line_id", from: "label_code", mode: "always", follow: true } } }),
      text("title", 40, "Reference", { ...opt, rules: { formula: { join: ["line_code", " #", "version"] } } }),
      choice("kind", "Drawn from", { lettering: "The lettering", design: "The Customiser design" }, { default: "lettering" }),
      // What the customer is shown: the lettering drawn here, or the Customiser's proof of the design's version copied
      // as it is, of the kinds and size that proof may be (a PDF among them, so this is a file, not a picture).
      { ref: "picture", type: "text", maxLength: 64, nullable: true, label: l("Picture"), rules: { file: { accept: [...PROOF_KINDS], maxBytes: PROOF_MAX_BYTES } } },
      // The language its order was placed in: its e-mails are written in it.
      { ...language("language"), rules: { copy: { via: "order_id", from: "language", mode: "always" } } },
      // The Customiser's version of the design this proof shows, when the line has one.
      link("design_version_id", "design_versions", "Design version"),
      text("note", 280, "Note to the customer", opt),
      choice("state", "Answer", { sent: "Waiting", approved: "Approved", change_asked: "Change asked", superseded: "Sent again" }, {
        default: "sent",
        tones: { sent: "info", approved: "pos", change_asked: "warn", superseded: "neutral" },
      }),
      // What the shopper asked to change, in their words.
      text("change_note", 400, "What to change", opt),
      at("sent_at", "Sent", { ...opt, rules: stamp("now", onCreate) }),
      text("sent_by", 80, "Sent by", { ...opt, rules: stamp("user-name", onCreate) }),
      at("answered_at", "Answered", { ...opt, rules: stamp("now", onState("state", "approved", "change_asked")) }),
      at("reminded_at", "Reminded", opt),
    ],
  },
  {
    ref: "commission_requests",
    label: l("Request"),
    labelPlural: l("Requests"),
    keyField: "ref",
    states: { column: "status", initial: "new", moves: { new: ["replied", "closed"], replied: ["closed"] } },
    columns: [
      id,
      int("ref_seq", "Reference (running)", { ...opt, rules: { sequence: { gapless: true } } }),
      text("ref", 16, "Reference", { ...opt, unique: true, rules: { format: { from: "ref_seq", prefix: "ASK-", pad: 4 } } }),
      choice("status", "Status", { new: "New", replied: "Replied", closed: "Closed" }, { default: "new", tones: { new: "info", replied: "accent", closed: "neutral" } }),
      text("name", 80, "Name", { semantic: "name" }),
      text("email", 254, "E-mail", { semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      language("language"),
      text("idea", 200, "What they would like"),
      // The material they named, if any, and when they need it, in their own words ("a date, or no rush").
      text("material", 32, "Material", opt),
      text("wanted_when", 80, "When they need it", opt),
      int("quantity", "How many", { ...opt, rules: { validation: { min: 1, max: 1000 } } }),
      date("wanted_by", "Wanted by", opt),
      text("budget", 80, "Budget", opt),
      text("staff_note", 400, "Studio note", opt),
      at("created_at", "Sent", { ...opt, rules: stamp("now", onCreate) }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
    ],
  },
  {
    ref: "problem_reports",
    label: l("Problem"),
    labelPlural: l("Problems"),
    keyField: "ref",
    states: { column: "status", initial: "new", moves: { new: ["handled"] } },
    columns: [
      id,
      int("ref_seq", "Reference (running)", { ...opt, rules: { sequence: { gapless: true } } }),
      text("ref", 16, "Reference", { ...opt, unique: true, rules: { format: { from: "ref_seq", prefix: "FIX-", pad: 4 } } }),
      choice("status", "Status", { new: "New", handled: "Handled" }, { default: "new", tones: { new: "warn", handled: "neutral" } }),
      // The order it is about, as the shopper typed it: it must be one of their own orders.
      text("order_ref", 16, "Order number", opt),
      fk("order_id", "orders", "Order", {
        ...opt,
        rules: { lookup: { from: "order_ref", table: "orders", column: "number_code", scope: [{ column: "email", equals: "email" }] } },
      }),
      text("name", 80, "Name", { semantic: "name" }),
      text("email", 254, "E-mail", { semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      language("language"),
      choice("what", "What went wrong", { damaged: "It arrived damaged", wrong: "Something is wrong on it", late: "It has not arrived", other: "Something else", mind: "They changed their mind" }),
      text("details", 200, "What happened"),
      text("staff_note", 400, "Studio note", opt),
      at("created_at", "Sent", { ...opt, rules: stamp("now", onCreate) }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
    ],
  },
  {
    // A batch: pieces of different orders cut, printed or fired together on one machine.
    ref: "batches",
    label: l("Batch"),
    labelPlural: l("Batches"),
    keyField: "label",
    states: { column: "state", initial: "planned", moves: { planned: ["running", "cancelled"], running: ["done"] } },
    columns: [
      id,
      text("label", 120, "Batch"),
      fk("machine_id", "machines", "Machine"),
      fk("material_id", "materials", "Material", opt),
      choice("state", "State", { planned: "Planned", running: "Running", done: "Done", cancelled: "Cancelled" }, {
        default: "planned",
        tones: { planned: "info", running: "warn", done: "pos", cancelled: "neutral" },
      }),
      num("sheets", 2, "Stock used", opt),
      figure("piece_count", "int", "Lines", { rollup: { from: "order_lines", via: "batch_id", count: true } }),
      text("note", 280, "Note", opt),
      at("started_at", "Started", { ...opt, rules: stamp("now", onState("state", "running")) }),
      text("started_by", 80, "Started by", { ...opt, rules: stamp("user-name", onState("state", "running")) }),
      at("done_at", "Done", { ...opt, rules: stamp("now", onState("state", "done")) }),
    ],
  },
  {
    ref: "machine_bookings",
    label: l("Machine booking"),
    labelPlural: l("Machine bookings"),
    keyField: "label",
    // A machine is booked by one row at a time: a booking that overlaps another on the same machine is refused.
    occupies: { resource: "machine_id", start: "starts_at", end: "ends_at" },
    columns: [
      id,
      fk("machine_id", "machines", "Machine"),
      fk("batch_id", "batches", "Batch", opt),
      choice("kind", "Kind", { run: "Run", upkeep: "Upkeep" }, { default: "run" }),
      text("label", 120, "What"),
      at("starts_at", "Starts", { rules: { venueLocal: true } }),
      at("ends_at", "Ends", { rules: { venueLocal: true } }),
      text("booked_by", 80, "Booked by", { ...opt, rules: stamp("user-name", onCreate) }),
    ],
  },
  {
    // How materials move when Inventory is not keeping them: a delivery in, a batch's use, a spoil, a count.
    ref: "stock_movements",
    label: l("Stock movement"),
    labelPlural: l("Stock movements"),
    keyField: "kind",
    postings: STOCK_POSTINGS,
    columns: [
      id,
      fk("material_id", "materials", "Material", { index: true }),
      choice("kind", "Kind", MOVEMENT_KINDS),
      num("qty", 2, "Amount", { ...opt, rules: { validation: { min: 0 } } }),
      // A count: what was on the shelf, and what the shelf was said to hold just before.
      num("counted", 2, "Counted", { ...opt, rules: { validation: { min: 0 }, requiredWhen: { column: "kind", in: ["count"] } } }),
      // A spoil: how many units of the line's product went wrong, and what one unit takes of the material.
      int("units", "Units spoiled", { ...opt, rules: { validation: { min: 1, max: 1000 } } }),
      figure("per_unit", "decimal", "Stock a unit takes", { copy: { via: "line_id", from: "stock_per_unit", mode: "always" } }, 3),
      figure("on_hand_before", "decimal", "On hand before", { copy: { via: "material_id", from: "on_hand", mode: "always" } }, 2),
      figure("on_hand_change", "decimal", "Change on hand", { formula: ON_HAND_CHANGE }, 2),
      figure("committed_change", "decimal", "Change committed", { formula: COMMITTED_CHANGE }, 2),
      // What a batch's sheets or a spoil took off the shelf, as an amount: what Inventory is told was used.
      figure("taken", "decimal", "Taken off the shelf", { formula: { sub: [0, { coalesce: ["on_hand_change", 0] }] } }, 3),
      fk("batch_id", "batches", "Batch", opt),
      fk("line_id", "order_lines", "Order line", opt),
      text("note", 200, "Note", opt),
      at("made_at", "When", { ...opt, rules: stamp("now", onCreate) }),
      text("made_by", 80, "By", { ...opt, rules: stamp("user-name", onCreate) }),
    ],
  },
  {
    // The money taken for an order online, one row a payment: written by Adminium alone when the shopper pays on the
    // payment service's page, its reference once. A refund given back is kept on its row. No role writes here.
    ref: "payments",
    keep: KEPT_FOR_TAX,
    label: l("Payment"),
    labelPlural: l("Payments"),
    keyField: "payment_ref",
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      { ref: "amount", type: "decimal", scale: "currency", default: 0, semantic: "money", label: l("Amount") },
      at("paid_at", "Paid at", opt),
      choice("method", "Way paid", { online: "Online" }, { default: "online" }),
      text("payment_ref", 64, "Payment reference", { ...opt, unique: true }),
      text("provider", 40, "Taken by", opt),
      text("currency", 3, "Currency", opt),
      { ref: "refunded", type: "decimal", scale: "currency", default: 0, semantic: "money", label: l("Refunded") },
      text("note", 200, "Note", opt),
    ],
  },
  WITHDRAWALS,
  LEGAL_VERSIONS,
  {
    ref: "messages",
    label: l("E-mail"),
    labelPlural: l("E-mails"),
    keyField: "kind",
    columns: [
      id,
      choice("kind", "Kind", KIND_NAMES),
      // `held`: a withdrawal receipt past the day's cap waits here until someone releases it (Adminium 0.3.86).
      choice("status", "Status", { queued: "Going out", sent: "Sent", failed: "Not sent", skipped: "Skipped", held: "Held" }, {
        default: "queued",
        tones: { queued: "info", sent: "pos", failed: "danger", skipped: "neutral", held: "warn" },
      }),
      text("to_address", 254, "Sent to", { ...opt, semantic: "email" }),
      text("language", 16, "Language", opt),
      fk("order_id", "orders", "Order", opt),
      // The line a review request is about: what its link reviews (copied from the order's own `line_id`).
      fk("line_id", "order_lines", "Order line", opt),
      fk("proof_id", "proofs", "Proof", opt),
      fk("request_id", "commission_requests", "Request", opt),
      fk("problem_id", "problem_reports", "Problem", opt),
      fk("customer_id", "customers", "Customer", opt),
      // B0: a cancellation's receipt, to the address the shopper typed.
      fk("withdrawal_id", "withdrawals", "Cancellation", opt),
      at("due", "Due", opt),
      at("created_at", "Created", { ...opt, rules: stamp("now", onCreate) }),
      at("sent_at", "Sent", opt),
      text("error", 500, "What went wrong", opt),
      text("repeat_key", 64, "Resend key", opt),
      choice("skip_reason", "Why it was skipped", {
        overtaken: "A later e-mail took its place",
        paid: "Paid",
        void: "Void",
        "no-longer-needed": "No longer needed",
        "by-hand": "Skipped by hand",
      }, opt),
    ],
  },
];

export const TABLE_REFS = TABLES.map((t) => t.ref);
