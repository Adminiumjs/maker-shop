/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON POSTER'S OWN TOKENS.
 *
 * Poster is a built-in look: its sheet sets the shared tokens over
 * Workshop's while the shop wears it. So the tokens a page in Poster reads
 * are Workshop's (`src/styles/tokens.css`) with Poster's blocks on top, as
 * the cascade resolves them, and that is what is measured here, in both
 * themes, at the WCAG 2.2 thresholds:
 *
 *   - the text tokens on the four grounds, 4.5:1;
 *   - a control's border and the focus ring on the four grounds, 3:1;
 *   - each accent's own text on it, 4.5:1, and the accent's text on its own
 *     text colour (the story's button: the colours swapped), 4.5:1;
 *   - inside an accent block the ring is the accent's text colour, 3:1;
 *   - each status tone on its chip, 4.5:1: the kit's 12% chip and the
 *     look's own `--*-soft`;
 *   - white on the photo scrim, over a white photo, 4.5:1, the scrim at .60
 *     or more;
 *   - the accent on `--accent-soft`, 4.5:1;
 *   - the shadow colour at .6 or under, every shadow drawn in it;
 *   - and the owner's accent (`brand.ts`), held over Poster's grounds, reads
 *     on each of them.
 *
 * The arithmetic is `src/styles/tokens.test.ts`'s: the token chain resolved
 * from the files themselves (var, color-mix, rgba), transparency flattened
 * onto the ground it sits on, the WCAG ratio of what a person would see.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { accentPair, type Grounds } from "../../brand.ts";

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const WORKSHOP = strip(readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8"));
const POSTER = strip(readFileSync(join(process.cwd(), "src/shop/looks/poster/tokens.css"), "utf8"));

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

const blocks = (source: string, selector: RegExp): Map<string, string>[] => [...source.matchAll(selector)].map((m) => declarationsIn(m[m.length - 1]!));

const LIGHT_ROOT = /(^|\n):root\s*\{([^}]*)\}/g;
const DARK_ROOT = /:root\[data-theme="dark"\]\s*\{([^}]*)\}/g;
const POSTER_LIGHT = /(^|\n):root\[data-look="poster"\]\s*\{([^}]*)\}/g;
const POSTER_DARK = /:root\[data-look="poster"\]\[data-theme="dark"\]\s*\{([^}]*)\}/g;
const POSTER_MEDIA = /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\[data-look="poster"\]:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/g;

/** The tokens a page wearing Poster reads: Workshop's, then Poster's, each theme's blocks in the order the cascade weighs them. */
function tokensFor(theme: "light" | "dark"): Map<string, string> {
  const layers = [...blocks(WORKSHOP, LIGHT_ROOT), ...(theme === "dark" ? blocks(WORKSHOP, DARK_ROOT) : []), ...blocks(POSTER, POSTER_LIGHT), ...(theme === "dark" ? blocks(POSTER, POSTER_DARK) : [])];
  const table = new Map<string, string>();
  for (const layer of layers) for (const [k, v] of layer) table.set(k, v);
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

const hexOf = ({ r, g, b }: Rgba) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

/** Every pair measured, with its ratio, for the worst-pair report. */
const measured: { theme: string; pair: string; ratio: number; floor: number }[] = [];

for (const theme of ["light", "dark"] as const) {
  describe(`Poster's tokens, ${theme}`, () => {
    const tokens = tokensFor(theme);
    const color = (name: string) => resolve(`var(${name})`, tokens);
    const ground = (name: string) => flatten(color(name), flatten(color("--bg"), WHITE));
    const on = (fg: string, under: Rgba) => ratio(flatten(color(fg), under), under);
    const hold = (pair: string, value: number, floor: number) => {
      measured.push({ theme, pair, ratio: value, floor });
      expect(value, `${theme}: ${pair}`).toBeGreaterThanOrEqual(floor);
    };

    it("sets the look's own palette, not Workshop's", () => {
      expect(hexOf(color("--bg"))).toBe(theme === "light" ? "#fff8e6" : "#0e0e11");
      expect(hexOf(color("--accent"))).toBe(theme === "light" ? "#1c3dd1" : "#93a8ff");
      expect(hexOf(color("--accent-2"))).toBe(theme === "light" ? "#ff6a3d" : "#ff8c66");
      if (theme === "light") expect([color("--pos"), color("--warn"), color("--danger"), color("--info")].map(hexOf)).toEqual(["#0a6b4c", "#8c4a00", "#b01e32", "#1a52cc"]);
    });

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        for (const t of TEXTS) hold(`${t} on ${g}`, on(t, ground(g)), 4.5);
      });
      it(`draws a control's border and the focus ring on ${g} at 3:1`, () => {
        hold(`--border-control on ${g}`, on("--border-control", ground(g)), 3);
        hold(`--focus-ring on ${g}`, on("--focus-ring", ground(g)), 3);
      });
    }

    it("reads each accent's own text on it at 4.5:1, and the accent on its text colour", () => {
      hold("--accent-fg on --accent", on("--accent-fg", ground("--accent")), 4.5);
      hold("--accent-2-fg on --accent-2", on("--accent-2-fg", ground("--accent-2")), 4.5);
      hold("--accent on --accent-fg", on("--accent", ground("--accent-fg")), 4.5);
    });

    it("draws the ring inside an accent block in the block's own text colour at 3:1", () => {
      hold("ring --accent-fg in --accent", on("--accent-fg", ground("--accent")), 3);
      hold("ring --accent-2-fg in --accent-2", on("--accent-2-fg", ground("--accent-2")), 3);
    });

    for (const s of STATUSES) {
      it(`reads ${s} on its chip at 4.5:1: the kit's 12% chip and the look's own ${s}-soft`, () => {
        const surface = ground("--surface");
        hold(`${s} on its 12% chip`, ratio(color(s), flatten({ ...color(s), a: 0.12 }, surface)), 4.5);
        hold(`${s} on ${s}-soft`, on(s, flatten(color(`${s}-soft`), surface)), 4.5);
      });
    }

    it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
      const scrim = color("--scrim-photo");
      expect(scrim.a).toBeGreaterThanOrEqual(0.6);
      hold("--scrim-fg on --scrim-photo over white", ratio(color("--scrim-fg"), flatten(scrim, WHITE)), 4.5);
    });

    it("reads the accent on --accent-soft at 4.5:1", () => {
      hold("--accent on --accent-soft", on("--accent", flatten(color("--accent-soft"), ground("--surface"))), 4.5);
    });

    it("keeps the shadow colour at .6 or under and every shadow on it, hard (no blur)", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
      for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) expect(tokens.get(s), s).toMatch(/^\d+px \d+px 0 var\(--shadow-color\)$/);
    });

    it("writes every colour a skin may set as #rrggbb", () => {
      const own = new Map([...blocks(POSTER, POSTER_LIGHT), ...(theme === "dark" ? blocks(POSTER, POSTER_DARK) : [])].flatMap((m) => [...m]));
      for (const t of ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"])
        expect(own.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
    });

    it("holds the owner's accent over Poster's grounds, so it reads on each", () => {
      const groundsOf = (of: Map<string, string>): Grounds => Object.fromEntries((["--accent-fg", "--bg", "--surface", "--surface-2", "--surface-3"] as const).map((k) => [k, hexOf(resolve(`var(${k})`, of))]));
      const ownGrounds = (["--bg", "--surface", "--surface-2", "--surface-3"] as const).map((k) => color(k));
      // A sunny yellow, a pale pink and Workshop's walnut: two that must move, one that already reads.
      for (const typed of ["#ffd23f", "#f9c6d3", "#78350f"]) {
        const pair = accentPair(typed, null, { light: groundsOf(tokensFor("light")), dark: groundsOf(tokensFor("dark")) })!;
        const accent = resolve(theme === "light" ? pair.light : pair.dark, tokens);
        for (const g of ownGrounds) hold(`owner's ${typed} on ${hexOf(g)}`, ratio(accent, g), 4.5);
        hold(`--accent-fg on owner's ${typed}`, ratio(color("--accent-fg"), accent), 4.5);
      }
    });
  });
}

describe("the dark theme", () => {
  it("gives the same values for the device's preference as for the shopper's choice", () => {
    const media = new Map(blocks(POSTER, POSTER_MEDIA).flatMap((m) => [...m]));
    const chosen = new Map(blocks(POSTER, POSTER_DARK).flatMap((m) => [...m]));
    expect(media.size).toBeGreaterThan(20);
    expect(Object.fromEntries(media)).toEqual(Object.fromEntries(chosen));
  });

  it("sets again every token Workshop's dark changes, so Workshop's dark never shows through", () => {
    const workshopDark = new Set(blocks(WORKSHOP, DARK_ROOT).flatMap((m) => [...m.keys()]));
    const posterLight = new Set(blocks(POSTER, POSTER_LIGHT).flatMap((m) => [...m.keys()]));
    const posterDark = new Set(blocks(POSTER, POSTER_DARK).flatMap((m) => [...m.keys()]));
    // Where Poster's light block sets a name Workshop's dark also sets, Poster's dark must set it too.
    const lost = [...workshopDark].filter((k) => posterLight.has(k) && !posterDark.has(k) && k !== "--accent-light" && k !== "--accent-dark");
    expect(lost).toEqual([]);
  });

  it("leaves the owner's accent names to the light block alone, at the owner's rule's weight", () => {
    const dark = new Set(blocks(POSTER, POSTER_DARK).flatMap((m) => [...m.keys()]));
    expect(dark.has("--accent-light") || dark.has("--accent-dark")).toBe(false);
  });
});

describe("right to left", () => {
  it("mirrors every hard shadow, still drawn in the shadow colour", () => {
    const rtl = new Map(blocks(POSTER, /:root\[data-look="poster"\]\[dir="rtl"\]\s*\{([^}]*)\}/g).flatMap((m) => [...m]));
    const light = tokensFor("light");
    for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) expect(rtl.get(s), s).toBe(`-${light.get(s)!}`);
  });
});

describe("the faces", () => {
  const light = tokensFor("light");
  it("names Bricolage Grotesque, DM Sans and the Arabic companion, never the app's mono", () => {
    expect(light.get("--font-display")).toMatch(/^"Bricolage Grotesque", "Changa", /);
    expect(light.get("--font-heading")).toMatch(/^"Bricolage Grotesque", "Changa", /);
    expect(light.get("--font-text")).toMatch(/^"DM Sans", "Changa", /);
    expect(POSTER).not.toMatch(/--app-font-mono\s*:/);
    expect(POSTER).not.toMatch(/--font-mono\s*:/);
  });
});

describe("the worst pairs", () => {
  it("are printed, each theme's lowest three", () => {
    for (const theme of ["light", "dark"]) {
      const worst = measured
        .filter((m) => m.theme === theme)
        .sort((a, b) => a.ratio - a.floor - (b.ratio - b.floor))
        .slice(0, 3);
      console.log(`Poster ${theme}, worst: ${worst.map((w) => `${w.pair} ${w.ratio.toFixed(2)} (≥${String(w.floor)})`).join("; ")}`);
    }
    expect(measured.length).toBeGreaterThan(60);
  });
});
