/**
 * A SHOP'S OWN SKIN PACKAGE, DRAWN.
 *
 * Adminium hands this install's skin in `surface-config.json` (`skin`): one
 * shop's own look, as data. `bootSkin` loads it with the skin kit within 2.5
 * seconds of the config (checked against this build's contract, the CSS
 * filtered by the browser's own parser) or not at all; `?skin=off` and the
 * demo never load one. `ShopSkin` gives every slot point the loaded skin, so
 * each slot draws the skin's tree and falls back to Workshop on anything the
 * kit refuses. With no skin the slots draw Workshop.
 *
 * The shop's own controls (`hosts.tsx`), its routes (`routes.ts`) and its
 * icons are the kit's hosts, links and icons: a skin places them, never
 * changes them. The start-up itself is the kit's (`createSkinBoot`), the same
 * in every app; what is Maker's is said here.
 */
import type { SkinContract } from "@adminiumjs/skin-kit";
import { createSkinBoot } from "@adminiumjs/skin-kit/boot";
import { skinOff as kitSkinOff } from "@adminiumjs/skin-kit/loader";
import { useCallback, type ReactNode } from "react";

import CONTRACT_JSON from "../../../public/skin-contract.json";
import { useI18n } from "../../i18n/index.tsx";
import { hrefOf } from "../route.ts";
import { PieceIcon } from "../parts.tsx";
import type { DrawnView } from "../store.ts";
import { Host } from "./hosts.tsx";
import { HOST_IDS } from "./props.ts";
import { placeOfRoute } from "./routes.ts";
import { WORDS } from "./slot.tsx";
import { follow } from "./workshop.tsx";

/** The contract this build speaks: the same file is served beside `index.html`, where Adminium reads it. */
export const CONTRACT = CONTRACT_JSON as unknown as SkinContract;

/**
 * The screens a skin may dress: the catalogue, a piece, the owner's pages, the studio's own pages and the 404. Every
 * other screen the contract doesn't list is a rules screen (the kit fails closed), so a screen added later keeps the
 * shop's faces until it is named here.
 */
export const FREE_SCREENS = ["shop", "pieces", "page", "product", "search", "postage", "care", "about", "design", "missing"] as const;

export function renderIcon(name: string, className: string | undefined): ReactNode {
  return (
    <span className={className}>
      <PieceIcon name={name} size={20} />
    </span>
  );
}

/** The shop's skin start-up, the kit's: its hosts, its icons, its router and the screens a skin may dress. */
export const SKIN = createSkinBoot(CONTRACT, {
  hosts: Object.fromEntries(HOST_IDS.map((id) => [id, () => <Host id={id} />])),
  icon: renderIcon,
  free: FREE_SCREENS,
  href: (route) => {
    const place = placeOfRoute(route);
    return place === null ? null : hrefOf(place);
  },
  follow,
});

/** Whether the address asks for the shop's own look (`?skin=off`), for an owner who needs to see past a skin. */
export function skinOff(search: string = typeof window === "undefined" ? "" : window.location.search): boolean {
  return kitSkinOff(search);
}

/** Load and apply the config's skin. Never throws: any failure is the shop's own look. */
export const bootSkin = (entry: unknown, reread?: () => Promise<unknown>): Promise<void> => SKIN.boot(entry, reread);

/** Take the skin off the page: the shop's own look at once. */
export const dropSkin = (): void => SKIN.drop();

/** The loaded skin, or null for the shop's own look. */
export const useLoadedSkin = SKIN.useSkin;

/**
 * A skin's link: an anchor to the shop's own address for a route id, followed by the shop's router; an address the
 * shop checked (an owner's `https:` link) or a part of the page (`#sk-…`) as it is.
 */
export const renderLink = SKIN.renderLink;

/** Whether this screen's main content keeps the shop's own text faces (a rules or bare screen, or one not listed free). */
export const isRulesScreen = (view: DrawnView): boolean => SKIN.isRulesScreen(view);

/** The worn skin's own pages, by address with each one's title: none with no skin, or a skin with none. */
export const useSkinPages = SKIN.usePages;

/** Give every slot below the loaded skin, for this screen. */
export function ShopSkin({ view, children }: { view: DrawnView; children: ReactNode }) {
  const { t, locale } = useI18n();
  const words = useCallback((slot: string) => (WORDS as Record<string, ((tt: typeof t) => Record<string, string>) | undefined>)[slot]?.(t) ?? {}, [t]);
  return (
    <SKIN.Provider view={view} language={locale} words={words}>
      {children}
    </SKIN.Provider>
  );
}
