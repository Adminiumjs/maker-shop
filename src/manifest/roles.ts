/**
 * Who may do what, enforced by Adminium on every read and write.
 *
 *   owner    everything: the dashboard section, the catalogue and its prices,
 *            the settings, the customers, the e-mails; refunds of what a
 *            shopper paid online for an order; the studio's own
 *            screens; the Customiser's set-up page (what shoppers make their
 *            own); Holiday calendars' closed days (its settings); and
 *            finding and erasing a customer (Studio → Privacy); moderating
 *            the studio's reviews (Forms & surveys keeps them).
 *   maker    the studio's screens, never the dashboard: the board and the
 *            orders' lines, the proofs (send one, remind, send again: the
 *            one before is answered by Adminium),
 *            batches, machine bookings and the stock, and a product's
 *            lettering settings. Never a price, a customer or the settings.
 *            Reads whether an order is paid.
 *   packer   the studio's screens: the orders ready to post, marking them
 *            posted with a tracking number, and whether it is paid. Nothing
 *            else changes.
 *
 * Every role reads the Customiser's rows its work needs. The Customiser's
 * panels open for the roles below (`ROLE_PANELS`): an order line's design for
 * the owner and the maker, a product's base for the owner, drawn on the
 * studio's own screens (and on the dashboard's record pages for the owner).
 * Those roles read what the panel draws a design from and write what it
 * makes: a design's version, its proof, the machine's files. The packer reads
 * only whether a line names a design.
 *
 * The screens show or hide a button by the role, but the grants and limits
 * below are what refuse the write: a hidden button is not a lock.
 */
import { PAGE_REFS, STUDIO_PAGES } from "./pages.ts";
import { ROLE_PANELS } from "./panels.ts";
import { CUSTOMISER } from "./postings.ts";
import { HOLIDAYS, TABLE_REFS, TABLES } from "./tables.ts";
import { HEARD } from "./van.ts";

const grant = (table: string, ...actions: string[]) => actions.map((action) => `table:@${table}:${action}`);
const view = (page: string) => `page:@${page}:view`;
/** Seeing a table's personal columns. */
const pii = (table: string) => `table:@${table}:read_pii`;

/** The Customiser's name for this app's rows: its `app` column on every row the shop makes there. */
const OWN_APP = "maker";

/**
 * Birch Row's own rows of a Customiser table. Another shop app on the same
 * Adminium keeps its own customers' designs and its own set-up in the same
 * tables: none of it is read, changed or removed from here, and no new row is
 * given another app's name.
 */
const OWN_ROWS = { reach: "all", while: { column: "app", in: [OWN_APP] } } as const;
/** The Customiser's starter fonts name no app: read and given their files by the owner, never removed, never made. */
const STARTER_FONTS = { reach: "all", while: { column: "starter", in: [true] } } as const;

/**
 * What the Customiser's panel on an order line reads to draw the design as it
 * will be made (its ready-made design and parts, the base's areas and pieces,
 * the palettes, colours and fonts, the priced features, the one-colour line),
 * and what it writes when the proof and the machine's files are made: a
 * version of the design where none was ordered yet, the proof file on it, and
 * the files of the version, the old ones taken away when they are made again.
 * The shopper's words, logo and photo are the design's personal columns, read
 * in clear (`read_pii`), of Birch Row's own customers alone. The panel makes
 * them in the browser and saves them as the person signed in (the
 * Customiser's README, "What an app's role needs": `ownPanel`).
 */
const CUSTOMISER_PANEL = [
  { addOn: CUSTOMISER, table: "designs", actions: ["read", "read_pii"], limit: { rows: { read: OWN_ROWS } } },
  {
    addOn: CUSTOMISER,
    table: "design_versions",
    actions: ["read", "read_pii", "create", "update"],
    limit: { creatable: ["app", "design_id", "version", "values"], creatableValues: { app: [OWN_APP] }, writable: ["proof_file"], rows: { read: OWN_ROWS, update: OWN_ROWS } },
  },
  {
    addOn: CUSTOMISER,
    table: "version_files",
    actions: ["read", "create", "update", "delete"],
    limit: {
      creatable: ["app", "version_id", "kind", "name", "about", "layers", "left_out", "position"],
      creatableValues: { app: [OWN_APP] },
      writable: ["file"],
      rows: { read: OWN_ROWS, update: OWN_ROWS, delete: OWN_ROWS },
    },
  },
  // The shop's one-colour line: the proof draws a one-colour logo at the line the shopper saw it at.
  { addOn: CUSTOMISER, table: "settings", actions: ["read"] },
  { addOn: CUSTOMISER, table: "bases", actions: ["read"] },
  { addOn: CUSTOMISER, table: "base_pieces", actions: ["read"] },
  { addOn: CUSTOMISER, table: "base_areas", actions: ["read"] },
  { addOn: CUSTOMISER, table: "ready_designs", actions: ["read"] },
  { addOn: CUSTOMISER, table: "ready_parts", actions: ["read"] },
  { addOn: CUSTOMISER, table: "fonts", actions: ["read"] },
  { addOn: CUSTOMISER, table: "palettes", actions: ["read"] },
  { addOn: CUSTOMISER, table: "palette_colours", actions: ["read"] },
  { addOn: CUSTOMISER, table: "features", actions: ["read"] },
];

/**
 * The Customiser's set-up page (`/add-ons/customiser/customiser`): a starter
 * font nobody uploaded is read from the file the add-on ships beside that
 * page, so whoever makes the machine's files holds it, the maker on the
 * studio's screens included.
 */
const CUSTOMISER_SETUP_PAGE = view("customiser");

/**
 * The set-up's own tables, each with the columns its rows are given and
 * changed by: every one the Customiser lets an app's role write there
 * (`appGrants`), the add-on's `app` only on a new row. Named in full, so the
 * install cuts nothing and says nothing was cut.
 */
export const SET_UP_COLUMNS: Record<string, string[]> = {
  bases: ["name", "kind", "width_mm", "height_mm", "depth_mm", "corner_mm", "bleed_mm", "safe_mm", "sides", "back_feature_id", "material", "thickness_mm", "outline_file", "model_file", "print_file", "faces", "offered", "state", "position"],
  base_pieces: ["base_id", "code", "name", "width_mm", "height_mm", "layers", "left_out", "file", "position"],
  base_areas: ["base_id", "code", "name", "side", "piece_id", "face", "shape", "x_mm", "y_mm", "w_mm", "h_mm", "takes", "required", "rules", "feature_id", "position"],
  ready_designs: ["base_id", "name", "tags", "layouts", "state", "preview_file", "position"],
  ready_parts: ["ready_design_id", "code", "name", "kind", "locked", "required", "side", "layout", "area_id", "piece_id", "x_mm", "y_mm", "w_mm", "h_mm", "rules", "value", "feature_id", "position"],
  fonts: ["family", "name", "style", "weights", "licence", "starter", "smallest_mm", "file", "active"],
  palettes: ["ready_design_id", "kind", "code", "name", "position"],
  palette_colours: ["palette_id", "code", "role", "name", "hex", "position"],
  features: ["code", "name", "active"],
};

/** Which rows each set-up action reaches (the Customiser's `ownSetUp`): the starter fonts are read and changed too. */
const setUpRows = (table: string, actions: readonly string[]) => {
  const mine = table === "fonts" ? [OWN_ROWS, STARTER_FONTS] : OWN_ROWS;
  return { read: mine, update: mine, ...(actions.includes("delete") ? { delete: OWN_ROWS } : {}) };
};

/** The Customiser's settings the shop sets on the set-up page ("Shop settings"): the one-colour line among them. */
const SHOP_SETTINGS = ["default_bleed_mm", "default_safe_mm", "one_colour_threshold", "smallest_line_mm", "min_dpi"];

/**
 * What the owner sets the shop's side up with on that page (Customiser
 * 1.0.21, its README's "The set-up page"): the bases added and changed (a
 * base is never removed), and the pieces, areas, ready-made designs and
 * their parts, fonts, palettes, colours and priced features added, changed
 * and removed, the shop's own rows only (a new font never a starter, and no
 * font made one); and the Customiser's settings (Customiser 1.0.23; an older
 * Customiser leaves the owner their read). With the line's panel, which the
 * owner draws proofs on too, it is thirteen of a role's 24 add-on tables.
 */
const CUSTOMISER_SET_UP = CUSTOMISER_PANEL.map((entry) => {
  if (entry.table === "settings") return { ...entry, actions: ["read", "update"], limit: { writable: SHOP_SETTINGS } };
  const columns = SET_UP_COLUMNS[entry.table];
  if (columns === undefined) return entry;
  const actions = entry.table === "bases" ? ["read", "create", "update"] : ["read", "create", "update", "delete"];
  const fonts = entry.table === "fonts";
  return {
    ...entry,
    actions,
    limit: {
      creatable: ["app", ...columns],
      creatableValues: fonts ? { app: [OWN_APP], starter: [false] } : { app: [OWN_APP] },
      // Whether a font is one of the install's starters is the Customiser's, never changed from an app.
      writable: fonts ? columns.filter((c) => c !== "starter") : columns,
      rows: setUpRows(entry.table, actions),
    },
  };
});

/** Finding a customer and erasing what the studio keeps of them (Studio → Privacy): the owner's, never a screens-only role's. */
const ERASE_PEOPLE = "privacy:@:people";

/** Giving back the money paid online for the app's own records: the owner's, as the install shows it. */
const REFUND_ONLINE = "payments:@:refund";

/** Columns Adminium decides: nobody writes them, whatever their role. */
const decided = (ref: string): Set<string> =>
  new Set(
    TABLES.find((t) => t.ref === ref)!
      .columns.filter((c) => {
        const rules = c.rules ?? {};
        // A copy that only fills what a write leaves out is still a person's to type.
        if ((rules["copy"] as { mode?: string } | undefined)?.mode === "default") return false;
        return c.ref === "id" || ["rollup", "formula", "copy", "band", "stamp", "sequence", "format", "code", "lookup"].some((rule) => rules[rule] !== undefined);
      })
      .map((c) => c.ref),
  );
const typed = (ref: string, ...leaveOut: string[]): string[] =>
  TABLES.find((t) => t.ref === ref)!
    .columns.map((c) => c.ref)
    .filter((c) => !decided(ref).has(c) && !leaveOut.includes(c));

/** What only the shopper gives, on their own order: the tick for the studio's news, and the box "Don't ask me to review this order". */
export const SHOPPERS_OWN = ["may_email", "link_token", "client_key", "no_review_request"];

/**
 * What Adminium decides of a review request, never a role: whether the shopper was signed in when
 * they ordered (empty while no word fills it), and a line's review stamp (set when its review is taken, so a line is
 * reviewed once). Every other new review column is a stamp, a rollup or a formula, which no role types anyway.
 */
export const REVIEW_DECIDED_ON_ORDERS = ["customer_proved"];
export const REVIEW_DECIDED_ON_LINES = ["reviewed_at"];
/** Said by staff when they make an order, and only then: that they told the buyer about the review e-mail. */
export const REVIEW_SAID_AT_SALE = ["told_reviews"];

/** What Deliveries says of an order's stop, and the receipt it answers by; and when the van set off with it, written by the rule that posts it. */
export const DELIVERIES_DECIDED = [...HEARD, "van_left_at"];

/** The studio's reviews, kept by Forms & surveys: read and moderated (publish, hide with a reason, reply), its own only. */
const REVIEWS = [
  { addOn: "forms", table: "reviews", actions: ["read", "update"], limit: { writable: ["state", "hide_reason", "reply"] } },
  { addOn: "forms", table: "review_totals", actions: ["read"] },
];

/** The legal texts an order was placed under, and when and how they were accepted: the shopper's and Adminium's. */
const ACCEPTED = ["legal_version_id", "legal_version", "legal_accepted_at", "legal_assumed"];

/** A product's lettering settings: the maker's to change. */
const LETTERING = ["takes_lettering", "lettering_limit", "lettering_prompt", "lettering_hint"];

const STUDIO_READS = [
  "settings",
  "machines",
  "materials",
  "categories",
  "products",
  "options",
  "postage_services",
  "postage_rates",
  "closures",
  "orders",
  "order_lines",
  "order_line_features",
  "proofs",
  "batches",
  "machine_bookings",
  "stock_movements",
  // Whether an order is paid: the bench waits for it on an order that takes payment before making.
  "payments",
];

export { ROLE_PANELS };

/** Writing and publishing this install's legal texts and its business in Studio › Legal texts: the owner's. */
export const LEGAL_EDIT = "legal:@:edit";

export const ROLES = [
  {
    key: "owner",
    name: "Owner",
    permissions: [
      "app:@:staff",
      // Buying a label, asking for its refund, and customs: the install asks before giving each of them.
      "shipping:@:book",
      "shipping:@:cancel",
      "shipping:@:customs",
      ...TABLE_REFS.flatMap((table) =>
        // The e-mails are the studio's record of what was sent: nobody deletes from it. The payments are Adminium's
        // record of the money a payment service took: read, never written by a role.
        // A cancellation is the shopper's declaration (B0): read and checked, never made or removed by the studio.
        // The legal texts' versions the studio published before Adminium kept them: read, never made, changed or removed.
        table === "messages" ? grant(table, "read", "create", "update") : table === "payments" ? grant(table, "read") : table === "withdrawals" ? grant(table, "read", "update") : table === "legal_versions" ? grant(table, "read") : grant(table, "read", "create", "update", "delete"),
      ),
      ...PAGE_REFS.flatMap((page) => [view(page), `page:@${page}:edit`]),
      ...["orders", "customers", "commission_requests", "problem_reports", "messages", "withdrawals"].map(pii),
      ...ROLE_PANELS["owner"]!.map(view),
      CUSTOMISER_SETUP_PAGE,
      ERASE_PEOPLE,
      // This install's own legal texts and business, written and published in Studio › Legal texts (Adminium 0.3.86).
      LEGAL_EDIT,
      // Holiday calendars' one setting, the days the studio is closed: the owner's to keep, not only an administrator's.
      `addOn:${HOLIDAYS}:settings`,
      // Giving back money a shopper paid online for one of the studio's orders, and only those (shown at install).
      REFUND_ONLINE,
    ],
    limits: {
      // The legal texts an order accepted are the shopper's, at the checkout: no one in the studio writes them.
      // The review tick is said when the order is made ("Told about the review e-mail"), never changed after.
      orders: {
        writable: typed("orders", ...SHOPPERS_OWN, ...ACCEPTED, ...REVIEW_DECIDED_ON_ORDERS, ...DELIVERIES_DECIDED, ...REVIEW_SAID_AT_SALE),
        creatable: typed("orders", ...SHOPPERS_OWN, ...ACCEPTED, ...REVIEW_DECIDED_ON_ORDERS, ...DELIVERIES_DECIDED),
      },
      // A line's review stamp is Adminium's.
      order_lines: { writable: typed("order_lines", ...REVIEW_DECIDED_ON_LINES), creatable: typed("order_lines", ...REVIEW_DECIDED_ON_LINES) },
      // What the shopper typed stays as typed: the studio links the order, checks it, and notes.
      withdrawals: { writable: ["order_id", "checked", "staff_note"] },
    },
    // The public holidays Holiday calendars keeps, read to add one as a closure.
    tables: [...CUSTOMISER_SET_UP, { addOn: HOLIDAYS, table: "holidays", actions: ["read"] }, ...REVIEWS],
  },
  {
    key: "maker",
    name: "Maker",
    screensOnly: true,
    permissions: [
      "app:@:staff",
      ...STUDIO_READS.flatMap((table) => grant(table, "read")),
      pii("orders"),
      ...grant("orders", "update"),
      ...grant("order_lines", "update"),
      ...grant("proofs", "create", "update"),
      ...grant("products", "update"),
      ...grant("batches", "create", "update"),
      ...grant("machine_bookings", "create", "update", "delete"),
      ...grant("stock_movements", "create"),
      ...STUDIO_PAGES.map(view),
      ...ROLE_PANELS["maker"]!.map(view),
      CUSTOMISER_SETUP_PAGE,
    ],
    limits: {
      // The order moves along the bench; nothing of the shopper's or its money.
      orders: { writable: ["status"], writableValues: { status: ["making", "ready"] } },
      order_lines: { writable: ["stage", "batch_id", "spoiled"], writableValues: { stage: ["make", "making", "finishing", "ready"] } },
      // A proof: the line (its order is the line's), its picture, the note and the design version it shows; a reminder.
      // Sent again, the one before is answered by Adminium (`states.supersedes`): no role moves a proof's answer.
      proofs: {
        creatable: ["line_id", "kind", "picture", "design_version_id", "note"],
        writable: ["reminded_at"],
      },
      products: { writable: LETTERING },
      stock_movements: { creatable: ["material_id", "kind", "qty", "counted", "units", "batch_id", "line_id", "note"] },
    },
    tables: CUSTOMISER_PANEL,
  },
  {
    key: "packer",
    name: "Packer",
    screensOnly: true,
    permissions: [
      "app:@:staff",
      ...["settings", "categories", "products", "options", "postage_services", "postage_rates", "orders", "order_lines", "order_line_features", "payments"].flatMap((table) => grant(table, "read")),
      pii("orders"),
      ...grant("orders", "update"),
      ...grant("order_lines", "update"),
      // Buys a label inside the owner's limits, with the install asking first. Refunds and customs stay the owner's.
      "shipping:@:book",
      view("maker-orders"),
    ],
    limits: {
      orders: { writable: ["status", "tracking", "carrier", "number_told_at"], writableValues: { status: ["posted"] }, writableFrom: { status: ["ready", "posted"] } },
      order_lines: { writable: ["stage"], writableValues: { stage: ["posted"] }, writableFrom: { stage: ["ready"] } },
    },
    tables: [{ addOn: CUSTOMISER, table: "designs", actions: ["read"] }],
  },
];
