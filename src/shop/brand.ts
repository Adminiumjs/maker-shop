/**
 * The shop's own look, from its settings row: its logo, the line under its
 * name, its accent colour in each theme and its typeface. An owner reskins
 * the shop on the dashboard (Maker Shop › Settings), with no build of their
 * own; whatever they leave empty stays as the shop ships (the tree, the
 * tagline in each language, walnut, Manrope).
 *
 * THE ACCENT IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED. The accent is a
 * fill behind white text in light (`--accent-fg` #ffffff) and behind
 * near-black text in dark (#0f0f14), and it is text itself on the pages'
 * surfaces and on its own soft fill (see `tokens.css`). So the light accent is
 * darkened until each of those reads at 4.5:1, and the dark one — the one the
 * owner entered, or else the light one — is lightened until it does on the
 * dark pages. A colour that already reads is kept as it is. The focus ring is
 * the accent at full strength, so it clears 3:1 with room to spare.
 */
import { AA_TEXT as AA, contrast, holdAccent, parseHex } from "@adminiumjs/skin-kit";

import { resolveTheme, type OwnerTheme } from "../theme/hold.ts";
import type { LookId } from "../theme/looks.ts";
import type { Studio } from "./port.ts";

export { AA, contrast, parseHex };

/** What the accent is read against in each theme: its text colour, the surfaces (Workshop's). */
const LIGHT = { fg: "#ffffff", surfaces: ["#ffffff", "#f6f6f8", "#fafafa", "#f1f1f4"] };
const DARK = { fg: "#0f0f14", surfaces: ["#0a0a0d", "#141419", "#1a1a20", "#24242c"] };

/** A theme's grounds as a skin sets them: its accent's text colour and its four surfaces, each `#rrggbb` where it set one. */
export type Grounds = Partial<Record<"--accent-fg" | "--bg" | "--surface" | "--surface-2" | "--surface-3", string>>;

/**
 * The grounds the accent is held to in a theme: a worn skin's own, where it
 * sets them, and Workshop's for the rest. The owner's accent sits on the
 * skin's surfaces, so it must read on those, not on Workshop's.
 */
function groundsOf(base: typeof LIGHT, skin: Grounds | undefined): typeof LIGHT {
  if (skin === undefined) return base;
  const hex = (v: string | undefined) => (v !== undefined && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  const fg = hex(skin["--accent-fg"]) ?? base.fg;
  const surfaces = (["--surface", "--bg", "--surface-2", "--surface-3"] as const).map((k, i) => hex(skin[k]) ?? base.surfaces[i]!);
  return { fg, surfaces };
}

/**
 * The accent pair from what the owner typed: null when the light one is no colour, so the shop keeps its own. The
 * theme layer (`theme/hold.ts`) holds it the same way, over the owner's own grounds where they set them.
 */
export function accentPair(light: string | null | undefined, dark?: string | null, skin?: { light?: Grounds; dark?: Grounds }): { light: string; dark: string } | null {
  const base = parseHex(light);
  if (base === null) return null;
  const own = parseHex(dark) ?? base;
  const l = groundsOf(LIGHT, skin?.light);
  const d = groundsOf(DARK, skin?.dark);
  return { light: holdAccent(base, "light", [l.fg], l.surfaces), dark: holdAccent(own, "dark", [d.fg], d.surfaces) };
}

/** The typefaces an owner may choose for the whole shop (the older single choice): stacks every device has. Manrope is the shop's own. */
export const FONTS: Record<string, string | null> = {
  manrope: null,
  system: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  serif: 'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, Cambria, "Times New Roman", serif',
  rounded: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT", "Arial Rounded MT Bold", Calibri, sans-serif',
};

type BrandStudio = Pick<Studio, "accent" | "accentDark" | "font"> & { theme?: OwnerTheme | null };

/** The owner's theme as the theme layer reads it: the accent pair beside the rest. */
function ownerOf(studio: BrandStudio): OwnerTheme {
  return { ...(studio.theme ?? {}), accent: studio.accent ?? null, accentDark: studio.accentDark ?? null };
}

export interface BrandSheet {
  /** On the root whatever the theme: the accent pair, the older single typeface. */
  root: Record<string, string>;
  /** On the root, over the look's own: the owner's faces and corners. */
  over: Record<string, string>;
  /** Per theme: the grounds, the computed text colours, the second accent. */
  light: Record<string, string>;
  dark: Record<string, string>;
}

/**
 * Every value the studio's look sets on the page's root, held over the look it wears (Workshop when none is said).
 * Each is a colour the theme layer worked out, a stack of its list or a radius of its shapes, never what was typed.
 */
export function brandSheet(studio: BrandStudio | null, skin?: { light?: Grounds; dark?: Grounds }, look: LookId = "workshop"): BrandSheet {
  const out: BrandSheet = { root: {}, over: {}, light: {}, dark: {} };
  if (studio === null) return out;
  const resolved = resolveTheme(look, ownerOf(studio), skin);
  // Over the worn skin's own grounds when nothing of the owner's moves them: as the accent always was held.
  const pair = studio.theme == null || resolved.accentPair === null ? accentPair(studio.accent, studio.accentDark, skin) : resolved.accentPair;
  if (pair !== null) {
    out.root["--accent-light"] = pair.light;
    out.root["--accent-dark"] = pair.dark;
  }
  // The older typeface is the shop's text and headings; figures stay in the shop's own mono face.
  const font = studio.font == null ? null : (FONTS[studio.font] ?? null);
  if (font !== null) {
    out.root["--font-display"] = font;
    out.root["--font-heading"] = font;
    out.root["--font-text"] = font;
  }
  out.over = resolved.common;
  out.light = resolved.vars.light;
  out.dark = resolved.vars.dark;
  return out;
}

/** The CSS properties the studio's look sets on the page's root whatever the theme; empty when it has none of its own. */
export function brandVars(studio: BrandStudio | null, skin?: { light?: Grounds; dark?: Grounds }, look?: LookId): Record<string, string> {
  const sheet = brandSheet(studio, skin, look);
  return { ...sheet.root, ...sheet.over };
}

const rule = (selector: string, vars: Record<string, string>) => `${selector} { ${Object.entries(vars).map(([name, value]) => `${name}: ${value};`).join(" ")} }`;

/**
 * The look as rules on the root, or null with nothing of its own. Every value
 * is a colour the theme layer wrote or a stack or radius of its lists, never
 * what was typed, so nothing but these properties can reach the page.
 *
 * The accent pair and the older typeface sit on `:root:root`, doubled so they
 * outweigh `tokens.css`'s own `:root`; the owner's faces and corners on a
 * tripled root, so they outweigh a look's `:root[data-look]`; the colours of
 * each theme on the theme the page says it is in, which outweighs a look's
 * dark block, and on the device's preference while the page says neither.
 */
export function brandCss(studio: BrandStudio | null, skin?: { light?: Grounds; dark?: Grounds }, look?: LookId): string | null {
  const sheet = brandSheet(studio, skin, look);
  const rules: string[] = [];
  if (Object.keys(sheet.root).length > 0) rules.push(rule(":root:root", sheet.root));
  if (Object.keys(sheet.over).length > 0) rules.push(rule(":root:root:root", sheet.over));
  for (const theme of ["light", "dark"] as const) {
    const vars = sheet[theme];
    if (Object.keys(vars).length === 0) continue;
    rules.push(rule(`:root:root:root[data-theme="${theme}"]`, vars));
    rules.push(`@media (prefers-color-scheme: ${theme}) { ${rule(":root:root:root:not([data-theme])", vars)} }`);
  }
  return rules.length === 0 ? null : rules.join("\n");
}

/** The rule on the page: a sheet of its own (no inline style, no style element) where the browser builds one. */
function putCss(css: string): () => void {
  const doc = document as Document & { adoptedStyleSheets?: CSSStyleSheet[] };
  try {
    if (Array.isArray(doc.adoptedStyleSheets) && typeof CSSStyleSheet === "function" && "replaceSync" in CSSStyleSheet.prototype) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      return () => {
        doc.adoptedStyleSheets = (doc.adoptedStyleSheets ?? []).filter((s) => s !== sheet);
      };
    }
  } catch {
    // an older browser: the element below
  }
  const el = document.createElement("style");
  el.dataset["shopBrand"] = "";
  el.textContent = css;
  document.head.append(el);
  return () => el.remove();
}

/**
 * Put the studio's look on the page: its colours and typeface on the root,
 * and, when the shop has the tab to itself, its name as the tab's title and
 * its logo as the tab's icon. Gives back what puts the page as it was (the
 * demo draws the studio's own screens in the same page after the shop).
 */
export function applyBrand(studio: Studio | null, options: { tab: boolean; skin?: { light?: Grounds; dark?: Grounds }; look?: LookId }): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(studio, options.skin, options.look);
  const takeCss = css === null ? () => {} : putCss(css);

  const title = document.title;
  const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
  const iconWas = icon === null ? null : { href: icon.getAttribute("href"), type: icon.getAttribute("type") };
  let added: HTMLLinkElement | null = null;
  if (options.tab && studio !== null) {
    if (studio.name.trim() !== "") document.title = studio.name;
    const logo = studio.logo ?? null;
    if (logo !== null) {
      if (icon === null) {
        added = document.createElement("link");
        added.rel = "icon";
        added.href = logo;
        document.head.append(added);
      } else {
        icon.href = logo;
        // Not the shipped SVG any more: the browser reads the picture's own type.
        icon.removeAttribute("type");
      }
    }
  }

  return () => {
    takeCss();
    if (!options.tab) return;
    document.title = title;
    added?.remove();
    if (icon !== null && iconWas !== null) {
      if (iconWas.href === null) icon.removeAttribute("href");
      else icon.setAttribute("href", iconWas.href);
      if (iconWas.type !== null) icon.setAttribute("type", iconWas.type);
    }
  };
}
