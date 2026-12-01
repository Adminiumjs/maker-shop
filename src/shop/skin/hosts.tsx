/**
 * THE SHOP'S OWN CONTROLS A SLOT MAY PLACE, IN ONE PLACE.
 *
 * A skin draws its header from data, but it never draws the search, the
 * basket, the nav, the theme switch or a text page's Print button: those are the shop's, with their
 * behaviour, their words and their accessibility, and a slot only says where
 * each one goes (`<Host id="basket" />`). Workshop places them where they
 * always were.
 *
 * The theme is held by the app (`ShopApp`, which the demo card can drive), so
 * the theme host reads and sets it through `LookContext`.
 *
 * While the customer surface keeps the shop from the visitor (closed, sign
 * in, not invited) the search, the basket and the nav draw nothing: there is
 * nothing behind them to open. The theme switch and Print stay.
 */
import { FolderHeart, Moon, Search, ShoppingBag, Sun } from "lucide-react";
import { createContext, useContext, useState } from "react";

import { hasSavedDesigns } from "../../../vendor/customiser/index.js";
import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import { searchFor } from "../after.ts";
import { PrintButton } from "../print.tsx";
import { count } from "../format.ts";
import { useCatalogueView } from "../home.ts";
import { goView, useShop, type ShopView } from "../store.ts";
import type { HostId, Link } from "./props.ts";
import { placeOfRoute } from "./routes.ts";
import { follow } from "./workshop.tsx";

/** The look the page is drawn in, and how to change it. */
export const LookContext = createContext<{ theme: "light" | "dark"; setTheme: (next: "light" | "dark") => void; ownTab?: boolean }>({ theme: "light", setTheme: () => {}, ownTab: true });

export const NAV: [ShopView, MessageKey][] = [
  ["shop", "shop.nav.shop"],
  ["order", "shop.nav.order"],
  ["about", "shop.nav.about"],
];

/** Whether the surface's gate is up: the shop's own places are not the visitor's to open. */
const useGated = () => useShop((s) => s.gate !== null);

function SearchHost() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  if (useGated()) return null;
  return (
    <form
      className="sh-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (query.trim() !== "") searchFor(query);
      }}
    >
      <Search size={15} aria-hidden="true" className="sh-search-icon" />
      <input className="sh-search-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("shop.search")} aria-label={t("shop.search")} />
    </form>
  );
}

function BasketHost() {
  const { t, locale } = useI18n();
  const pieces = useShop((s) => s.basket.length);
  if (useGated()) return null;
  return (
    <button type="button" className="sh-basket-button" onClick={() => goView("basket")}>
      <ShoppingBag size={16} aria-hidden="true" />
      {t("shop.nav.basket")}
      <span className={pieces > 0 ? "sh-count sh-count--full" : "sh-count"}>
        <span className="sh-sr">{t("shop.nav.basketCount")} </span>
        {count(pieces, locale)}
      </span>
    </button>
  );
}

function ThemeHost() {
  const { t } = useI18n();
  const { theme, setTheme } = useContext(LookContext);
  return (
    <button type="button" className="sh-icon-button" aria-label={t("shop.theme")} title={theme === "dark" ? t("shop.theme.toLight") : t("shop.theme.toDark")} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  );
}

/** The shop's nav: its own places, then the owner's pages where the shop's own look draws them (`pages`). */
export function NavHost({ pages = [] }: { pages?: readonly Link[] }) {
  const { t } = useI18n();
  const view = useShop((s) => s.view);
  const code = useShop((s) => s.productCode);
  // "Shop" is the catalogue: the home page while it is only that, `/pieces` while its sections are on.
  const catalogue = useCatalogueView();
  // "Your designs" shows only when this device holds a design's link.
  const designs = useShop((s) => hasSavedDesigns(s.held));
  if (useGated()) return null;
  return (
    <nav className="sh-nav" aria-label={t("shop.nav.label")}>
      {NAV.map(([item, key]) => {
        const target = item === "shop" ? catalogue : item;
        return (
          <button key={item} type="button" className="sh-nav-item" aria-current={view === target ? "page" : undefined} onClick={() => goView(target)}>
            {t(key)}
          </button>
        );
      })}
      {pages.map((page) => {
        const place = placeOfRoute(page.to);
        return (
          <button key={page.to} type="button" className="sh-nav-item" aria-current={place !== null && view === place.view && code === place.code ? "page" : undefined} onClick={() => follow(page.to)}>
            {page.label}
          </button>
        );
      })}
      {designs && (
        <button type="button" className="sh-nav-item" aria-current={view === "design" ? "page" : undefined} onClick={() => goView("design")}>
          <FolderHeart size={15} aria-hidden="true" />
          {t("after.designs.label")}
        </button>
      )}
    </nav>
  );
}

/** A text page's Print button: the page as it is, the rest of the shop kept off the paper. */
function PrintHost() {
  const { t } = useI18n();
  return <PrintButton label={t("legal.print")} />;
}

const HOSTS: Record<HostId, () => React.ReactNode> = {
  print: () => <PrintHost />,
  search: () => <SearchHost />,
  basket: () => <BasketHost />,
  theme: () => <ThemeHost />,
  nav: () => <NavHost />,
};

/** One of the shop's own controls, where a slot places it. */
export function Host({ id }: { id: HostId }) {
  return <>{HOSTS[id]()}</>;
}
