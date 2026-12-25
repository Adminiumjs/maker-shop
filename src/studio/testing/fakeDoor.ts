/**
 * A stand-in for the studio's door: it keeps the fixture's rows, writes each
 * change into them the way the server would store it (a stage, a status, a
 * new proof row), and records every call, in order, with what it was given.
 * A test can make the next call of a kind refuse, as Adminium would.
 *
 * Tests only; nothing that ships imports it.
 */
import type { ShippingDoor } from "../../add-ons/shipping-door.ts";
import type { LookList, OrderRefund, PanelDoor, Person, SendProof, StaffKit, StaffPayments, StudioData, StudioDoor, StudioFacts, VanDoor } from "../door.ts";
import { ApiError, same, type Id, type Row } from "../wire.ts";
import { holidayClosure } from "../holidays.ts";
import { FACTS, fixture, person, THURSDAY } from "./fixture.ts";
import type { AddOnRegistry } from "../../add-ons/host.ts";

export interface Call {
  method: string;
  args: Record<string, unknown>;
}

export class FakeDoor implements StudioDoor {
  data: StudioData;
  calls: Call[] = [];
  private readonly person: Person;
  private readonly studio: StudioFacts;
  private refusals = new Map<string, ApiError>();
  private nextId = 5000;

  constructor(options: { roles?: string[]; data?: StudioData; facts?: Partial<StudioFacts> } = {}) {
    this.data = options.data ?? fixture();
    this.person = person(options.roles ?? ["owner"]);
    this.studio = { ...FACTS, ...options.facts };
  }

  /** The next call of `method` is refused with this. */
  refuse(method: string, error: ApiError): void {
    this.refusals.set(method, error);
  }

  private record(method: string, args: Record<string, unknown>): void {
    this.calls.push({ method, args });
    const refusal = this.refusals.get(method);
    if (refusal !== undefined) {
      this.refusals.delete(method);
      throw refusal;
    }
  }

  private update(list: Row[], id: Id, values: Record<string, unknown>): Row {
    const i = list.findIndex((r) => same(r.id, id));
    if (i < 0) throw new ApiError(404, "NOT_FOUND", "No such row.");
    list[i] = { ...list[i]!, ...values };
    return list[i]!;
  }

  /** The DHL client half compiled into the demo, answering from its demo carrier: no real booking is made. */
  async addOnRegistry(): Promise<AddOnRegistry> {
    return (await import("../../add-ons/registry.ts")).STUDIO_REGISTRY;
  }
  /** The shipping door a test hands in; none by default, as in the demo. */
  shippingDoor: ShippingDoor | null = null;
  shipping(): ShippingDoor | null {
    return this.shippingDoor;
  }
  /** The Customiser's panels' door a test hands in; none by default, as in the demo. */
  panelDoor: PanelDoor | null = null;
  panels(): PanelDoor | null {
    return this.panelDoor;
  }

  async signOut(): Promise<void> {
    this.record("signOut", {});
  }

  who(): Person {
    return this.person;
  }
  facts(): StudioFacts {
    return this.studio;
  }
  now(): number {
    return THURSDAY;
  }
  async load(): Promise<StudioData> {
    return structuredClone(this.data);
  }

  async moveLine(line: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    this.record("moveLine", { id: line.id, from: line["stage"], to, values });
    return this.update(this.data.lines, line.id, { stage: to, ...values });
  }
  async updateLine(line: Row, values: Record<string, unknown>): Promise<Row> {
    this.record("updateLine", { id: line.id, values });
    return this.update(this.data.lines, line.id, values);
  }
  async tellNewNumber(order: Row, label: { tracking: string; carrier: string }): Promise<Row> {
    return this.moveOrder(order, String(order["status"]), { tracking: label.tracking, carrier: label.carrier, number_told_at: new Date(this.now()).toISOString() });
  }

  async moveOrder(order: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    this.record("moveOrder", { id: order.id, from: order["status"], to, values });
    return this.update(this.data.orders, order.id, { status: to, ...values });
  }
  async sendProof(input: SendProof): Promise<Row> {
    const picture = "copyOf" in input.picture ? { copyOf: input.picture.copyOf } : { filename: input.picture.filename, type: input.picture.blob.type };
    this.record("sendProof", { order: input.order.id, line: input.line.id, kind: input.kind, picture, designVersionId: input.designVersionId, note: input.note });
    this.nextId += 1;
    const earlier = this.data.proofs.filter((p) => same(p["line_id"], input.line.id));
    const version = earlier.length + 1;
    const row: Row = { id: this.nextId, order_id: input.order.id, line_id: input.line.id, version, kind: input.kind, picture: "/api/v1/files/file_01J8Z6Q3M4N5P6R7S8T9V0W1XZ/content", state: "sent", sent_at: new Date(THURSDAY).toISOString() };
    this.data.proofs.push(row);
    this.update(this.data.lines, input.line.id, { proof_state: "sent", proof_ok: 0 });
    // Adminium's own move in the same write (`states.supersedes`), never a call of the screen's.
    for (const before of earlier) if (before["state"] === "sent" || before["state"] === "change_asked") this.update(this.data.proofs, before.id, { state: "superseded" });
    return row;
  }
  async remind(proof: Row): Promise<Row> {
    this.record("remind", { id: proof.id });
    return this.update(this.data.proofs, proof.id, { reminded_at: new Date(THURSDAY).toISOString() });
  }
  async spoil(input: { line: Row; materialId: Id; units: number; note: string | null }): Promise<Row> {
    this.record("spoil", { line: input.line.id, materialId: input.materialId, units: input.units, note: input.note });
    this.nextId += 1;
    return { id: this.nextId, kind: "spoiled", units: input.units, line_id: input.line.id, material_id: input.materialId };
  }
  async saveProduct(product: Row, values: Record<string, unknown>): Promise<Row> {
    this.record("saveProduct", { id: product.id, values });
    return this.update(this.data.products, product.id, values);
  }

  async addHolidayClosure(holiday: Row): Promise<Row> {
    const values = holidayClosure(holiday);
    this.record("addHolidayClosure", { id: holiday.id, values });
    this.nextId += 1;
    const row: Row = { id: this.nextId, ...values };
    this.data.closures.push(row);
    return row;
  }

  async book(input: { machineId: Id; label: string; startsAt: string; endsAt: string }): Promise<Row> {
    this.record("book", { ...input });
    this.nextId += 1;
    const row: Row = { id: this.nextId, machine_id: input.machineId, kind: "run", label: input.label, starts_at: input.startsAt, ends_at: input.endsAt, batch_id: null };
    this.data.bookings.push(row);
    return row;
  }
  async unbook(booking: Row): Promise<void> {
    this.record("unbook", { id: booking.id });
    this.data.bookings = this.data.bookings.filter((b) => !same(b.id, booking.id));
  }
  async createBatch(input: { label: string; machineId: Id; materialId: Id; sheets: number; booking: { startsAt: string; endsAt: string } }): Promise<Row> {
    this.record("createBatch", { ...input });
    this.nextId += 1;
    const batch: Row = { id: this.nextId, label: input.label, machine_id: input.machineId, material_id: input.materialId, sheets: input.sheets, state: "planned" };
    this.data.batches.push(batch);
    this.nextId += 1;
    this.data.bookings.push({ id: this.nextId, machine_id: input.machineId, kind: "run", label: input.label, starts_at: input.booking.startsAt, ends_at: input.booking.endsAt, batch_id: batch.id });
    this.nextId += 1;
    this.data.movements.push({ id: this.nextId, material_id: input.materialId, kind: "used", qty: input.sheets, batch_id: batch.id });
    return batch;
  }
  async moveBatch(batch: Row, to: string): Promise<Row> {
    this.record("moveBatch", { id: batch.id, from: batch["state"], to });
    return this.update(this.data.batches, batch.id, { state: to });
  }
  async count(input: { materialId: Id; counted: number }): Promise<Row> {
    this.record("count", { ...input });
    this.nextId += 1;
    const material = this.data.materials.find((m) => same(m.id, input.materialId));
    const row: Row = { id: this.nextId, material_id: input.materialId, kind: "count", counted: input.counted, on_hand_before: material?.["on_hand"] ?? 0, made_at: new Date(THURSDAY).toISOString() };
    this.data.movements.push(row);
    if (material !== undefined) this.update(this.data.materials, material.id, { on_hand: input.counted });
    return row;
  }
  async render(input: { kind: string; ref: string; pk: Id; values?: Record<string, unknown> }): Promise<{ contentUrl: string; printUrl: string | null }> {
    this.record("render", { ...input });
    return { contentUrl: "/api/v1/documents/doc_1/content", printUrl: "/api/v1/documents/doc_1/print" };
  }

  /** What Adminium says of payments for this person; none unless a test says (the screens then read as before payments). */
  pay: StaffPayments | null = null;
  /** Adminium's kit, for the refund; none unless a test hands one in. */
  kitAt: StaffKit | null = null;
  payments(): StaffPayments | null {
    return this.pay;
  }
  kit(): StaffKit | null {
    return this.kitAt;
  }
  csrf(): string | null {
    return "csrf-token";
  }
  async payLink(order: Row): Promise<{ url: string; expiresAt: number }> {
    this.record("payLink", { id: order.id });
    return { url: `pay-link:${String(order.id)}`, expiresAt: THURSDAY + 30 * 86_400_000 };
  }
  async refund(payment: Row, amount: string, reason: string): Promise<Row> {
    this.record("refund", { id: payment.id, amount, reason });
    const held = this.data.payments.find((p) => same(p.id, payment.id))!;
    return this.update(this.data.payments, payment.id, { refunded: (Number(held["refunded"] ?? 0) + Number(amount)).toFixed(2) });
  }
  /** The refunds Adminium keeps, by payment reference; none unless a test gives some (then the card says who and why). */
  kept: Record<string, OrderRefund[]> | null = null;
  async refundsOf(order: Row): Promise<Record<string, OrderRefund[]>> {
    this.record("refundsOf", { id: order.id });
    return structuredClone(this.kept ?? {});
  }
  abroad(): null {
    return null;
  }

  /** The van's deliveries a test hands in; none by default, as in the demo. */
  vanDoor: VanDoor | null = null;
  van(): VanDoor | null {
    return this.vanDoor;
  }

  async saveAddress(order: Row, values: Record<string, string | null>): Promise<Row> {
    this.record("saveAddress", { id: order.id, values });
    return this.update(this.data.orders, order.id, values);
  }

  async savePhone(order: Row, phone: string): Promise<Row> {
    this.record("savePhone", { id: order.id, phone });
    return { ...order, phone };
  }

  async saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean }): Promise<Row> {
    this.record("saveWithdrawal", { id: withdrawal.id, values });
    const row = (this.data.withdrawals ?? []).find((w) => String(w.id) === String(withdrawal.id))!;
    Object.assign(row, values, values.checked === true ? { checked_at: "2026-08-06T16:41:00Z", checked_by: "Sam" } : {});
    return row;
  }

  /** A review deleted for good, out of the fixture's reviews. */
  async deleteReview(review: Row, reason: string): Promise<void> {
    this.record("deleteReview", { id: review.id, reason });
    this.data.reviews = (this.data.reviews ?? []).filter((r) => String(r.id) !== String(review.id));
  }

  /** A review moved or answered, written into the fixture's reviews as Forms & surveys would store it. */
  async saveReview(review: Row, values: { state?: "published" | "hidden"; hide_reason?: string; reply?: string }): Promise<Row> {
    this.record("saveReview", { id: review.id, values });
    return this.update((this.data.reviews ??= []), review.id as Id, values);
  }

  async saveSettings(settings: Row, values: Record<string, unknown>): Promise<Row> {
    this.record("saveSettings", { id: settings.id, values });
    this.data.settings = { ...this.data.settings!, ...values };
    return this.data.settings;
  }

  /** The Look screen's save: the look columns, and each list given written whole in its order. */
  async saveLook(settings: Row, values: Record<string, unknown>, lists: Partial<Record<LookList, Record<string, unknown>[]>>): Promise<void> {
    this.record("saveLook", { id: settings.id, values, lists });
    this.data.settings = { ...this.data.settings!, ...values };
    const key = { look_sections: "lookSections", footer_links: "footerLinks", nav_pages: "navPages" } as const;
    for (const [table, rows] of Object.entries(lists) as [LookList, Record<string, unknown>[]][]) {
      this.data[key[table]] = rows.map((row, i) => ({ ...row, id: (row["id"] as Id | undefined) ?? this.nextId++, settings_id: settings.id, position: i + 1 }));
    }
  }

  /** The owner's live Landing pages a test hands in; none by default. */
  pages: { address: string; title: string }[] = [];
  async landingPages(): Promise<{ address: string; title: string }[]> {
    return this.pages;
  }

  /** Where a test's preview opens: the shop beside the studio. */
  shop: string | null = "http://localhost:3000/apps/maker/customer/";
  shopAddress(): string | null {
    return this.shop;
  }

  /** The skin package the shop wears, as a test hands it in; none by default. */
  package: { name: string; server: boolean } | null = null;
  async skinPackage(): Promise<{ name: string; server: boolean } | null> {
    return this.package;
  }

  /** Studio › Skins, for a test whose person may open it; null by default. */
  skinsAt: string | null = null;
  async studioSkinsAddress(): Promise<string | null> {
    return this.skinsAt;
  }

  /** A new version: each text its draft, numbered next, as Adminium fills it. */
  async publishLegal(): Promise<Row> {
    this.record("publishLegal", {});
    const versions = (this.data.legalVersions ??= []);
    const next = Math.max(0, ...versions.map((v) => Number(v["version"]))) + 1;
    const s: Row = this.data.settings ?? { id: 0 };
    const row: Row = { id: this.nextId++, version: next, status: "published", legal_notice: s["legal_notice"] ?? null, terms: s["terms"] ?? null, privacy: s["privacy"] ?? null, withdrawal_info: s["withdrawal_info"] ?? null, published_at: "2026-08-06T16:42:00Z", published_by: "Sam" };
    versions.unshift(row);
    return row;
  }

  /** The calls made, as `method id→to` lines, for a short assertion. */
  trail(): string[] {
    return this.calls.map((c) => {
      const a = c.args;
      if (c.method === "moveLine" || c.method === "moveOrder" || c.method === "moveBatch") return `${c.method} ${String(a["id"])} ${String(a["from"])}→${String(a["to"])}`;
      return `${c.method} ${String(a["id"] ?? a["line"] ?? a["machineId"] ?? a["materialId"] ?? a["kind"])}`;
    });
  }
}
