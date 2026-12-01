/**
 * A slot's links, both ways: the shop's places as the route ids a slot is
 * given, and a route id back to where it goes.
 *
 * A slot never builds an address: it names a route (`shop`, `product:<code>`)
 * and the shop's own router resolves it, so a skin's links follow the shop
 * wherever it is mounted.
 */
import { PAGE_ADDRESS, type Place } from "../route.ts";
import { FIXED_ROUTES, type FixedRoute, type RouteId, type Target } from "./props.ts";

const FIXED: Record<FixedRoute, Place> = {
  shop: { view: "shop", code: null },
  pieces: { view: "pieces", code: null },
  search: { view: "search", code: null },
  basket: { view: "basket", code: null },
  order: { view: "order", code: null },
  again: { view: "find", code: null },
  ask: { view: "ask", code: null },
  wrong: { view: "problem", code: null },
  postage: { view: "postage", code: null },
  care: { view: "care", code: null },
  about: { view: "about", code: null },
  designs: { view: "design", code: null },
  "legal-notice": { view: "legalNotice", code: null },
  terms: { view: "terms", code: null },
  privacy: { view: "privacy", code: null },
  withdrawal: { view: "withdrawalInfo", code: null },
  withdraw: { view: "withdraw", code: null },
};

/** A piece's code as the studio writes them: letters, digits and `-_.~`, nothing that could leave the path. */
const CODE = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,119}$/;

const isFixed = (id: string): id is FixedRoute => (FIXED_ROUTES as readonly string[]).includes(id);

/** A category's slug as a route carries it: no space and nothing that could leave the query (`/ ? # &`). */
const SLUG = /^[^\s/?#&]{1,64}$/;

/** The place a route id names, or null when it names nothing the shop has. A category is the catalogue standing on it. */
export function placeOfRoute(id: string): Place | null {
  if (isFixed(id)) return FIXED[id];
  const page = /^page:(.+)$/.exec(id);
  if (page !== null) return PAGE_ADDRESS.test(page[1]!) ? { view: "page", code: page[1]! } : null;
  const category = /^category:(.+)$/.exec(id);
  if (category !== null) return SLUG.test(category[1]!) ? { view: "pieces", code: category[1]! } : null;
  const m = /^product:(.+)$/.exec(id);
  if (m === null || !CODE.test(m[1]!)) return null;
  return { view: "product", code: m[1]! };
}

/** The route id of a fixed place, or null for one a slot cannot name. */
export function routeOfView(view: Place["view"]): FixedRoute | null {
  return (Object.entries(FIXED) as [FixedRoute, Place][]).find(([, place]) => place.view === view)?.[0] ?? null;
}

/** The pages an owner's link may name (the announcement's): the catalogue and the pages a shopper reads. */
export const OWNER_ROUTES = ["shop", "pieces", "postage", "care", "about", "ask", "order", "again", "wrong"] as const satisfies readonly FixedRoute[];

/** An e-mail address as a `mailto:` link may carry one: a name, an at sign, a host with a dot; nothing else (no query). */
const MAIL = /^mailto:[A-Za-z0-9.!#$%&'*+/=^_`{|}~-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

/**
 * An owner-typed link, checked: one of `OWNER_ROUTES` by name, a `mailto:`
 * address with nothing after it, or an `https:` address with a host and
 * nothing that could hide where it goes (no spaces, no user or password).
 * Null for anything else.
 */
export function targetOf(typed: string | null | undefined): Target | null {
  const raw = (typed ?? "").trim();
  if (raw === "") return null;
  if ((OWNER_ROUTES as readonly string[]).includes(raw)) return raw as FixedRoute;
  if (/^mailto:/i.test(raw)) return MAIL.test(`mailto:${raw.slice(7)}`) && raw.length <= 300 ? (`mailto:${raw.slice(7)}` as Target) : null;
  if (!/^https:\/\/[^\s]+$/i.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.hostname === "" || url.username !== "" || url.password !== "") return null;
    return url.href as Target;
  } catch {
    return null;
  }
}

/** One of the owner's pages' route id. */
export const pageRoute = (address: string): RouteId => `page:${address}`;

/** A category's route id: the catalogue, standing on it. */
export const categoryRoute = (slug: string): RouteId => `category:${slug}`;

/** A piece's route id. */
export const productRoute = (code: string): RouteId => `product:${code}`;
