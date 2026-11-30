/**
 * A slot's links, both ways: the shop's places as the route ids a slot is
 * given, and a route id back to where it goes.
 *
 * A slot never builds an address: it names a route (`shop`, `product:<code>`)
 * and the shop's own router resolves it, so a skin's links follow the shop
 * wherever it is mounted.
 */
import type { Place } from "../route.ts";
import { FIXED_ROUTES, type FixedRoute, type RouteId } from "./props.ts";

const FIXED: Record<FixedRoute, Place> = {
  shop: { view: "shop", code: null },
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

/** The place a route id names, or null when it names nothing the shop has. */
export function placeOfRoute(id: string): Place | null {
  if (isFixed(id)) return FIXED[id];
  const m = /^product:(.+)$/.exec(id);
  if (m === null || !CODE.test(m[1]!)) return null;
  return { view: "product", code: m[1]! };
}

/** The route id of a fixed place, or null for one a slot cannot name. */
export function routeOfView(view: Place["view"]): FixedRoute | null {
  return (Object.entries(FIXED) as [FixedRoute, Place][]).find(([, place]) => place.view === view)?.[0] ?? null;
}

/** A piece's route id. */
export const productRoute = (code: string): RouteId => `product:${code}`;
