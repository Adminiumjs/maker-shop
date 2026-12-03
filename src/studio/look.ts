/**
 * The Look screen's draft: the owner's look as the screen edits it, read from
 * the settings row and its three lists, and turned back into what "Make it
 * live" writes and what Preview hands the shop tab. Pure, so it is tested
 * without drawing.
 *
 * Nothing here decides how the shop draws: the shop reads what is saved
 * through the theme layer (`theme/hold.ts`), which holds every colour and
 * checks every face, link and page again. What the screen refuses to save is
 * what could not be shown at all: a colour that is no six-digit hex value, and
 * a link the shop would not draw.
 */
import { targetOf } from "../shop/skin/routes.ts";
import { COLOURS, type Colour, type OwnerTheme } from "../theme/hold.ts";
import { sectionList, type HomeSection } from "../theme/layout.ts";
import { allowedFace, isLookId, isShape, LOOK_THEMES, type LookId, type Theme } from "../theme/looks.ts";
import type { LookColumn, PreviewRow, PreviewValues } from "../theme/preview.ts";
import type { LookList } from "./door.ts";
import { text, type Id, type Row } from "./wire.ts";

/** Six hex digits with their `#`, as an owner must type one on the Look screen; anything else null. */
export function strictHex(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(raw) ? raw : null;
}

/** Each colour's two columns. */
export const COLOUR_COLUMNS: Record<Colour, Record<Theme, LookColumn>> = {
  accent: { light: "accent", dark: "accent_dark" },
  accent2: { light: "accent_2", dark: "accent_2_dark" },
  bg: { light: "page_bg", dark: "page_bg_dark" },
  surface: { light: "surface_bg", dark: "surface_bg_dark" },
};

/** The social networks a footer link may name, each an `https:` address (as the comp lists them). */
export const NETWORKS = ["Instagram", "Pinterest", "TikTok", "Facebook", "YouTube"] as const;

/** How many contact lines and links a footer carries at most. */
export const MAX_CONTACT = 6;
export const MAX_LINKS = 8;

export interface LookDraft {
  look: LookId;
  colours: Record<Colour, Record<Theme, string>>;
  /** A face's id, or "" for the look's own. */
  headingFace: string;
  textFace: string;
  /** A shape, or "" for the look's own corners. */
  shape: string;
  homeOn: boolean;
  sections: { section: HomeSection; shown: boolean }[];
  heroHeading: string;
  heroLine: string;
  storyTitle: string;
  storyText: string;
  annShown: boolean;
  annText: string;
  annLink: string;
  annLinkLabel: string;
  contact: string[];
  links: { id?: Id; label: string; url: string }[];
  /** The live Landing pages, in the owner's order, each in the nav and the footer or not. */
  pages: { id?: Id; address: string; title: string; nav: boolean; footer: boolean }[];
}

const words = (v: unknown) => text(v) ?? "";
const flag = (v: unknown, otherwise: boolean) => (v === null || v === undefined ? otherwise : v === true || v === 1 || v === "1" || v === "true");
const byPosition = (a: Row, b: Row) => Number(a["position"] ?? 0) - Number(b["position"] ?? 0) || Number(a.id) - Number(b.id);

/** The draft as saved: the settings row, its lists, and the live Landing pages the shop lists. */
export function draftOf(settings: Row, lists: { lookSections?: Row[]; footerLinks?: Row[]; navPages?: Row[] }, landing: readonly { address: string; title: string }[]): LookDraft {
  const look = isLookId(settings["look"]) ? settings["look"] : "workshop";
  const colours = Object.fromEntries(COLOURS.map((c) => [c, { light: words(settings[COLOUR_COLUMNS[c].light]), dark: words(settings[COLOUR_COLUMNS[c].dark]) }])) as LookDraft["colours"];
  const navRows = [...(lists.navPages ?? [])].sort(byPosition);
  const live = new Map(landing.map((p) => [p.address, p]));
  const named = navRows.flatMap((row) => {
    const page = live.get(words(row["page"]));
    return page === undefined ? [] : [{ id: row.id, address: page.address, title: page.title, nav: flag(row["in_nav"], true), footer: flag(row["in_footer"], true) }];
  });
  const others = landing.filter((p) => !named.some((n) => n.address === p.address)).map((p) => ({ address: p.address, title: p.title, nav: true, footer: true }));
  return {
    look,
    colours,
    headingFace: words(settings["heading_face"]),
    textFace: words(settings["text_face"]),
    shape: isShape(settings["shape"]) ? settings["shape"] : "",
    homeOn: flag(settings["home_sections"], false),
    sections: sectionList([...(lists.lookSections ?? [])].sort(byPosition).map((row) => ({ section: words(row["section"]), shown: flag(row["shown"], true) }))),
    heroHeading: words(settings["hero_heading"]),
    heroLine: words(settings["hero_line"]),
    storyTitle: words(settings["story_title"]),
    storyText: words(settings["story_text"]),
    annShown: flag(settings["announcement_shown"], true),
    annText: words(settings["announcement_text"]),
    annLink: words(settings["announcement_link"]),
    annLinkLabel: words(settings["announcement_link_label"]),
    contact: words(settings["footer_contact"]).split(/\r?\n/).filter((line) => line.trim() !== "").slice(0, MAX_CONTACT),
    links: [...(lists.footerLinks ?? [])].sort(byPosition).map((row) => ({ id: row.id, label: words(row["label"]), url: words(row["url"]) })),
    pages: [...named, ...others],
  };
}

/** The parts of the draft the bar counts as one change each. */
export const PARTS = ["look", "colours", "faces", "shape", "home", "texts", "announcement", "footer", "pages"] as const;
export type Part = (typeof PARTS)[number];

function partOf(d: LookDraft, part: Part): unknown {
  switch (part) {
    case "look":
      return d.look;
    case "colours":
      return d.colours;
    case "faces":
      return [d.headingFace, d.textFace];
    case "shape":
      return d.shape;
    case "home":
      return [d.homeOn, d.sections];
    case "texts":
      return [d.heroHeading, d.heroLine, d.storyTitle, d.storyText];
    case "announcement":
      return [d.annShown, d.annText, d.annLink, d.annLinkLabel];
    case "footer":
      return [d.contact, d.links.map((l) => [l.label, l.url])];
    case "pages":
      return d.pages.map((p) => [p.address, p.nav, p.footer]);
  }
}

/** The parts the owner changed since the draft was saved. */
export function changedParts(draft: LookDraft, saved: LookDraft): Part[] {
  return PARTS.filter((part) => JSON.stringify(partOf(draft, part)) !== JSON.stringify(partOf(saved, part)));
}

/** What cannot be saved as it stands. */
export interface Problems {
  /** Each colour field that is typed but no six-digit hex value. */
  colours: { colour: Colour; theme: Theme }[];
  /** The footer links (by place) whose address is no `https:` one. */
  links: number[];
  /** Whether the announcement's link is typed but would not be drawn. */
  annLink: boolean;
}

export function problemsOf(d: LookDraft): Problems {
  const colours = COLOURS.flatMap((colour) => (["light", "dark"] as const).filter((theme) => d.colours[colour][theme].trim() !== "" && strictHex(d.colours[colour][theme]) === null).map((theme) => ({ colour, theme })));
  const links = d.links.flatMap((link, i) => (link.url.trim() === "" || linkOk(link.url) ? [] : [i]));
  return { colours, links, annLink: d.annLink.trim() !== "" && targetOf(d.annLink) === null };
}

export const hasProblems = (p: Problems) => p.colours.length > 0 || p.links.length > 0 || p.annLink;

/** A footer link's address as the shop draws it: an `https:` one (a social page) or a `mailto:` one. */
export function linkOk(url: string): boolean {
  const to = targetOf(url);
  return to !== null && (to.startsWith("https:") || to.startsWith("mailto:"));
}

/** The owner's theme as the theme layer reads it, from the draft: what the thumbnails and "Shown as" are worked out from. */
export function ownerOf(d: LookDraft): OwnerTheme {
  const c = (colour: Colour, theme: Theme) => strictHex(d.colours[colour][theme]);
  return {
    accent: c("accent", "light"),
    accentDark: c("accent", "dark"),
    accent2: c("accent2", "light"),
    accent2Dark: c("accent2", "dark"),
    bg: c("bg", "light"),
    bgDark: c("bg", "dark"),
    surface: c("surface", "light"),
    surfaceDark: c("surface", "dark"),
    headingFace: allowedFace(d.look, "heading", d.headingFace),
    textFace: allowedFace(d.look, "text", d.textFace),
    shape: isShape(d.shape) ? d.shape : null,
  };
}

/** A draft moved to another look: a face that look does not offer goes back to the look's own. */
export function withLook(d: LookDraft, look: LookId): LookDraft {
  return { ...d, look, headingFace: allowedFace(look, "heading", d.headingFace) ?? "", textFace: allowedFace(look, "text", d.textFace) ?? "" };
}

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

/** The settings columns the draft writes, every one of the Look screen's. */
export function columnsOf(d: LookDraft): Record<LookColumn, string | boolean | null> {
  const out = {} as Record<LookColumn, string | boolean | null>;
  out.look = d.look;
  for (const colour of COLOURS) for (const theme of ["light", "dark"] as const) out[COLOUR_COLUMNS[colour][theme]] = strictHex(d.colours[colour][theme]);
  out.heading_face = allowedFace(d.look, "heading", d.headingFace);
  out.text_face = allowedFace(d.look, "text", d.textFace);
  out.shape = isShape(d.shape) ? d.shape : null;
  out.home_sections = d.homeOn;
  out.hero_heading = orNull(d.heroHeading);
  out.hero_line = orNull(d.heroLine);
  out.story_title = orNull(d.storyTitle);
  out.story_text = orNull(d.storyText);
  out.announcement_shown = d.annShown;
  out.announcement_text = orNull(d.annText);
  out.announcement_link = orNull(d.annLink);
  out.announcement_link_label = orNull(d.annLinkLabel);
  const contact = d.contact.map((line) => line.replace(/\s+/g, " ").trim()).filter((line) => line !== "");
  out.footer_contact = contact.length === 0 ? null : contact.join("\n");
  return out;
}

/** Each list as rows to write, in the draft's order. */
export function listsOf(d: LookDraft): Record<LookList, Record<string, unknown>[]> {
  return {
    look_sections: d.sections.map((s) => ({ section: s.section, shown: s.shown })),
    footer_links: d.links.filter((l) => l.url.trim() !== "").map((l) => ({ ...(l.id === undefined ? {} : { id: l.id }), label: l.label.trim(), url: l.url.trim() })),
    nav_pages: d.pages.map((p) => ({ ...(p.id === undefined ? {} : { id: p.id }), page: p.address, in_nav: p.nav, in_footer: p.footer })),
  };
}

/** What "Make it live" writes: the settings' columns that changed, and the lists that changed, whole. */
export function saveOf(d: LookDraft, saved: LookDraft): { values: Record<string, unknown>; lists: Partial<Record<LookList, Record<string, unknown>[]>> } {
  const now = columnsOf(d);
  const was = columnsOf(saved);
  const values = Object.fromEntries(Object.entries(now).filter(([k, v]) => was[k as LookColumn] !== v));
  const parts = changedParts(d, saved);
  const lists = listsOf(d);
  return {
    values,
    lists: {
      ...(parts.includes("home") ? { look_sections: lists.look_sections } : {}),
      ...(parts.includes("footer") ? { footer_links: lists.footer_links } : {}),
      ...(parts.includes("pages") ? { nav_pages: lists.nav_pages } : {}),
    },
  };
}

const plainRows = (rows: Record<string, unknown>[]): PreviewRow[] =>
  rows.map((row, i) => Object.fromEntries(Object.entries({ ...row, position: i + 1 }).filter(([k]) => k !== "id")) as PreviewRow);

/** What Preview hands the shop tab: every column and list as the draft stands, plain values only. */
export function previewOf(d: LookDraft): PreviewValues {
  const lists = listsOf(d);
  return { settings: columnsOf(d), lists: { lookSections: plainRows(lists.look_sections), footerLinks: plainRows(lists.footer_links), navPages: plainRows(lists.nav_pages) } };
}

/** A look's own colours in a theme, for the screen's "the dark theme uses" and its swatches. */
export const lookTokens = (look: LookId, theme: Theme) => LOOK_THEMES[look].tokens[theme];
