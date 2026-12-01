/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON SOFT'S OWN TOKENS.
 *
 * Soft's tokens are scoped to the look (`tokens.css` beside this file), over
 * the shop's own (`src/styles/tokens.css`): what Soft leaves alone is
 * Workshop's. So the table here is the cascade a shopper gets: Workshop's
 * blocks, then Soft's, light and dark. On it, the pairs `src/styles/tokens.test.ts`
 * holds Workshop to, with the same arithmetic (var, color-mix, rgba resolved;
 * transparency flattened onto the ground; the WCAG ratio):
 *
 *   - the text tokens on the four grounds, 4.5:1;
 *   - a control's border and the focus ring on the four grounds, 3:1;
 *   - the accents' own text on them, 4.5:1 (on the sage, its words are
 *     also the announcement's focus ring);
 *   - each status tone on the kit's 12% chip and on Soft's own --*-soft, 4.5:1;
 *   - white on the photo scrim, over a white photo, 4.5:1, the scrim at .60
 *     or more;
 *   - the accent on --accent-soft, 4.5:1;
 *
 * and the owner's accent, held by `brand.ts` to Soft's grounds rather than
 * Workshop's, reads on every one of them in both themes.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { accentPair, contrast, type Grounds } from "../../brand.ts";

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const SHOP = strip(readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8"));
const SOFT = strip(readFileSync(join(process.cwd(), "src/shop/looks/soft/tokens.css"), "utf8"));

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

const blocks = (source: string, selector: RegExp): Map<string, string>[] => [...source.matchAll(selector)].map((m) => declarationsIn(m[1]!));

const SOFT_LIGHT = /:root\[data-look="soft"\]\s*\{([^}]*)\}/g;
const SOFT_DARK = /:root\[data-look="soft"\]\[data-theme="dark"\]\s*\{([^}]*)\}/g;
const SOFT_MEDIA = /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\[data-look="soft"\]:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/g;

/** The cascade for a theme: Workshop's `:root` blocks (and its dark ones), then Soft's. */
function tokensFor(theme: "light" | "dark"): Map<string, string> {
  const table = new Map<string, string>();
  const put = (maps: Map<string, string>[]) => maps.forEach((m) => m.forEach((v, k) => table.set(k, v)));
  put(blocks(SHOP, /(?:^|\n):root\s*\{([^}]*)\}/g));
  if (theme === "dark") put(blocks(SHOP, /:root\[data-theme="dark"\]\s*\{([^}]*)\}/g));
  put(blocks(SOFT, SOFT_LIGHT));
  if (theme === "dark") put(blocks(SOFT, SOFT_DARK));
  return table;
}

type Rgba = { r: number; g: number; b: number; a: number };

function resolve(expr: string, tokens: Map<string, string>, seen = new Set<string>()): Rgba {
  const value = expr.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex !== null) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join("") : hex[1]!;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(value);
  if (rgba !== null) return { r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]), a: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  const mix = /^color-mix\(\s*in\s+srgb\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\s*\)$/i.exec(value);
  if (mix !== null) {
    const a = resolve(mix[1]!, tokens, seen);
    const p = Number(mix[2]) / 100;
    const b = resolve(mix[3]!, tokens, seen);
    const alpha = a.a * p + b.a * (1 - p);
    if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
    const ch = (x: number, y: number) => (x * a.a * p + y * b.a * (1 - p)) / alpha;
    return { r: ch(a.r, b.r), g: ch(a.g, b.g), b: ch(a.b, b.b), a: alpha };
  }
  const ref = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(value);
  if (ref !== null) {
    const name = ref[1]!;
    if (seen.has(name)) throw new Error(`${name} refers to itself`);
    const next = tokens.get(name);
    if (next !== undefined) return resolve(next, tokens, new Set([...seen, name]));
    if (ref[2] !== undefined) return resolve(ref[2], tokens, seen);
    throw new Error(`no value for ${name}`);
  }
  throw new Error(`this test cannot resolve the colour “${value}”`);
}

function flatten(over: Rgba, under: Rgba): Rgba {
  return { r: over.r * over.a + under.r * (1 - over.a), g: over.g * over.a + under.g * (1 - over.a), b: over.b * over.a + under.b * (1 - over.a), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function topLevel(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let item = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(item.trim());
      item = "";
    } else item += ch;
  }
  return [...out, item.trim()];
}

const hexOf = ({ r, g, b }: Rgba) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

/** The colours Soft sets itself: every one must be its own, not Workshop's left showing through. */
const OWN = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--shadow-color", "--shadow", "--shadow-md", "--shadow-lg", "--scrim-photo", "--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--font-display", "--font-heading", "--font-text"];

/** The colours Soft sets again for dark. */
const DARK_OWN = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--shadow-color"];

/** The worst ratio a run of pairs measured, for the report. */
const worst: { theme: string; pair: string; ratio: number }[] = [];

for (const theme of ["light", "dark"] as const) {
  describe(`Soft's tokens, ${theme}`, () => {
    const tokens = tokensFor(theme);
    const color = (name: string) => resolve(`var(${name})`, tokens);
    const on = (fg: string, ground: Rgba) => ratio(flatten(color(fg), ground), ground);
    const ground = (name: string) => flatten(color(name), flatten(color("--bg"), WHITE));
    const held = (pair: string, r: number) => {
      worst.push({ theme, pair, ratio: r });
      return r;
    };

    it("sets every token of its own, in its own blocks", () => {
      const own = new Map<string, string>();
      for (const m of blocks(SOFT, SOFT_LIGHT)) m.forEach((v, k) => own.set(k, v));
      expect(OWN.filter((n) => !own.has(n))).toEqual([]);
      if (theme === "dark") {
        const dark = new Map<string, string>();
        for (const m of blocks(SOFT, SOFT_DARK)) m.forEach((v, k) => dark.set(k, v));
        expect(DARK_OWN.filter((n) => !dark.has(n))).toEqual([]);
      }
    });

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        const low = TEXTS.map((t) => [t, held(`${t} on ${g}`, on(t, ground(g)))] as const).filter(([, r]) => r < 4.5);
        expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
      });
      it(`draws a control's border and the focus ring on ${g} at 3:1`, () => {
        expect(held(`--border-control on ${g}`, on("--border-control", ground(g)))).toBeGreaterThanOrEqual(3);
        expect(held(`--focus-ring on ${g}`, on("--focus-ring", ground(g)))).toBeGreaterThanOrEqual(3);
      });
    }

    it("reads each accent's own text on it at 4.5:1, and the accent on its text colour (the basket's count)", () => {
      expect(held("--accent-fg on --accent", on("--accent-fg", ground("--accent")))).toBeGreaterThanOrEqual(4.5);
      expect(held("--accent-2-fg on --accent-2", on("--accent-2-fg", ground("--accent-2")))).toBeGreaterThanOrEqual(4.5);
      expect(held("--accent on --accent-fg", on("--accent", ground("--accent-fg")))).toBeGreaterThanOrEqual(4.5);
    });

    for (const s of STATUSES) {
      it(`reads ${s} on its chip at 4.5:1: the kit's 12% chip and Soft's own ${s}-soft`, () => {
        const surface = ground("--surface");
        const derived = flatten({ ...color(s), a: 0.12 }, surface);
        expect(held(`${s} on its 12% chip`, ratio(color(s), derived))).toBeGreaterThanOrEqual(4.5);
        expect(held(`${s} on ${s}-soft`, on(s, flatten(color(`${s}-soft`), surface)))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
      const scrim = color("--scrim-photo");
      expect(scrim.a).toBeGreaterThanOrEqual(0.6);
      expect(held("--scrim-fg on --scrim-photo over white", ratio(color("--scrim-fg"), flatten(scrim, WHITE)))).toBeGreaterThanOrEqual(4.5);
    });

    it("reads the accent on --accent-soft at 4.5:1", () => {
      expect(held("--accent on --accent-soft", on("--accent", flatten(color("--accent-soft"), ground("--surface"))))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the shadow colour at .6 or under and every shadow on it", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
      for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) {
        for (const layer of topLevel(tokens.get(s)!)) expect(layer, `${s}: ${layer}`).toMatch(/var\(--shadow-color\)/);
      }
    });

    it("writes its colours as #rrggbb and its radii in the kit's grammar", () => {
      for (const t of ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--scrim-fg"]) expect(tokens.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
      for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(tokens.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
    });

    it("names its own faces, and never the app's mono face", () => {
      expect(tokens.get("--font-display")).toMatch(/^"Pacifico", "Baloo Bhaijaan 2"/);
      for (const f of ["--font-heading", "--font-text"]) expect(tokens.get(f), f).toMatch(/^"Nunito", "Baloo Bhaijaan 2"/);
      expect([...blocks(SOFT, SOFT_LIGHT), ...blocks(SOFT, SOFT_DARK)].some((m) => m.has("--app-font-mono") || m.has("--font-mono"))).toBe(false);
    });

    it("holds the owner's accent to Soft's grounds: whatever is typed reads on them", () => {
      const hex = (name: string) => hexOf(ground(name));
      const grounds: Grounds = { "--accent-fg": hex("--accent-fg"), "--bg": hex("--bg"), "--surface": hex("--surface"), "--surface-2": hex("--surface-2"), "--surface-3": hex("--surface-3") };
      for (const typed of ["#ffcc00", "#3366ff", "#a83c62", "#f0f0f0", "#111111", "#7fd1b9"]) {
        const pair = accentPair(typed, null, theme === "light" ? { light: grounds } : { dark: grounds })!;
        const accent = pair[theme];
        for (const g of [grounds["--accent-fg"]!, grounds["--bg"]!, grounds["--surface"]!, grounds["--surface-2"]!, grounds["--surface-3"]!]) {
          expect(contrast(accent, g), `${typed} → ${accent} on ${g}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  });
}

describe("Soft's dark theme", () => {
  it("gives the same values for the device's preference as for the shopper's choice", () => {
    const media = new Map<string, string>();
    for (const m of blocks(SOFT, SOFT_MEDIA)) m.forEach((v, k) => media.set(k, v));
    const chosen = new Map<string, string>();
    for (const m of blocks(SOFT, SOFT_DARK)) m.forEach((v, k) => chosen.set(k, v));
    expect(media.size).toBeGreaterThan(0);
    expect(Object.fromEntries(media)).toEqual(Object.fromEntries(chosen));
  });
});

describe("the worst pairs", () => {
  it("are printed, both themes", () => {
    const sorted = [...worst].sort((a, b) => a.ratio - b.ratio);
    const lines = (w: (typeof worst)[number]) => /border-control|focus-ring/.test(w.pair);
    // The 3:1 pairs (a border, the ring) and the 4.5:1 pairs (words), each at its lowest.
    const lowest = [...sorted.filter(lines).slice(0, 3), ...sorted.filter((w) => !lines(w)).slice(0, 4)];
    // eslint-disable-next-line no-console
    console.log(lowest.map((w) => `${w.theme} ${w.pair}: ${w.ratio.toFixed(2)}`).join("\n"));
    expect(lowest.length).toBeGreaterThan(0);
  });
});
