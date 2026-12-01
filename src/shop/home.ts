/**
 * The shop's home page, switched on or off by its owner.
 *
 * With the home page's sections off (as every install updated from an older
 * Maker Shop has them) the shop's address opens on the catalogue, as it always
 * did. With them on it opens on the home page, and the catalogue is at
 * `/pieces`, where the nav's "Shop" and a piece's "All pieces" go. `/pieces`
 * answers either way: one address for the catalogue.
 */
import type { Studio } from "./port.ts";
import { useShop, type ShopView } from "./store.ts";

/** Whether the studio's home page draws its sections. */
export function sectionsOn(studio: Studio | null | undefined): boolean {
  return studio?.home?.sections === true;
}

/** The view the catalogue is at: the shop's own address while the home page is only the catalogue. */
export function catalogueOf(studio: Studio | null | undefined): ShopView {
  return sectionsOn(studio) ? "pieces" : "shop";
}

export function useCatalogueView(): ShopView {
  return useShop((s) => catalogueOf(s.catalogue?.studio));
}
