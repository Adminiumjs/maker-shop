/**
 * What the shop says of VAT and postage beside a price and under a total.
 *
 * A piece's page says that postage comes on top, with the way to what it
 * costs, and that the price includes VAT where the studio's settings name a
 * rate (§ 6 PAngV asks both of a shop that sells online to consumers). Under a
 * total the VAT in it, as Adminium worked it out. A studio with no rate says
 * nothing of VAT anywhere. Product research, not legal advice.
 */
import "./legal.css";

import { useI18n } from "../i18n/index.tsx";
import { money, percent } from "./format.ts";
import { Mono } from "./parts.tsx";
import type { Row } from "./port.ts";
import { hrefOf } from "./route.ts";
import { goView, useShop } from "./store.ts";
import { rich } from "./words.tsx";

/** A rate above nothing, or null. */
const rateOf = (value: unknown): string | null => (Number(value ?? 0) > 0 ? String(value) : null);

export function PriceNote() {
  const { t, locale } = useI18n();
  const rate = rateOf(useShop((s) => s.catalogue?.studio.vatRate));
  const postage = (
    <a
      href={hrefOf({ view: "postage", code: null })}
      onClick={(e) => {
        e.preventDefault();
        goView("postage");
      }}
    >
      {t("shop.price.postage")}
    </a>
  );
  return (
    <p className="lg-price-note" data-legal="price-note">
      {rate === null ? rich(t, "shop.price.plus", { postage }) : rich(t, "shop.price.vat", { rate: percent(rate, locale), postage })}
    </p>
  );
}

/** The VAT in an order's total, at the rate it was placed with; nothing where there is none. */
export function VatInTotal({ order, currency }: { order: Row | null; currency: string | null }) {
  const { t, locale } = useI18n();
  const rate = rateOf(order?.["vat_rate"]);
  if (order === null || rate === null || order["tax"] === undefined || order["tax"] === null) return null;
  return (
    <p className="lg-vat" data-legal="vat">
      {rich(t, "shop.sum.vat", { amount: <Mono>{money(order["tax"], currency, locale)}</Mono>, rate: percent(rate, locale) })}
    </p>
  );
}

/** What an order's amounts are in: its own currency once that is settled, else the studio's. */
export const currencyOf = (order: Row | null, studio: string | null): string | null => (typeof order?.["currency"] === "string" && order["currency"] !== "" ? order["currency"] : studio);
