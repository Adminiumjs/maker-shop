/**
 * The studio's door into a real Adminium: the data API as the person signed
 * in to it, the app served by Adminium at `/apps/maker/staff/`, riding that
 * person's session. Their roles and limits hold every read and write: a
 * maker may move a line along the bench and send a proof, never touch a
 * price; a packer may post what is ready.
 *
 * Everything the studio needs to start is in the staff `surface-config.json`:
 * the connection, the tables' real names, the studio's zone and money, its
 * settings, who is signed in and what they may do, the add-ons attached.
 *
 * A move is a change of a state column, judged by the table's states: the
 * state the screen saw goes with it (`from`), so a line that moved on since is
 * refused rather than moved twice. A proof's picture is stored through the
 * files route first, for the proofs table's `picture` column, and the row that
 * sends it names what that store answered.
 *
 * Each engine spells a moment and a yes/no its own way (SQLite: the server's
 * wall time with no zone, and 0 or 1); every row is read back here as the
 * screens expect it, an ISO instant and a boolean.
 */
import { deleteReview, readHolds } from "../reviews-module/staff.ts";
import type { RvHold, RvReason } from "../reviews-module/types.ts";
import { askPaidLabelFirst, movePaidLabel, paidLabelHeaders } from "../add-ons/paid-label.tsx";
import { withInstall, type StaffConfig } from "./transport/staffConnection.ts";
import { SessionPortError, type SessionTransport } from "@adminiumjs/app-kit/staff";
import { momentOf } from "./time.ts";
import { publishedRows, servedLegalOf } from "../legal/engine.ts";
import type { AbroadDoor, VanDoor, Action, AddOnTable, LookList, PanelDoor, PanelList, PanelOpen, PanelUploaded, Person, OrderRefund, ProofPicture, SendProof, StaffKit, StaffPayments, StudioData, StudioDoor, StudioFacts, Table } from "./door.ts";
import { HOLIDAY_ADD_ON, holidayClosure, holidayPlace, inPlace } from "./holidays.ts";
import { ApiError, type Id, type Row } from "./wire.ts";
import { createShippingDoor, loadConnectedAddOns, loadPanelModule, type ConnectedProblem } from "../add-ons/connected.ts";
import type { ShippingDoor } from "../add-ons/shipping-door.ts";
import { PANEL_HOST } from "./panels/host.tsx";
import { createRegistry, type AddOnRegistry } from "../add-ons/host.ts";

const APP_KEY = "maker";
const CUSTOMISER = "customiser";
/** Forms & surveys: it keeps the studio's reviews. */
const FORMS = "forms";
const PAGE = 200;

/** The moments each table holds: SQLite hands them back without a zone. */
export const MOMENTS: Readonly<Partial<Record<Table | AddOnTable, readonly string[]>>> = {
  settings: ["reviews_public_since"],
  customers: ["forgotten_at", "created_at"],
  orders: ["placed_at", "posted_at", "number_told_at", "cancelled_at", "link_expires", "paid_at", "terms_accepted_at", "legal_accepted_at", "review_ask_from", "delivered_at", "window_from", "window_to", "last_made_at", "van_left_at"],
  order_lines: ["placed_at", "started_at", "finishing_at", "made_at", "cancelled_at", "reviewed_at", "van_left_at"],
  proofs: ["sent_at", "answered_at", "reminded_at"],
  batches: ["started_at", "done_at"],
  machine_bookings: ["starts_at", "ends_at"],
  stock_movements: ["made_at"],
  payments: ["paid_at"],
  withdrawals: ["received_at", "checked_at"],
  legal_versions: ["published_at"],
  messages: ["due", "created_at", "sent_at"],
  designs: ["created_at", "updated_at"],
  design_versions: ["made_at"],
  version_files: ["made_at"],
};

/** The yes/no columns each table holds: SQLite and MySQL hand back 0 or 1. */
export const YES_NO: Readonly<Partial<Record<Table, readonly string[]>>> = {
  settings: ["taking_orders", "pay_first", "sells_eu", "home_sections", "announcement_shown", "reviews_on", "reviews_public", "reviews_publish_asked"],
  look_sections: ["shown"],
  nav_pages: ["in_nav", "in_footer"],
  machines: ["active"],
  materials: ["active"],
  products: ["takes_lettering", "published", "featured"],
  options: ["active"],
  postage_services: ["tracked", "active", "abroad", "own_van"],
  closures: ["active"],
  customers: ["may_email"],
  orders: ["link_stopped", "may_email", "pay_online", "waits_pay", "abroad", "legal_assumed", "told_reviews", "no_review_request", "customer_proved", "by_van"],
  withdrawals: ["checked"],
};

const yesNo = (value: unknown): unknown =>
  value === null || value === undefined || typeof value === "boolean" ? value : value === 1 || value === "1" || value === "true";

/** The transport's refusal as the screens read one: its status, its code, what it said beside. */
function asApiError(error: unknown): unknown {
  if (error instanceof SessionPortError) {
    const details = error.details !== null && typeof error.details === "object" && !Array.isArray(error.details) ? (error.details as Record<string, unknown>) : {};
    return new ApiError(error.status, error.code, error.message, details);
  }
  return error;
}

const q = (value: unknown) => encodeURIComponent(JSON.stringify(value));

export interface StudioDoorOptions {
  /** The server's clock less the device's, as the config said it. */
  skew?: number;
  /** How the picture of a proof is sent, and the add-ons' list and bundles read: the browser's `fetch`, or a test's. */
  fetchImpl?: typeof fetch;
  /** The origin the studio was served from: where Adminium serves the add-ons' bundles. */
  origin?: string;
  /** How a checked bundle is imported: the browser's `import()`, or a test's. */
  importBundle?: (url: string) => Promise<unknown>;
}

export class AdminiumStudio implements StudioDoor {
  private readonly t: SessionTransport;
  private readonly cfg: StaffConfig;
  private readonly skew: number;
  private readonly fetchImpl: typeof fetch;
  private readonly options: StudioDoorOptions;
  private registry: Promise<AddOnRegistry> | null = null;
  /** Why an add-on Adminium listed for this app did not load, for whoever looks (none is shown: its slot stays empty). */
  addOnProblems: ConnectedProblem[] = [];

  constructor(transport: SessionTransport, config: StaffConfig, options: StudioDoorOptions = {}) {
    this.t = transport;
    this.cfg = config;
    this.skew = options.skew ?? 0;
    // Round the transport too (a picture's bytes, the add-ons' list and code), every call says which install it is from.
    this.fetchImpl = withInstall(options.fetchImpl ?? globalThis.fetch.bind(globalThis), config.installId);
    this.options = options;
  }

  /** The add-ons Adminium serves for this app, loaded once: DHL's real dispatch flow, never the vendored demo's. */
  addOnRegistry(): Promise<AddOnRegistry> {
    this.registry ??= loadConnectedAddOns({
      appKey: APP_KEY,
      origin: this.options.origin ?? window.location.origin,
      request: this.fetchImpl,
      csrfToken: () => this.cfg.csrfToken,
      // Only this install's: the config's add-ons are those attached to it, switched on and installed.
      installId: this.cfg.installId,
      allowed: new Set(Object.keys(this.cfg.addOns)),
      ...(this.options.importBundle === undefined ? {} : { importBundle: this.options.importBundle }),
    }).then((loaded) => {
      this.addOnProblems = loaded.problems;
      return createRegistry(loaded.addOns);
    });
    return this.registry;
  }

  private shippingDoor: ShippingDoor | null = null;

  /** This app's shipping routes, on this origin, with this person's session and this install. */
  shipping(): ShippingDoor {
    this.shippingDoor ??= createShippingDoor({ request: this.fetchImpl, origin: this.options.origin ?? window.location.origin, csrfToken: () => this.cfg.csrfToken, appKey: APP_KEY });
    return this.shippingDoor;
  }

  // ── the wire ──────────────────────────────────────────────────────────────

  private get serverZone(): string {
    return this.cfg.serverTimezone ?? "UTC";
  }
  /** A table's real name: the server's, or the app's prefix when it does not say. */
  private real(table: Table): string {
    return this.cfg.tables[table] ?? `${APP_KEY}_${table}`;
  }
  /** An add-on's table's real name: the server's, or the add-on's own prefix when it does not say. */
  private realAddOn(table: AddOnTable | string, addOn = CUSTOMISER): string {
    return this.cfg.addOns[addOn]?.tables?.[table] ?? this.cfg.tables[`${addOn}:${table}`] ?? `${addOn.replace(/-/g, "_")}_${table}`;
  }
  /** Whether this person reads an add-on's table, as Adminium says it; a server that does not say is asked anyway. */
  private readsAddOn(table: AddOnTable, addOn = CUSTOMISER): boolean {
    return this.cfg.access === null || (this.cfg.access.tables[this.realAddOn(table, addOn)]?.includes("read") ?? false);
  }
  private async conn(): Promise<string> {
    return this.cfg.connectionId ?? (await this.t.connection());
  }
  private async path(real: string, rest = ""): Promise<string> {
    return `/api/v1/data/${encodeURIComponent(await this.conn())}/${encodeURIComponent(real)}${rest}`;
  }
  private row(table: Table | AddOnTable, row: Row): Row {
    const out: Row = { ...row };
    for (const column of MOMENTS[table] ?? []) if (column in out) out[column] = momentOf(out[column], this.serverZone);
    for (const column of YES_NO[table as Table] ?? []) if (column in out) out[column] = yesNo(out[column]);
    return out;
  }
  /** The session's write token is taken as the transport reads its config: a write can be a fresh page's first call. */
  private configRead: Promise<unknown> | null = null;
  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      this.configRead ??= this.t.port.config().catch((error: unknown) => {
        this.configRead = null;
        throw error;
      });
      await this.configRead;
      return await work();
    } catch (error) {
      throw asApiError(error);
    }
  }
  private async listReal(table: Table | AddOnTable, real: string, query: { where?: unknown; order?: string } = {}): Promise<Row[]> {
    const rows: Row[] = [];
    const extra = `${query.where === undefined ? "" : `&where=${q(query.where)}`}${query.order === undefined ? "" : `&order=${encodeURIComponent(query.order)}`}`;
    for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
      const got = await this.t.get<{ data: Row[] }>(await this.path(real, `?limit=${String(PAGE)}&offset=${String(offset)}${extra}`));
      rows.push(...got.data.map((r) => this.row(table, r)));
      if (got.data.length < PAGE) break;
    }
    return rows;
  }
  /** A table the person may read, every row; none at all when their roles do not let them read it. */
  private async list(table: Table, order?: string): Promise<Row[]> {
    if (!this.who().can(table, "read")) return [];
    return this.listReal(table, this.real(table), order === undefined ? {} : { order });
  }
  private async create(table: Table, values: Record<string, unknown>): Promise<Row> {
    return this.row(table, (await this.t.mutate<{ data: Row }>(await this.path(this.real(table)), "POST", { values })).data);
  }
  private async change(table: Table, id: Id, values: Record<string, unknown>, from?: string, keep: readonly string[] = []): Promise<Row> {
    const body = from === undefined ? { values } : { values, from };
    return this.row(table, (await this.t.mutate<{ data: Row }>(await this.path(this.real(table), `/${encodeURIComponent(String(id))}`), "PATCH", body, { headers: paidLabelHeaders(keep) })).data);
  }

  // ── the Customiser's panels ───────────────────────────────────────────────

  private panelDoor: PanelDoor | null = null;

  /**
   * The panels' door over this session: the add-on's tables by its short
   * names (their real names from the staff config), the data routes and the
   * files route as the person signed in, and the panel's code from the route
   * that serves it for one row (`/api/v1/add-ons/<key>/panels/<id>/bundle`),
   * which asks the row, the panel's table and the panel's permission again.
   * Rows come back as the routes answer them: the panel reads its own.
   */
  panels(): PanelDoor {
    if (this.panelDoor !== null) return this.panelDoor;
    const at = async (addOn: string, table: string, rest = "") => this.path(this.realAddOn(table, addOn), rest);
    const one = (key: Id) => `/${encodeURIComponent(String(key))}`;
    const written = (reply: { data: Row; postings?: unknown[] }) => ({ data: reply.data, ...(reply.postings === undefined ? {} : { postings: reply.postings }) });
    const ready = async () => {
      // The session's write token comes with the first read.
      await this.t.port.config();
    };
    this.panelDoor = {
      load: async (panel: PanelOpen) => {
        const query = new URLSearchParams({ connection: await this.conn(), table: await this.t.tableId(this.real(panel.table)), row: String(panel.row) });
        return loadPanelModule({
          url: `/api/v1/add-ons/${CUSTOMISER}/panels/${encodeURIComponent(panel.id)}/bundle?${query.toString()}`,
          origin: this.options.origin ?? window.location.origin,
          host: PANEL_HOST,
          request: this.fetchImpl,
          ...(this.options.importBundle === undefined ? {} : { importBundle: this.options.importBundle }),
        });
      },
      // Said by Adminium in the staff config, by the add-on's tables' real names.
      access: (addOn: string, table: string) => (this.cfg.access === null ? null : (this.cfg.access.tables[this.realAddOn(table, addOn)] ?? [])),
      list: async (addOn: string, table: string, query: PanelList) => {
        const search = new URLSearchParams({ limit: String(query.limit), offset: String(query.offset) });
        if (query.where !== undefined) search.set("where", JSON.stringify(query.where));
        if (query.order !== undefined && query.order !== "") search.set("order", query.order);
        if (query.select !== undefined && query.select.length > 0) search.set("select", query.select.join(","));
        return (await this.t.get<{ data: Row[] }>(await at(addOn, table, `?${search.toString()}`))).data;
      },
      get: async (addOn: string, table: string, key: Id) => {
        try {
          return (await this.t.get<{ data: Row }>(await at(addOn, table, one(key)))).data;
        } catch (error) {
          if (error instanceof SessionPortError && error.status === 404) return null;
          throw error;
        }
      },
      create: async (addOn: string, table: string, values: Record<string, unknown>) => {
        await ready();
        return written(await this.t.mutate<{ data: Row; postings?: unknown[] }>(await at(addOn, table), "POST", { values }));
      },
      update: async (addOn: string, table: string, key: Id, values: Record<string, unknown>) => {
        await ready();
        return written(await this.t.mutate<{ data: Row; postings?: unknown[] }>(await at(addOn, table, one(key)), "PATCH", { values }));
      },
      remove: async (addOn: string, table: string, key: Id) => {
        await ready();
        await this.t.mutate(await at(addOn, table, `${one(key)}?confirm=true`), "DELETE");
      },
      upload: async (addOn: string, table: string, column: string, key: Id, file: Blob, name: string): Promise<PanelUploaded> => {
        await ready();
        const real = this.realAddOn(table, addOn);
        const query = new URLSearchParams({ filename: name, connectionId: await this.conn(), table: real, column });
        // The bytes are the body, the session's token beside them, as a proof's picture goes.
        const res = await this.fetchImpl(`/api/v1/files?${query.toString()}`, {
          method: "POST",
          credentials: "same-origin",
          headers: { accept: "application/json", "content-type": file.type === "" ? "application/octet-stream" : file.type, ...(this.cfg.csrfToken === null ? {} : { "x-adminium-csrf": this.cfg.csrfToken }) },
          body: file,
        });
        const body = (await res.json().catch(() => null)) as { ref?: string; removed?: string[]; data?: { id?: string; filename?: string; mime?: string; sizeBytes?: number }; error?: { code?: string; message?: string; details?: unknown } } | null;
        if (!res.ok || body?.data?.id === undefined) {
          throw new SessionPortError(body?.error?.message ?? "The file was not stored.", res.status, body?.error?.code ?? "UPLOAD_FAILED", body?.error?.details);
        }
        const stored = body.data as { id: string; filename?: string; mime?: string; sizeBytes?: number };
        const ref = body.ref ?? stored.id;
        let saved: Row;
        try {
          saved = (await this.t.mutate<{ data: Row }>(await at(addOn, table, one(key)), "PATCH", { values: { [column]: ref } })).data;
        } catch (error) {
          // Nothing holds it: it goes now, with the refusal the panel shows.
          await this.t.mutate(`/api/v1/files/${encodeURIComponent(stored.id)}`, "DELETE").catch(() => undefined);
          throw error;
        }
        return { ref, id: stored.id, name: stored.filename ?? name, mime: stored.mime ?? file.type, size: stored.sizeBytes ?? file.size, removed: body.removed ?? [], row: saved };
      },
    };
    return this.panelDoor;
  }

  // ── who, and the studio ───────────────────────────────────────────────────

  who(): Person {
    const prefix = `${APP_KEY}-`;
    const roles = (this.cfg.access?.roles ?? []).map((r) => r.slug).filter((slug) => slug.startsWith(prefix)).map((slug) => slug.slice(prefix.length));
    const access = this.cfg.access;
    return {
      name: this.cfg.user?.name ?? "",
      roles,
      can: (table: Table, action: Action) => access === null || (access.tables[table]?.includes(action) ?? false),
    };
  }

  facts(): StudioFacts {
    const daysOf = (setting: string) => {
      const days = this.cfg.settings[setting];
      return (typeof days === "string" && days.trim() !== "" ? days : "tue,wed,thu,fri,sat").split(",").map((d) => d.trim().toLowerCase().slice(0, 3));
    };
    return {
      zone: this.cfg.timezone ?? this.cfg.serverTimezone ?? "UTC",
      currency: this.cfg.currency ?? "GBP",
      studioDays: daysOf("studio_days"),
      vanDays: daysOf("van_days"),
      addOns: Object.keys(this.cfg.addOns),
      addOnSettings: Object.fromEntries(Object.entries(this.cfg.addOns).map(([key, addOn]) => [key, { ...addOn.settings }])),
      connectionId: this.cfg.connectionId,
    };
  }

  now(): number {
    return Date.now() + this.skew;
  }

  async signOut(): Promise<void> {
    await this.run(async () => {
      // The session's write token comes with the first read.
      await this.t.port.config();
      await this.t.mutate("/api/v1/auth/logout", "POST", {});
    });
  }

  load(): Promise<StudioData> {
    return this.run(async () => {
      // The session's write token comes with the first read.
      await this.t.port.config();
      const [settings, products, options, materials, machines, services, closures, customers, orders, lines, features, proofs, bookings, batches, movements, payments] = await Promise.all([
        this.list("settings"),
        this.list("products", "position.asc,id.asc"),
        this.list("options", "position.asc,id.asc"),
        this.list("materials", "position.asc,id.asc"),
        this.list("machines", "position.asc,id.asc"),
        this.list("postage_services", "position.asc,id.asc"),
        this.list("closures"),
        this.list("customers"),
        this.list("orders", "id.asc"),
        this.list("order_lines", "order_id.asc,position.asc"),
        this.list("order_line_features"),
        this.list("proofs", "line_id.asc,version.asc"),
        this.list("machine_bookings", "starts_at.asc"),
        this.list("batches", "id.asc"),
        this.list("stock_movements", "id.asc"),
        // What was paid online: read once the app takes payments, by the roles that may read it.
        this.cfg.payments == null ? Promise.resolve([] as Row[]) : this.list("payments", "id.asc"),
      ]);
      // The designs the lines name, and their versions: the Customiser's rows, read as its readers may. A table
      // the person's role does not read is not asked for (the packer reads whether a line names a design, no more).
      const designIds = [...new Set(lines!.map((l) => l["design_id"]).filter((v) => v !== null && v !== undefined))];
      let designs: Row[] = [];
      let versions: Row[] = [];
      let files: Row[] = [];
      if (designIds.length > 0) {
        try {
          [designs, versions] = await Promise.all([
            this.readsAddOn("designs") ? this.listReal("designs", this.realAddOn("designs"), { where: { column: "id", op: "in", value: designIds } }) : [],
            this.readsAddOn("design_versions") ? this.listReal("design_versions", this.realAddOn("design_versions"), { where: { column: "design_id", op: "in", value: designIds }, order: "version.desc" }) : [],
          ]);
        } catch (error) {
          // Someone the Customiser's tables are closed to sees the lines without their designs.
          if (!(error instanceof SessionPortError && (error.status === 403 || error.status === 404))) throw error;
        }
      }
      // The machines' files of those versions, for the cut list: read as the Customiser's readers may, or not at all.
      if (versions.length > 0 && this.readsAddOn("version_files")) {
        try {
          files = await this.listReal("version_files", this.realAddOn("version_files"), { where: { column: "version_id", op: "in", value: versions.map((v) => v.id) }, order: "position.asc" });
        } catch (error) {
          if (!(error instanceof SessionPortError && (error.status === 403 || error.status === 404))) throw error;
        }
      }
      const holidays = await this.holidays();
      // B0: "Cancel a contract", for the owner, and the receipts it sent (only those: "Receipt not delivered").
      const [withdrawals, receipts, legalVersions, lookSections, footerLinks, navPages] = await Promise.all([
        this.list("withdrawals", "id.desc"),
        this.who().can("messages", "read") && this.who().can("withdrawals", "read") ? this.listReal("messages", this.real("messages"), { where: { column: "kind", op: "eq", value: "withdrawal-receipt" } }) : Promise.resolve([] as Row[]),
        this.list("legal_versions", "version.desc"),
        // The Look screen's lists: read where Adminium has them (an install not yet updated has none).
        ...(["look_sections", "footer_links", "nav_pages"] as const).map((table) => this.list(table, "position.asc,id.asc").catch(() => [] as Row[])),
      ]);
      const adminiumLegal = await this.adminiumLegal();
      const reviews = await this.reviews();
      return { ...reviews, withdrawals, receipts, legalVersions, adminiumLegal, lookSections, footerLinks, navPages, settings: settings![0] ?? null, products: products!, options: options!, materials: materials!, machines: machines!, services: services!, closures: closures!, customers: customers!, orders: orders!, lines: lines!, features: features!, proofs: proofs!, bookings: bookings!, batches: batches!, movements: movements!, designs, versions, files, holidays, payments: payments! };
    });
  }

  /**
   * The studio's reviews and their totals, as Forms & surveys keeps them, for whoever reads them (the owner);
   * nothing without Forms attached or the read.
   */
  private async reviews(): Promise<Pick<StudioData, "reviews" | "reviewTotals" | "reviewHolds" | "reviewsDelete">> {
    if (!this.facts().addOns.includes(FORMS) || !this.readsAddOn("reviews", FORMS)) return {};
    try {
      const real = this.realAddOn("reviews", FORMS);
      const [reviews, reviewTotals, held] = await Promise.all([
        this.listReal("reviews", real, { order: "submitted_at.desc" }),
        this.readsAddOn("review_totals", FORMS) ? this.listReal("review_totals", this.realAddOn("review_totals", FORMS)) : Promise.resolve([] as Row[]),
        this.t.systemActions(),
      ]);
      // Why each waiting review waits: what the filter found, and whether it may ever go up.
      const waiting = reviews.filter((r) => r["state"] !== "published").map((r) => String(r.id));
      const reviewHolds = waiting.length === 0 ? new Map<string, RvHold>() : await readHolds((path) => this.t.get(path), await this.conn(), real, waiting);
      return { reviews, reviewTotals, reviewHolds, reviewsDelete: held.includes("reviews.delete") };
    } catch (error) {
      // Someone Forms' tables are closed to sees no Reviews screen.
      if (error instanceof SessionPortError && (error.status === 403 || error.status === 404)) return {};
      throw error;
    }
  }

  deleteReview(review: Row, reason: RvReason): Promise<void> {
    return this.run(async () => {
      await deleteReview((path, body) => this.t.mutate(path, "POST", body), await this.conn(), this.realAddOn("reviews", FORMS), String(review.id), reason);
    });
  }

  saveReview(review: Row, values: { state?: "published" | "hidden"; hide_reason?: string; reply?: string }): Promise<Row> {
    return this.run(async () => {
      const real = this.realAddOn("reviews", FORMS);
      const saved = (await this.t.mutate<{ data: Row }>(await this.path(real, `/${encodeURIComponent(String(review.id))}`), "PATCH", { values })).data;
      // The reply is partial: what was written, over the row held.
      return { ...review, ...saved };
    });
  }

  /** Holiday calendars' days for the studio's country, read as the add-on's readers may; null without the add-on or the read. */
  private async holidays(): Promise<Row[] | null> {
    const facts = this.facts();
    // Read only for someone who could add one as a closure: nobody else is shown them.
    if (!facts.addOns.includes(HOLIDAY_ADD_ON) || !this.who().can("closures", "create") || !this.readsAddOn("holidays", HOLIDAY_ADD_ON)) return null;
    const place = holidayPlace(facts.addOnSettings[HOLIDAY_ADD_ON], facts.currency);
    try {
      const rows = await this.listReal("holidays", this.realAddOn("holidays", HOLIDAY_ADD_ON), { where: { column: "country", op: "eq", value: place.country }, order: "day.asc" });
      return rows.filter((row) => inPlace(row, place));
    } catch (error) {
      // Someone the add-on's table is closed to sees no holidays at all.
      if (error instanceof SessionPortError && (error.status === 403 || error.status === 404)) return null;
      throw error;
    }
  }

  // ── the writes ────────────────────────────────────────────────────────────

  moveLine(line: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    return this.run(() => this.change("order_lines", line.id, { stage: to, ...values }, String(line["stage"])));
  }

  updateLine(line: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("order_lines", line.id, values));
  }

  moveOrder(order: Row, to: string, values: Record<string, unknown> = {}, keep?: readonly string[]): Promise<Row> {
    const send = (names: readonly string[]) => this.run(() => this.change("orders", order.id, { status: to, ...values }, String(order["status"]), names));
    return keep === undefined ? movePaidLabel({ table: "orders", id: String(order.id) }, send) : send(keep);
  }

  async clearPaidLabel(order: Row, to: string): Promise<{ keep: readonly string[]; moved: boolean }> {
    if (!["shipping-shippo", "shipping-dhl"].some((key) => key in this.cfg.addOns)) return { keep: [], moved: false };
    // Asked only once the add-on is here: a piece must not come off while the question is still loading.
    await this.addOnRegistry();
    return askPaidLabelFirst({ table: "orders", id: String(order.id) }, (keep) => this.run(() => this.change("orders", order.id, { status: to }, String(order["status"]), keep)));
  }

  tellNewNumber(order: Row, label: { tracking: string; carrier: string }): Promise<Row> {
    return this.run(() => this.change("orders", order.id, { tracking: label.tracking, carrier: label.carrier, number_told_at: new Date(this.now()).toISOString() }));
  }

  /** What the files route answers for a column: the value the row stores. */
  private async storePicture(picture: ProofPicture): Promise<string> {
    const conn = await this.conn();
    const table = this.real("proofs");
    if ("copyOf" in picture) {
      // A copy of a file the person may read (the Customiser's proof of a design's version), stored as the proof's own.
      const made = await this.t.mutate<{ ref: string }>(`/api/v1/files/${encodeURIComponent(picture.copyOf)}/copy`, "POST", { connectionId: conn, table, column: "picture" });
      return made.ref;
    }
    // The bytes are the body: the files route reads no multipart form. The session's token goes with them.
    await this.t.port.config();
    const query = new URLSearchParams({ filename: picture.filename, connectionId: conn, table, column: "picture" });
    const res = await this.fetchImpl(`/api/v1/files?${query.toString()}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { accept: "application/json", "content-type": picture.blob.type || "image/png", ...(this.cfg.csrfToken === null ? {} : { "x-adminium-csrf": this.cfg.csrfToken }) },
      body: picture.blob,
    });
    const body = (await res.json().catch(() => null)) as { ref?: string; error?: { code?: string; message?: string; details?: Record<string, unknown> } } | null;
    if (!res.ok || typeof body?.ref !== "string") {
      throw new ApiError(res.status, body?.error?.code ?? "UPLOAD_FAILED", body?.error?.message ?? "The picture was not stored.", body?.error?.details ?? {});
    }
    return body.ref;
  }

  sendProof(input: SendProof): Promise<Row> {
    return this.run(async () => {
      // The picture first: one the files route refuses leaves the proof still out waiting, as it was.
      const picture = await this.storePicture(input.picture);
      // The order is not sent: Adminium copies it from the line. Nor is the proof before it moved: the same write
      // supersedes the line's proof still out (`states.supersedes`), and a move of it here would be refused as stale.
      return this.create("proofs", {
        line_id: input.line.id,
        kind: input.kind,
        picture,
        ...(input.designVersionId === null ? {} : { design_version_id: input.designVersionId }),
        ...(input.note === null ? {} : { note: input.note }),
      });
    });
  }

  remind(proof: Row): Promise<Row> {
    return this.run(() => this.change("proofs", proof.id, { reminded_at: new Date(this.now()).toISOString() }));
  }

  spoil(input: { line: Row; materialId: Id; units: number; note: string | null }): Promise<Row> {
    return this.run(() =>
      this.create("stock_movements", {
        material_id: input.materialId,
        kind: "spoiled",
        units: input.units,
        line_id: input.line.id,
        ...(input.note === null ? {} : { note: input.note }),
      }),
    );
  }

  saveProduct(product: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("products", product.id, values));
  }

  addHolidayClosure(holiday: Row): Promise<Row> {
    return this.run(() => this.create("closures", holidayClosure(holiday)));
  }

  // ── making ────────────────────────────────────────────────────────────────

  book(input: { machineId: Id; label: string; startsAt: string; endsAt: string }): Promise<Row> {
    return this.run(() => this.create("machine_bookings", { machine_id: input.machineId, kind: "run", label: input.label, starts_at: input.startsAt, ends_at: input.endsAt }));
  }

  unbook(booking: Row): Promise<void> {
    return this.run(async () => {
      await this.t.mutate(await this.path(this.real("machine_bookings"), `/${encodeURIComponent(String(booking.id))}`), "DELETE");
    });
  }

  createBatch(input: { label: string; machineId: Id; materialId: Id; sheets: number; booking: { startsAt: string; endsAt: string } }): Promise<Row> {
    return this.run(async () => {
      // The batch, the machine's time and the sheets it takes off the shelf, in one write: rows below the batch.
      // The booking carries its machine and its time as sent, which is how Adminium judges it inside the write.
      const body = {
        values: { label: input.label, machine_id: input.machineId, material_id: input.materialId, sheets: input.sheets },
        children: {
          machine_bookings: [{ values: { machine_id: input.machineId, kind: "run", label: input.label, starts_at: input.booking.startsAt, ends_at: input.booking.endsAt } }],
          stock_movements: [{ values: { material_id: input.materialId, kind: "used", qty: input.sheets } }],
        },
      };
      return this.row("batches", (await this.t.mutate<{ data: Row }>(await this.path(this.real("batches")), "POST", body)).data);
    });
  }

  moveBatch(batch: Row, to: string): Promise<Row> {
    return this.run(() => this.change("batches", batch.id, { state: to }, String(batch["state"])));
  }

  count(input: { materialId: Id; counted: number }): Promise<Row> {
    return this.run(() => this.create("stock_movements", { material_id: input.materialId, kind: "count", counted: input.counted }));
  }

  // ── paying online ─────────────────────────────────────────────────────────

  payments(): StaffPayments | null {
    return this.cfg.payments ?? null;
  }

  kit(): StaffKit | null {
    return this.cfg.kit ?? null;
  }

  csrf(): string | null {
    return this.cfg.csrfToken;
  }

  payLink(order: Row): Promise<{ url: string; expiresAt: number }> {
    return this.run(async () => {
      await this.t.port.config();
      // The order as Adminium's payments name it: the connection, the orders table's id there, the row's key.
      const payable = { kind: "profile", connectionId: await this.conn(), tableName: await this.t.tableId(this.real("orders")), rowKey: String(order.id) };
      const current = await this.t.mutate<{ data?: { url?: string; expiresAt?: number } | null }>("/api/v1/payments/links/current", "POST", payable);
      if (typeof current.data?.url === "string" && typeof current.data.expiresAt === "number") return { url: current.data.url, expiresAt: current.data.expiresAt };
      const made = await this.t.mutate<{ data?: { link?: { url?: string; expiresAt?: number } } }>("/api/v1/payments/links", "POST", payable);
      const link = made.data?.link;
      if (typeof link?.url !== "string" || typeof link.expiresAt !== "number") throw new ApiError(500, "PAY_LINK_EMPTY", "The pay link came back empty.", {});
      return { url: link.url, expiresAt: link.expiresAt };
    });
  }

  refundsOf(order: Row): Promise<Record<string, OrderRefund[]>> {
    return this.run(async () => {
      await this.t.port.config();
      // The order's Payment panel, as Adminium answers it to this person: its payments, each with its refunds.
      const panel = await this.t.mutate<{ data: { payments?: { attemptId?: string | null; refunds?: Record<string, unknown>[] }[] } | null }>("/api/v1/payments/panel", "POST", {
        connectionId: await this.conn(),
        table: this.real("orders"),
        recordId: String(order.id),
      });
      const out: Record<string, OrderRefund[]> = {};
      for (const payment of panel.data?.payments ?? []) {
        if (typeof payment.attemptId !== "string") continue;
        out[payment.attemptId] = (payment.refunds ?? []).map((r) => ({
          at: typeof r["createdAt"] === "number" ? r["createdAt"] : 0,
          amount: String(r["amount"] ?? "0"),
          state: String(r["state"] ?? ""),
          by: typeof r["by"] === "string" ? r["by"] : null,
          reason: typeof r["reason"] === "string" ? r["reason"] : null,
          note: typeof r["note"] === "string" && r["note"] !== "" ? r["note"] : null,
        }));
      }
      return out;
    });
  }

  saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean }): Promise<Row> {
    return this.run(() => this.change("withdrawals", withdrawal.id as Id, values));
  }

  saveSettings(settings: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("settings", settings.id, values));
  }

  saveLook(settings: Row, values: Record<string, unknown>, lists: Partial<Record<LookList, Record<string, unknown>[]>>): Promise<void> {
    return this.run(async () => {
      if (Object.keys(values).length > 0) await this.change("settings", settings.id, values);
      for (const [table, rows] of Object.entries(lists) as [LookList, Record<string, unknown>[]][]) {
        const held = await this.listReal(table, this.real(table));
        const kept = new Set(rows.map((r) => r["id"]).filter((id) => id !== undefined && id !== null).map(String));
        for (const old of held) if (!kept.has(String(old.id))) await this.t.mutate(await this.path(this.real(table), `/${encodeURIComponent(String(old.id))}`), "DELETE");
        for (const [i, row] of rows.entries()) {
          const { id, ...rest } = row;
          const value = { ...rest, settings_id: settings.id, position: i + 1 };
          if (id === undefined || id === null || !held.some((h) => String(h.id) === String(id))) await this.create(table, value);
          else await this.change(table, id as Id, value);
        }
      }
    });
  }

  async landingPages(): Promise<{ address: string; title: string }[]> {
    // The shop's config says where its pages are listed; the list is the shop's own, read as any visitor reads it.
    const shop = this.shopAddress();
    if (shop === null) return [];
    try {
      // Asked as the shop asks (`?pages=2`, the site format): a server with sites names the pages to no one else.
      const config = (await (await this.fetchImpl(`${shop}surface-config.json?pages=2`, { credentials: "same-origin", cache: "no-store" })).json()) as { pages?: { list?: unknown } };
      const list = config.pages?.list;
      if (typeof list !== "string" || !/^\/(?!\/)[^\s?#]*(?:\?v=2)?$/.test(list)) return [];
      const doc = (await (await this.fetchImpl(list, { credentials: "same-origin", cache: "no-store" })).json()) as { pages?: unknown };
      return Array.isArray(doc.pages)
        ? doc.pages.flatMap((p: unknown) => {
            const { address, title } = (p ?? {}) as Record<string, unknown>;
            return typeof address === "string" && typeof title === "string" && /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/.test(address) ? [{ address, title }] : [];
          })
        : [];
    } catch {
      return [];
    }
  }

  /**
   * This install's legal texts as Adminium keeps them (0.3.86), read as the shop beside reads them: its config says
   * whether Adminium keeps them, and its key reads them. Null for an install whose texts the studio still keeps itself,
   * or where they cannot be read.
   */
  private async adminiumLegal(): Promise<Row[] | null> {
    const shop = this.shopAddress();
    if (shop === null) return null;
    try {
      const config = (await (await this.fetchImpl(`${shop}surface-config.json`, { credentials: "same-origin", cache: "no-store" })).json()) as Record<string, unknown>;
      const key = config["publishableKey"];
      if (servedLegalOf(config["legal"]) === null || typeof key !== "string" || key === "") return null;
      const baseUrl = typeof config["baseUrl"] === "string" && config["baseUrl"] !== "" ? config["baseUrl"] : (this.options.origin ?? window.location.origin);
      return (await publishedRows({ baseUrl, publishableKey: key, fetch: this.fetchImpl })) as Row[];
    } catch {
      return null;
    }
  }

  /** Adminium's Studio › Legal texts, on the server that serves this studio. */
  legalTextsAddress(): string | null {
    if (typeof window === "undefined" || this.shopAddress() === null) return null;
    return `${this.options.origin ?? window.location.origin}/studio/legal`;
  }

  /** The install's own skin package the shop wears, by its name, as a shopper's page reads it (`surface-config.json`). */
  async skinPackage(): Promise<{ name: string; server: boolean } | null> {
    const shop = this.shopAddress();
    if (shop === null) return null;
    try {
      const res = await this.fetchImpl(`${shop}surface-config.json`, { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) return null;
      const skin = ((await res.json()) as { skin?: { key?: unknown; name?: unknown; set?: unknown } | null }).skin;
      const name = typeof skin?.name === "string" && skin.name !== "" ? skin.name : skin?.key;
      return typeof name === "string" && name !== "" ? { name, server: skin?.set === "server" } : null;
    } catch {
      return null;
    }
  }

  /** Adminium's Studio › Skins, on the server that serves this studio, for someone who may manage its packages. */
  async studioSkinsAddress(): Promise<string | null> {
    if (typeof window === "undefined") return null;
    const held = await this.t.systemActions();
    return held.includes("manifests.manage") ? `${this.options.origin ?? window.location.origin}/studio/add-ons#skins` : null;
  }

  /** The shop beside this studio: Adminium serves an app's two sides as `/apps/<key>/staff/` and `/apps/<key>/customer/`. */
  shopAddress(): string | null {
    if (typeof window === "undefined") return null;
    const m = new RegExp("^(/apps/[^/]+/)staff/").exec(window.location.pathname);
    return m === null ? null : `${window.location.origin}${m[1]!}customer/`;
  }

  publishLegal(): Promise<Row> {
    return this.run(() => this.create("legal_versions", { status: "published" }));
  }

  savePhone(order: Row, phone: string): Promise<Row> {
    return this.run(() => this.change("orders", order.id, { phone }));
  }

  saveAddress(order: Row, values: Record<string, string | null>): Promise<Row> {
    return this.run(() => this.change("orders", order.id, values));
  }

  /** The van's own deliveries: each a postage service marked as the van's, and one rate for any weight. */
  van(): VanDoor {
    const read = async () => {
      const [services, rates] = await Promise.all([this.list("postage_services", "position.asc,id.asc"), this.list("postage_rates")]);
      return { services, rates };
    };
    const ratesOf = (rates: readonly Row[], id: Id) => rates.filter((rate) => String(rate["service_id"]) === String(id));
    return {
      rows: () =>
        this.run(async () => {
          const { services, rates } = await read();
          return services
            .filter((row) => row["own_van"] === true)
            .map((row) => {
              const own = ratesOf(rates, row.id);
              const price = own[0]?.["price"];
              return { id: row.id, name: String(row["name"] ?? ""), area: String(row["van_area"] ?? ""), price: price === null || price === undefined ? null : String(price), byWeight: own.length > 1, offered: row["active"] === true };
            });
        }),
      save: (service) =>
        this.run(async () => {
          const { services, rates } = await read();
          const values = { name: service.name, van_area: service.area.trim() === "" ? null : service.area.trim() };
          let id = service.id;
          if (id === null) {
            const codes = new Set(services.map((row) => String(row["code"])));
            let code = "own-van";
            for (let n = 2; codes.has(code); n += 1) code = `own-van-${String(n)}`;
            const position = Math.max(0, ...services.map((row) => Number(row["position"] ?? 0))) + 1;
            // Not offered until it has its price.
            id = (await this.create("postage_services", { ...values, code, own_van: true, tracked: false, active: false, position })).id;
          } else await this.change("postage_services", id, values);
          const own = ratesOf(rates, id);
          if (service.price !== null && own.length === 0) await this.create("postage_rates", { service_id: id, min_grams: 0, price: service.price });
          else if (service.price !== null && own.length === 1 && String(own[0]!["price"]) !== service.price) await this.change("postage_rates", own[0]!.id, { price: service.price });
          const held = services.find((row) => String(row.id) === String(id));
          if ((held?.["active"] === true) !== service.offered) await this.change("postage_services", id, { active: service.offered });
        }),
    };
  }

  /** The deliveries abroad: for each country, one postage service and one rate for any weight. */
  abroad(): AbroadDoor {
    const read = async () => {
      const [services, rates] = await Promise.all([this.list("postage_services", "position.asc,id.asc"), this.list("postage_rates")]);
      return { services, rates, abroad: services.filter((row) => typeof row["country"] === "string" && row["country"] !== "") };
    };
    const countryOf = (row: Row) => String(row["country"]).toUpperCase();
    return {
      rows: () =>
        this.run(async () => {
          const { rates, abroad } = await read();
          return abroad.map((row) => {
            const price = rates.find((rate) => String(rate["service_id"]) === String(row.id))?.["price"];
            return { country: countryOf(row), price: price === null || price === undefined ? null : String(price), offered: row["active"] === true };
          });
        }),
      save: (country, name, amount) =>
        this.run(async () => {
          const { services, rates, abroad } = await read();
          const held = abroad.find((row) => countryOf(row) === country);
          const position = Math.max(0, ...services.map((row) => Number(row["position"] ?? 0))) + 1;
          const service = held ?? (await this.create("postage_services", { code: `abroad-${country.toLowerCase()}`, name, country, abroad: true, active: false, tracked: false, position }));
          const rate = rates.find((row) => String(row["service_id"]) === String(service.id));
          if (rate === undefined) await this.create("postage_rates", { service_id: service.id, min_grams: 0, price: amount });
          else await this.change("postage_rates", rate.id, { price: amount });
        }),
      offer: (countries) =>
        this.run(async () => {
          const { abroad } = await read();
          for (const row of abroad) {
            const on = countries.includes(countryOf(row));
            if ((row["active"] === true) !== on) await this.change("postage_services", row.id, { active: on });
          }
        }),
    };
  }

  render(input: { kind: string; ref: Table; pk: Id; values?: Record<string, unknown> }): Promise<{ contentUrl: string; printUrl: string | null }> {
    return this.run(async () => {
      const body = { kind: input.kind, ref: input.ref, pk: { id: input.pk }, ...(input.values === undefined ? {} : { values: input.values }) };
      const made = await this.t.mutate<{ contentUrl: string; printUrl?: string }>(`/api/v1/apps/${APP_KEY}/documents/render`, "POST", body);
      return { contentUrl: made.contentUrl, printUrl: made.printUrl ?? null };
    });
  }
}
