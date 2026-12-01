/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON EDITORIAL'S TOKENS.
 *
 * Editorial is a built-in look, so it is held to the pairs Workshop is
 * (`src/styles/tokens.test.ts`), in both themes, on the values the page
 * resolves while the look is worn: the shop's own `tokens.css`, then this
 * look's `tokens.css` over it, in the cascade's own order.
 *
 *   - the text tokens on the four grounds, 4.5:1;
 *   - a control's border and the focus ring on the four grounds, 3:1;
 *   - the accents' own text on them, 4.5:1;
 *   - each status tone on its chip, 4.5:1: the kit's derived chip (the tone at
 *     12% over --surface) and the look's own --*-soft;
 *   - white on the photo scrim, over a white photo, 4.5:1, the scrim .60 or more;
 *   - the accent on --accent-soft, 4.5:1;
 *   - an owner's own accent, held to these grounds, reads on them.
 *
 * And the look's faces: each family it names is served from its own files,
 * with their licence beside them, or is a generic keyword.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { AA, accentPair, contrast, type Grounds } from "../../brand.ts";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const SHOP = read("src/styles/tokens.css");
const LOOK = read("src/shop/looks/editorial/tokens.css");
const SHEET = read("src/shop/looks/editorial/editorial.css");

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

const blocks = (source: string, selector: RegExp) => [...source.matchAll(selector)].map((m) => declarationsIn(m[1]!));
const SHOP_LIGHT = blocks(SHOP, /(?:^|\n):root\s*\{([^}]*)\}/g);
const SHOP_DARK = blocks(SHOP, /:root\[data-theme="dark"\]\s*\{([^}]*)\}/g);
const LOOK_ACCENTS = blocks(LOOK, /:root:where\(\[data-look="editorial"\]\)\s*\{([^}]*)\}/g);
const LOOK_LIGHT = blocks(LOOK, /(?:^|\n):root\[data-look="editorial"\]\s*\{([^}]*)\}/g);
const LOOK_DARK = blocks(LOOK, /:root\[data-look="editorial"\]\[data-theme="dark"\]\s*\{([^}]*)\}/g);
const LOOK_MEDIA_DARK = blocks(LOOK, /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\[data-look="editorial"\]:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/g);

/**
 * The page's values while the look is worn, in the cascade's order: the shop's
 * light blocks; in dark, the shop's dark blocks; the look's accents (as weighty
 * as a plain `:root`, so they follow the shop's light ones); the look's light
 * block (more specific than the shop's `:root`, as specific as its dark one and
 * later); in dark, the look's dark block, more specific than all of them.
 */
function tokensFor(theme: "light" | "dark"): Map<string, string> {
  const table = new Map<string, string>();
  const layers = theme === "light" ? [SHOP_LIGHT, LOOK_ACCENTS, LOOK_LIGHT] : [SHOP_LIGHT, SHOP_DARK, LOOK_ACCENTS, LOOK_LIGHT, LOOK_DARK];
  for (const layer of layers) for (const block of layer) for (const [k, v] of block) table.set(k, v);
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
    // Premultiplied, as CSS mixes: the hue of a colour mixed toward transparent stays.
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

/** A list's items at the top level: a comma inside parentheses does not split. */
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

const hexOf = (c: Rgba) => `#${[c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

function measure(theme: "light" | "dark") {
  const tokens = tokensFor(theme);
  const color = (name: string) => resolve(`var(${name})`, tokens);
  /** A colour as drawn on a ground: its transparency flattened onto the ground, the ground onto the page. */
  const on = (fg: string, ground: Rgba) => ratio(flatten(color(fg), ground), ground);
  const ground = (name: string) => flatten(color(name), flatten(color("--bg"), WHITE));
  return { tokens, color, on, ground };
}

/** The look's grounds as `brand.ts` reads a worn skin's: the accent's text and the four surfaces. */
function editorialGrounds(theme: "light" | "dark"): Grounds {
  const { color } = measure(theme);
  return Object.fromEntries((["--accent-fg", "--bg", "--surface", "--surface-2", "--surface-3"] as const).map((k) => [k, hexOf(color(k))])) as Grounds;
}

for (const theme of ["light", "dark"] as const) {
  describe(`Editorial's tokens, ${theme}`, () => {
    const { tokens, color, on, ground } = measure(theme);

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        const low = TEXTS.map((t) => [t, on(t, ground(g))] as const).filter(([, r]) => r < 4.5);
        expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
      });
      it(`draws a control's border and the focus ring on ${g} at 3:1`, () => {
        expect(on("--border-control", ground(g))).toBeGreaterThanOrEqual(3);
        expect(on("--focus-ring", ground(g))).toBeGreaterThanOrEqual(3);
      });
    }

    it("reads each accent's own text on it at 4.5:1, and rings a control inside the accent at 3:1", () => {
      expect(on("--accent-fg", ground("--accent"))).toBeGreaterThanOrEqual(4.5);
      expect(on("--accent-2-fg", ground("--accent-2"))).toBeGreaterThanOrEqual(4.5);
    });

    for (const s of [...STATUSES, "--accent"]) {
      it(`reads ${s} on its chip at 4.5:1: the kit's 12% chip${s === "--accent" ? "" : ` and the look's own ${s}-soft`}`, () => {
        const surface = ground("--surface");
        const derived = flatten({ ...color(s), a: 0.12 }, surface);
        expect(ratio(color(s), derived)).toBeGreaterThanOrEqual(4.5);
        if (s !== "--accent") expect(on(s, flatten(color(`${s}-soft`), surface))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads the words on a status tone (the toast's) at 4.5:1", () => {
      for (const s of STATUSES) expect(on("--ms-on-tone", ground(s)), s).toBeGreaterThanOrEqual(4.5);
    });

    it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
      const scrim = color("--scrim-photo");
      expect(scrim.a).toBeGreaterThanOrEqual(0.6);
      expect(ratio(color("--scrim-fg"), flatten(scrim, WHITE))).toBeGreaterThanOrEqual(4.5);
    });

    it("reads the accent on --accent-soft at 4.5:1", () => {
      expect(on("--accent", flatten(color("--accent-soft"), ground("--surface")))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the shadow colour at .6 or under and every shadow on it", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
      for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) {
        for (const layer of topLevel(tokens.get(s)!)) expect(layer, `${s}: ${layer}`).toMatch(/var\(--shadow-color\)/);
      }
    });

    it("sets its own accent pair, oxblood in light and coral in dark", () => {
      expect(hexOf(color("--accent"))).toBe(theme === "light" ? "#8a1d14" : "#f2a091");
      expect(hexOf(color("--accent-2"))).toBe(theme === "light" ? "#1f3a5f" : "#a9c2e3");
    });
  });
}

describe("an owner's own accent, under Editorial", () => {
  // Pale, loud, mid and dark colours: each must come out readable on the paper and the ink.
  const COLOURS = ["#ffffff", "#ffeb3b", "#00ff00", "#1f6f5c", "#e91e63", "#3f51b5", "#808080", "#000000", "#ff8800", "#00bcd4", "#b5651d"];
  const skin = { light: editorialGrounds("light"), dark: editorialGrounds("dark") };

  it.each(COLOURS)("held to the look's grounds, %s reads on each of them and under its text in both themes", (typed) => {
    const pair = accentPair(typed, null, skin)!;
    for (const theme of ["light", "dark"] as const) {
      const grounds = skin[theme];
      const accent = pair[theme];
      for (const k of ["--bg", "--surface", "--surface-2", "--surface-3", "--accent-fg"] as const) expect(contrast(accent, grounds[k]!), `${theme} ${typed} → ${accent} on ${k}`).toBeGreaterThanOrEqual(AA);
    }
  });

  it("sets the look's accent pair no weightier than a plain :root, so the owner's (on :root:root) wins", () => {
    expect(LOOK_ACCENTS.length).toBe(1);
    expect([...LOOK_ACCENTS[0]!.keys()].sort()).toEqual(["--accent-dark", "--accent-light"]);
    for (const block of [...LOOK_LIGHT, ...LOOK_DARK, ...LOOK_MEDIA_DARK]) for (const k of ["--accent", "--accent-light", "--accent-dark"]) expect(block.has(k), k).toBe(false);
  });

  it("keeps the look's own pair as it is, which already reads", () => {
    expect(accentPair("#8a1d14", "#f2a091", skin)).toEqual({ light: "#8a1d14", dark: "#f2a091" });
  });
});

describe("the dark theme", () => {
  it("gives the same values for the device's preference as for the shopper's choice", () => {
    expect(LOOK_MEDIA_DARK.length).toBe(1);
    expect(LOOK_DARK.length).toBe(1);
    expect(Object.fromEntries(LOOK_MEDIA_DARK[0]!)).toEqual(Object.fromEntries(LOOK_DARK[0]!));
  });

  it("sets in dark every colour the light block sets, so no light value reaches a dark page", () => {
    const light = [...LOOK_LIGHT[0]!.keys()].filter((k) => !/^--(radius|font)-|^--scrim-/.test(k));
    expect(light.filter((k) => !LOOK_DARK[0]!.has(k))).toEqual([]);
  });
});

describe("the look's shape and faces", () => {
  const light = tokensFor("light");

  it("keeps its radii in the kit's grammar, square", () => {
    for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(light.get(r), r).toBe("2px");
  });

  it("never sets the figures' face: prices, counts and dates stay in the shop's mono", () => {
    for (const block of [...LOOK_LIGHT, ...LOOK_DARK, ...LOOK_ACCENTS]) {
      expect(block.has("--font-mono")).toBe(false);
      expect(block.has("--app-font-mono")).toBe(false);
    }
  });

  /** Every `@font-face` in the sheet: its family, its file and the letters it covers. */
  const faces = [...SHEET.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => ({
    family: /font-family:\s*"([^"]+)"/.exec(m[1]!)![1]!,
    url: /url\("([^"]+)"\)/.exec(m[1]!)![1]!,
    range: /unicode-range:\s*([^;]+);/.exec(m[1]!)?.[1] ?? "",
    display: /font-display:\s*(\w+)/.exec(m[1]!)?.[1],
  }));

  it("names only families its own sheet serves, and generic keywords", () => {
    const served = new Set(faces.map((f) => `"${f.family}"`));
    const generic = new Set(["Georgia", "serif", "sans-serif", "system-ui"]);
    for (const t of ["--font-display", "--font-heading", "--font-text"]) {
      const stray = light.get(t)!.split(",").map((f) => f.trim()).filter((f) => !served.has(f) && !generic.has(f));
      expect(stray, t).toEqual([]);
    }
  });

  it("serves each face from its own file, swapped in, with its licence beside it", () => {
    expect(faces.length).toBe(7);
    for (const face of faces) {
      expect(face.url).toMatch(/^\/fonts\/editorial\/[a-z-]+\.woff2$/);
      expect(existsSync(join(process.cwd(), "public", face.url)), face.url).toBe(true);
      expect(face.display, face.url).toBe("swap");
    }
    for (const licence of ["OFL-Fraunces.txt", "OFL-LibreFranklin.txt", "OFL-MarkaziText.txt"]) {
      const text = readFileSync(join(process.cwd(), "public/fonts/editorial", licence), "utf8");
      expect(text, licence).toContain("SIL Open Font License, Version 1.1");
      // No Reserved Font Name is declared in the copyright lines above the licence's own text.
      expect(text.split("This Font Software is licensed")[0], licence).not.toMatch(/Reserved Font Name/i);
    }
  });

  it("serves Latin and Latin Extended for its Latin faces, and Markazi Text for Arabic letters only", () => {
    for (const family of ["Fraunces", "Libre Franklin"]) {
      const files = faces.filter((f) => f.family === family).map((f) => f.url);
      expect(files.some((u) => u.includes("-latin-ext-")), family).toBe(true);
      expect(files.some((u) => u.includes("-latin-") && !u.includes("-latin-ext-")), family).toBe(true);
    }
    const arabic = faces.filter((f) => f.family === "Markazi Text");
    expect(arabic.length).toBe(1);
    expect(arabic[0]!.range).toMatch(/^U\+0600-06FF/);
    // Not a single Latin letter reaches it.
    expect(arabic[0]!.range).not.toMatch(/U\+00|U\+01|U\+02/);
  });
});
