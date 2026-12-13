/**
 * The public API's names for the shop's entries.
 *
 * Adminium names each entry of the manifest's `publicAccess` when it installs
 * the app: the table's real name, a suffix for what the entry is, and `_2`
 * for the second of the same. The table's real name is the one the server
 * sends in `surface-config.json` (`orders` → `maker_orders`); the suffixes are
 * the manifest's, written out in `PUBLIC_REFS` and held to the entries by
 * the manifest's drift test. `refs.test.ts` holds this table to that one.
 */

/** Each entry the shop's pages call: the table, and its suffix. */
export const SHOP_REFS = {
  products: ["products", ""],
  categories: ["categories", ""],
  options: ["options", ""],
  materials: ["materials", ""],
  postageServices: ["postage_services", ""],
  settings: ["settings", ""],
  placeOrder: ["orders", "_verified_2"],
  // Placing an order and paying it online: open only while the studio takes payments online.
  placeOrderPaying: ["orders", "_verified_3"],
  orderByLink: ["orders", "_claimed"],
  // The legal texts as published: the newest is what the legal pages draw, and the order names it.
  legalVersions: ["legal_versions", ""],
  // The owner's theme layer's lists: the home page's order, the footer's links, the pages in the nav.
  lookSections: ["look_sections", ""],
  footerLinks: ["footer_links", ""],
  navPages: ["nav_pages", ""],
} as const satisfies Record<string, readonly [string, string]>;

export type ShopRefName = keyof typeof SHOP_REFS;
export type ShopRefs = Record<ShopRefName, string>;

/** The app's key, which names its tables when the server does not say (`maker_orders`). */
export const APP_KEY = "maker";

/** Every ref by its real name, from the server's table names. */
export function shopRefs(tables: Readonly<Record<string, string>> = {}): ShopRefs {
  const out = {} as ShopRefs;
  for (const [name, [table, suffix]] of Object.entries(SHOP_REFS) as [ShopRefName, readonly [string, string]][]) {
    out[name] = `${tables[table] ?? `${APP_KEY}_${table}`}${suffix}`;
  }
  return out;
}

/**
 * The studio's reviews, which Forms & surveys serves on the app's own key (plan 91): its published reviews and their
 * totals, by the add-on's refs (never the app's table names).
 */
export const REVIEW_REFS = { reviews: "forms_reviews", totals: "forms_review_totals" } as const;

/** The browser keys the shop uses beside its own, by the purpose Adminium serves them under. */
export const KEYS = {
  /** One order, by its own link (the manifest's `order` key). */
  order: "order",
  /** A saved design, by its own link: the Customiser's. */
  design: "customiser-link",
} as const;
