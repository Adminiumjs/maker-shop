/**
 * WORKSHOP: THE SHOP'S BUILT-IN DRAWING OF EACH SLOT.
 *
 * Each drawing is given the slot's props (`props.ts`) and draws exactly what
 * the shop drew before the slots were cut: the same elements, classes and
 * words, so the visual run sees no change. A skin package draws the same
 * slots from the same props; where the kit refuses one, Workshop's is drawn.
 *
 * Workshop is the app's own code, so beyond its props it may read the store
 * for what only it draws: which page is current (a link's `aria-current`),
 * and a piece's material colour and icon for its painted stand-in.
 */
import { TreePine } from "lucide-react";
import type { ComponentType } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { Mono, PieceIcon, Tile } from "../parts.tsx";
import { goView, openProduct, useShop } from "../store.ts";
import { rich } from "../words.tsx";
import { Host } from "./hosts.tsx";
import type { SlotId, SlotProps } from "./props.ts";
import { placeOfRoute } from "./routes.ts";

/** Follow a route id with the shop's own router. */
export function follow(to: string): void {
  const place = placeOfRoute(to);
  if (place === null) return;
  if (place.view === "product") openProduct(place.code);
  else goView(place.view);
}

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="sh-header">
      <div className="sh-header-row">
        <button type="button" className="sh-brand" onClick={() => goView("shop")}>
          {brand.logo !== null ? (
            // The name beside it says who it is, so the picture is not read out twice.
            <img className="sh-brand-logo" src={brand.logo.url} alt="" />
          ) : (
            <span className="sh-brand-mark">
              <TreePine size={18} aria-hidden="true" />
            </span>
          )}
          <span className="sh-brand-text">
            <span className="sh-brand-name">{brand.name}</span>
            {brand.tagline !== null && <span className="sh-brand-tag">{brand.tagline}</span>}
          </span>
        </button>
        <Host id="search" />
        <div className="sh-header-tools">
          <Host id="basket" />
          <Host id="theme" />
        </div>
        <Host id="nav" />
      </div>
    </header>
  );
}

function Footer({ line, help, t }: SlotProps["footer"]) {
  const view = useShop((s) => s.view);
  return (
    <footer className="sh-footer">
      <nav className="sh-footer-links" aria-label={t.help}>
        {help.map((link) => {
          const place = placeOfRoute(link.to);
          return (
            <button key={link.to} type="button" className="sh-footer-link" aria-current={place !== null && view === place.view ? "page" : undefined} onClick={() => follow(link.to)}>
              {link.label}
            </button>
          );
        })}
      </nav>
      {line !== null && <span className="sh-footer-line">{line}</span>}
    </footer>
  );
}

function Card({ item, t: words }: SlotProps["product.card"]) {
  const { t } = useI18n();
  const code = placeOfRoute(item.to)?.code ?? null;
  const product = useShop((s) => s.catalogue?.products.find((p) => p.code === code) ?? null);
  const tint = useShop((s) => (product === null ? null : (s.catalogue?.materials.find((m) => String(m.id) === String(product.materialId))?.tint ?? null)));
  return (
    <button type="button" className="sh-piece" onClick={() => follow(item.to)}>
      <Tile tint={tint} photo={item.picture?.url ?? null} className="sh-piece-tile">
        {item.picture === null && (
          <span className="sh-tile-icon">
            <PieceIcon name={item.icon} size={52} />
          </span>
        )}
        {item.size !== null && <Mono className="sh-tile-chip sh-tile-chip--start">{item.size}</Mono>}
        {item.yours && <span className="sh-tile-chip sh-tile-chip--end">{words.yours}</span>}
      </Tile>
      <span className="sh-piece-body">
        <span className="sh-piece-head">
          <span className="sh-piece-name">{item.name}</span>
          <Mono className="sh-piece-price">{item.price}</Mono>
        </span>
        <span className="sh-piece-material">{item.made}</span>
        <span className="sh-piece-chips">
          <span className="sh-pill sh-pill--accent">{words.madeToOrder}</span>
          <span className="sh-pill">{rich(t, "shop.home.tile.lead", { days: <Mono>{item.leadDays}</Mono> })}</span>
        </span>
      </span>
    </button>
  );
}

export const WORKSHOP: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  header: Header,
  footer: Footer,
  "product.card": Card,
};
