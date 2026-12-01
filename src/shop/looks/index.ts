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
 * kit), then the chosen built-in look's, then Workshop's.
 */
import type { ComponentType } from "react";

import { DEMO } from "../../surface.ts";
import type { SlotId, SlotProps } from "../skin/props.ts";
import { SOFT } from "./soft/index.tsx";
import { EDITORIAL } from "./editorial/index.tsx";
import { POSTER } from "./poster/index.tsx";

export const LOOK_IDS = ["workshop", "soft", "editorial", "poster"] as const;
export type LookId = (typeof LOOK_IDS)[number];

export interface Look {
  /** Its own drawing of a slot, where its layout is not Workshop's. */
  drawings: { [K in SlotId]?: ComponentType<SlotProps[K]> };
  /** Its stylesheet (tokens, faces, screen rules), loaded while it is worn. Workshop's is the shop's own sheets. */
  sheet?: () => Promise<unknown>;
}

const LOOKS: Record<LookId, Look> = {
  workshop: { drawings: {} },
  soft: { drawings: SOFT, sheet: () => import("./soft/soft.css") },
  editorial: { drawings: EDITORIAL, sheet: () => import("./editorial/editorial.css") },
  poster: { drawings: POSTER, sheet: () => import("./poster/poster.css") },
};

const isLook = (value: unknown): value is LookId => typeof value === "string" && (LOOK_IDS as readonly string[]).includes(value);

/** The address as the page opened: the shop's own moves rewrite it, and the demo's `?look=` must outlive them (as `?home=` does). */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/**
 * The look the shop wears: the studio's choice, or Workshop. The demo also
 * takes `?look=<id>`, read as the page opens, so the website's card and the
 * visual run can show each.
 */
export function lookOf(chosen: string | null | undefined, search: string = OPENED_WITH): LookId {
  if (DEMO) {
    const asked = new URLSearchParams(search).get("look");
    if (isLook(asked)) return asked;
  }
  return isLook(chosen) ? chosen : "workshop";
}

export function lookFor(id: LookId): Look {
  return LOOKS[id];
}
