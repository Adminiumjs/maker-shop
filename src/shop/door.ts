/**
 * The shop's door into a real Adminium: the public API through the shop's
 * browser keys, one client each. The shop's own key (`customer`) reads the
 * catalogue and places an order; the `order` key opens the one order a
 * placed order's link names; the Customiser's link key holds a saved design.
 *
 * Every figure is Adminium's. A price is a dry run of the order (`quote`); an
 * order is saved once, carrying the total the shopper was shown and a retry
 * key, and a save that would come to another total is refused with the
 * figures it came to. A retry of an order already made answers that order.
 */
import { createPublicClient, newClientKey, pictureUrl, PublicApiError, type HeldSession, type PublicClient, type PublicConfig } from "@adminiumjs/public-client";

import { customiserApi, REFS as CUSTOMISER_REFS, type ClientLike, type CustomiserApi } from "../../vendor/customiser/index.js";
import { AdminiumAfter, afterRefs, type AfterPort } from "./after-port.ts";
import { KEYS, REVIEW_REFS, shopRefs, type ShopRefs } from "./refs.ts";
import { modeOf, reviewsSource, takenOf, type RvOpen, type RvSent, type RvSource } from "../reviews-module/index.ts";
import { PAGE_ADDRESS } from "./route.ts";
import { ShopError, type ShopSurface, type SurfaceGate, type Catalogue, type Category, type Figures, type Id, type Material, type Option, type OptionKind, type OrderBody, type PayOffer, type Placed, type Product, type Refused, type Row, type Service, type ShopConfig, type PageEntry, type ServedPage, type ShopPages, type ShopPayments, type ShopPort, type ShopReviews, type Studio, type StudioHome, type HomeSectionRow, type NavPageRow } from "./port.ts";
import { browserKey, KEYS as BROWSER_KEYS } from "../browser-keys.ts";
import { isAdminiumVersion, publishedRows, servedLegalOf, type ServedLegal } from "../legal/engine.ts";
import { lastChanged, versionsOf, type LegalText } from "../legal/versions.ts";
import type { LookId } from "../theme/looks.ts";
import { DELIVERIES } from "../manifest/van-key.ts";

export interface ShopServed {
  baseUrl: string;
  publishableKey: string;
  tables?: Record<string, string>;
  publicKeys?: Record<string, string>;
  /** The app's own settings, as `surface-config.json` serves them (its studio days, its cut-off). */
  settings?: Record<string, unknown>;
  /**
   * The write token of someone who manages payments rehearsing the checkout
   * on this address (`rehearsal.csrfToken` of the config): their writes go as
   * theirs, their order is sample data and no money moves. Absent for anyone else.
   */
  rehearsalToken?: string;
  /** This install's own skin package, as the config's `skin` entry hands it; the kit checks it before anything is drawn. */
  skin?: unknown;
  /** Where this install's live Landing pages are read (`_pages/`), while Adminium serves any to it. */
  pages?: { base: string; list: string };
  /** The customer surface the page is on, as the config names it (Adminium 0.3.83); absent: the one shop, open to all. */
  surface?: ShopSurface;
  /**
   * What this install's config says of its legal texts (Adminium 0.3.86, `legal`): Adminium keeps them, and where it
   * names the orders' column, an order names the version it showed. Absent for an install still on 0.2.12.
   */
  legal?: ServedLegal;
  /**
   * A built-in look the config asks this page load to wear over the studio's choice (a preview server's `look`),
   * checked against the shop's own looks. Absent: the studio's choice.
   */
  look?: LookId;
  /** The add-ons the app names, as the config says each is there or not. */
  addOns?: Record<string, { present?: boolean }>;
}

export interface ShopDoorOptions {
  /** Test seam; `globalThis.fetch` otherwise. */
  fetch?: typeof fetch;
  /** Test seam: the human check, as the client takes it. */
  humanCheck?: boolean | { refs?: readonly string[]; claim?: boolean };
}

const PAGE = 200;

/** Where a client's session is kept for the tab, so a reload of the order's page stays signed in. */
const sessionSlot = (purpose: string) => browserKey(`${BROWSER_KEYS.sessionPrefix}${purpose}`);

function keptSession(purpose: string): HeldSession | undefined {
  try {
    const raw = typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(sessionSlot(purpose));
    if (raw === null) return undefined;
    const held = JSON.parse(raw) as HeldSession;
    return typeof held?.token === "string" && typeof held.expiresAt === "number" ? held : undefined;
  } catch {
    return undefined;
  }
}

function keepSession(purpose: string, session: HeldSession | null): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    if (session === null) sessionStorage.removeItem(sessionSlot(purpose));
    else sessionStorage.setItem(sessionSlot(purpose), JSON.stringify(session));
  } catch {
    // not kept: the session lasts until the page goes
  }
}

const text = (value: unknown): string | null => (value === null || value === undefined || value === "" ? null : String(value));
const num = (value: unknown): number | null => (value === null || value === undefined || value === "" || Number.isNaN(Number(value)) ? null : Number(value));
/** A yes/no as every engine answers it (SQLite and MySQL may say 0 and 1). */
/** A rate above nothing, as a number. */
const rateOf = (value: unknown): number | null => (Number(value ?? 0) > 0 ? Number(value) : null);
const yes = (value: unknown): boolean => value === true || value === 1 || value === "1" || value === "true";
const id = (value: unknown): Id | null => (value === null || value === undefined || value === "" ? null : (value as Id));
const byPosition = (a: Row, b: Row) => Number(a["position"] ?? 0) - Number(b["position"] ?? 0) || Number(a["id"]) - Number(b["id"]);

/** The public API's refusals for a customer surface's own reasons, and what the shop draws for each. */
export const SURFACE_REFUSALS: Readonly<Record<string, SurfaceGate>> = {
  SURFACE_SIGN_IN_REQUIRED: "sign-in",
  SURFACE_NOT_MEMBER: "not-member",
  SURFACE_CLOSED: "closed",
};

/** The address of a request, however it was asked for. */
function addressOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/** What the shop hears of its surface from Adminium's answers. */
export interface SurfaceEars {
  /** A request refused for the surface's own reason. */
  refused(gate: SurfaceGate): void;
  /**
   * A sign-in link (or its code) for another customer surface, refused here having spent nothing
   * (`409 SURFACE_ELSEWHERE` of `/public/claim/link/verify`): that surface's address, where the same link opens.
   */
  elsewhere(home: string): void;
}

/**
 * The shop's fetch, listening for what Adminium says of the surface: a refusal for the surface's own reason (read
 * from the answer itself, so it is heard whatever the client makes of a code it does not know) and the address a
 * sign-in link for another surface is refused with. The answer goes on to the client untouched.
 */
export function listenForSurface(base: typeof fetch | undefined, ears: SurfaceEars): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    // The page's own, asked for at the moment of sending (a test may stand in for it).
    const res = await (base ?? fetch)(input, init);
    try {
      const copy = typeof res.clone === "function" ? res.clone() : null;
      if (copy !== null && (res.status === 401 || res.status === 403)) {
        const body = (await copy.json()) as { error?: { code?: unknown } } | null;
        const code = body?.error?.code;
        const gate = typeof code === "string" ? SURFACE_REFUSALS[code] : undefined;
        if (gate !== undefined) ears.refused(gate);
      } else if (copy !== null && res.status === 409 && /\/public\/claim\/link\/verify(?:[?#]|$)/.test(addressOf(input))) {
        const body = (await copy.json()) as { error?: { code?: unknown; params?: { home?: unknown } } } | null;
        const home = body?.error?.params?.home;
        if (body?.error?.code === "SURFACE_ELSEWHERE" && typeof home === "string" && home !== "") ears.elsewhere(home);
      }
    } catch {
      // not an answer the shop can read: the client says what it was
    }
    return res;
  }) as typeof fetch;
}

/** The client's refusal as the pages read one. */
export function refusalOf(error: unknown): Refused | null {
  if (!(error instanceof PublicApiError)) return null;
  const params = error.params;
  const changed = error.priceChanged;
  return {
    code: error.code,
    status: error.status,
    column: typeof params["column"] === "string" ? params["column"] : null,
    child: typeof params["child"] === "string" ? params["child"] : null,
    index: typeof params["index"] === "number" ? params["index"] : null,
    reason: typeof params["reason"] === "string" ? params["reason"] : null,
    changed: changed === null ? null : { order: { total: changed.total }, lines: (changed.lines["order_lines"] ?? []).map((line) => line.data) },
    raw: error,
  };
}

async function answer<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const refused = refusalOf(error);
    if (refused !== null) throw new ShopError(refused, (error as Error).message);
    throw error;
  }
}

function product(row: Row, photo: string | null): Product {
  return {
    id: row["id"] as Id,
    code: String(row["code"] ?? ""),
    name: String(row["name"] ?? ""),
    categoryId: id(row["category_id"]),
    unit: String(row["unit"] ?? ""),
    price: String(row["price"] ?? "0"),
    leadDays: num(row["lead_days"]) ?? 0,
    materialId: id(row["material_id"]),
    sizeText: text(row["size_text"]),
    finishLabel: text(row["finish_label"]),
    madeFrom: text(row["made_from"]),
    finishedWith: text(row["finished_with"]),
    care: text(row["care"]),
    safety: text(row["safety"]),
    icon: text(row["icon"]),
    photo,
    takesLettering: yes(row["takes_lettering"]),
    letteringLimit: num(row["lettering_limit"]),
    letteringPrompt: text(row["lettering_prompt"]),
    letteringHint: text(row["lettering_hint"]),
    baseId: id(row["base_id"]),
    featured: yes(row["featured"]),
  };
}

function option(row: Row): Option {
  return {
    id: row["id"] as Id,
    productId: row["product_id"] as Id,
    kind: String(row["kind"]) as OptionKind,
    code: String(row["code"] ?? ""),
    name: String(row["name"] ?? ""),
    price: String(row["price"] ?? "0"),
    materialId: id(row["material_id"]),
    swatch: text(row["swatch"]),
    featureCode: text(row["feature_code"]),
    minQty: num(row["min_qty"]),
    percentOff: text(row["percent_off"]),
  };
}

const category = (row: Row, picture: string | null): Category => ({ id: row["id"] as Id, name: String(row["name"] ?? ""), slug: String(row["slug"] ?? ""), picture });
const material = (row: Row): Material => ({ id: row["id"] as Id, code: String(row["code"] ?? ""), name: String(row["name"] ?? ""), family: String(row["family"] ?? row["name"] ?? ""), tint: text(row["tint"]), care: text(row["care"]) });
const service = (row: Row): Service => ({ id: row["id"] as Id, code: String(row["code"] ?? ""), name: String(row["name"] ?? ""), detail: text(row["detail"]), tracked: yes(row["tracked"]), ...(yes(row["own_van"]) ? { ownVan: true, area: text(row["van_area"]) } : {}) });

/** The rows the catalogue is read from, each table's in its own order. */
export interface CatalogueRows {
  products: Row[];
  /** The shop's categories (none where the caller reads none). */
  categories?: Row[];
  options: Row[];
  materials: Row[];
  services: Row[];
  settings: Row[];
  /** The legal texts' published versions (Adminium's, or the studio's own); null where none can be read (the settings' texts are drawn then). */
  legalVersions?: Row[] | null;
  /** Where an order names the Adminium version its checkout showed (`legal.legalVersion`); null where the install takes none. */
  legalColumn?: string | null;
  /** The theme layer's lists, each in its own order; none where they cannot be read (the shop then draws as it did). */
  lookSections?: Row[] | null;
  footerLinks?: Row[] | null;
  navPages?: Row[] | null;
  /** Whether the studio's own van can take an order now (Deliveries is there); its services are not offered otherwise. */
  van?: boolean;
}

/** The home page's settings, as the shop reads them: each word trimmed, an empty one null. */
function homeOf(studio: Row, picture: (row: Row, column: string) => string | null, sections?: readonly Row[] | null): StudioHome {
  const words = (column: string) => text(studio[column])?.trim() || null;
  const pic = (column: string) => (words(column) === null ? null : picture(studio, column));
  return {
    sections: yes(studio["home_sections"]),
    announcement: words("announcement_text"),
    announcementLink: words("announcement_link"),
    announcementLinkLabel: words("announcement_link_label"),
    heroHeading: words("hero_heading"),
    heroLine: words("hero_line"),
    heroPicture: pic("hero_picture"),
    heroAlt: words("hero_alt"),
    storyTitle: words("story_title"),
    storyText: words("story_text"),
    storyPicture: pic("story_picture"),
    storyAlt: words("story_alt"),
    // Shown unless the owner switched it off: empty, as an update leaves it, is shown as before.
    announcementShown: studio["announcement_shown"] === null || studio["announcement_shown"] === undefined ? true : yes(studio["announcement_shown"]),
    order: sectionOrder(sections),
  };
}

/** The home page's sections in the owner's order, each named once and only one the shop has. */
function sectionOrder(rows: readonly Row[] | null | undefined): HomeSectionRow[] {
  const seen = new Set<string>();
  return [...(rows ?? [])].sort(byPosition).flatMap((row) => {
    const section = text(row["section"]);
    if (section === null || seen.has(section)) return [];
    seen.add(section);
    return [{ section, shown: row["shown"] === null || row["shown"] === undefined ? true : yes(row["shown"]) }];
  });
}

/** The owner's theme over the look, each value as stored (the theme layer checks every one before it is drawn). */
function themeOf(studio: Row): Studio["theme"] {
  return {
    accent2: text(studio["accent_2"]),
    accent2Dark: text(studio["accent_2_dark"]),
    bg: text(studio["page_bg"]),
    bgDark: text(studio["page_bg_dark"]),
    surface: text(studio["surface_bg"]),
    surfaceDark: text(studio["surface_bg_dark"]),
    headingFace: text(studio["heading_face"]),
    textFace: text(studio["text_face"]),
    shape: text(studio["shape"]),
  };
}

/** The footer's own lines: the contact lines as typed, one a line, and the links in the owner's order. */
function footerOf(studio: Row, links: readonly Row[] | null | undefined): NonNullable<Studio["footer"]> {
  const contact = (text(studio["footer_contact"]) ?? "").split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter((line) => line !== "").slice(0, 6);
  const rows = [...(links ?? [])].sort(byPosition).flatMap((row) => {
    const label = text(row["label"])?.trim() ?? "";
    const url = text(row["url"])?.trim() ?? "";
    return label === "" || url === "" ? [] : [{ label, url }];
  });
  return { contact, links: rows.slice(0, 8) };
}

/** The owner's Landing pages in the nav and the footer, in their order, each address once. */
function navPagesOf(rows: readonly Row[] | null | undefined): NavPageRow[] {
  const seen = new Set<string>();
  return [...(rows ?? [])].sort(byPosition).flatMap((row) => {
    const address = text(row["page"])?.trim() ?? "";
    if (!PAGE_ADDRESS.test(address) || seen.has(address)) return [];
    seen.add(address);
    const flag = (v: unknown) => (v === null || v === undefined ? true : yes(v));
    return [{ address, nav: flag(row["in_nav"]), footer: flag(row["in_footer"]) }];
  });
}

/**
 * The catalogue the pages read, from its rows as the public API answers them, with each product's photo address and
 * the address of each of the studio's pictures (its logo, the home page's two), by column, and each category's picture.
 */
export function catalogueFrom(
  rows: CatalogueRows,
  photo: (row: Row) => string | null,
  picture: (row: Row, column: string) => string | null = () => null,
  categoryPicture: (row: Row) => string | null = () => null,
): Catalogue {
  const studio = rows.settings[0] ?? {};
  const sorted = (list: Row[]) => [...list].sort(byPosition);
  const homeCountry = text(studio["home_country"])?.toUpperCase() ?? null;
  const posts = sorted(rows.services).filter((row) => rows.van === true || !yes(row["own_van"]));
  // A country abroad is offered beside the studio's own, so one with no own country to leave from offers none.
  const abroad = homeCountry === null ? [] : posts.flatMap((row) => {
    const country = text(row["country"])?.toUpperCase() ?? null;
    return country === null || yes(row["own_van"]) || country === homeCountry ? [] : [{ ...service(row), country }];
  });
  return {
    products: sorted(rows.products).map((row) => product(row, photo(row))),
    categories: sorted(rows.categories ?? []).map((row) => category(row, categoryPicture(row))),
    options: sorted(rows.options).map(option),
    materials: sorted(rows.materials).map(material),
    services: posts.filter((row) => text(row["country"]) === null).map(service),
    abroad,
    studio: {
      name: String(studio["studio_name"] ?? ""), homeCountry, email: text(studio["email"]), address: text(studio["address"]), about: text(studio["about"]), aboutPage: text(studio["about_page"]), materialsNote: text(studio["materials_note"]), refPrefix: text(studio["ref_prefix"]), takingOrders: studio["taking_orders"] === undefined ? true : yes(studio["taking_orders"]),
      logo: rows.settings[0] === undefined ? null : picture(studio, "logo"),
      look: text(studio["look"]),
      tagline: text(studio["tagline"])?.trim() || null,
      accent: text(studio["accent"]),
      accentDark: text(studio["accent_dark"]),
      font: text(studio["font"]),
      theme: themeOf(studio),
      footer: footerOf(studio, rows.footerLinks),
      navPages: navPagesOf(rows.navPages),
      vatRate: rateOf(studio["vat_rate"]),
      // B0: whether the EU parts show (Adminium works it out from the switch and the country).
      euOn: yes(studio["eu_on"]),
      // A row a release behind has neither switch: no review request is sent, and no review is shown.
      reviewsOn: yes(studio["reviews_on"]),
      reviewsPublic: studio["reviews_public"] === undefined || studio["reviews_public"] === null ? true : yes(studio["reviews_public"]),
      reviewLink: text(studio["review_link"]),
      // How a review goes out: what the review page promises. A row a release behind has none: every review waits.
      reviewsPublish: modeOf(studio["reviews_publish"]),
      ...legalTexts(studio, rows.legalVersions),
      legalColumn: rows.legalColumn ?? null,
      home: homeOf(studio, picture, rows.lookSections),
    },
  };
}

/**
 * The four legal texts the pages draw: the newest published version's, with its key for the order and when each text
 * last changed; or, where no version can be read (the shop's key was not given the versions), the settings' own.
 */
function legalTexts(studio: Row, rows: Row[] | null | undefined): Pick<Studio, "legalNotice" | "terms" | "privacy" | "withdrawalInfo" | "legalVersionId" | "legalVersion" | "legalChanged" | "legalFromAdminium"> {
  const versions = versionsOf(rows);
  const newest = versions[0];
  if (newest === undefined) {
    return { legalNotice: text(studio["legal_notice"]), terms: text(studio["terms"]), privacy: text(studio["privacy"]), withdrawalInfo: text(studio["withdrawal_info"]), legalVersionId: null, legalVersion: null, legalChanged: {}, legalFromAdminium: false };
  }
  const changed = (key: LegalText) => (text(newest.texts[key]) === null ? null : (lastChanged(versions, key)?.publishedAt ?? null));
  const fromAdminium = isAdminiumVersion(newest.id);
  return {
    legalNotice: newest.texts.legal_notice,
    terms: newest.texts.terms,
    privacy: newest.texts.privacy,
    withdrawalInfo: newest.texts.withdrawal_info,
    // The studio's own version's key, for an order on an install that takes no Adminium version.
    legalVersionId: fromAdminium ? null : newest.id,
    legalVersion: newest.version,
    legalChanged: { legalNotice: changed("legal_notice"), terms: changed("terms"), privacy: changed("privacy"), withdrawalInfo: changed("withdrawal_info") },
    legalFromAdminium: fromAdminium,
  };
}

/** One entry of the pages list, or nothing for one that isn't. */
function pageEntry(value: unknown): PageEntry[] {
  if (value === null || typeof value !== "object") return [];
  const { address, title, language } = value as Record<string, unknown>;
  if (typeof address !== "string" || !PAGE_ADDRESS.test(address) || typeof title !== "string" || title.trim() === "") return [];
  return [{ address, title, language: typeof language === "string" ? language : "" }];
}

/**
 * A served page as the shop reads it, or null for anything else: a one-page
 * site document (the site format, asked for with `?v=2`), or the kit's version
 * 1 document, which a server without sites still sends. The kit checks the
 * rest before drawing.
 */
export function servedPage(value: unknown): ServedPage | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const doc = value as Record<string, unknown>;
  if (doc["v"] === 2) {
    const { defaultLanguage, languages, pages, words } = doc;
    if (typeof defaultLanguage !== "string" || !Array.isArray(languages) || !Array.isArray(pages) || pages.length !== 1) return null;
    if (words === null || typeof words !== "object" || Array.isArray(words)) return null;
    return doc as unknown as ServedPage;
  }
  if (doc["v"] !== 1 || typeof doc["title"] !== "string" || typeof doc["description"] !== "string" || !Array.isArray(doc["blocks"])) return null;
  if (doc["language"] !== undefined && typeof doc["language"] !== "string") return null;
  return doc as unknown as ServedPage;
}

export class AdminiumShop implements ShopPort {
  private readonly served: ShopServed;
  private readonly refs: ShopRefs;
  private readonly fetchImpl: typeof fetch | undefined;
  readonly client: PublicClient;
  /** The order key's client: the session a placed order's link opens is held here. */
  readonly orderClient: PublicClient | null;
  private config$: Promise<PublicConfig> | null = null;
  /**
   * Whether the studio takes payments online, as Adminium last said it: an
   * order is priced and placed through the entry open for that (the one that
   * asks to be paid online while it does, the one as it always was while it
   * does not). Adminium refuses the other, so a page that guessed wrong asks
   * again and goes through the one that is open.
   */
  private paying = false;
  private api: CustomiserApi | null = null;
  private afterDoor: AfterPort | null = null;
  /** Who is told of a refusal for the surface's own reason. */
  private refused: ((gate: SurfaceGate) => void) | null = null;
  /** Where the last sign-in link or code said it opens, when that is another surface; taken once. */
  private readonly said: { elsewhere: string | null } = { elsewhere: null };
  /** The fetch every client sends through (it listens for the surface's refusals): the review reads send through it too. */
  private readonly listening: typeof fetch;
  private reviews$: ShopReviews | null = null;

  constructor(served: ShopServed, options: ShopDoorOptions = {}) {
    this.served = served;
    this.refs = shopRefs(served.tables);
    this.fetchImpl = options.fetch;
    // Every answer is listened to for what it says of the surface, before the client reads it.
    const listening = listenForSurface(options.fetch, {
      refused: (gate) => this.refused?.(gate),
      elsewhere: (home) => {
        this.said.elsewhere = home;
      },
    });
    this.listening = listening;
    // Each client keeps its session for the tab: a reload of the order's page is still signed in.
    const make = (publishableKey: string, humanCheck: ShopDoorOptions["humanCheck"], purpose: string) => {
      const held = keptSession(purpose);
      return createPublicClient({
        baseUrl: served.baseUrl,
        publishableKey,
        fetch: listening,
        ...(humanCheck === undefined ? {} : { humanCheck }),
        ...(held === undefined ? {} : { session: held }),
        ...(served.rehearsalToken === undefined ? {} : { csrfToken: served.rehearsalToken }),
        onSessionChange: (session) => keepSession(purpose, session),
      } as Parameters<typeof createPublicClient>[0]);
    };
    const after = afterRefs(served.tables);
    // Placing an order, saving a design, signing in, the two requests and "Cancel a contract" all ask the human check:
    // solved before they are sent.
    const client = make(served.publishableKey, options.humanCheck ?? { refs: [this.refs.placeOrder, CUSTOMISER_REFS.designs, after.askUs, after.somethingWrong, after.withdraw], claim: true }, "customer");
    if (client === null) throw new Error("The shop's key could not be used.");
    this.client = client;
    const orderKey = served.publicKeys?.[KEYS.order];
    this.orderClient = orderKey === undefined ? null : make(orderKey, false, KEYS.order);
  }

  private clientConfig(): Promise<PublicConfig> {
    this.config$ ??= this.client.config().catch((error: unknown) => {
      this.config$ = null;
      throw error;
    });
    return this.config$;
  }

  private async list(ref: string): Promise<Row[]> {
    const rows: Row[] = [];
    for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
      const page = await this.client.list<Row>(ref, { limit: PAGE, offset });
      rows.push(...page.data);
      if (page.data.length < PAGE) break;
    }
    return rows.sort(byPosition);
  }

  seen(screen: string): void {
    this.client.pageSeen(screen);
  }

  looked(productId: Id): void {
    // The piece's one row, read by its key: Adminium counts that as a look at it. What it answers is not needed.
    void this.client.get(this.refs.products, String(productId)).catch(() => undefined);
  }

  visits(): PublicClient {
    return this.client;
  }

  /**
   * A request sent as it is, through the shop's own key: the module's reads (a counted list's rows, which the client
   * loses) and the review link's two routes, which the client has no call for. Refusals come back as the client's errors.
   */
  private async raw<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      authorization: `Bearer ${this.served.publishableKey}`,
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
      ...(init.method !== undefined && init.method !== "GET" && this.served.rehearsalToken !== undefined ? { "x-adminium-csrf": this.served.rehearsalToken } : {}),
    };
    let res: Response;
    try {
      res = await this.listening(`${this.served.baseUrl}${path}`, { ...init, headers });
    } catch (cause) {
      throw new PublicApiError("PUBLIC_NETWORK_UNAVAILABLE" as never, 0, `could not reach ${this.served.baseUrl}: ${String(cause)}`, undefined, {});
    }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; params?: Row; details?: Row } } | null;
    if (!res.ok) {
      const err = body?.error ?? {};
      throw new PublicApiError((err.code ?? "PUBLIC_QUERY_REFUSED") as never, res.status, err.message ?? "refused", undefined, err.params ?? err.details ?? {});
    }
    return body as T;
  }

  reviews(): ShopReviews {
    if (this.reviews$ !== null) return this.reviews$;
    const source: RvSource = reviewsSource((path) => this.raw(path), REVIEW_REFS, "products");
    this.reviews$ = {
      source: () => source,
      readLink: (token: string) => answer(async () => (await this.raw<{ data: RvOpen }>("/api/v1/public/review-link", { method: "POST", body: JSON.stringify({ token }) })).data),
      sendLink: (token: string, review: RvSent) =>
        answer(async () => {
          // Whether it went on the shop now or waits to be checked; never why.
          return takenOf(
            await this.raw("/api/v1/public/review-link/take", {
              method: "POST",
              body: JSON.stringify({ token, stars: review.stars, ...(review.title === null ? {} : { title: review.title }), body: review.body }),
            }),
          );
        }),
    };
    return this.reviews$;
  }

  /** Whether Deliveries is there to plan the studio's own van. */
  private van(): boolean {
    return this.served.addOns?.[DELIVERIES]?.present === true;
  }

  config(): Promise<ShopConfig> {
    return answer(async () => {
      const config = await this.clientConfig();
      return { timezone: config.timezone, currency: config.currency };
    });
  }

  catalogue(): Promise<Catalogue> {
    return answer(async () => {
      const [[products, categories, options, materials, services, settings], { legalVersions, legalColumn }] = await Promise.all([
        Promise.all([this.refs.products, this.refs.categories, this.refs.options, this.refs.materials, this.refs.postageServices, this.refs.settings].map((ref) => this.list(ref))),
        this.legalRows(),
      ]);
      // The theme layer's lists, refused the same way: the shop then draws as it did before the owner set any.
      const [lookSections, footerLinks, navPages] = await Promise.all([this.refs.lookSections, this.refs.footerLinks, this.refs.navPages].map((ref) => this.list(ref).catch(() => null)));
      const config = await this.clientConfig();
      const photo = (row: Row) => pictureUrl(this.served.baseUrl, config, this.refs.products, String(row["id"]), "photo", row["photo"]);
      const picture = (row: Row, column: string) => pictureUrl(this.served.baseUrl, config, this.refs.settings, String(row["id"]), column, row[column]);
      const categoryPicture = (row: Row) => pictureUrl(this.served.baseUrl, config, this.refs.categories, String(row["id"]), "picture", row["picture"]);
      return catalogueFrom({ products: products!, categories: categories!, options: options!, materials: materials!, services: services!, settings: settings!, legalVersions, legalColumn, lookSections: lookSections ?? null, footerLinks: footerLinks ?? null, navPages: navPages ?? null, van: this.van() }, photo, picture, categoryPicture);
    });
  }

  /** What this install's config says of its legal texts: `surface-config.json`'s, else `/public/config`'s (a build of its own). */
  private async servedLegal(): Promise<ServedLegal | null> {
    if (this.served.legal !== undefined) return this.served.legal;
    const config = (await this.clientConfig().catch(() => null)) as (PublicConfig & { legal?: unknown }) | null;
    return servedLegalOf(config?.legal);
  }

  /**
   * The legal texts' published versions, and where an order names the one it showed. Where this install's config
   * says Adminium keeps its texts, Adminium's versions (read on every surface); while Adminium has none published, or
   * cannot be read, the studio's own (`legal_versions`, refused where the key was not given them: the settings' texts
   * are drawn then). Never decided from this build's own version: one build serves every install of the app.
   */
  private async legalRows(): Promise<{ legalVersions: Row[] | null; legalColumn: string | null }> {
    const own = () => this.list(this.refs.legalVersions).catch(() => null);
    const legal = await this.servedLegal();
    if (legal === null) return { legalVersions: await own(), legalColumn: null };
    const byRef = legal.legalVersion ?? {};
    const legalColumn = byRef["orders"] ?? byRef[this.refs.placeOrder] ?? byRef[this.refs.placeOrderPaying] ?? null;
    const published = await publishedRows({ baseUrl: this.served.baseUrl, publishableKey: this.served.publishableKey, ...(this.fetchImpl === undefined ? {} : { fetch: this.fetchImpl }) }).catch(() => []);
    return { legalVersions: published.length > 0 ? (published as Row[]) : await own(), legalColumn };
  }

  /** The legal texts again, as published now: after Adminium said a newer version was published while the checkout was open. */
  legal(): Promise<Pick<Studio, "legalNotice" | "terms" | "privacy" | "withdrawalInfo" | "legalVersionId" | "legalVersion" | "legalChanged" | "legalFromAdminium" | "legalColumn">> {
    return answer(async () => {
      const [settings, { legalVersions, legalColumn }] = await Promise.all([this.list(this.refs.settings), this.legalRows()]);
      return { ...legalTexts(settings[0] ?? {}, legalVersions), legalColumn };
    });
  }

  /** The place-order entry open now: while the studio takes payments online, the one that asks to be paid online. */
  private placeRef(): string {
    return this.paying ? this.refs.placeOrderPaying : this.refs.placeOrder;
  }

  /**
   * Through the entry open now; refused as switched off, Adminium is asked
   * again whether payments are on and, where that changed, the other entry is
   * tried once. A shop not taking orders is refused either way.
   */
  private async throughOpen<T>(run: (ref: string) => Promise<T>): Promise<T> {
    try {
      return await run(this.placeRef());
    } catch (error) {
      if (!(error instanceof PublicApiError) || error.code !== "PUBLIC_SWITCHED_OFF" || this.client.payments === undefined) throw error;
      const was = this.paying;
      this.paying = (await this.client.payments.available().catch(() => ({ online: false }))).online === true;
      if (this.paying === was) throw error;
      return run(this.placeRef());
    }
  }

  quote(body: OrderBody): Promise<Figures> {
    return answer(async () => {
      const quote = await this.throughOpen((ref) => this.client.quote<Row>(ref, { values: body.values, children: body.children as never }));
      return { order: quote.data, lines: (quote.children["order_lines"] ?? []).map((line) => line.data) };
    });
  }

  place(body: OrderBody, clientKey: string, expectTotal: string): Promise<Placed> {
    return answer(async () => {
      const made = await this.throughOpen((ref) =>
        this.client.createTree<Row>(ref, {
          values: { ...body.values, client_key: clientKey },
          children: body.children as never,
          expect: { total: expectTotal },
        }),
      );
      // The order's own link, a session on it already open: the order's page needs no claim.
      if (made.link !== null && this.orderClient !== null && made.link.session !== null && made.link.expiresAt !== null) {
        this.orderClient.adoptSession({ token: made.link.session, expiresAt: made.link.expiresAt, level: "verified" });
      }
      return {
        order: made.data,
        lines: (made.children["order_lines"] ?? []).map((line) => line.data),
        replayed: made.replayed,
        link: made.link === null ? null : { token: made.link.token },
        payUrl: made.payUrl ?? null,
      };
    });
  }

  /**
   * The owner's live Landing pages, read beside the shop (`_pages/`) as plain data with the shop's own cookies only. A
   * page is asked for in the site format (`?v=2`); a server without sites reads that as nothing and sends version 1.
   */
  pages(): ShopPages | null {
    const where = this.served.pages;
    if (where === undefined) return null;
    const get = (url: string) => (this.fetchImpl ?? fetch)(url, { credentials: "same-origin", cache: "no-store" });
    return {
      list: async () => {
        try {
          const res = await get(where.list);
          if (!res.ok) return [];
          const doc = (await res.json()) as { pages?: unknown };
          return Array.isArray(doc.pages) ? doc.pages.flatMap(pageEntry) : [];
        } catch {
          return [];
        }
      },
      page: async (address) => {
        if (!PAGE_ADDRESS.test(address)) return null;
        try {
          const res = await get(`${where.base}${encodeURIComponent(address)}?v=2`);
          if (!res.ok) return null;
          return servedPage(await res.json());
        } catch {
          return null;
        }
      },
    };
  }

  payments(): ShopPayments | null {
    const pays = (this.client as Partial<PublicClient>).payments;
    if (pays === undefined) return null;
    const refs = { link: afterRefs(this.served.tables).linkOrder, mine: afterRefs(this.served.tables).myOrders };
    return {
      available: async (): Promise<PayOffer> => {
        try {
          const said = await pays.available();
          this.paying = said.online === true;
          return { online: said.online === true, test: said.test === true };
        } catch {
          this.paying = false;
          return { online: false, test: false };
        }
      },
      // Through the client whose session reads the order: its own link's, or the shopper's sign-in.
      start: (via, orderId) =>
        answer(async () => {
          const client = via === "link" ? this.orderClient : this.client;
          if (client === null) throw new Error("This shop has no key for an order's own link.");
          return (await client.payments.start(refs[via], String(orderId))).payUrl;
        }),
      // How the newest online payment stands, read through the same session (Adminium 0.3.61).
      state: (via, orderId) =>
        answer(async () => {
          const client = via === "link" ? this.orderClient : this.client;
          if (client === null) throw new Error("This shop has no key for an order's own link.");
          return (await client.payments.state(refs[via], String(orderId))).state;
        }),
    };
  }

  after(): AfterPort {
    this.afterDoor ??= new AdminiumAfter({ client: this.client, orderClient: this.orderClient }, this.served.tables, this.served.settings, this.said);
    return this.afterDoor;
  }

  surface(): ShopSurface | null {
    return this.served.surface ?? null;
  }

  look(): LookId | null {
    return this.served.look ?? null;
  }

  onSurfaceRefused(listener: ((gate: SurfaceGate) => void) | null): void {
    this.refused = listener;
  }

  /**
   * The studio's settings, its legal texts as published and the post's services, through the entries every surface
   * keeps open: what the shop draws beside "closed" or "sign in", and on "Shipping and payment". Nothing else is read; a picture's address only where the config answers
   * (a switched-off surface answers no config).
   */
  essentials(): Promise<Catalogue> {
    return answer(async () => {
      const [settings, { legalVersions, legalColumn }, services] = await Promise.all([this.list(this.refs.settings), this.legalRows(), this.list(this.refs.postageServices).catch(() => [])]);
      const config = await this.clientConfig().catch(() => null);
      const picture = (row: Row, column: string) => (config === null ? null : pictureUrl(this.served.baseUrl, config, this.refs.settings, String(row["id"]), column, row[column]));
      return catalogueFrom({ products: [], options: [], materials: [], services, settings, legalVersions, legalColumn, van: this.van() }, () => null, picture);
    });
  }

  customiser(): CustomiserApi {
    if (this.api !== null) return this.api;
    const linkKey = this.served.publicKeys?.[KEYS.design];
    this.api = customiserApi({
      shop: this.client as unknown as ClientLike,
      link: () => {
        const made = createPublicClient({ baseUrl: this.served.baseUrl, publishableKey: linkKey ?? this.served.publishableKey, ...(this.fetchImpl === undefined ? {} : { fetch: this.fetchImpl }) });
        if (made === null) throw new Error("The design's own key could not be used.");
        return made as unknown as ClientLike;
      },
      baseUrl: this.served.baseUrl,
    });
    return this.api;
  }
}

/** A retry key for one basket, kept until its order is made. */
export const freshClientKey = (): string => newClientKey();
