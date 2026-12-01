/**
 * THE LOOK'S PREVIEW, BETWEEN THE STUDIO AND A SHOP TAB IT OPENED.
 *
 * Preview on the studio's Look screen opens the shop in a new tab with the
 * owner's unsaved values, marked "Preview: not live". The values never leave
 * the owner's browser and never reach a shopper:
 *
 *   - The tab is opened at the shop's own address with a fragment naming a
 *     one-time number (`#look-preview=<nonce>`): a fragment is never sent to
 *     a server, and it carries no value.
 *   - The shop tab, opened by the studio's own page, asks its opener for the
 *     values (`ready`, with the number). The studio answers only that tab
 *     (the window it opened), only at the shop's origin, with the number it
 *     made; the shop takes them only from its opener, only from an origin it
 *     trusts (its own, where Adminium serves the studio beside it), only with
 *     its number. Anything else is ignored.
 *   - The values live in that tab's memory only: nothing is stored, sent to
 *     Adminium or written to the address. Reloading asks the studio again;
 *     a shopper opening the same address has no opener and sees the live
 *     shop. Every value goes through the same checks as the saved row.
 *   - "Make it live" in the tab asks the studio to save (`live`); the studio
 *     saves as its own button does and says so (`saved`).
 */

export const PREVIEW_FRAGMENT = /^#look-preview=([A-Za-z0-9_-]{16,64})$/;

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

/** A row of one of the Look screen's lists, as the preview carries it: plain values only. */
export type PreviewRow = Record<string, string | number | boolean | null>;

/** The unsaved look, as the studio hands it to its preview tab. */
export interface PreviewValues {
  settings: Partial<Record<LookColumn, string | boolean | null>>;
  lookSections: PreviewRow[];
  footerLinks: PreviewRow[];
  navPages: PreviewRow[];
}

export type PreviewMessage =
  | { kind: "maker-look-preview-ready"; nonce: string }
  | { kind: "maker-look-preview"; nonce: string; values: PreviewValues }
  | { kind: "maker-look-preview-live"; nonce: string }
  | { kind: "maker-look-preview-saved"; nonce: string; ok: boolean };

/** A one-time number for one preview tab. */
export function previewNonce(random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  return [...random(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const plain = (v: unknown): v is string | number | boolean | null => v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean";

function rowsOf(value: unknown): PreviewRow[] | null {
  if (!Array.isArray(value) || value.length > 50) return null;
  const out: PreviewRow[] = [];
  for (const row of value) {
    if (row === null || typeof row !== "object" || Array.isArray(row)) return null;
    const entries = Object.entries(row as Record<string, unknown>);
    if (entries.length > 10 || !entries.every(([, v]) => plain(v))) return null;
    out.push(Object.fromEntries(entries) as PreviewRow);
  }
  return out;
}

/** A message of the preview's, read strictly: its kind, its number, and for the values only plain values in the known shape. */
export function readPreviewMessage(data: unknown): PreviewMessage | null {
  if (data === null || typeof data !== "object" || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;
  if (typeof d["nonce"] !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(d["nonce"])) return null;
  const nonce = d["nonce"];
  switch (d["kind"]) {
    case "maker-look-preview-ready":
    case "maker-look-preview-live":
      return { kind: d["kind"], nonce };
    case "maker-look-preview-saved":
      return { kind: d["kind"], nonce, ok: d["ok"] === true };
    case "maker-look-preview": {
      const v = d["values"];
      if (v === null || typeof v !== "object" || Array.isArray(v)) return null;
      const values = v as Record<string, unknown>;
      const raw = values["settings"];
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
      const settings: PreviewValues["settings"] = {};
      for (const column of LOOK_COLUMNS) {
        const value = (raw as Record<string, unknown>)[column];
        if (value === undefined) continue;
        if (value !== null && typeof value !== "string" && typeof value !== "boolean") return null;
        if (typeof value === "string" && value.length > 2000) return null;
        settings[column] = value;
      }
      const lookSections = rowsOf(values["lookSections"]);
      const footerLinks = rowsOf(values["footerLinks"]);
      const navPages = rowsOf(values["navPages"]);
      if (lookSections === null || footerLinks === null || navPages === null) return null;
      return { kind: "maker-look-preview", nonce, values: { settings, lookSections, footerLinks, navPages } };
    }
    default:
      return null;
  }
}
