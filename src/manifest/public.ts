/**
 * What the shop's pages may read and write, through two browser keys.
 *
 * The `customer` key is the shop's: the catalogue (products in the shop,
 * their categories, options and quantity breaks, their photos), the postage services and
 * their rates, the closures, the materials' names and care notes, the
 * studio's public settings; placing an order with its lines, their features
 * and the shopper's details in one write, priced by Adminium and checked
 * against the total the shopper saw; asking for something made; telling the
 * studio something went wrong with an order of theirs. A shopper who signs
 * in with a link or code e-mailed to them reads their own orders, their
 * lines and proofs, and answers a proof: approve it, or ask for a change.
 *
 * The `order` key opens one order by the code in its own link (the link its
 * confirmation e-mail carries, and the one the confirmation page is handed
 * once): the order, its lines and its proofs, and the same answer to a proof.
 *
 * Paying online: placing an order answers its pay link while the studio takes
 * payments online (`pay`), and the order's own link or the shopper's sign-in
 * asks Adminium for it again ("Pay now"). The amount is always the order's.
 *
 * The Customiser declares its own entries on the `customer` key (its
 * catalogue for this shop, a shopper's design and its link), not here.
 *
 * What never leaves through these keys: anybody else's order, who in the
 * studio did what, the order's link code and retry key, the stock.
 */
import { withdrawEntry } from "@adminiumjs/legal-kit/manifest";

import { NEWS_TICK } from "./people.ts";

/** Where the studio's own van is with an order, as its shopper sees it. How it ended is told as a figure: a reason the studio wrote for itself stays with the studio. */
export const DELIVERY_SELECT = ["delivery_stage", "delivery_how", "delivered_at", "window_from", "window_to", "delivery_day", "again_on"];

/** What a shopper sees of an order: its progress, their details, what it cost. */
export const ORDER_SELECT = [
  "id",
  "number",
  "status",
  "name",
  "email",
  "address_line1",
  "address_line2",
  "town",
  "postcode",
  "note",
  "service_id",
  "item_count",
  "weight_g",
  "postage",
  "pieces_total",
  "total",
  // The VAT in the total and its rate, and what its amounts are in once that is settled.
  "vat_rate",
  "tax",
  "currency",
  "placed_at",
  "post_by",
  "posted_at",
  "tracking",
  // The company moving it. Like the number, empty until staff hand the parcel over.
  "carrier",
  "cancelled_at",
  "link_expires",
  // Paying online: whether the order was asked to, whether it waits for it before anything is made, what was paid and
  // what is left, when the money came in, and the post-by counted from it.
  "pay_online",
  "waits_pay",
  "pay_mode",
  "paid",
  "refunded",
  "pay_due",
  "paid_at",
  "pay_hold",
  "lead_max",
  "paid_post_by",
  // Our own van: its day, and how far the delivery is.
  "by_van",
  "est_van_day",
  "paid_van_day",
  "van_day",
  ...DELIVERY_SELECT,
];

/** What placing an order answers: its figures, never the shopper's own details back. */
export const PLACED_SELECT = ORDER_SELECT.filter((column) => !["name", "email", "address_line1", "address_line2", "town", "postcode", "note", ...DELIVERY_SELECT].includes(column));

export const LINE_SELECT = [
  "id",
  "order_id",
  "position",
  "product_id",
  "product_name",
  "qty",
  "material_id",
  "size_id",
  "finish_id",
  "lettering",
  "design_id",
  // The design's code: the shopper's page opens each of their designs by it.
  "design_code",
  "unit_price",
  "base_each",
  "percent_off",
  "each",
  "pieces",
  "features_each",
  "features_total",
  "line_total",
  "lead_days",
  "post_by",
  "stage",
  "proof_state",
  "started_at",
  "finishing_at",
  "made_at",
];
export const FEATURE_SELECT = ["id", "line_id", "option_id", "feature", "feature_id", "name", "price"];
export const PROOF_SELECT = ["id", "order_id", "line_id", "version", "kind", "picture", "design_version_id", "note", "state", "change_note", "sent_at", "answered_at"];

/** The shopper's answer to a proof: approve it, or ask for a change in their own words, while it waits. */
const ANSWER = {
  writable: ["state", "change_note"],
  writableValues: { state: ["approved", "change_asked"] },
  writableWhen: { state: ["sent"] },
};

/** An order's lines, features and proofs, read where the order is; a proof answered there too. */
function underOrder(key?: string) {
  const keyed = key === undefined ? {} : { key };
  return [
    { table: "order_lines", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: LINE_SELECT },
    { table: "order_line_features", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "order_lines", via: "line_id" }, select: FEATURE_SELECT },
    { table: "proofs", ...keyed, methods: ["GET", "PATCH"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: PROOF_SELECT, files: ["picture"], ...ANSWER },
  ];
}

/**
 * What a look at one of the shop's pieces is counted under on the owner's Visitors tab ("Products: views", "Top:
 * Products"): a read of one product's row, by the piece's page, and never a list. Nothing else the shop reads is a
 * look at something for sale: an order, a basket line or a shopper's details never is.
 */
export const COUNTED_PRODUCTS = "Products";

export const PRODUCT_SELECT = [
  "id",
  "code",
  "name",
  "category_id",
  "unit",
  "pieces",
  "price",
  "lead_days",
  "machine_kind",
  "material_id",
  "grams",
  "size_text",
  "width_mm",
  "height_mm",
  "finish_label",
  "made_from",
  "finished_with",
  "care",
  "icon",
  "photo",
  "takes_lettering",
  "lettering_limit",
  "lettering_prompt",
  "lettering_hint",
  "base_id",
  "featured",
  "position",
  // Product safety: who made it and how to use it safely, under the care text.
  "safety",
];
export const CATEGORY_SELECT = ["id", "name", "slug", "position", "picture"];
export const OPTION_SELECT = ["id", "product_id", "kind", "code", "name", "price", "material_id", "swatch", "feature_code", "feature_id", "min_qty", "percent_off", "position"];

/** B0: the legal texts the shop's pages draw, and whether its EU parts show (worked out by Adminium: `eu_on`). */
export const LEGAL_SELECT = ["eu_on", "legal_notice", "terms", "privacy", "withdrawal_info"];

/** The home page and its announcement, the owner's words and pictures (`HOME_SETTINGS`). */
export const HOME_SELECT = ["home_sections", "announcement_text", "announcement_link", "announcement_link_label", "hero_heading", "hero_line", "hero_picture", "hero_alt", "story_title", "story_text", "story_picture", "story_alt"];

/** The theme layer's single values over the look: the colours, the faces, the corners, the footer's lines, the announcement's switch. */
export const THEME_SELECT = ["accent_2", "accent_2_dark", "page_bg", "page_bg_dark", "surface_bg", "surface_bg_dark", "heading_face", "text_face", "shape", "footer_contact", "announcement_shown"];

/** The theme layer's lists, each read whole by the shop: the home page's sections, the footer's links, the pages in the nav. */
export const LOOK_SECTION_SELECT = ["id", "section", "shown", "position"];
export const FOOTER_LINK_SELECT = ["id", "label", "url", "position"];
export const NAV_PAGE_SELECT = ["id", "page", "in_nav", "in_footer", "position"];

export const SETTINGS_SELECT = ["id", "studio_name", "address", "phone", "email", "about", "about_page", "materials_note", "ref_prefix", "taking_orders", "vat_rate", "home_country", "reviews_on", "reviews_public", "reviews_publish", "review_link", "look", "logo", "tagline", "accent", "accent_dark", "font", ...HOME_SELECT, ...THEME_SELECT, ...LEGAL_SELECT];

/** The legal texts' published versions, as the shop reads them: never who published one. */
export const LEGAL_VERSION_SELECT = ["id", "version", "legal_notice", "terms", "privacy", "withdrawal_info", "published_at"];

/** The order key: one order, by its own link. */
export const ORDER_KEY = "order";

export const PUBLIC_KEYS = { [ORDER_KEY]: {} };

/**
 * A line's lettering no longer than its product allows, held by Adminium on
 * every order a shopper places (`agrees` with `length`); the shop's page
 * counts the same limit as the shopper types.
 */
export const LETTERING_FITS = { column: "lettering", length: true, lte: { via: "product_id", column: "lettering_limit" } };

/**
 * Placing an order: the order, its lines, their features and the shopper, in
 * one write, priced by Adminium and held to the total the shopper saw. Two
 * entries, by whether the studio takes payments online for its orders right
 * now (Adminium judges it, never the page): while it does not, the order is
 * placed as it always was; while it does, it is placed asking to be paid
 * online (`pay_online`, the entry's own value, never the caller's) and its
 * pay link comes back with it, one round trip at checkout.
 */
function placeOrder(payments: "on" | "off") {
  return {
    table: "orders",
    methods: ["POST"],
    humanCheck: true,
    level: "verified",
    select: PLACED_SELECT,
    // `legal_version`: the number of the legal texts the checkout showed, accepted with the order button; Adminium keeps
    // that version and stamps when (`rules.legalVersion`). The checkout sends it only where this install's config says
    // it takes one: one customer build serves every install of the app, an install not yet updated among them.
    // `no_review_request`: the box "Don't ask me to review this order", the shopper's own for this order.
    writable: ["name", "email", "phone", "address_line1", "address_line2", "town", "postcode", "note", "language", "service_id", "client_key", "may_email", "legal_version", "no_review_request"],
    requires: ["name", "email", "address_line1", "town", "postcode", "service_id"],
    requireSetting: [{ table: "settings", column: "taking_orders" }],
    claimedBy: { table: "customers", column: "customer_id", optional: true },
    identity: { table: "customers", email: "email", link: "customer_id", fill: { name: "name", language: "language" } },
    consent: NEWS_TICK,
    shareLink: "link_token",
    anonymous: {
      perValue: { columns: ["email"], n: 10 },
      perIpHour: 10,
      perKeyHour: 300,
      plainText: ["name", "town", { column: "address_line1", digits: 4, max: 120 }, { column: "address_line2", digits: 4, max: 120 }, { column: "note", digits: 4, max: 200 }],
    },
    children: {
      order_lines: {
        via: "order_id",
        writable: ["product_id", "qty", "material_id", "size_id", "finish_id", "lettering", "design_code"],
        requires: ["product_id"],
        select: LINE_SELECT.filter((c) => c !== "order_id"),
        position: "position",
        min: 1,
        max: 20,
        children: {
          order_line_features: {
            via: "line_id",
            writable: ["option_id"],
            select: FEATURE_SELECT.filter((c) => c !== "line_id"),
            max: 4,
          },
        },
        agrees: [LETTERING_FITS],
      },
    },
    dryRun: true,
    expect: "total",
    clientKey: "client_key",
    requirePayments: payments,
    ...(payments === "on" ? { defaults: { pay_online: true }, pay: true as const } : {}),
  };
}

/**
 * "Cancel a contract", for anyone, signed in or not (§ 356a BGB; product research, not legal advice): what was
 * typed, stored as typed, `received_at` stamped by Adminium. NO LOOKUP: nothing is read back but the reference and the
 * time, so the answer is the same whether an order of that number exists or not. Legal-kit's entry, the same in every
 * app: open on every customer surface (a closed one and one for invited customers only too), behind the human check,
 * at most 2 a day per address, 3 an hour per visitor and 30 an hour for the install.
 */
const WITHDRAW = withdrawEntry();

export const PUBLIC_ACCESS = [
  // ── the shopper who signs in with a link or code e-mailed to them ───────────
  {
    table: "customers",
    methods: ["GET"],
    select: ["name", "email"],
    claim: { verify: "email-link", email: "email" },
    humanCheck: true,
    // "Delete my details" also stops every link their orders were e-mailed with, takes back the newsletter, and empties
    // their copies the law does not keep, those on the van's stops among them (`people.ts`).
    forget: { columns: ["email", "name", "may_email"], stamp: "forgotten_at", links: true, copies: true },
  },
  { table: "orders", methods: ["GET"], level: "verified", claimedBy: { table: "customers", column: "customer_id" }, select: ORDER_SELECT },
  ...underOrder(),

  // ── the catalogue, the post and the calendar ─────────────────────────────────
  // A look at one piece's page is counted for the owner's Visitors tab (Adminium 0.3.98), under the name Studio gives them.
  { table: "products", methods: ["GET"], select: PRODUCT_SELECT, filters: [{ column: "published", op: "eq", value: true }], pictures: ["photo"], counted: COUNTED_PRODUCTS },
  // The shop's own categories, each with its picture: the filter lists the ones with a product in the shop.
  { table: "categories", methods: ["GET"], select: CATEGORY_SELECT, pictures: ["picture"] },
  { table: "options", methods: ["GET"], select: OPTION_SELECT, filters: [{ column: "active", op: "eq", value: true }] },
  // "Shipping and payment" is information a shop owes everyone, so what it draws stays open on every customer surface,
  // a closed one too (Adminium 0.3.83): the post's services, their rates, and the days the studio is closed.
  { table: "postage_services", methods: ["GET"], select: ["id", "code", "name", "detail", "tracked", "position", "country", "own_van", "van_area"], filters: [{ column: "active", op: "eq", value: true }], everySurface: true },
  { table: "postage_rates", methods: ["GET"], select: ["id", "service_id", "min_grams", "max_grams", "price"], everySurface: true },
  {
    table: "closures",
    methods: ["GET"],
    select: ["id", "from_date", "to_date", "reason"],
    filters: [
      { column: "active", op: "eq", value: true },
      { column: "to_date", op: "from-today" },
    ],
    everySurface: true,
  },
  { table: "materials", methods: ["GET"], select: ["id", "code", "name", "family", "thickness_mm", "tint", "care"], filters: [{ column: "active", op: "eq", value: true }] },
  // The studio's own look comes with it: its logo is a picture every visitor's browser loads, as a product's photo is.
  // On every customer surface (Adminium 0.3.83), a closed one too: they carry the legal texts as drafted and whether
  // the EU parts show, and the name and look the closed shop is drawn in beside them.
  { table: "settings", methods: ["GET"], select: SETTINGS_SELECT, pictures: ["logo", "hero_picture", "story_picture"], everySurface: true },
  // The owner's theme layer's lists: the home page's order, the footer's links, the pages in the nav and the footer.
  { table: "look_sections", methods: ["GET"], select: LOOK_SECTION_SELECT },
  { table: "footer_links", methods: ["GET"], select: FOOTER_LINK_SELECT },
  { table: "nav_pages", methods: ["GET"], select: NAV_PAGE_SELECT },
  // The machines the About page names, each with the studio's sentence about it.
  { table: "machines", methods: ["GET"], select: ["id", "name", "kind", "icon", "shop_note", "position"], filters: [{ column: "active", op: "eq", value: true }] },

  // ── placing an order: as it always was, while the studio takes no payments online ──
  placeOrder("off"),

  // ── asking for something made, and telling the studio something went wrong ──
  {
    table: "commission_requests",
    methods: ["POST"],
    humanCheck: true,
    select: ["id", "ref", "status"],
    writable: ["name", "email", "language", "idea", "material", "quantity", "wanted_by", "wanted_when", "budget", "client_key"],
    requires: ["name", "email", "idea"],
    anonymous: {
      perValue: { columns: ["email"], n: 3 },
      perIpHour: 3,
      perKeyHour: 60,
      plainText: ["name", "material", { column: "idea", digits: 4, max: 200 }, { column: "wanted_when", digits: 4, max: 80 }, { column: "budget", digits: 4, max: 80 }],
    },
    clientKey: "client_key",
  },
  {
    table: "problem_reports",
    methods: ["POST"],
    humanCheck: true,
    select: ["id", "ref", "status"],
    // The order number must be one of the orders sent to this address: Adminium finds it, or refuses.
    writable: ["order_ref", "name", "email", "language", "what", "details", "client_key"],
    requires: ["order_ref", "name", "email", "what", "details"],
    anonymous: { perValue: { columns: ["email"], n: 3 }, perIpHour: 3, perKeyHour: 60, plainText: ["name", { column: "details", digits: 4, max: 200 }] },
    clientKey: "client_key",
  },

  // ── "Cancel a contract" (B0) ─────────────────────────────────────────────────
  WITHDRAW,

  // ── one order, by its own link ───────────────────────────────────────────────
  {
    table: "orders",
    key: ORDER_KEY,
    methods: ["GET"],
    select: ORDER_SELECT,
    claim: { by: "token", column: "link_token", expires: "link_expires", stopped: "link_stopped", own: true, address: "email" },
  },
  ...underOrder(ORDER_KEY),

  // ── placing an order and paying it online, while the studio takes payments online ──
  placeOrder("on"),

  // ── the legal texts as published: the shop draws the newest, and its checkout names the one it showed ──
  // Open on every customer surface, a closed one too (Adminium 0.3.83): the legal pages never shut.
  { table: "legal_versions", methods: ["GET"], select: LEGAL_VERSION_SELECT, everySurface: true },
];

/**
 * The ref Adminium gives each entry above, in order, as the shop's pages call
 * it: the table's installed name (`maker_` and its ref), with `_claimed` for
 * an entry that opens a row by a claim, `_verified` for one that reads at the
 * verified level through a claim or a parent, and `_2` for the second of the
 * same. This is Adminium's naming (`publicEntryRefs`), written out once so
 * the pages need not work it out; the drift test holds it to the entries.
 */
export const PUBLIC_REFS = {
  signIn: "maker_customers_claimed",
  myOrders: "maker_orders_verified",
  myLines: "maker_order_lines_verified",
  myFeatures: "maker_order_line_features_verified",
  myProofs: "maker_proofs_verified",
  products: "maker_products",
  categories: "maker_categories",
  options: "maker_options",
  postageServices: "maker_postage_services",
  postageRates: "maker_postage_rates",
  closures: "maker_closures",
  materials: "maker_materials",
  settings: "maker_settings",
  lookSections: "maker_look_sections",
  footerLinks: "maker_footer_links",
  navPages: "maker_nav_pages",
  machines: "maker_machines",
  placeOrder: "maker_orders_verified_2",
  askUs: "maker_commission_requests",
  somethingWrong: "maker_problem_reports",
  withdraw: "maker_withdrawals",
  orderByLink: "maker_orders_claimed",
  linkLines: "maker_order_lines_verified_2",
  linkFeatures: "maker_order_line_features_verified_2",
  linkProofs: "maker_proofs_verified_2",
  placeOrderPaying: "maker_orders_verified_3",
  legalVersions: "maker_legal_versions",
} as const;
