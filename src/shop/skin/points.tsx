/**
 * THE SLOT POINTS: the shop's state, turned into each slot's props.
 *
 * This is the one place that reads the store for a slot. A slot is given
 * plain values (words, figures already formatted, route ids, pictures as
 * `{ url, alt }`) and never a product row, a settings row or the store, so
 * what a skin can show is exactly what is built here.
 */
import { useContext } from "react";

import { useI18n, type TFunction } from "../../i18n/index.tsx";
import { count, money } from "../format.ts";
import type { Material, Product, Studio } from "../port.ts";
import { useShop } from "../store.ts";
import { LookContext } from "./hosts.tsx";
import type { CardItem, Image, Link } from "./props.ts";
import { productRoute } from "./routes.ts";
import { Slot } from "./slot.tsx";

/** The studio's logo as a picture, named by the studio. */
function logoOf(studio: Studio | null, name: string): Image {
  return studio?.logo != null && studio.logo !== "" ? { url: studio.logo, alt: name } : null;
}

/** The studio's name as the shop shows it: its own, or the shop's while it has none. */
function nameOf(studio: Studio | null, t: TFunction): string {
  return studio !== null && studio.name.trim() !== "" ? studio.name : t("shop.brand");
}

/** One piece as a card shows it. */
export function cardItem(product: Product, materials: readonly Material[], from: { currency: string | null; locale: string; t: TFunction }): CardItem {
  const material = materials.find((m) => String(m.id) === String(product.materialId));
  const days = count(product.leadDays, from.locale);
  return {
    name: product.name,
    to: productRoute(product.code),
    made: from.t("shop.home.tile.made", { material: material?.family ?? "", unit: product.unit }),
    price: money(product.price, from.currency, from.locale),
    size: product.sizeText,
    leadDays: days,
    lead: from.t("shop.home.tile.lead", { days }),
    yours: product.takesLettering || product.baseId !== null,
    picture: product.photo === null ? null : { url: product.photo, alt: product.name },
    icon: product.icon ?? "package",
  };
}

export function HeaderPoint() {
  const { t } = useI18n();
  const studio = useShop((s) => s.catalogue?.studio ?? null);
  const { theme } = useContext(LookContext);
  const name = nameOf(studio, t);
  return <Slot id="header" props={{ brand: { name, logo: logoOf(studio, name), tagline: studio?.tagline ?? t("shop.brand.tag") }, theme }} />;
}

/** The footer's five help pages, in the order they always had. */
const HELP: [Link["to"], Parameters<TFunction>[0]][] = [
  ["postage", "shop.footer.postage"],
  ["care", "shop.footer.care"],
  ["again", "shop.footer.again"],
  ["ask", "shop.footer.ask"],
  ["wrong", "shop.footer.wrong"],
];

export function FooterPoint() {
  const { t } = useI18n();
  const studio = useShop((s) => s.catalogue?.studio ?? null);
  const euOn = studio?.euOn === true;
  const { theme } = useContext(LookContext);
  const name = nameOf(studio, t);
  const legal: Link[] = [
    { label: t("legal.band.legalNotice"), to: "legal-notice" },
    { label: t("legal.band.terms"), to: "terms" },
    { label: t("legal.band.privacy"), to: "privacy" },
    ...(euOn ? [{ label: t("legal.band.withdrawal"), to: "withdrawal" } as Link] : []),
    { label: t("legal.band.shipping"), to: "postage" },
    ...(euOn ? [{ label: t("legal.band.cancel"), to: "withdraw" } as Link] : []),
  ];
  return (
    <Slot
      id="footer"
      props={{
        brand: { name, logo: logoOf(studio, name) },
        line: studio === null ? null : t("shop.footer.line", { studio: studio.name, address: studio.address ?? "" }),
        help: HELP.map(([to, key]) => ({ label: t(key), to })),
        legal,
        theme,
      }}
    />
  );
}

export function CardPoint({ product }: { product: Product }) {
  const { t, locale } = useI18n();
  const materials = useShop((s) => s.catalogue?.materials ?? []);
  const currency = useShop((s) => s.config.currency);
  return <Slot id="product.card" props={{ item: cardItem(product, materials, { currency, locale, t }) }} />;
}
