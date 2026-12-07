/**
 * THE BUILT-IN LOOKS: Workshop, and the looks a studio may choose instead
 * (Settings › Shop's look › Look).
 *
 * A built-in look is ours, compiled into the shop: its tokens and fonts in a
 * stylesheet of its own, scoped to `:root[data-look="<id>"]` and loaded only
 * while it is worn, and, where its layout differs from Workshop's, its own
 * drawing of a slot. Every look draws the same screens with the same
 * behaviour; a slot a look does not draw is Workshop's.
 *
 * Which drawing a slot gets, in order: an install's own skin package (the
 * kit), then the worn built-in look's, then Workshop's. The worn look is the
 * studio's choice, unless the served config names one for this page load (a
 * preview server's `look`).
 */
import type { ComponentType } from "react";

import { DEMO } from "../../surface.ts";
import type { Grounds } from "../brand.ts";
import { LOOK_IDS, LOOK_THEMES, type FaceId, type LookId } from "../../theme/looks.ts";
import type { SlotId, SlotProps } from "../skin/props.ts";
import { SOFT } from "./soft/index.tsx";
import { EDITORIAL } from "./editorial/index.tsx";
import { POSTER } from "./poster/index.tsx";

export { LOOK_IDS, type LookId };

export interface Look {
  /** Its own drawing of a slot, where its layout is not Workshop's. */
  drawings: { [K in SlotId]?: ComponentType<SlotProps[K]> };
  /** Its stylesheet (tokens, faces, screen rules), loaded while it is worn. Workshop's is the shop's own sheets. */
  sheet?: () => Promise<unknown>;
  /**
   * The grounds the owner's accent is held to while it is worn (`brand.ts`): its accent's text colour and its four
   * surfaces, per theme, as its `tokens.css` sets them (`looks.test.ts` holds the two equal). Workshop's are
   * `brand.ts`'s own.
   */
  grounds?: { light: Grounds; dark: Grounds };
  /**
   * The faces the owner may choose for its headings and its text (the theme layer's list, `theme/looks.ts`): its
   * own first, then Manrope and the device's three. A script face is never offered for text.
   */
  faces: { heading: readonly FaceId[]; text: readonly FaceId[] };
}

/** A look's grounds as its tokens set them: its accent's text colour and its four surfaces, per theme. */
function groundsOf(id: LookId): { light: Grounds; dark: Grounds } {
  const pick = (t: (typeof LOOK_THEMES)[LookId]["tokens"]["light"]): Grounds => ({ "--accent-fg": t["--accent-fg"], "--bg": t["--bg"], "--surface": t["--surface"], "--surface-2": t["--surface-2"], "--surface-3": t["--surface-3"] });
  return { light: pick(LOOK_THEMES[id].tokens.light), dark: pick(LOOK_THEMES[id].tokens.dark) };
}

const LOOKS: Record<LookId, Look> = {
  workshop: { drawings: {}, faces: LOOK_THEMES.workshop.faces },
  soft: { drawings: SOFT, sheet: () => import("./soft/soft.css"), grounds: groundsOf("soft"), faces: LOOK_THEMES.soft.faces },
  editorial: { drawings: EDITORIAL, sheet: () => import("./editorial/editorial.css"), grounds: groundsOf("editorial"), faces: LOOK_THEMES.editorial.faces },
  poster: { drawings: POSTER, sheet: () => import("./poster/poster.css"), grounds: groundsOf("poster"), faces: LOOK_THEMES.poster.faces },
};

const isLook = (value: unknown): value is LookId => typeof value === "string" && (LOOK_IDS as readonly string[]).includes(value);

/** The address as the page opened: the shop's own moves rewrite it, and the demo's `?look=` must outlive them (as `?home=` does). */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/**
 * The look the shop wears: the one the served config names for this page
 * load (a preview server's `look`), else the studio's choice, else Workshop;
 * an id the shop has no look for is passed over. The demo also takes
 * `?look=<id>`, read as the page opens, so the website's card and the visual
 * run can show each.
 */
export function lookOf(chosen: string | null | undefined, served: string | null = null, search: string = OPENED_WITH): LookId {
  if (DEMO) {
    const asked = new URLSearchParams(search).get("look");
    if (isLook(asked)) return asked;
  }
  if (isLook(served)) return served;
  return isLook(chosen) ? chosen : "workshop";
}

export function lookFor(id: LookId): Look {
  return LOOKS[id];
}
