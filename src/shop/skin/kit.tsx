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
 * changes them.
 */
import { applySkin, loadSkin, onVisibleAgain, skinChange, type LoadedSkin } from "@adminiumjs/skin-kit/loader";
import { screenKind, skinPages, SkinProvider, type SkinLinkProps, type SkinRuntime } from "@adminiumjs/skin-kit/react";
import type { SkinContract } from "@adminiumjs/skin-kit";
import { createContext, useEffect, useMemo, type ReactNode } from "react";
import { create } from "zustand";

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

/** The loaded skin, or null for the shop's own look; and whether a newer one waits for the next screen. */
export const useLoadedSkin = create<{ skin: LoadedSkin | null; newer: boolean }>(() => ({ skin: null, newer: false }));

let takeOff: (() => void) | null = null;

/** Whether the address asks for the shop's own look (`?skin=off`), for an owner who needs to see past a skin. */
export function skinOff(search: string = typeof window === "undefined" ? "" : window.location.search): boolean {
  return new URLSearchParams(search).get("skin") === "off";
}

/** Load and apply the config's skin. Never throws: any failure is the shop's own look. */
export async function bootSkin(entry: unknown, reread?: () => Promise<unknown>): Promise<void> {
  if (entry === undefined || entry === null || skinOff()) return;
  const outcome = await loadSkin(entry, CONTRACT);
  if (outcome.loaded === null) {
    // Said to whoever opens the console; a shopper sees the shop's own look.
    console.info(`[skin] the shop's own look: ${outcome.reason}`, outcome.problems ?? outcome.css ?? "");
    return;
  }
  if (outcome.loaded.report.css.length > 0) console.info("[skin] left out of the skin's CSS:", outcome.loaded.report.css);
  takeOff = applySkin(outcome.loaded, { themeAttribute: "data-theme", contract: CONTRACT });
  useLoadedSkin.setState({ skin: outcome.loaded, newer: false });
  // An open tab asks again when it is shown (at most every 5 minutes): a skin taken away drops at once, a new one waits for the next screen.
  if (reread !== undefined) {
    onVisibleAgain(() => {
      void reread().then((next) => {
        const change = skinChange(useLoadedSkin.getState().skin?.config ?? null, next);
        if (change === "removed") dropSkin();
        else if (change === "changed") useLoadedSkin.setState({ newer: true });
      });
    });
  }
}

/** Take the skin off the page: the shop's own look at once. */
export function dropSkin(): void {
  takeOff?.();
  takeOff = null;
  useLoadedSkin.setState({ skin: null, newer: false });
}

/** A view's name as the contract writes screens. */
const kebab = (view: string): string => view.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * A skin's link: an anchor to the shop's own address for a route id, followed by the shop's router; an address the
 * shop checked (an owner's `https:` link) or a part of the page (`#sk-…`) as it is.
 */
export function renderLink({ to, external, className, label, children }: SkinLinkProps): ReactNode {
  if (external || to.startsWith("#")) {
    return (
      <a href={to} className={className} aria-label={label} {...(external ? { rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  }
  const place = placeOfRoute(to);
  const href = place === null ? undefined : hrefOf(place);
  return (
    <a
      href={href}
      className={className}
      aria-label={label}
      onClick={(e) => {
        if (place === null || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        follow(to);
      }}
    >
      {children}
    </a>
  );
}

export function renderIcon(name: string, className: string | undefined): ReactNode {
  return (
    <span className={className}>
      <PieceIcon name={name} size={20} />
    </span>
  );
}

const HOST_DRAWERS: SkinRuntime["hosts"] = Object.fromEntries(HOST_IDS.map((id) => [id, () => <Host id={id} />]));

/** Whether this screen's main content keeps the shop's own text faces (a rules or bare screen). */
export function isRulesScreen(view: DrawnView): boolean {
  const kind = screenKind(CONTRACT, kebab(view));
  return kind === "rules" || kind === "bare";
}

/** The worn skin's own pages, by address with each one's title: none with no skin, or a skin with none. */
export const SkinPagesContext = createContext<readonly { address: string; title: string }[]>([]);

/** Give every slot below the loaded skin, for this screen. */
export function ShopSkin({ view, children }: { view: DrawnView; children: ReactNode }) {
  const { t, locale } = useI18n();
  const skin = useLoadedSkin((s) => s.skin);
  const newer = useLoadedSkin((s) => s.newer);
  // A newer skin is taken on the next screen, never in the middle of one.
  useEffect(() => {
    if (newer) window.location.reload();
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  const runtime = useMemo<SkinRuntime | null>(
    () =>
      skin === null
        ? null
        : {
            skin: skin.skin,
            contract: CONTRACT,
            base: skin.config.base,
            language: locale,
            screen: screenKind(CONTRACT, kebab(view)),
            words: (slot) => (WORDS as Record<string, ((tt: typeof t) => Record<string, string>) | undefined>)[slot]?.(t) ?? {},
            renderLink,
            renderIcon,
            hosts: HOST_DRAWERS,
          },
    [skin, view, t, locale],
  );
  const pages = useMemo(() => skinPages(runtime), [runtime]);
  return (
    <SkinProvider runtime={runtime} viewKey={view}>
      <SkinPagesContext.Provider value={pages}>{children}</SkinPagesContext.Provider>
    </SkinProvider>
  );
}
