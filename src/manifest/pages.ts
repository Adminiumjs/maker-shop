/**
 * The Maker Shop section in the dashboard: its pages, their forms and the
 * groups they sit in.
 *
 * The studio's own screens (the board, proofs, batches, the post office run)
 * are the app's staff side, on their own address; these pages are the
 * records behind them: orders, the catalogue, the workshop's stock and
 * machines, the people who wrote in, the e-mails and the settings.
 *
 * Forms are v2 documents. A value Adminium works out (a total, a number, a
 * stamp) shows in a form and cannot be typed over.
 */
import { l, titles } from "./labels.ts";

export const NAV_GROUPS = [
  { key: "orders", label: l("Orders"), order: 1 },
  { key: "catalogue", label: l("Catalogue"), order: 2 },
  { key: "workshop", label: l("Workshop"), order: 3 },
  { key: "people", label: l("People"), order: 4 },
  { key: "manage", label: l("Manage"), order: 5 },
];

type Field = Record<string, unknown>;

/**
 * What staff read out to the buyer before they tick "Told about the review e-mail": the shop's notice line, in each
 * language the dashboard is read in (a reader's own, else English). Each is a form help, at most 200 characters.
 */
export const TOLD_REVIEWS_SAY: Record<string, string> = {
  "en-US": "Read out: “After your order we'll e-mail you to ask for a review, with one reminder. You can say no at any time, at no cost: use the link in that e-mail or write to us.”",
  "de-DE": "Vorlesen: „Nach Ihrer Bestellung bitten wir per E-Mail um eine Bewertung, mit einer Erinnerung. Sie können jederzeit ohne Kosten widersprechen: über den Link in der E-Mail oder per Nachricht an uns.“",
  "fr-FR": "À lire : « Après votre commande, nous vous demanderons un avis par e-mail, avec un rappel. Vous pouvez refuser à tout moment, sans frais : avec le lien de cet e-mail ou en nous écrivant. »",
  "da-DK": "Læs op: ”Efter din ordre skriver vi og beder om en anmeldelse, med én påmindelse. Du kan til enhver tid sige nej, uden omkostninger: brug linket i den e-mail, eller skriv til os.”",
  "cs-CZ": "Přečtěte nahlas: „Po objednávce vás e-mailem požádáme o recenzi a jednou to připomeneme. Kdykoli to můžete bez poplatku odmítnout: odkazem v tom e-mailu nebo když nám napíšete.“",
  "ar-EG": "اقرأها بصوت عالٍ: «بعد طلبك سنراسلك لنطلب تقييمك، مع تذكير واحد. يمكنك الرفض في أي وقت دون أي تكلفة: عبر الرابط في تلك الرسالة أو بالكتابة إلينا.»",
  "zh-CN": "请念出：“下单后我们会发邮件请您评价，并提醒一次。您可随时拒绝，不收取任何费用：使用该邮件中的链接，或写信给我们。”",
  "zh-TW": "請唸出：「下單後我們會寄郵件請您評價，並提醒一次。您可隨時拒絕，不收取任何費用：使用該郵件中的連結，或寫信給我們。」",
};

/**
 * When the tick shows: on a new order (its "Made" is empty until Adminium stamps it, which the form reads as a no) and
 * on one made by staff, never on one made through the shop, whose buyer read the notice at the checkout.
 */
export const TOLD_REVIEWS_SHOWN = { field: "channel", in: ["desk", false] };
const f = (column: string, more: Field = {}): Field => ({ column, ...more });
const title = (column: string): Field => ({ column, control: "title", span: 2 });
const wide = (column: string, control = "textarea"): Field => ({ column, control, span: 2 });
const toggle = (column: string): Field => ({ column, control: "toggle-row" });
const rows = (relation: string, columns: Field[]): Field => ({ relation, control: "child-rows", span: 2, columns });
const form = (...sections: Field[][]) => ({
  form: { v: 2, sections: sections.map((fields, i) => ({ id: `s${String(i + 1)}`, fields })) },
});

interface PageSpec {
  ref: string;
  /** A list of the table's rows (`page-crud`, the default), or its one row as a settings form (`page-settings`, Adminium 0.3.80). */
  template?: "page-crud" | "page-settings";
  title: string;
  group: string;
  icon: string;
  order: number;
  table: string;
  config: Record<string, unknown>;
}

const SPECS: PageSpec[] = [
  // ── orders ─────────────────────────────────────────────────────────────────
  {
    ref: "maker-orders",
    title: "Orders",
    group: "orders",
    icon: "receipt",
    order: 1,
    table: "orders",
    config: form(
      [title("number"), f("status", { control: "segmented" }), f("placed_at", { control: "datetime" }), f("post_by", { control: "date" })],
      [f("name"), f("email", { control: "email" }), f("address_line1"), f("address_line2"), f("town"), f("postcode"), f("country"), f("language"), wide("note", "text")],
      [
        rows("order_lines", [
          { column: "product_id", control: "reference", width: "2fr" },
          { column: "qty", width: "80px" },
          { column: "lettering", width: "1fr" },
          { column: "stage", width: "110px" },
          { column: "each", control: "currency", width: "110px" },
          { column: "line_total", control: "currency", width: "110px" },
        ]),
      ],
      [f("service_id", { control: "reference" }), f("weight_g", { control: "number" }), f("postage", { control: "currency" }), f("pieces_total", { control: "currency" }), f("total", { control: "currency" })],
      [f("posted_at", { control: "datetime" }), f("posted_by"), f("tracking"), f("cancelled_at", { control: "datetime" }), wide("cancel_reason", "text")],
      // The studio's own van, and what Deliveries last said of it: shown for an order that goes with it.
      [
        toggle("by_van"),
        ...[f("van_day", { control: "date" }), f("delivery_state", { control: "segmented" }), f("delivery_day", { control: "date" }), f("window_from", { control: "datetime" }), f("window_to", { control: "datetime" }), f("delivered_at", { control: "datetime" }), f("delivery_note"), f("again_on", { control: "date" })].map((field) => ({ ...field, showWhen: { field: "by_van", in: [true] } })),
      ],
      [f("customer_id", { control: "reference" }), f("link_expires", { control: "datetime" }), toggle("link_stopped")],
      // Paying online: asked at checkout, what was paid and given back, what is left.
      [toggle("pay_online"), toggle("waits_pay"), f("paid", { control: "currency" }), f("refunded", { control: "currency" }), f("pay_due", { control: "currency" }), f("paid_at", { control: "datetime" }), f("paid_post_by", { control: "date" })],
      // The legal texts the checkout showed and the shopper accepted, and when.
      [f("legal_version_id", { control: "reference" }), f("terms_accepted_at", { control: "datetime" })],
      // How it was made, and its review request. An order made here is asked only when staff tell the buyer, and the
      // sentence to read out sits under the tick. The tick is said when the order is made, never after.
      [
        f("channel", { control: "segmented" }),
        { ...toggle("told_reviews"), help: TOLD_REVIEWS_SAY, showWhen: TOLD_REVIEWS_SHOWN },
        toggle("no_review_request"),
        f("review_ask_from", { control: "datetime" }),
        f("line_id"),
        f("review_ask", { control: "number" }),
      ],
    ),
  },
  {
    // What shoppers paid online, as Adminium wrote it down: read here, written by no one.
    ref: "maker-payments",
    title: "Payments",
    group: "orders",
    icon: "credit-card",
    order: 6,
    table: "payments",
    config: form(
      [f("order_id", { control: "reference", reference: { name: "number", detail: ["name"] } }), f("amount", { control: "currency" }), f("paid_at", { control: "datetime" }), f("method", { control: "segmented" })],
      [f("provider"), f("payment_ref"), f("currency"), f("refunded", { control: "currency" }), wide("note", "text")],
    ),
  },
  {
    ref: "maker-proofs",
    title: "Proofs",
    group: "orders",
    icon: "image",
    order: 2,
    table: "proofs",
    config: form(
      // The order by its number, the customer's name under it: four of Iris's orders read apart, on any Adminium.
      // A line by its label code with what it is under it: two orders' coasters read apart.
      [
        title("title"),
        f("order_id", { control: "reference", reference: { name: "number", detail: ["name"] } }),
        // Only the chosen order's lines are offered (Adminium 0.3.53, `form.referenceScope`).
        f("line_id", { control: "reference", reference: { name: "label_code", detail: ["summary"], scope: { field: "order_id", column: "order_id" } } }),
        f("version", { control: "number" }),
        f("state", { control: "segmented" }),
      ],
      // A proof is made with its picture (the table's `create.requires`): the form asks for it.
      [f("kind", { control: "segmented" }), f("picture", { required: true }), wide("note", "text"), wide("change_note", "text")],
      [f("sent_at", { control: "datetime" }), f("sent_by"), f("answered_at", { control: "datetime" }), f("reminded_at", { control: "datetime" })],
    ),
  },
  {
    // A line on its own page: the record the Customiser's panel draws the design, the proof and the files on.
    ref: "maker-lines",
    title: "Order lines",
    group: "orders",
    icon: "list",
    order: 5,
    table: "order_lines",
    config: form(
      [title("product_name"), f("order_id", { control: "reference" }), f("qty", { control: "stepper" }), f("stage", { control: "segmented" })],
      [f("lettering"), f("design_code"), f("proof_state", { control: "segmented" }), f("spoiled", { control: "number" })],
      [f("each", { control: "currency" }), f("line_total", { control: "currency" }), f("post_by", { control: "date" }), f("made_at", { control: "datetime" })],
      // Stamped by Adminium, never typed.
      [f("cancelled_at", { control: "datetime" }), f("reviewed_at", { control: "datetime" })],
    ),
  },
  {
    ref: "maker-requests",
    title: "Requests",
    group: "orders",
    icon: "inbox",
    order: 3,
    table: "commission_requests",
    config: form(
      [title("ref"), f("status", { control: "segmented" }), f("created_at", { control: "datetime" })],
      [f("name"), f("email", { control: "email" }), f("language"), wide("idea"), f("quantity", { control: "stepper" }), f("wanted_by", { control: "date" }), f("budget")],
      [wide("staff_note")],
    ),
  },
  {
    ref: "maker-problems",
    title: "Problems",
    group: "orders",
    icon: "triangle-alert",
    order: 4,
    table: "problem_reports",
    config: form(
      [title("ref"), f("status", { control: "segmented" }), f("created_at", { control: "datetime" })],
      [f("order_ref"), f("order_id", { control: "reference" }), f("what", { control: "select" }), wide("details")],
      [f("name"), f("email", { control: "email" }), f("language"), wide("staff_note")],
    ),
  },

  // B0: "Cancel a contract", as typed and received; the studio's Today links each to an order and checks it.
  {
    ref: "maker-withdrawals",
    title: "Cancellations",
    group: "orders",
    icon: "file-x",
    order: 7,
    table: "withdrawals",
    config: form(
      [title("number"), f("received_at", { control: "datetime" }), f("name"), f("email", { control: "email" }), f("order_ref"), f("scope", { control: "segmented" }), wide("which", "text"), f("language")],
      [f("order_id", { control: "reference" }), toggle("checked"), f("checked_at", { control: "datetime" }), f("checked_by"), wide("staff_note")],
    ),
  },

  // ── the catalogue ───────────────────────────────────────────────────────────
  {
    ref: "maker-products",
    title: "Products",
    group: "catalogue",
    icon: "package",
    order: 1,
    table: "products",
    config: form(
      [title("name"), f("code"), f("category_id", { control: "reference" }), f("unit"), f("pieces", { control: "stepper" }), f("price", { control: "currency" })],
      [f("lead_days", { control: "stepper" }), f("machine_kind", { control: "segmented" }), f("material_id", { control: "reference" }), f("stock_per_unit", { control: "number" }), f("grams", { control: "number" }), f("size_text"), f("width_mm", { control: "number" }), f("height_mm", { control: "number" })],
      [f("photo", { control: "image" }), f("icon"), f("finish_label"), wide("made_from"), wide("finished_with"), wide("care"), wide("safety")],
      [toggle("takes_lettering"), f("lettering_limit", { control: "stepper" }), f("lettering_prompt"), wide("lettering_hint")],
      [toggle("published"), toggle("featured"), f("position", { control: "stepper" })],
    ),
  },
  // The shop's own categories: what its filter lists, in this order.
  {
    ref: "maker-categories",
    title: "Categories",
    group: "catalogue",
    icon: "tags",
    order: 2,
    table: "categories",
    config: form([title("name"), f("slug"), f("position", { control: "stepper" }), f("picture", { control: "image" })]),
  },
  {
    ref: "maker-options",
    title: "Options",
    group: "catalogue",
    icon: "list-checks",
    order: 3,
    table: "options",
    config: form(
      [title("name"), f("product_id", { control: "reference" }), f("kind", { control: "segmented" }), f("code"), f("price", { control: "currency" })],
      [f("material_id", { control: "reference" }), f("swatch"), f("feature_code"), f("min_qty", { control: "stepper" }), f("percent_off", { control: "number" })],
      [toggle("active"), f("position", { control: "stepper" })],
    ),
  },
  {
    ref: "maker-postage",
    title: "Postage",
    group: "catalogue",
    icon: "mail",
    order: 4,
    table: "postage_services",
    config: form([title("name"), f("code"), wide("detail", "text"), toggle("own_van"), { ...wide("van_area", "text"), showWhen: { field: "own_van", in: [true] } }, toggle("tracked"), f("dhl_product"), toggle("active"), f("position", { control: "stepper" })]),
  },
  {
    ref: "maker-postage-rates",
    title: "Postage rates",
    group: "catalogue",
    icon: "scale",
    order: 5,
    table: "postage_rates",
    config: form([f("service_id", { control: "reference" }), f("min_grams", { control: "number" }), f("max_grams", { control: "number" }), f("price", { control: "currency" })]),
  },

  // ── the workshop ────────────────────────────────────────────────────────────
  {
    ref: "maker-materials",
    title: "Materials",
    group: "workshop",
    icon: "trees",
    order: 1,
    table: "materials",
    config: form(
      [title("name"), f("code"), f("family"), f("group", { control: "select" }), f("thickness_mm", { control: "number" }), f("size_note"), f("unit", { control: "select" })],
      [f("on_hand", { control: "number" }), f("committed", { control: "number" }), f("available", { control: "number" }), f("reorder_at", { control: "number" }), f("cost", { control: "number" })],
      [f("machine_id", { control: "reference" }), f("tint"), wide("care"), toggle("active"), f("position", { control: "stepper" })],
    ),
  },
  {
    ref: "maker-stock",
    title: "Stock movements",
    group: "workshop",
    icon: "arrow-left-right",
    order: 2,
    table: "stock_movements",
    config: form(
      [f("material_id", { control: "reference" }), f("kind", { control: "select" }), f("qty", { control: "number" }), f("counted", { control: "number" }), f("units", { control: "number" })],
      [f("on_hand_before", { control: "number" }), f("on_hand_change", { control: "number" }), f("committed_change", { control: "number" })],
      [f("batch_id", { control: "reference" }), f("line_id", { control: "reference", reference: { name: "label_code", detail: ["summary"] } }), wide("note", "text"), f("made_at", { control: "datetime" }), f("made_by")],
    ),
  },
  {
    ref: "maker-machines",
    title: "Machines",
    group: "workshop",
    icon: "zap",
    order: 3,
    table: "machines",
    config: form([title("name"), f("code"), f("kind", { control: "segmented" }), f("detail"), f("icon"), toggle("active"), f("position", { control: "stepper" })]),
  },
  {
    ref: "maker-bookings",
    title: "Machine bookings",
    group: "workshop",
    icon: "calendar-clock",
    order: 4,
    table: "machine_bookings",
    config: form([f("machine_id", { control: "reference" }), f("batch_id", { control: "reference" }), f("kind", { control: "segmented" }), f("label"), f("starts_at", { control: "datetime" }), f("ends_at", { control: "datetime" }), f("booked_by")]),
  },
  {
    ref: "maker-batches",
    title: "Batches",
    group: "workshop",
    icon: "boxes",
    order: 5,
    table: "batches",
    config: form(
      [title("label"), f("machine_id", { control: "reference" }), f("material_id", { control: "reference" }), f("state", { control: "segmented" })],
      [f("sheets", { control: "number" }), f("piece_count", { control: "number" }), wide("note", "text")],
      [f("started_at", { control: "datetime" }), f("started_by"), f("done_at", { control: "datetime" })],
    ),
  },
  {
    ref: "maker-closures",
    title: "Closures",
    group: "workshop",
    icon: "calendar-x",
    order: 6,
    table: "closures",
    config: form([f("from_date", { control: "date" }), f("to_date", { control: "date" }), wide("reason", "text"), toggle("active")]),
  },

  // ── people ───────────────────────────────────────────────────────────────────
  {
    ref: "maker-customers",
    title: "Customers",
    group: "people",
    icon: "contact",
    order: 1,
    table: "customers",
    config: form([title("name"), f("email", { control: "email" }), f("language"), toggle("may_email"), f("created_at", { control: "datetime" }), f("forgotten_at", { control: "datetime" }), f("order_count", { control: "number" }), f("spent", { control: "currency" })]),
  },

  // ── the e-mails and the settings ────────────────────────────────────────────
  {
    ref: "maker-messages",
    title: "E-mails",
    group: "manage",
    icon: "message-square",
    order: 1,
    table: "messages",
    config: form([
      f("kind", { control: "select" }),
      f("status", { control: "select" }),
      f("to_address", { control: "email" }),
      f("language"),
      f("order_id", { control: "reference" }),
      f("proof_id", { control: "reference", reference: { name: "title" } }),
      f("request_id", { control: "reference" }),
      f("problem_id", { control: "reference" }),
      f("customer_id", { control: "reference" }),
      f("withdrawal_id", { control: "reference" }),
      f("due", { control: "datetime" }),
      f("sent_at", { control: "datetime" }),
      f("skip_reason", { control: "select" }),
      wide("error", "text"),
    ]),
  },
  {
    // The studio's one settings row, drawn as a settings page: its form and Save, no list, search, New or Delete.
    // An Adminium before 0.3.80 would draw a `page-settings` as the person's notification settings: hence the floor.
    ref: "maker-settings",
    template: "page-settings",
    title: "Settings",
    group: "manage",
    icon: "settings",
    order: 2,
    table: "settings",
    config: form(
      [title("studio_name"), f("phone", { control: "phone" }), f("email", { control: "email" }), wide("address", "text"), wide("about")],
      [f("ref_prefix"), f("first_order_number", { control: "number" }), f("proof_reminder_days", { control: "stepper" }), f("packaging_grams", { control: "number" }), toggle("taking_orders"), toggle("pay_first")],
      // Asking for reviews, showing them on the shop, how new ones go out, and the studio's page on a review site.
      [toggle("reviews_on"), toggle("reviews_public"), f("reviews_publish", { control: "select" }), f("reviews_public_since", { control: "datetime" }), f("review_link")],
      // The shop's look: what the customer pages show in place of the tree, the tagline, walnut and Manrope.
      [f("look", { control: "select" }), f("logo", { control: "image" }), f("tagline"), f("accent", { control: "mono" }), f("accent_dark", { control: "mono" }), f("font", { control: "select" })],
      // The theme layer, as plain fields: the studio's Look screen edits the same values with its thumbnails,
      // "Shown as" and Preview. The shop holds every colour to AA and checks every face, link and page itself.
      [
        f("accent_2", { control: "mono" }),
        f("accent_2_dark", { control: "mono" }),
        f("page_bg", { control: "mono" }),
        f("page_bg_dark", { control: "mono" }),
        f("surface_bg", { control: "mono" }),
        f("surface_bg_dark", { control: "mono" }),
        f("heading_face", { control: "select" }),
        f("text_face", { control: "select" }),
        f("shape", { control: "segmented" }),
        wide("footer_contact", "textarea"),
        toggle("announcement_shown"),
        rows("look_sections", [{ column: "section", width: "2fr" }, { column: "shown", width: "80px" }, { column: "position", width: "80px" }]),
        rows("footer_links", [{ column: "label", width: "1fr" }, { column: "url", width: "2fr" }, { column: "position", width: "80px" }]),
        rows("nav_pages", [{ column: "page", width: "2fr" }, { column: "in_nav", width: "80px" }, { column: "in_footer", width: "80px" }, { column: "position", width: "80px" }]),
      ],
      // The home page: its sections switched on, the announcement above the header, the hero and the studio's story.
      [
        toggle("home_sections"),
        wide("announcement_text", "text"),
        f("announcement_link"),
        f("announcement_link_label"),
        f("hero_heading"),
        wide("hero_line"),
        f("hero_picture", { control: "image" }),
        f("hero_alt"),
        f("story_title"),
        wide("story_text"),
        f("story_picture", { control: "image" }),
        f("story_alt"),
      ],
      // B0: the legal texts the shop's pages and order e-mails carry, and the EU switch (empty: the studio's country).
      [f("home_country"), f("vat_rate", { control: "number" }), toggle("sells_eu"), wide("legal_notice"), wide("terms"), wide("privacy"), wide("withdrawal_info")],
    ),
  },
  {
    // The legal texts as published, each version locked: the studio's Legal pages publish them from the drafts above.
    ref: "maker-legal-versions",
    title: "Legal texts versions",
    group: "manage",
    icon: "scroll-text",
    order: 3,
    table: "legal_versions",
    config: form(
      [title("version"), f("published_at", { control: "datetime" }), f("published_by")],
      [wide("legal_notice", "text"), wide("terms", "text"), wide("privacy", "text"), wide("withdrawal_info", "text")],
    ),
  },
];

/** A page as the manifest carries it. */
const pageOf = (spec: PageSpec) => ({
  ref: spec.ref,
  template: spec.template ?? "page-crud",
  title: { key: `mft.${spec.ref.replaceAll("-", ".")}`, fallback: spec.title },
  titles: titles(spec.title),
  nav: { group: spec.group, icon: spec.icon, order: spec.order },
  bindings: { rows: spec.table },
  config: spec.config,
});

export function pages(): unknown[] {
  return SPECS.map(pageOf);
}

/** Every page's ref, in order (the owner's role grants them by name). */
export const PAGE_REFS = SPECS.map((spec) => spec.ref);

/** The pages the studio's screens-only roles open records on. */
export const STUDIO_PAGES = ["maker-orders", "maker-proofs", "maker-lines"];
