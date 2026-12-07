/**
 * A SLOT POINT: where the shop hands a part of its chrome to its look.
 *
 * The shop gives a slot its props (`props.ts`) and the slot's own words in
 * the shopper's language (`t`, filled here from the shop's messages), and the
 * look draws it: the shop's own skin package when it wears one (`kit.tsx`),
 * with the chosen built-in look as the fallback (`looks/`), and that look
 * otherwise; a slot the look does not draw is Workshop's.
 *
 * The wrapper is `display: contents` (`.sh-slot`), so it draws no box and the
 * page lays out as it always did; it marks where a slot's DOM begins and ends
 * (`data-slot`).
 */
import { makeSlot } from "@adminiumjs/skin-kit/react";
import type { ComponentType, ReactNode } from "react";

import { useI18n, type TFunction } from "../../i18n/index.tsx";
import { lookFor, lookOf } from "../looks/index.ts";
import { servedLookWorn, useShop } from "../store.ts";
import type { SlotId, SlotProps } from "./props.ts";
import { WORKSHOP } from "./workshop.tsx";

/** Each slot's own words, from the shop's messages. */
export const WORDS: { [K in SlotId]: (t: TFunction) => SlotProps[K]["t"] } = {
  header: (t) => ({ home: t("shop.nav.shop") }),
  footer: (t) => ({ help: t("shop.footer.label") }),
  "product.card": (t) => ({ madeToOrder: t("shop.home.tile.madeToOrder"), yours: t("shop.home.tile.yours") }),
  announcement: (t) => ({ label: t("shop.announce.label") }),
  "home.hero": (t) => ({ cta: t("shop.hero.cta") }),
  "home.featured": (t) => ({ title: t("shop.featured.title"), seeAll: t("shop.featured.seeAll") }),
  "home.benefits": (t) => ({ title: t("shop.benefits.title") }),
  "home.story": (t) => ({ title: t("shop.story.title"), readMore: t("shop.story.more") }),
  "home.categories": (t) => ({ title: t("shop.categories.title") }),
  // "Last changed", the words before the date in every language the shop speaks.
  "page.text": (t) => ({ toc: t("legal.toc"), changed: t("legal.changed", { date: "" }).trim(), notWritten: t("legal.notWritten") }),
};

export type SlotInput<K extends SlotId> = Omit<SlotProps[K], "t">;

/** The worn built-in look's drawing of a slot where it has one; Workshop's otherwise. */
function useDrawing<K extends SlotId>(id: K): ComponentType<SlotProps[K]> {
  const look = useShop((s) => lookOf(s.catalogue?.studio.look, servedLookWorn(s)));
  return (lookFor(look).drawings[id] ?? WORKSHOP[id]) as ComponentType<SlotProps[K]>;
}

/**
 * A slot point (the kit's `makeSlot`): a skin package's drawing of the slot when the shop wears one; the look's own
 * otherwise, and wherever the kit refuses.
 */
export const Slot: <K extends SlotId>(input: { id: K; props: SlotInput<K> }) => ReactNode = makeSlot<SlotProps, TFunction>({
  className: "sh-slot",
  words: WORDS,
  useT: () => useI18n().t,
  useDrawing,
});
