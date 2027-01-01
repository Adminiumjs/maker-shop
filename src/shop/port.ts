/**
 * What the shop's pages ask of Adminium, and the shapes it answers in.
 *
 * The pages never work a figure out: a price is a dry run's, a total the
 * row the order wrote, a post-by date the one Adminium stamped. Money stays
 * the decimal text the server sent ("34.00") until it is formatted.
 */
import type { CustomiserApi } from "../../vendor/customiser/index.js";
import type { AfterPort } from "./after-port.ts";
import type { OwnerTheme } from "../theme/hold.ts";
import type { VisitChoiceClient } from "@adminiumjs/skin-kit/visits";

import type { RvMode, RvOpen, RvSent, RvSource, RvTaken } from "../reviews-module/types.ts";

export type Id = string | number;

export type Row = Record<string, unknown>;

export interface Product {
  id: Id;
  code: string;
  name: string;
  /** The shop's category it is filed under, or null for none. */
  categoryId: Id | null;
  unit: string;
  price: string;
  leadDays: number;
  materialId: Id | null;
  sizeText: string | null;
  finishLabel: string | null;
  madeFrom: string | null;
  finishedWith: string | null;
  care: string | null;
  /** Product safety: who made it and how to use it safely, in the studio's words (GPSR); null where it says nothing. */
  safety?: string | null;
  icon: string | null;
  /** The address of its photo, or null. */
  photo: string | null;
  takesLettering: boolean;
  letteringLimit: number | null;
  letteringPrompt: string | null;
  letteringHint: string | null;
  /** The Customiser's base it is made on: set, the page offers "Make it yours". */
  baseId: Id | null;
  /** The owner picked it for the home page's featured pieces. */
  featured?: boolean;
}

/** One of the shop's own categories, as the studio named it. */
export interface Category {
  id: Id;
  name: string;
  /** Its name in the shop's address (`?category=coasters`). */
  slug: string;
  /** The address of its picture, or null. */
  picture: string | null;
}

export type OptionKind = "material" | "size" | "finish" | "feature" | "break";

export interface Option {
  id: Id;
  productId: Id;
  kind: OptionKind;
  code: string;
  name: string;
  /** A difference to the product's price, or a feature's price a piece. */
  price: string;
  materialId: Id | null;
  swatch: string | null;
  featureCode: string | null;
  minQty: number | null;
  percentOff: string | null;
}

export interface Material {
  id: Id;
  code: string;
  name: string;
  family: string;
  tint: string | null;
  /** Looking after it, a line each, as the studio wrote it. */
  care?: string | null;
}

export interface Service {
  id: Id;
  code: string;
  name: string;
  detail: string | null;
  tracked: boolean;
  /** The studio brings it itself, and the postcodes it goes to as the studio wrote them (none: everywhere at home). */
  ownVan?: boolean;
  area?: string | null;
}

/** A delivery to one country abroad: a service of its own, with its one price. */
export interface AbroadService extends Service {
  /** The two-letter code of the country it goes to. */
  country: string;
}

/**
 * The home page as the owner set it (Settings): whether its sections are on,
 * and their words and pictures, each null until written. The announcement's
 * link is kept as typed; the shop checks it before it draws it.
 */
export interface StudioHome {
  sections: boolean;
  announcement: string | null;
  announcementLink: string | null;
  announcementLinkLabel: string | null;
  heroHeading: string | null;
  heroLine: string | null;
  /** A picture's address, or null. */
  heroPicture: string | null;
  heroAlt: string | null;
  storyTitle: string | null;
  storyText: string | null;
  storyPicture: string | null;
  storyAlt: string | null;
  /** Whether the announcement shows while its line is written: the owner may switch it off and keep the line. */
  announcementShown?: boolean;
  /**
   * The home page's sections in the owner's order, each shown or not; empty where the owner never ordered them
   * (each then shows, in the shop's order).
   */
  order?: HomeSectionRow[];
}

/** One of the home page's sections as the owner ordered it. */
export interface HomeSectionRow {
  section: string;
  shown: boolean;
}

/** One of the owner's links in the footer: its words and where it goes, as typed (the shop checks it before drawing). */
export interface FooterLinkRow {
  label: string;
  url: string;
}

/** One of the owner's Landing pages, by address, and whether the header and the footer list it. */
export interface NavPageRow {
  address: string;
  nav: boolean;
  footer: boolean;
}

export interface Studio {
  name: string;
  address: string | null;
  about: string | null;
  /** The About page, in the studio's own words (a blank line between paragraphs), and its note on the materials. */
  aboutPage?: string | null;
  materialsNote?: string | null;
  /** What every order number starts with ("BR-"). */
  refPrefix?: string | null;
  takingOrders: boolean;
  /** The studio's own country, as a two-letter code, once it has said. */
  homeCountry?: string | null;
  /** The VAT in the studio's prices, in percent; null where it charges none. */
  vatRate?: number | null;
  /** The address a shopper writes to, where the studio shows one. */
  email?: string | null;
  /** The studio's own look (`brand.ts`), each null where it keeps the shop's: its logo's address, the line under its name, its accent (#rrggbb) in light and dark, its typeface. */
  /** The built-in look the shop wears (`looks/`); null is Workshop. */
  look?: string | null;
  logo?: string | null;
  tagline?: string | null;
  accent?: string | null;
  accentDark?: string | null;
  font?: string | null;
  /**
   * The owner's theme over the look (`theme/hold.ts`): a second accent, the page background and the surface, each in
   * light and dark, a heading and a text face, the corners. Absent or each null where the look decides.
   */
  theme?: Omit<OwnerTheme, "accent" | "accentDark"> | null;
  /** The footer's own lines: the studio's contact lines and its links (each checked before it is drawn). */
  footer?: { contact: string[]; links: FooterLinkRow[] };
  /**
   * The owner's Landing pages in the header and the footer, in their order: empty where the owner never chose (each
   * live page then shows in both, in the order Adminium lists them).
   */
  navPages?: NavPageRow[];
  /** Whether the studio e-mails a review request after an order (`reviews_on`): the checkout's box shows with it. */
  reviewsOn?: boolean;
  /** Whether the shop shows the studio's reviews (`reviews_public`); off, no block, no reviews page. */
  reviewsPublic?: boolean;
  /** The studio's own page on a review site, offered after every review (`review_link`). */
  reviewLink?: string | null;
  /** How a new review goes out (`reviews_publish`): checked first, or published at once (flagged ones held, or not). */
  reviewsPublish?: RvMode;
  /**
   * B0: while on, the shop shows its EU consumer parts (the withdrawal button and page, the legal-guarantee box, the
   * made-to-design line). Adminium works it out from the owner's switch and the studio's country (`eu_on`).
   */
  euOn?: boolean;
  /** B0: the studio's own legal texts, each null until it is written (the page then says so, CD4). */
  legalNotice?: string | null;
  terms?: string | null;
  privacy?: string | null;
  withdrawalInfo?: string | null;
  /** The home page and the announcement; absent is the catalogue-only home with no announcement. */
  home?: StudioHome;
  /**
   * The legal texts' version the four texts above are from (`legal_versions`), once one is published and readable:
   * the checkout names it on the order. Null where none is (the texts above are then the settings' own).
   */
  legalVersionId?: Id | null;
  legalVersion?: number | null;
  /** Whether the texts above are Adminium's (0.3.86, Studio › Legal texts) rather than the studio's own versions. */
  legalFromAdminium?: boolean;
  /**
   * Where an order names the Adminium version its checkout showed (`orders.legal_version`), as this install's config
   * says it; null where the install takes none (one still on 0.2.12), and the order names the studio's own version.
   */
  legalColumn?: string | null;
  /** When each text last changed, as the versions say it (ISO); null for a text never published. */
  legalChanged?: Partial<Record<"legalNotice" | "terms" | "privacy" | "withdrawalInfo", string | null>>;
}

export interface Catalogue {
  products: Product[];
  /** The shop's categories, in the studio's order. */
  categories: Category[];
  options: Option[];
  materials: Material[];
  /** The studio's own post. */
  services: Service[];
  /** The countries it also delivers to: none until its owner lists one. */
  abroad: AbroadService[];
  studio: Studio;
}

/** The server's zone and money, from its config. */
export interface ShopConfig {
  timezone: string;
  currency: string | null;
}

/** One line of an order as the page sends it. */
export interface LineValues {
  product_id: Id;
  qty: number;
  material_id?: Id;
  size_id?: Id;
  finish_id?: Id;
  lettering?: string;
  design_code?: string;
}

/** An order as the page sends it: the shopper's values, and each line with the features it pays for. */
export interface OrderBody {
  values: Row;
  children: { order_lines: { values: LineValues; children?: { order_line_features: { values: { option_id: Id } }[] } }[] };
}

/** What a dry run or a save answers: the order's figures, and each line's. */
export interface Figures {
  order: Row;
  lines: Row[];
}

/** An order placed: its figures, and its own link. */
export interface Placed extends Figures {
  replayed: boolean;
  link: { token: string } | null;
  /** Where the shopper pays for it, when the studio takes payments online right now; null otherwise and on a replay. */
  payUrl: string | null;
}

/** Whether the studio takes payments online right now; `test` while someone who manages payments rehearses here. */
export interface PayOffer {
  online: boolean;
  test: boolean;
  /** The website's demo, where no money moves and nothing leaves the page. */
  demo?: true;
}

/**
 * Paying for an order online: whether the shop may offer it, and an order's
 * pay link, asked of Adminium through the session that reads the order (its
 * own link's, or the shopper's sign-in). The amount is always the order's.
 */
export interface ShopPayments {
  /** Never throws: no answer is "not now". */
  available(): Promise<PayOffer>;
  /** The order's pay link. A refusal (paid meanwhile, payments off) is a thrown `ShopError`. */
  start(via: "link" | "mine", orderId: Id): Promise<string>;
  /**
   * How the order's newest online payment stands (Adminium 0.3.61): none
   * started, a checkout open at the service, the bank confirming it, paid, did
   * not finish, or its page ran out of time. Absent from an Adminium that does
   * not answer it: then only the order is read.
   */
  state?(via: "link" | "mine", orderId: Id): Promise<"none" | "open" | "confirming" | "paid" | "failed" | "expired">;
}

/** A refusal, as the pages read it. */
export interface Refused {
  code: string;
  status: number;
  /** The order's column, or a line's (with its place in the basket). */
  column: string | null;
  child: string | null;
  index: number | null;
  reason: string | null;
  /** On a changed price: the figures the save came to. */
  changed: Figures | null;
  /** The error as the client threw it, for the editor's own reading of a design's refusal. */
  raw: unknown;
}

/** One of the owner's live Landing pages, as the shop's list of them names it (Adminium 0.3.83). */
export interface PageEntry {
  address: string;
  title: string;
  language: string;
}

/**
 * A live Landing page as a server without sites serves it (and every Adminium
 * before 0.3.96): the skin kit's version 1 served page document (`{ v: 1,
 * title, description, language?, picture?, blocks }`), each picture's `file`
 * its address beside the shop and each link to another page that page's
 * address. The kit checks it again before drawing.
 */
export interface ServedPageV1 {
  v: 1;
  title: string;
  description: string;
  /** The language the page is written in (a BCP 47 tag), and so its direction. */
  language?: string;
  picture?: unknown;
  blocks: unknown[];
}

/**
 * A live Landing page in the site page format (Adminium 0.3.96 with sites, kit
 * 1.3): a one-page site document, its words by language, each picture's `src`
 * its address beside the shop and each link to another page that page's
 * address. The kit reads the rest, and checks it, before drawing.
 */
export interface ServedSitePage {
  v: 2;
  rev?: number;
  defaultLanguage: string;
  languages: string[];
  /** The one page. */
  pages: unknown[];
  words: Record<string, Record<string, string>>;
}

/** A live Landing page as the shop's own read serves it: the site format, or version 1 where the server still serves that. */
export type ServedPage = ServedPageV1 | ServedSitePage;

/** The owner's Landing pages the shop may show; absent where Adminium serves none to this install. */
export interface ShopPages {
  /** The live pages, by address. Never throws: no answer is none. */
  list(): Promise<PageEntry[]>;
  /** One live page, or null for any page that isn't (a draft, switched off, never made: one same answer). */
  page(address: string): Promise<ServedPage | null>;
}

/**
 * Which of the install's customer surfaces this shop is drawn on, as Adminium
 * hands it in `surface-config.json` (0.3.83): `main` is the shop's own and
 * the default; another is one the owner added (a trade shop on its own
 * domain). Its id is what anything the shop keeps per surface is keyed by.
 */
export interface ShopSurface {
  id: string;
  /** The owner's name for it; null for `main`, which is the app's own. */
  name: string | null;
  /** Who may open it: anyone, a customer who signs in, or the customers the studio invited. */
  audience: "open" | "signed-in" | "group";
  /** False while the owner has it switched off: only the legal pages and "Cancel a contract" answer. */
  open: boolean;
  /** The domain its e-mail links name, or null where it has none. */
  primary: string | null;
}

/**
 * Why Adminium keeps the shop from this visitor, as its public API refuses
 * (`SURFACE_SIGN_IN_REQUIRED`, `SURFACE_NOT_MEMBER`, `SURFACE_CLOSED`): they
 * must sign in, they signed in with an address the studio has not invited,
 * or the surface is switched off.
 */
export type SurfaceGate = "sign-in" | "not-member" | "closed";

export interface ShopPort {
  config(): Promise<ShopConfig>;
  catalogue(): Promise<Catalogue>;
  /** A dry run of the order: every figure the save would write, nothing kept. */
  quote(body: OrderBody): Promise<Figures>;
  /** The order, saved once, at the total the shopper was shown. */
  place(body: OrderBody, clientKey: string, expectTotal: string): Promise<Placed>;
  /** The Customiser's calls, through the shop's own clients. */
  customiser(): CustomiserApi;
  /** The pages after an order: signing in, an order and its proofs, the two requests, the footer's pages. */
  after(): AfterPort;
  /** Paying online; null where the shop's Adminium has no payments to ask (an older one). */
  payments(): ShopPayments | null;
  /** The owner's Landing pages; null (or absent) where Adminium serves none to this install. */
  pages?(): ShopPages | null;
  /** The customer surface the shop is drawn on; null (or absent) where Adminium names none (before 0.3.83, a build of its own). */
  surface?(): ShopSurface | null;
  /** A built-in look the served config asks this page load to wear over the studio's choice; null (or absent): none. */
  look?(): string | null;
  /**
   * What every surface keeps open, read when the shop itself is not: the studio's settings and its legal texts as
   * published, so its name, its look and its legal pages draw beside "closed" or "sign in". Absent: none.
   */
  essentials?(): Promise<Catalogue>;
  /** The legal texts again, as published now (after a newer version was published while the checkout was open). */
  legal?(): Promise<Partial<Studio>>;
  /** Told whenever Adminium refuses a request for the surface's own reason; null stops telling. */
  onSurfaceRefused?(listener: ((gate: SurfaceGate) => void) | null): void;
  /**
   * The shopper is shown one of the shop's screens, by the name the manifest's customer `routes` give it, for the
   * owner's Visitors tab (Adminium 0.3.98). Adminium decides whether it is counted; nothing waits for it, nothing
   * throws. Absent (the demo): nothing is sent.
   */
  seen?(screen: string): void;
  /**
   * The shopper opened a piece's page: its one row is read, which is what Adminium counts as a look at it (a list
   * never is). Its answer is not needed; nothing throws. Absent (the demo): nothing is read.
   */
  looked?(productId: Id): void;
  /**
   * The client the visit banner asks and answers (`VisitBanner`, Adminium 0.3.98): what this browser said and is
   * asked here, in the server's words. Null or absent (the demo): no banner is drawn.
   */
  visits?(): VisitChoiceClient | null;
  /**
   * The studio's reviews, kept by Forms & surveys: the published ones as the reviews module reads them, and a
   * review mail's link (`/review#<token>`), read and sent. Null or absent (the demo without them): none.
   */
  reviews?(): ShopReviews | null;
}

/** The studio's reviews, through the shop's own key. */
export interface ShopReviews {
  /** The published reviews and their totals: the product block and the full page. One per door. */
  source(): RvSource;
  /** What a review mail's link is for; a thrown `ShopError` for one that no longer works. */
  readLink(token: string): Promise<RvOpen>;
  /**
   * The review sent through that link, and whether it went on the shop now (`published`) or waits to be checked;
   * a thrown `ShopError` for a refusal (taken already, out of date).
   */
  sendLink(token: string, review: RvSent): Promise<RvTaken>;
}

/** A refusal is a thrown `ShopError`; anything else is a failure to reach Adminium. */
export class ShopError extends Error {
  readonly refused: Refused;
  constructor(refused: Refused, message: string) {
    super(message);
    this.name = "ShopError";
    this.refused = refused;
  }
}

export const isShopError = (error: unknown): error is ShopError => error instanceof ShopError;
