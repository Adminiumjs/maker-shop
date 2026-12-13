/**
 * What the shop tells Adminium for the owner's Visitors tab (Adminium 0.3.98): the screen the shopper is shown, by
 * the name the manifest's customer `routes` give it, and a look at one piece, by reading its row.
 *
 * Once a change, never a render: each is an effect keyed on a plain value (the screen's name and which one, the
 * piece's id), never on a function. Nothing is sent before the shop is drawn, for the gate, or for an address that
 * names nothing. Adminium decides whether any of it is counted, and asks the shopper first where the owner said so;
 * the shop keeps no consent of its own.
 */
import { useEffect } from "react";

import { drawnView, useShop, type ShopState, type ShopView } from "./store.ts";

/** Each screen by its name in the manifest's customer `routes`; null: not counted (an address that names nothing). */
export const SCREENS: Readonly<Record<ShopView, string | null>> = {
  shop: "home",
  pieces: "pieces",
  product: "product",
  customise: "customise",
  basket: "basket",
  checkout: "checkout",
  confirm: "confirm",
  order: "order",
  link: "link",
  find: "find",
  ask: "ask",
  problem: "problem",
  postage: "postage",
  care: "care",
  about: "about",
  design: "customiserDesign",
  search: "search",
  page: "page",
  legalNotice: "legalNotice",
  terms: "terms",
  privacy: "privacy",
  withdrawalInfo: "withdrawal",
  withdraw: "withdraw",
  // Plan 91.
  reviews: "reviews",
  review: "review",
  missing: null,
};

type Shown = Pick<ShopState, "view" | "gate" | "catalogue" | "loading" | "productCode">;

/** Screens that are a new one for each piece or page they show. */
const BY_CODE: readonly ShopView[] = ["product", "customise", "page"];

/** The screen shown now and which one it is (`product\ncoast-wal`); null while the shop is not drawn, or shows the gate. */
export function shownScreen(s: Shown): string | null {
  if (s.loading !== "ok") return null;
  const view = drawnView(s);
  if (view === "gate") return null;
  const name = SCREENS[view];
  if (name === null) return null;
  return BY_CODE.includes(view) ? `${name}\n${s.productCode ?? ""}` : name;
}

/** The piece whose page is shown now, by its id; null on any other screen, or for a code no piece has. */
export function lookedPiece(s: Shown): string | null {
  if (s.loading !== "ok" || drawnView(s) !== "product") return null;
  const piece = s.catalogue?.products.find((p) => p.code === s.productCode);
  return piece === undefined ? null : String(piece.id);
}

/** Tell Adminium each screen the shopper is shown, and each piece they look at: once a change. */
export function useCountedVisits(): void {
  const port = useShop((s) => s.port);
  const shown = useShop(shownScreen);
  const piece = useShop(lookedPiece);
  useEffect(() => {
    if (shown !== null) port?.seen?.(shown.split("\n")[0]!);
  }, [port, shown]);
  useEffect(() => {
    if (piece !== null) port?.looked?.(piece);
  }, [port, piece]);
}
