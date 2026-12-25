/**
 * The studio's door into Adminium: what the staff screens read and the
 * writes they make, whichever Adminium answers (the real one over the signed-in
 * person's session, or a test's stand-in). Screens never reach past it.
 *
 * Every figure the screens show is a stored column Adminium worked out: a
 * line's price and post-by, an order's weight, postage and total, a
 * customer's orders and what they were charged in all. The door hands rows
 * back as the API answers them and never adds a figure of its own.
 */
import type { RvHold, RvReason } from "../reviews-module/types.ts";
import type { ShippingDoor } from "../add-ons/shipping-door.ts";
import type { Id, Row } from "./wire.ts";
import type { AddOnRegistry } from "../add-ons/host.ts";
import type { PanelId } from "../manifest/panels.ts";
/** Whether the app takes payments, and what this person may do with them (the staff config's `payments`). */
export interface StaffPayments {
  on: boolean;
  online: boolean;
  test: boolean;
  refund: boolean;
}

/** One refund of a payment: when it was asked, how much, how it stands, and who gave it and why where they may be told. */
export interface OrderRefund {
  at: number;
  amount: string;
  state: string;
  by: string | null;
  /** The reason picked: `requested_by_customer`, `duplicate`, `fraudulent`, `other`. */
  reason: string | null;
  note: string | null;
}

/** Adminium's kit (the staff config's `kit`): its mount contract's number, and the same-origin file to import. */
export interface StaffKit {
  contract: number;
  entry: string;
}

/** The app's tables, by the names the manifest gives them. */
export type Table =
  | "settings"
  | "machines"
  | "materials"
  | "products"
  | "options"
  | "postage_services"
  | "postage_rates"
  | "closures"
  | "customers"
  | "orders"
  | "order_lines"
  | "order_line_features"
  | "proofs"
  | "batches"
  | "machine_bookings"
  | "stock_movements"
  | "payments"
  // B0: "Cancel a contract", as typed, and the outbox its receipts go through (the owner's).
  | "withdrawals"
  | "messages"
  // The legal texts as published, each version locked: the owner publishes them from the settings' drafts.
  | "legal_versions"
  // The Look screen's lists: the home page's order, the footer's links, the pages in the nav and the footer.
  | "look_sections"
  | "footer_links"
  | "nav_pages";

/** The Look screen's lists, each a child table of the settings row with a position. */
export type LookList = "look_sections" | "footer_links" | "nav_pages";

/** The add-ons' tables the studio reads: the Customiser's design a line names and its versions, and Holiday calendars' days. */
export type AddOnTable = "designs" | "design_versions" | "version_files" | "holidays" | "reviews" | "review_totals";

export type Action = "read" | "create" | "update" | "delete";

/** The person signed in: their name, and what the app's roles let them do. */
export interface Person {
  name: string;
  /** The app's roles they hold, by the manifest's key (`owner`, `maker`, `packer`). */
  roles: string[];
  /** Whether they may do this to the app's table; true when the server does not say. */
  can(table: Table, action: Action): boolean;
}

/** A country the studio has a delivery price for. */
export interface AbroadRow {
  country: string;
  /** An exact decimal, as stored. */
  price: string | null;
  offered: boolean;
}

/** The studio's deliveries abroad, for someone who manages shipping. */
export interface AbroadDoor {
  rows(): Promise<AbroadRow[]>;
  /** Writes a country's price. A new country is not offered until `offer` names it. */
  save(country: string, name: string, amount: string): Promise<void>;
  /** Offers exactly these countries. */
  offer(countries: readonly string[]): Promise<void>;
}

/** One of the studio's own van's deliveries, as Settings keeps it. */
export interface VanService {
  id: Id | null;
  name: string;
  /** Where it goes: beginnings of postcodes, "37, BS3". Empty, everywhere at home. */
  area: string;
  /** An exact decimal, as stored; null while it has none. */
  price: string | null;
  /** Its price goes by weight, kept on the dashboard's Postage rates: Settings leaves it alone. */
  byWeight: boolean;
  offered: boolean;
}

/** The studio's own van's deliveries, for someone who keeps the postage. */
export interface VanDoor {
  rows(): Promise<VanService[]>;
  /** Writes one, or adds it when it has no id. It is offered only once it has its price. */
  save(service: VanService): Promise<void>;
}

/** Everything the studio's screens read, at one moment. */
export interface StudioData {
  settings: Row | null;
  /** B0: every "Cancel a contract" sent, newest first; empty for a role that reads none (the maker, the packer). */
  withdrawals?: Row[];
  /** B0: the receipts those sent, as the outbox keeps them: "Receipt not delivered" reads their state. */
  receipts?: Row[];
  /** The legal texts' published versions, newest first; empty for a role that reads none. */
  legalVersions?: Row[];
  /**
   * Where Adminium keeps this install's legal texts (0.3.86, Studio › Legal texts): its published versions as the shop
   * reads them, newest first (empty while none is published). Absent or null for an install whose texts the studio
   * still keeps itself (one not yet updated), or where they cannot be read.
   */
  adminiumLegal?: Row[] | null;
  /** The Look screen's lists, each in its order; empty where the owner set none (or a role reads none). */
  lookSections?: Row[];
  footerLinks?: Row[];
  navPages?: Row[];
  products: Row[];
  options: Row[];
  materials: Row[];
  machines: Row[];
  services: Row[];
  closures: Row[];
  customers: Row[];
  orders: Row[];
  lines: Row[];
  features: Row[];
  proofs: Row[];
  bookings: Row[];
  /** The batches started on the machines, and how the shelf moved (a delivery, a batch's sheets, a spoil, a count). */
  batches: Row[];
  movements: Row[];
  /** The Customiser's designs the lines name, and their versions (newest first per design). */
  designs: Row[];
  versions: Row[];
  /** The files the Customiser made of those versions for the machines (a laser's SVG, a printer's 3MF). */
  files: Row[];
  /** What shoppers paid online for the orders, one row a payment, as Adminium wrote it; empty for a role that reads none. */
  payments: Row[];
  /**
   * The public holidays Holiday calendars keeps for the studio's country
   * (`holidays`: `id, country, region, day, name`), by day; null when that
   * add-on is not attached or its table is not one this person may read.
   */
  holidays: Row[] | null;
  /**
   * The studio's reviews as Forms & surveys keeps them (`reviews`: waiting, published, hidden, newest first),
   * and their totals per piece (`review_totals`); absent where Forms is not attached or this person reads neither.
   */
  reviews?: Row[];
  reviewTotals?: Row[];
  /** Why each review waits, by its id, as Adminium's filter found it (codes only); a review it took no note of has none. */
  reviewHolds?: ReadonlyMap<string, RvHold>;
  /** Whether this person may delete a review for good (the Super Admin and the Admin). */
  reviewsDelete?: boolean;
}

/** The studio's facts that are not rows: its zone, money, working week, clock and add-ons. */
export interface StudioFacts {
  /** The studio's zone (its days and times are read in it). */
  zone: string;
  currency: string;
  /** The studio's days, Monday first: `tue,wed,thu,fri,sat`. */
  studioDays: string[];
  /** The add-ons attached and switched on, by key. */
  addOns: string[];
  /** The days the studio's own van drives, as `studioDays`. */
  vanDays: string[];
  /** Each attached add-on's settings that Adminium hands a browser (never a secret), by key. */
  addOnSettings: Record<string, Record<string, unknown>>;
  /** The connection the app's tables are in: a record page's address names it. */
  connectionId: string | null;
}

/** A proof's picture: drawn in this browser, or a copy of a stored file (the Customiser's proof of a version). */
export type ProofPicture = { blob: Blob; filename: string } | { copyOf: string };

/**
 * What sending a proof takes: the line and what it shows. The line's proof
 * still out is answered by it in the same write: Adminium moves it to
 * "superseded" (`states.supersedes`), never the screen. A proof always has its
 * picture: Adminium makes none without one (`states.create`).
 */
export interface SendProof {
  order: Row;
  line: Row;
  kind: "lettering" | "design";
  picture: ProofPicture;
  designVersionId: Id | null;
  note: string | null;
}

/** One of the Customiser's record panels, opened on a row of the app's: a line's design, a product's base. */
export interface PanelOpen {
  id: PanelId;
  table: "order_lines" | "products";
  row: Id;
}

/** A list of one of an add-on's tables, as the data routes take it. */
export interface PanelList {
  where?: unknown;
  /** `column.dir,column.dir` */
  order?: string;
  select?: readonly string[];
  limit: number;
  offset: number;
}

/** What a file put into one of an add-on's file columns answers: the reference the row now holds, the file, the row saved. */
export interface PanelUploaded {
  ref: string;
  id: string;
  name: string;
  mime: string;
  size: number;
  removed: string[];
  row: Row;
}

/**
 * What a Customiser panel drawn on a studio screen reads and writes through:
 * the add-on's own tables by their short names, as the person signed in, and
 * the panel's code as Adminium serves it to them for that row. A refusal is
 * the server's, with its code, its words and what it said beside.
 */
export interface PanelDoor {
  /** The panel's code (its default export), served for that row only to a role that holds the panel; refused (403) otherwise. */
  load(panel: PanelOpen): Promise<unknown>;
  /** What the person may do with one of the add-on's tables, as Adminium said it; null when it did not say. */
  access(addOn: string, table: string): readonly Action[] | null;
  list(addOn: string, table: string, query: PanelList): Promise<Row[]>;
  /** One row by its key; null when it is not there or out of reach. */
  get(addOn: string, table: string, key: Id): Promise<Row | null>;
  create(addOn: string, table: string, values: Record<string, unknown>): Promise<{ data: Row; postings?: unknown[] }>;
  update(addOn: string, table: string, key: Id, values: Record<string, unknown>): Promise<{ data: Row; postings?: unknown[] }>;
  remove(addOn: string, table: string, key: Id): Promise<void>;
  /** The bytes stored for a file column of the row `key`, then the row saved with them; a save refused throws the file away. */
  upload(addOn: string, table: string, column: string, key: Id, file: Blob, name: string): Promise<PanelUploaded>;
}

export interface StudioDoor {
  who(): Person;
  /** The door the Customiser's panels draw through on these screens; null where no Adminium serves them (the demo). */
  panels(): PanelDoor | null;
  facts(): StudioFacts;
  /**
   * The add-ons' client halves the studio's slots draw (DHL's dispatch flow on the post run): on a real install the
   * ones Adminium serves for this app, which book with the carrier through the add-on's server half; in the demo the
   * one compiled in, which answers from its demo carrier. Asked only once a screen needs a slot filled.
   */
  addOnRegistry(): Promise<AddOnRegistry>;
  /** Adminium's shipping routes for this app; null where no Adminium serves them (the demo keeps its demo carrier). */
  shipping(): ShippingDoor | null;
  /** The deliveries abroad; null where no Adminium keeps them (the demo). */
  abroad(): AbroadDoor | null;
  /** The van's own deliveries; null where no Adminium keeps them (the demo). */
  van(): VanDoor | null;
  /** The server's clock, as epoch ms. */
  now(): number;
  /** Ends the person's session; absent where there is none to end (the demo). */
  signOut?(): Promise<void>;
  load(): Promise<StudioData>;

  /** A line along the bench; `from` is the stage the screen saw, so a line moved on since is refused. */
  moveLine(line: Row, to: string, values?: Record<string, unknown>): Promise<Row>;
  /** A line's own columns that are not its stage: how many were spoiled and remade. */
  updateLine(line: Row, values: Record<string, unknown>): Promise<Row>;
  /** An order along its states, from the one the screen saw. */
  moveOrder(order: Row, to: string, values?: Record<string, unknown>, keep?: readonly string[]): Promise<Row>;
  /** Asks about a paid label before a move that has other work to do first. `keep` is the answer, for `moveOrder`. */
  clearPaidLabel?(order: Row, to: string): Promise<{ keep: readonly string[]; moved: boolean }>;
  /** A posted parcel's new number, told to the shopper: stamping it sends the short e-mail. A person presses this, never a job. */
  tellNewNumber(order: Row, label: { tracking: string; carrier: string }): Promise<Row>;
  /**
   * A proof of a line: its picture stored first, then the row that sends it. Adminium numbers it, e-mails it, and
   * moves the line's proof still out to "superseded" in the same write, so a picture or a proof refused leaves that
   * one waiting.
   */
  sendProof(input: SendProof): Promise<Row>;
  /** A reminder of a proof still waiting: Adminium e-mails it when the moment is stamped. */
  remind(proof: Row): Promise<Row>;
  /** Pieces that went wrong: what they took off the shelf, as a spoil of so many units of the line. */
  spoil(input: { line: Row; materialId: Id; units: number; note: string | null }): Promise<Row>;
  /** A product's lettering settings. */
  saveProduct(product: Row, values: Record<string, unknown>): Promise<Row>;
  /**
   * A public holiday added as a closure ("Add as a closure"): a closure of
   * that one day, under the holiday's name, linked to its row. The studio's
   * write, never the add-on's.
   */
  addHolidayClosure(holiday: Row): Promise<Row>;

  /** A machine booked for a time: Adminium refuses one that overlaps another booking of the machine (`BOOKING_TAKEN`). */
  book(input: { machineId: Id; label: string; startsAt: string; endsAt: string }): Promise<Row>;
  /** A booking let go. */
  unbook(booking: Row): Promise<void>;
  /**
   * A batch, in one write with the machine's booking for its run and what it
   * takes off the shelf: the batch row, its booking (the machine for that
   * time) and its stock movement (`used`, so many sheets), every row or none.
   * Adminium refuses the whole write when the time is taken (`BOOKING_TAKEN`).
   * It starts as planned; `moveBatch` starts it.
   */
  createBatch(input: { label: string; machineId: Id; materialId: Id; sheets: number; booking: { startsAt: string; endsAt: string } }): Promise<Row>;
  /** A batch along its states, from the one the screen saw. */
  moveBatch(batch: Row, to: string): Promise<Row>;
  /** What the shelf holds, counted: Adminium keeps the book's figure beside it and moves the stock by the difference. */
  count(input: { materialId: Id; counted: number }): Promise<Row>;
  /** A document of a row the app ships a profile for (a sheet of labels), drawn by the add-on that draws it. */
  render(input: { kind: string; ref: Table; pk: Id; values?: Record<string, unknown> }): Promise<{ contentUrl: string; printUrl: string | null }>;

  // ── paying online ────────────────────────────────────────────────────────

  /**
   * Whether the app takes payments, and what this person may do with them, as
   * Adminium said it; null where it says nothing (an older Adminium): then no
   * payment part shows and the screens read as they always did.
   */
  payments(): StaffPayments | null;
  /** Adminium's kit, for the refund's own two steps; null where there is none (the demo, an older Adminium). */
  kit(): StaffKit | null;
  /** The session's write token, which the kit's refund sends with this person's session; null where there is none. */
  csrf(): string | null;
  /**
   * An order's pay link, as Adminium's payment panel makes it: the one the
   * shopper already holds while it works, else a new one. Asks the order's
   * update grant; refused while the order cannot be paid online.
   */
  payLink(order: Row): Promise<{ url: string; expiresAt: number }>;
  /** The studio's own settings row (its "Take payment before making"): the app's admin's to change. */
  saveSettings(settings: Row, values: Record<string, unknown>): Promise<Row>;
  /**
   * The Look screen's "Make it live": the settings' look columns, and each list given written whole as given (rows
   * gone removed, the rest numbered in their order). A list not given is left as it is.
   */
  saveLook?(settings: Row, values: Record<string, unknown>, lists: Partial<Record<LookList, Record<string, unknown>[]>>): Promise<void>;
  /** The owner's live Landing pages, as the shop lists them; absent where none is served (the demo, an older Adminium). */
  landingPages?(): Promise<{ address: string; title: string }[]>;
  /** The shop's own address, where the Look screen opens its preview; null where the studio cannot reach it. */
  shopAddress?(): string | null;
  /**
   * The install's own skin package the shop wears over its look, as a shopper's page reads it (`surface-config.json`):
   * its name, and whether the server's admin chose it for every shop (`set: "server"`). Null while the shop wears none
   * or the studio cannot read the shop's config; absent where nothing serves one (the demo).
   */
  skinPackage?(): Promise<{ name: string; server: boolean } | null>;
  /**
   * Adminium's Studio › Skins, where a skin package is chosen, for someone who may open it (`manifests.manage`); null
   * for anyone else, and where the studio cannot say. Discovery only: the server guards the page itself.
   */
  studioSkinsAddress?(): Promise<string | null>;
  /** Adminium's Studio › Legal texts, where the owner writes and publishes the texts; null where the studio cannot say. */
  legalTextsAddress?(): string | null;
  /**
   * Publishes the legal texts: a new version, numbered next, made with nothing in it, each of its four texts filled
   * by Adminium from its draft in the settings as it stands, and stamped when and by whom. Locked from then on.
   * Absent where nothing keeps versions.
   */
  publishLegal?(): Promise<Row>;
  /**
   * A review moved or answered, as Forms & surveys keeps it: published, hidden with one of its reasons, or a
   * reply. The owner's grant writes nothing else of it. Absent where nothing keeps reviews (the demo without them).
   */
  saveReview?(review: Row, values: { state?: "published" | "hidden"; hide_reason?: string; reply?: string }): Promise<Row>;
  /** A review deleted for good, with a reason from the fixed list. Absent where nothing keeps reviews. */
  deleteReview?(review: Row, reason: RvReason): Promise<void>;
  /** B0: a cancellation linked to an order, or checked. What the shopper typed is never written. */
  saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean }): Promise<Row>;
  /** Corrects the phone number a carrier is given for an order going abroad. */
  savePhone(order: Row, phone: string): Promise<Row>;
  /** Puts right where an order with the studio's own van goes. Adminium holds it once the driver has set off for the door. */
  saveAddress(order: Row, values: Record<string, string | null>): Promise<Row>;
  /**
   * The refunds of an order's online payments, as Adminium keeps them, by the
   * payment's reference: when, how much, and (for someone who may see payments
   * or give them back) who gave it and why. Absent where nobody keeps them.
   */
  refundsOf?(order: Row): Promise<Record<string, OrderRefund[]>>;
  /**
   * Money given back where no Adminium draws the refund (the demo, which has
   * no kit): the payment's refunded amount, at once. A real install gives it
   * through Adminium's own two steps (the kit), never through this.
   */
  refund?(payment: Row, amount: string, reason: string): Promise<Row>;
}
