/**
 * The studio's door into the demo's Adminium: every row the screens read,
 * and each write made the way the real server makes it — a line held at
 * "make" until its proof is approved, a move refused when the row has moved
 * on since the screen read it, a proof numbered per line, a booking that
 * overlaps another refused, a batch and the sheets it takes saved together.
 *
 * Signed in as Ada, who owns the studio, so every screen is open.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import { DEMO_REVIEWS, demoTotals } from "./reviews.ts";
import { demoPageList } from "./pages.ts";
import type { LookList, OrderRefund, Person, SendProof, StaffPayments, StudioData, StudioDoor, StudioFacts } from "../studio/door.ts";
import { LINE_MOVES, ORDER_MOVES } from "../studio/facts.ts";
import { HOLIDAY_ADD_ON, holidayClosure } from "../studio/holidays.ts";
import { ApiError, type Id, type Row } from "../studio/wire.ts";
import { STUDIO_DAYS } from "./rules.ts";
import type { DemoWorld } from "./world.ts";
import type { AddOnRegistry } from "../add-ons/host.ts";

const same = (a: unknown, b: unknown) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);
const copy = <T>(value: T): T => structuredClone(value);
const byNumber = (column: string) => (a: Row, b: Row) => Number(a[column] ?? 0) - Number(b[column] ?? 0) || Number(a.id) - Number(b.id);

/**
 * Holiday calendars' table as the demo has it: the British days after the
 * pinned Thursday that "Add as a closure" offers. A STAND-IN: the add-on as
 * released carries sets for the United States, Germany, France, Czechia and
 * Denmark and none for Britain, so a real Birch Row reads none of these.
 * The names are the ones GOV.UK gives the English bank holidays.
 */
export const DEMO_HOLIDAYS: readonly Row[] = [
  { id: 1, country: "GB", region: "england-and-wales", day: "2026-08-31", name: "Summer bank holiday" },
  { id: 2, country: "GB", region: "england-and-wales", day: "2026-12-25", name: "Christmas Day" },
  { id: 3, country: "GB", region: "england-and-wales", day: "2026-12-28", name: "Boxing Day (substitute day)" },
];

/** The person the studio is signed in as. */
export const DEMO_PERSON: Person = { name: "Ada", roles: ["owner"], can: () => true };

export class DemoStudio implements StudioDoor {
  private readonly world: DemoWorld;

  constructor(world: DemoWorld) {
    this.world = world;
  }

  /** The owner's live Landing pages, as the demo shop serves them ("Our story"). */
  async landingPages(): Promise<{ address: string; title: string }[]> {
    return this.world.pagesOn ? demoPageList().map(({ address, title }) => ({ address, title })) : [];
  }

  /** The demo's preview opens this same page in a new tab, where the shop asks this one for the unsaved look. */
  shopAddress(): string | null {
    return typeof window === "undefined" ? null : `${window.location.origin}${import.meta.env.BASE_URL}`;
  }

  /** The DHL client half compiled into the demo, answering from its demo carrier: no real booking is made. */
  async addOnRegistry(): Promise<AddOnRegistry> {
    return (await import("../add-ons/registry.ts")).STUDIO_REGISTRY;
  }
  /** No Adminium here: the demo's parcels stay with its demo carrier. */
  abroad(): null {
    return null;
  }

  /** The demo has no Deliveries, so nothing goes with a van. */
  van(): null {
    return null;
  }

  async saveAddress(order: Row, values: Record<string, string | null>): Promise<Row> {
    this.world.update("orders", order.id, values);
    this.world.changed();
    return copy(this.world.get("orders", order.id)!);
  }

  async savePhone(order: Row, phone: string): Promise<Row> {
    this.world.update("orders", order.id, { phone });
    this.world.changed();
    return copy(this.world.get("orders", order.id)!);
  }

  shipping(): null {
    return null;
  }
  /** No Adminium serves the Customiser's panels to the demo: the sheet says where they are drawn. */
  panels(): null {
    return null;
  }

  who(): Person {
    return DEMO_PERSON;
  }

  facts(): StudioFacts {
    return { zone: this.world.zone, currency: this.world.currency, studioDays: [...STUDIO_DAYS], vanDays: [...STUDIO_DAYS], addOns: [...this.world.addOns], addOnSettings: this.world.addOns.has("shipping-dhl") ? { "shipping-dhl": { demo_transport: true } } : {}, connectionId: null };
  }

  now(): number {
    return this.world.now;
  }

  async load(): Promise<StudioData> {
    const w = this.world;
    const lines = [...w.all("order_lines")].sort((a, b) => Number(a["order_id"]) - Number(b["order_id"]) || Number(a["position"] ?? 0) - Number(b["position"] ?? 0));
    const named = new Set(lines.map((l) => String(l["design_id"] ?? "")).filter((id) => id !== ""));
    const versions = w.all("design_versions").filter((v) => named.has(String(v["design_id"]))).sort((a, b) => Number(b["version"]) - Number(a["version"]));
    const versionIds = new Set(versions.map((v) => String(v.id)));
    return copy({
      // B0: the cancellations a visitor sent through the demo shop, newest first.
      withdrawals: [...w.all("withdrawals")].sort((a, b) => Number(b.id) - Number(a.id)),
      receipts: [],
      legalVersions: [...w.all("legal_versions")].sort((a, b) => Number(b["version"]) - Number(a["version"])),
      lookSections: [...w.all("look_sections")].sort(byNumber("position")),
      footerLinks: [...w.all("footer_links")].sort(byNumber("position")),
      navPages: [...w.all("nav_pages")].sort(byNumber("position")),
      settings: w.settings(),
      products: [...w.all("products")].sort(byNumber("position")),
      options: [...w.all("options")].sort(byNumber("position")),
      materials: [...w.all("materials")].sort(byNumber("position")),
      machines: [...w.all("machines")].sort(byNumber("position")),
      services: [...w.all("postage_services")].sort(byNumber("position")),
      closures: w.all("closures"),
      customers: w.all("customers"),
      orders: w.all("orders"),
      lines,
      features: w.all("order_line_features"),
      proofs: [...w.all("proofs")].sort((a, b) => Number(a["line_id"]) - Number(b["line_id"]) || Number(a["version"]) - Number(b["version"])),
      bookings: [...w.all("machine_bookings")].sort((a, b) => String(a["starts_at"]).localeCompare(String(b["starts_at"]))),
      batches: w.all("batches"),
      movements: w.all("stock_movements"),
      designs: w.all("designs").filter((d) => named.has(String(d.id))),
      versions,
      files: w.all("version_files").filter((f) => versionIds.has(String(f["version_id"]))),
      holidays: w.addOns.has(HOLIDAY_ADD_ON) ? [...DEMO_HOLIDAYS] : null,
      payments: w.all("payments"),
      // Forms' reviews, newest first, and their totals, while Forms is on.
      ...(w.addOns.has("forms") ? { reviews: [...w.all(DEMO_REVIEWS)].sort((a, b) => String(b["submitted_at"]).localeCompare(String(a["submitted_at"]))), reviewTotals: demoTotals(w.all(DEMO_REVIEWS)), reviewHolds: new Map(), reviewsDelete: true } : {}),
    });
  }

  /** A review deleted for good: it leaves the demo's reviews and their totals. Ada runs the install, so she may. */
  async deleteReview(review: Row): Promise<void> {
    const rows = this.world.all(DEMO_REVIEWS);
    const at = rows.findIndex((r) => String(r.id) === String(review.id));
    if (at >= 0) rows.splice(at, 1);
    this.world.changed();
  }

  /** A review published, hidden with a reason, or answered, as Forms would keep it. */
  async saveReview(review: Row, values: { state?: "published" | "hidden"; hide_reason?: string; reply?: string }): Promise<Row> {
    const saved = this.world.update(DEMO_REVIEWS, review.id, values);
    this.world.changed();
    return copy(saved!);
  }

  /** The demo takes payments online and no money moves; Ada may give money back, which the demo does at once. */
  payments(): StaffPayments {
    return { on: true, online: true, test: false, refund: true };
  }

  /** No kit in the page: the demo's own refund stands in for Adminium's two steps. */
  kit(): null {
    return null;
  }

  csrf(): null {
    return null;
  }

  async payLink(order: Row): Promise<{ url: string; expiresAt: number }> {
    const held = this.world.get("orders", order.id);
    if (held === undefined || Number(held["pay_due"] ?? 0) <= 0) throw new ApiError(409, "NOTHING_DUE", "Nothing is left to pay.");
    return { url: `demo-pay:${String(held.id)}`, expiresAt: this.world.now + 30 * 86_400_000 };
  }

  async saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean }): Promise<Row> {
    const row = this.world.update("withdrawals", withdrawal.id, { ...values, ...(values.checked === true ? { checked_at: this.world.nowIso(), checked_by: "Demo" } : {}) });
    this.world.changed();
    return copy(row);
  }

  /** Publishing in the demo: the drafts as the next version, as Adminium fills one. */
  async publishLegal(): Promise<Row> {
    const w = this.world;
    const s = w.settings();
    const next = Math.max(0, ...w.all("legal_versions").map((v) => Number(v["version"]))) + 1;
    const row = w.insert("legal_versions", { version: next, status: "published", legal_notice: s["legal_notice"] ?? null, terms: s["terms"] ?? null, privacy: s["privacy"] ?? null, withdrawal_info: s["withdrawal_info"] ?? null, published_at: w.nowIso(), published_by: "Demo" });
    w.changed();
    return copy(row);
  }

  /** The Look screen's save, in the demo's own world: the look columns, and each list written whole in its order. */
  async saveLook(_settings: Row, values: Record<string, unknown>, lists: Partial<Record<LookList, Record<string, unknown>[]>>): Promise<void> {
    const settings = this.world.settings();
    Object.assign(settings, values);
    for (const [table, rows] of Object.entries(lists) as [LookList, Record<string, unknown>[]][]) {
      for (const old of [...this.world.all(table)]) this.world.remove(table, old.id);
      rows.forEach(({ id: _id, ...row }, i) => this.world.insert(table, { ...row, settings_id: settings.id, position: i + 1 }));
    }
    this.world.changed();
  }

  async saveSettings(_settings: Row, values: Record<string, unknown>): Promise<Row> {
    const settings = this.world.settings();
    Object.assign(settings, values);
    this.world.changed();
    return copy(settings);
  }

  /** A refund in the demo: given back at once, as the payment service would confirm it. */
  async refund(payment: Row, amount: string, reason: string): Promise<Row> {
    const held = this.world.get("payments", payment.id);
    if (held === undefined) throw new ApiError(404, "NOT_FOUND", "No such payment.");
    const given = Math.round(Number(held["refunded"] ?? 0) * 100) + Math.round(Number(amount) * 100);
    this.world.update("payments", payment.id, { refunded: (given / 100).toFixed(2) });
    // Kept as Adminium keeps a refund: when, how much, who gave it and why.
    this.refunds.push({ ref: String(held["payment_ref"]), refund: { at: this.world.now, amount: Number(amount).toFixed(2), state: "succeeded", by: DEMO_PERSON.name, reason: "other", note: reason.trim() === "" ? null : reason.trim() } });
    this.world.changed();
    return copy(this.world.get("payments", payment.id)!);
  }

  /** The refunds given in this demo, by payment. */
  private readonly refunds: { ref: string; refund: OrderRefund }[] = [];

  async refundsOf(order: Row): Promise<Record<string, OrderRefund[]>> {
    const refs = new Set(this.world.all("payments").filter((p) => same(p["order_id"], order.id)).map((p) => String(p["payment_ref"])));
    const out: Record<string, OrderRefund[]> = {};
    for (const { ref, refund } of this.refunds) if (refs.has(ref)) (out[ref] ??= []).push({ ...refund });
    return out;
  }

  /** A row moved from the state the screen saw: refused when it is not there any more, or the move is not one the table allows. */
  private move(table: string, row: Row, column: string, to: string, moves: Readonly<Record<string, readonly string[]>>, values: Record<string, unknown> = {}): Row {
    const held = this.world.get(table, row.id);
    if (held === undefined) throw new ApiError(404, "NOT_FOUND", "No such row.");
    const from = String(held[column]);
    if (from !== String(row[column])) throw new ApiError(409, "STATE_MOVE_REFUSED", "It moved on.", { from, to, named: row[column] });
    if (!(moves[from] ?? []).includes(to)) throw new ApiError(409, "STATE_MOVE_REFUSED", "Not a move this table makes.", { from, to });
    return this.world.update(table, row.id, { [column]: to, ...values });
  }

  async moveLine(line: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    const held = this.world.get("order_lines", line.id);
    // Words or a design go to the bench once the proof is approved (the move's `requires`).
    if (held !== undefined && held["stage"] === "make" && to === "making" && Number(held["proof_ok"]) !== 1) throw new ApiError(409, "STATE_MOVE_REFUSED", "The proof is not approved.", { from: "make", to: "making" });
    const at = this.world.nowIso();
    const stamps = to === "making" ? { started_at: at } : to === "finishing" ? { finishing_at: at } : to === "ready" ? { made_at: at, made_by: DEMO_PERSON.name } : {};
    const row = this.move("order_lines", line, "stage", to, LINE_MOVES, { ...stamps, ...values });
    this.world.changed();
    return copy(row);
  }

  async updateLine(line: Row, values: Record<string, unknown>): Promise<Row> {
    const row = this.world.update("order_lines", line.id, values);
    this.world.changed();
    return copy(row);
  }

  async tellNewNumber(order: Row, label: { tracking: string; carrier: string }): Promise<Row> {
    return this.moveOrder(order, String(order["status"]), { tracking: label.tracking, carrier: label.carrier, number_told_at: new Date(this.now()).toISOString() });
  }

  async moveOrder(order: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    const stamps = to === "posted" ? { posted_at: this.world.nowIso(), posted_by: DEMO_PERSON.name } : to === "cancelled" ? { cancelled_at: this.world.nowIso() } : {};
    const row = this.move("orders", order, "status", to, ORDER_MOVES, { ...stamps, ...values });
    this.world.changed();
    return copy(row);
  }

  async sendProof(input: SendProof): Promise<Row> {
    const w = this.world;
    const earlier = w.all("proofs").filter((p) => same(p["line_id"], input.line.id));
    const version = earlier.reduce((top, p) => Math.max(top, Number(p["version"] ?? 0)), 0) + 1;
    const row = w.insert("proofs", { order_id: input.order.id, line_id: input.line.id, version, kind: input.kind, design_version_id: input.designVersionId, note: input.note, picture: null, state: "sent", sent_at: w.nowIso(), answered_at: null, reminded_at: null, change_note: null });
    if ("blob" in input.picture) {
      w.pictures.set(String(row.id), input.picture.blob);
      row["picture"] = typeof URL.createObjectURL === "function" ? URL.createObjectURL(input.picture.blob) : null;
    }
    // As Adminium does in the same write (`states.supersedes`): the line's proof still out is answered by this one.
    for (const before of earlier) if (before["state"] === "sent" || before["state"] === "change_asked") w.update("proofs", before.id, { state: "superseded" });
    w.changed();
    return copy(row);
  }

  async remind(proof: Row): Promise<Row> {
    const row = this.world.update("proofs", proof.id, { reminded_at: this.world.nowIso() });
    this.world.changed();
    return copy(row);
  }

  async spoil(input: { line: Row; materialId: Id; units: number; note: string | null }): Promise<Row> {
    const line = this.world.get("order_lines", input.line.id);
    const row = this.world.insert("stock_movements", { material_id: input.materialId, kind: "spoiled", qty: null, units: input.units, per_unit: line?.["stock_per_unit"] ?? null, line_id: input.line.id, note: input.note, made_at: this.world.nowIso() });
    this.world.changed();
    return copy(row);
  }

  async saveProduct(product: Row, values: Record<string, unknown>): Promise<Row> {
    const row = this.world.update("products", product.id, values);
    this.world.changed();
    return copy(row);
  }

  async addHolidayClosure(holiday: Row): Promise<Row> {
    const row = this.world.insert("closures", holidayClosure(holiday));
    this.world.changed();
    return copy(row);
  }

  /** Whether a machine is booked by another row for any of a time. */
  private taken(machineId: Id, from: number, to: number): boolean {
    return this.world.all("machine_bookings").some((b) => same(b["machine_id"], machineId) && Date.parse(String(b["starts_at"])) < to && from < Date.parse(String(b["ends_at"])));
  }

  async book(input: { machineId: Id; label: string; startsAt: string; endsAt: string }): Promise<Row> {
    const from = Date.parse(input.startsAt);
    const to = Date.parse(input.endsAt);
    if (this.taken(input.machineId, from, to)) throw new ApiError(409, "BOOKING_TAKEN", "The machine is booked then.");
    const row = this.world.insert("machine_bookings", { machine_id: input.machineId, kind: "run", label: input.label, starts_at: new Date(from).toISOString(), ends_at: new Date(to).toISOString(), batch_id: null });
    this.world.changed();
    return copy(row);
  }

  async unbook(booking: Row): Promise<void> {
    this.world.remove("machine_bookings", booking.id);
    this.world.changed();
  }

  async createBatch(input: { label: string; machineId: Id; materialId: Id; sheets: number; booking: { startsAt: string; endsAt: string } }): Promise<Row> {
    const w = this.world;
    // One write, as Adminium takes it: a time that is taken refuses the batch, its booking and its sheets alike.
    const from = Date.parse(input.booking.startsAt);
    const to = Date.parse(input.booking.endsAt);
    if (this.taken(input.machineId, from, to)) throw new ApiError(409, "BOOKING_TAKEN", "The machine is booked then.");
    // Its state is the table's first, which Adminium fills in and no screen reads; `moveBatch` writes the next.
    const batch = w.insert("batches", { label: input.label, machine_id: input.machineId, material_id: input.materialId, sheets: input.sheets, state: null });
    w.insert("machine_bookings", { machine_id: input.machineId, kind: "run", label: input.label, starts_at: new Date(from).toISOString(), ends_at: new Date(to).toISOString(), batch_id: batch.id });
    w.insert("stock_movements", { material_id: input.materialId, kind: "used", qty: input.sheets.toFixed(2), batch_id: batch.id, note: input.label, made_at: w.nowIso() });
    w.changed();
    return copy(batch);
  }

  async moveBatch(batch: Row, to: string): Promise<Row> {
    const row = this.world.update("batches", batch.id, { state: to });
    this.world.changed();
    return copy(row);
  }

  async count(input: { materialId: Id; counted: number }): Promise<Row> {
    const w = this.world;
    const before = Number(w.get("materials", input.materialId)?.["on_hand"] ?? 0);
    const row = w.insert("stock_movements", { material_id: input.materialId, kind: "count", counted: input.counted, on_hand_before: before, made_at: w.nowIso() });
    w.changed();
    return copy(row);
  }

  /**
   * A sheet of labels, as Barcode labels would draw it: one line of text a
   * piece, in a page of its own. A picture made in the browser, so it opens
   * without a server.
   */
  async render(input: { kind: string; ref: string; pk: Id }): Promise<{ contentUrl: string; printUrl: string | null }> {
    const line = this.world.get(input.ref, input.pk);
    const code = String(line?.["label_code"] ?? line?.id ?? "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="120" viewBox="0 0 400 120"><rect width="400" height="120" fill="#fff"/><text x="20" y="50" font-family="monospace" font-size="28">${code}</text><text x="20" y="90" font-family="sans-serif" font-size="18">${String(line?.["product_name"] ?? "")}</text></svg>`;
    const url = typeof URL.createObjectURL === "function" ? URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })) : `data:image/svg+xml,${encodeURIComponent(svg)}`;
    return { contentUrl: url, printUrl: null };
  }
}
