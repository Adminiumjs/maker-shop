/**
 * THE LOOK'S PREVIEW, BETWEEN THE STUDIO AND A SHOP TAB IT OPENED.
 *
 * Preview on the studio's Look screen opens the shop in a new tab with the
 * owner's unsaved values, marked "Preview: not live". The handshake is the
 * skin kit's (`@adminiumjs/skin-kit/preview`): a one-time number in the
 * fragment (`#look-preview=<nonce>`), answered only by the studio page that
 * opened the tab, only at the shop's origin, only for a number it gave out;
 * the values live in that tab's memory only, and "Make it live" asks the
 * studio to save. What is Maker's is what a preview may carry: the settings
 * columns the Look screen edits and its three lists, each read again by the
 * shop exactly as a saved row is (`shop/previewed.ts`).
 */
import type { PreviewRow, PreviewShape, PreviewValues } from "@adminiumjs/skin-kit/preview";

export type { PreviewRow, PreviewValues };

/** The settings columns the Look screen edits, and so the ones a preview carries. Pictures stay as saved. */
export const LOOK_COLUMNS = [
  "look",
  "accent",
  "accent_dark",
  "accent_2",
  "accent_2_dark",
  "page_bg",
  "page_bg_dark",
  "surface_bg",
  "surface_bg_dark",
  "heading_face",
  "text_face",
  "shape",
  "home_sections",
  "hero_heading",
  "hero_line",
  "story_title",
  "story_text",
  "announcement_text",
  "announcement_link",
  "announcement_link_label",
  "announcement_shown",
  "footer_contact",
] as const;
export type LookColumn = (typeof LOOK_COLUMNS)[number];

/** The Look screen's lists, as a preview carries them. */
export const LOOK_LISTS = ["lookSections", "footerLinks", "navPages"] as const;
export type PreviewList = (typeof LOOK_LISTS)[number];

/**
 * What a preview may carry. Each column is a plain value (the kit refuses
 * anything else, and any text past 2,000 characters); the shop then reads it
 * as it reads the saved row, so a preview draws nothing a saved look could not.
 */
export const LOOK_PREVIEW: PreviewShape = {
  prefix: "maker-look-preview",
  columns: Object.fromEntries(LOOK_COLUMNS.map((column) => [column, () => true])),
  lists: Object.fromEntries(LOOK_LISTS.map((list) => [list, { max: 50 }])),
};

/** A list of a preview's values, empty where it carried none. */
export const listOf = (values: PreviewValues, list: PreviewList): PreviewRow[] => values.lists[list] ?? [];
