/**
 * The demo's Adminium for Birch Row, in the page: the sample's rows, held in
 * memory and worked by the manifest's rules (`rules.ts`), a clock that stands
 * on Thursday 6 August 2026 at 16:40 until the demo card moves it, and the
 * add-ons switched on. The shop's door (`shop.ts`) and the studio's
 * (`studio.ts`) both read and write this one world, so an order placed in the
 * shop is on the studio's bench the moment it is placed.
 *
 * The sample's orders carry their own numbers (BR-2241 to BR-2290) and no
 * running number, so the first order placed here is BR-2291, as the
 * settings' `first_order_number` says.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import { dayIn, momentOf } from "../studio/time.ts";
import { closuresIn, deriveAll, nextStudioDay, type Tables } from "./rules.ts";
import { assetUrl } from "./files.ts";
import { DEMO_START, DEMO_ZONE, sampleTables, type Row } from "./sample.ts";
import { DEMO_REVIEWS, demoReviews } from "./reviews.ts";

/** Tables the sample adds no rows to, which the screens still read or write. */
const EMPTY = ["batches", "commission_requests", "problem_reports", "version_files", "order_line_features", "proofs", "postage_rates", "closures", "payments"];

/** The add-ons a new demo starts with: the Customiser the app requires, and Invoices and Forms, which the install ticks. */
export const START_ADD_ONS = ["customiser", "invoices", "forms"] as const;

/** The add-ons the demo card switches, by their marketplace keys. */
export const CARD_ADD_ONS = ["shipping-dhl", "barcode-labels", "inventory", "invoices", "holiday-calendars"] as const;
export type CardAddOn = (typeof CARD_ADD_ONS)[number];

/**
 * How the demo's home page is asked for, read once as the page opens (a move inside the shop drops the address's
 * query): `?home=off` is the shop as an update leaves it (the catalogue-only home, no announcement, no pages), and
 * `?home=catalogue` the catalogue-only home under the announcement. Anything else is the home page with its sections.
 */
const HOME_ASKED = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("home");

/**
 * The website's demo shows Birch Row's home page: the sample's words (`src/sample/birch-row.ts`), its sections
 * switched on, the studio's two pictures and a picture for each category, which the demo carries as the
 * Customiser's sample files.
 */
export function demoHome(settings: Row, categories: Row[] = [], asked: string | null = HOME_ASKED): void {
  if (asked === "off") {
    Object.assign(settings, { announcement_text: null, announcement_link: null, announcement_link_label: null });
    return;
  }
  if (asked === "catalogue") return;
  Object.assign(settings, { home_sections: true, hero_picture: assetUrl("photo:sign-house"), story_picture: assetUrl("photo:nook") });
  // Each starter category's picture, one of its own pieces' photos.
  for (const category of categories) {
    const photo = CATEGORY_PHOTOS[String(category["slug"])];
    if (photo !== undefined) category["picture"] = assetUrl(photo);
  }
}

/**
 * `?own=sample` dresses the demo in an owner's own theme over its look (the visual run's states): a warm page and
 * surface, an amber second accent, square corners, serif headings, and the footer's contact line and a link.
 */
const OWN_ASKED = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("own");

export function demoOwnLook(world: { settings(): Row; insert(table: string, values: Record<string, unknown>): Row }, asked: string | null = OWN_ASKED): void {
  if (asked !== "sample") return;
  const settings = world.settings();
  Object.assign(settings, { accent: "#1d4ed8", accent_2: "#f59e0b", page_bg: "#f7efe2", surface_bg: "#fffaf2", page_bg_dark: "#16120d", surface_bg_dark: "#211b14", heading_face: "serif", shape: "square", footer_contact: "Unit 4, Station Yard, Settle\nstudio@birchrow.example" });
  world.insert("footer_links", { settings_id: settings.id, label: "Write to us", url: "mailto:studio@birchrow.example", position: 1 });
  world.insert("look_sections", { settings_id: settings.id, section: "story", shown: true, position: 1 });
  world.insert("look_sections", { settings_id: settings.id, section: "hero", shown: true, position: 2 });
}

/** The photo each starter category shows on the demo's home page. */
const CATEGORY_PHOTOS: Readonly<Record<string, string>> = {
  coasters: "photo:coast-wal",
  signs: "photo:sign-layer",
  keyrings: "photo:key-acr",
  desk: "photo:book-wal",
  pots: "photo:pot-3d",
  mugs: "photo:mug-stone",
};

const same = (a: unknown, b: unknown) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);
const pad = (n: number, width: number) => String(n).padStart(width, "0");

export class DemoWorld {
  now: number;
  readonly zone = DEMO_ZONE;
  readonly currency = "GBP";
  readonly tables: Tables;
  readonly addOns: Set<string>;
  /** Whether the studio's Landing pages are served to the shop ("Our story"): not as an update leaves it (`?home=off`). */
  readonly pagesOn: boolean;
  /** The codes "e-mailed" to an address, newest last: the demo has no post office, so the card types them. */
  readonly codes = new Map<string, string[]>();
  /** Pictures the studio drew for a proof, by the proof's key: the shop's "Your order" shows the same one. */
  readonly pictures = new Map<string, Blob>();
  private readonly nextIds: Record<string, number> = {};
  private readonly listeners = new Set<() => void>();
  private serial = 0;

  constructor(start = DEMO_START) {
    this.now = start;
    this.tables = sampleTables();
    for (const table of EMPTY) this.tables[table] ??= [];
    for (const [table, rows] of Object.entries(this.tables)) this.nextIds[table] = Math.max(0, ...rows.map((r) => r.id)) + 1;
    this.addOns = new Set(START_ADD_ONS);
    demoHome(this.settings(), this.all("categories"));
    demoOwnLook(this);
    this.pagesOn = HOME_ASKED !== "off";
    deriveAll(this.tables);
    // Plan 91: Forms' reviews of the pieces the sample posted (the demo world's only; the install's sample has none).
    this.tables[DEMO_REVIEWS] = demoReviews(this.tables);
    // How new reviews go out, as a new install's row is written: published at once, flagged ones held. Asking stays as
    // the sample leaves it (off), so the shop's pages are drawn as they were.
    Object.assign(this.settings(), { reviews_publish: "hold", reviews_publish_asked: true });
    // The legal texts' first version, as an install writes it: the texts the settings start with, published.
    if (this.all("legal_versions").length === 0) {
      const s = this.settings();
      this.insert("legal_versions", { version: 1, status: "published", legal_notice: s["legal_notice"] ?? null, terms: s["terms"] ?? null, privacy: s["privacy"] ?? null, withdrawal_info: s["withdrawal_info"] ?? null, published_at: this.nowIso(), published_by: null });
    }
  }

  // ── reading ───────────────────────────────────────────────────────────────

  all(table: string): Row[] {
    return (this.tables[table] ??= []);
  }

  get(table: string, id: unknown): Row | undefined {
    return this.all(table).find((r) => same(r.id, id));
  }

  settings(): Row {
    return this.all("settings")[0] ?? { id: 1 };
  }

  /** The studio's day and wall time now. */
  today(): string {
    return dayIn(this.now, this.zone);
  }

  wallTime(): string {
    return new Intl.DateTimeFormat("en-GB", { timeZone: this.zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(this.now));
  }

  nowIso(): string {
    return new Date(this.now).toISOString();
  }

  // ── writing ───────────────────────────────────────────────────────────────

  insert(table: string, values: Record<string, unknown>): Row {
    const id = (this.nextIds[table] ??= 1);
    this.nextIds[table] = id + 1;
    const row = { ...values, id } as Row;
    this.all(table).push(row);
    return row;
  }

  update(table: string, id: unknown, values: Record<string, unknown>): Row {
    const row = this.get(table, id);
    if (row === undefined) throw new Error(`no ${table} ${String(id)}`);
    Object.assign(row, values);
    return row;
  }

  remove(table: string, id: unknown): void {
    this.tables[table] = this.all(table).filter((r) => !same(r.id, id));
  }

  /** After a write: every stored figure again, then whoever is watching. */
  changed(): void {
    deriveAll(this.tables);
    for (const listener of this.listeners) listener();
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** A code nobody else has, of a given length, for a link or a design: counted, never drawn at random. */
  code(prefix: string, length = 16): string {
    this.serial += 1;
    return `${prefix}${pad(this.serial, Math.max(1, length - prefix.length))}`.slice(0, length);
  }

  /** The order number the next order takes: the settings' first number, then one past the last given. */
  nextNumber(): { seq: number; number: string } {
    const first = Number(this.settings()["first_order_number"] ?? 1);
    const given = this.all("orders").map((o) => Number(o["number_seq"])).filter((n) => Number.isFinite(n) && n > 0);
    const seq = given.length === 0 ? first : Math.max(...given) + 1;
    return { seq, number: `${String(this.settings()["ref_prefix"] ?? "")}${String(seq)}` };
  }

  /**
   * An order paid online, as a payment service would pay it: the demo has no
   * money and no service, so the order is simply paid what it still owes,
   * now, and the payment written down as Adminium writes one.
   */
  pay(orderId: unknown): Row | null {
    const order = this.get("orders", orderId);
    if (order === undefined || Number(order["pay_due"] ?? 0) <= 0) return null;
    const payment = this.insert("payments", {
      order_id: order.id,
      amount: order["pay_due"],
      paid_at: this.nowIso(),
      method: "online",
      payment_ref: this.code("pay_demo_", 24),
      provider: "payments-stripe",
      currency: this.currency,
      refunded: "0.00",
      note: null,
      // The studio's day and time it came in, which the demo's rules count an order made once paid from.
      day: this.today(),
      time: this.wallTime(),
    });
    this.changed();
    return payment;
  }

  // ── the clock and the add-ons ─────────────────────────────────────────────

  /** "+1 studio day": the next day the studio works (Tuesday to Saturday, not a closure), at the same time of day. */
  advanceStudioDay(): void {
    const next = nextStudioDay(this.today(), closuresIn(this.tables));
    this.now = Date.parse(String(momentOf(`${next} ${this.wallTime()}`, this.zone)));
    this.changed();
  }

  setAddOn(key: string, on: boolean): void {
    if (on) this.addOns.add(key);
    else this.addOns.delete(key);
    this.changed();
  }
}
