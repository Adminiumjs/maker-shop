/**
 * THE THEME LAYER HOLDS EVERY COLOUR TO AA, OVER EVERY LOOK, IN BOTH THEMES.
 *
 * Sample colours an owner might type, some that read as they are and some
 * that must be moved, over each look's own tokens: every ground carries every
 * text token at 4.5:1 (and a control's edge at 3:1), the accent reads as
 * words on every ground, on its soft fill and under its text colour, and the
 * second accent carries its words. A colour that reads is kept as typed. Faces
 * come from the look's own list only, never a script face as text.
 */
import { AA_EDGE as EDGE, AA_TEXT as AA, contrast, HOLD_EDGES, HOLD_TEXTS, holdGround, mix } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { resolveTheme } from "./hold.ts";
import { sectionList, sectionsShown } from "./layout.ts";
import { allowedFace, FACES, LOOK_IDS, LOOK_THEMES, SHAPE_RADII, type Theme } from "./looks.ts";

const TEXT_TOKENS = HOLD_TEXTS;
const EDGE_TOKENS = HOLD_EDGES;
/** `a` over `b` at `share` of `a`. */
const mixHex = (a: string, b: string, share: number) => mix(a, b, share * 100);

const THEMES: Theme[] = ["light", "dark"];

/** Colours an owner might type: pale, mid, dark, saturated, near the look's own. */
const SAMPLES = ["#ffffff", "#000000", "#faf7f2", "#14110e", "#808080", "#ffeb3b", "#f59e0b", "#2563eb", "#16a34a", "#e11d48", "#7c3aed", "#1f2937", "#fde68a", "#cccccc", "#333333"];

describe("the theme layer, over every look", () => {
  for (const look of LOOK_IDS) {
    describe(look, () => {
      for (const theme of THEMES) {
        it(`keeps every ground readable in ${theme}, moving only what must move`, () => {
          for (const typed of SAMPLES) {
            const owner = theme === "light" ? { bg: typed, surface: typed } : { bgDark: typed, surfaceDark: typed };
            const r = resolveTheme(look, owner);
            const t = r.tokens[theme] as Record<string, string>;
            const own = LOOK_THEMES[look].tokens[theme] as Record<string, string>;
            for (const ground of ["--bg", "--surface", "--surface-2", "--surface-3"] as const) {
              for (const text of TEXT_TOKENS) expect(contrast(t[text]!, t[ground]!), `${typed} ${ground} ${text}`).toBeGreaterThanOrEqual(AA);
              for (const edge of EDGE_TOKENS) expect(contrast(t[edge]!, t[ground]!), `${typed} ${ground} ${edge}`).toBeGreaterThanOrEqual(EDGE);
            }
            const reads = TEXT_TOKENS.every((k) => contrast(own[k]!, typed) >= AA) && EDGE_TOKENS.every((k) => contrast(own[k]!, typed) >= EDGE);
            expect(r.held.bg[theme].shown === typed, `${typed} kept only when it reads`).toBe(reads);
          }
        });

        it(`keeps the accent readable in ${theme}, on the owner's grounds too`, () => {
          for (const typed of SAMPLES) {
            for (const ground of [null, "#fff7ed", "#1a1a1a"]) {
              const owner = { accent: typed, accentDark: typed, ...(ground === null ? {} : theme === "light" ? { surface: ground } : { surfaceDark: ground }) };
              const r = resolveTheme(look, owner);
              const t = r.tokens[theme];
              const accent = t["--accent"];
              expect(contrast(accent, t["--accent-fg"]), `${typed} under its words`).toBeGreaterThanOrEqual(AA);
              for (const g of ["--bg", "--surface", "--surface-2", "--surface-3"] as const) expect(contrast(accent, t[g]), `${typed} on ${g}`).toBeGreaterThanOrEqual(AA);
              expect(contrast(accent, mixHex(accent, t["--surface-3"], theme === "light" ? 0.1 : 0.2)), `${typed} on its soft fill`).toBeGreaterThanOrEqual(AA);
              expect(r.accentPair?.[theme]).toBe(accent);
            }
          }
        });

        it(`keeps the second accent's words readable in ${theme}`, () => {
          for (const typed of SAMPLES) {
            const r = resolveTheme(look, theme === "light" ? { accent2: typed } : { accent2Dark: typed });
            const t = r.tokens[theme];
            expect(contrast(t["--accent-2"], t["--accent-2-fg"]), typed).toBeGreaterThanOrEqual(AA);
            // Its words are one of the look's own text colours.
            const own = LOOK_THEMES[look].tokens[theme];
            expect([own["--accent-2-fg"], own["--fg"], own["--accent-fg"]]).toContain(t["--accent-2-fg"]);
          }
        });
      }

      it("leaves the look as it is with nothing set", () => {
        const r = resolveTheme(look, {});
        expect(r.vars).toEqual({ light: {}, dark: {} });
        expect(r.common).toEqual({});
        expect(r.accentPair).toBeNull();
        expect(r.tokens.light["--bg"]).toBe(LOOK_THEMES[look].tokens.light["--bg"]);
      });

      it("leaves the dark theme to the look when only the light value is set, but the accent's", () => {
        const r = resolveTheme(look, { bg: "#fff7ed", surface: "#fffdf8", accent2: "#0f766e", accent: "#1d4ed8" });
        expect(Object.keys(r.vars.dark).filter((k) => k !== "--accent-fg")).toEqual([]);
        expect(r.accentPair?.dark).not.toBe(LOOK_THEMES[look].accent.dark);
      });
    });
  }

  it("keeps a colour that reads as typed, and says where it moved one", () => {
    const kept = resolveTheme("workshop", { bg: "#faf7f2", accent2: "#0f766e" });
    expect(kept.held.bg.light).toEqual({ typed: "#faf7f2", shown: "#faf7f2" });
    expect(kept.held.accent2.light).toEqual({ typed: "#0f766e", shown: "#0f766e" });
    const moved = resolveTheme("soft", { accent2: "#f59e0b", bg: "#333333" });
    expect(moved.held.bg.light.shown).not.toBe("#333333");
    expect(moved.held.bg.light.shown).toMatch(/^#[0-9a-f]{6}$/);
    // Amber reads with dark words on it, so it is kept and its words are the look's dark ones.
    expect(moved.held.accent2.light.shown).toBe("#f59e0b");
    expect(moved.tokens.light["--accent-2-fg"]).toBe(LOOK_THEMES.soft.tokens.light["--fg"]);
  });

  it("moves a ground toward the look's own, never past it", () => {
    const own = LOOK_THEMES.poster.tokens.light;
    expect(holdGround("#000000", own["--bg"], own)).not.toBe("#000000");
    expect(holdGround(own["--bg"], own["--bg"], own)).toBe(own["--bg"]);
  });

  it("takes no colour that is not one, and writes only the tokens it changed", () => {
    const r = resolveTheme("editorial", { bg: "red; } body { display: none", accent2: "url(x)", surface: "#12345", accent: "" });
    expect(r.vars).toEqual({ light: {}, dark: {} });
    expect(r.accentPair).toBeNull();
    for (const v of [...Object.values(resolveTheme("soft", { bg: "#123456", accent2: "#abcdef" }).vars.light)]) expect(v).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("the faces", () => {
  it("are only those the look allows, and never a script face as text", () => {
    for (const look of LOOK_IDS) {
      const { heading, text } = LOOK_THEMES[look].faces;
      for (const face of text) expect(FACES[face].script, `${look} ${face}`).toBe(false);
      for (const face of Object.keys(FACES)) {
        expect(allowedFace(look, "heading", face), `${look} heading ${face}`).toBe(heading.includes(face as never) ? face : null);
        expect(allowedFace(look, "text", face), `${look} text ${face}`).toBe(text.includes(face as never) && !FACES[face as keyof typeof FACES].script ? face : null);
      }
    }
  });

  it("refuses a face outside the look's list, and anything that is no face", () => {
    expect(allowedFace("workshop", "heading", "pacifico")).toBeNull();
    expect(allowedFace("soft", "text", "pacifico")).toBeNull();
    expect(allowedFace("soft", "heading", "pacifico")).toBe("pacifico");
    expect(allowedFace("editorial", "text", "nunito")).toBeNull();
    expect(allowedFace("poster", "heading", "Comic Sans; } *{")).toBeNull();
    expect(allowedFace("poster", "heading", "constructor")).toBeNull();
    const r = resolveTheme("workshop", { headingFace: "fraunces", textFace: "serif" });
    expect(r.faces).toEqual({ heading: null, text: "serif" });
    expect(r.common).toEqual({ "--font-text": FACES.serif.stack });
  });

  it("set the headings and the display face together, and the text apart", () => {
    const r = resolveTheme("soft", { headingFace: "pacifico", textFace: "nunito" });
    expect(r.common).toEqual({ "--font-display": FACES.pacifico.stack, "--font-heading": FACES.pacifico.stack, "--font-text": FACES.nunito.stack });
  });
});

describe("the corners", () => {
  it("are one of three shapes, as the four radius tokens", () => {
    expect(resolveTheme("poster", { shape: "square" }).common).toEqual(SHAPE_RADII.square);
    expect(resolveTheme("poster", { shape: "round" }).common).toEqual(SHAPE_RADII.round);
    expect(resolveTheme("poster", { shape: "blob" }).common).toEqual({});
  });
});

describe("the home page's sections", () => {
  it("are the shop's order while the owner set none", () => {
    expect(sectionsShown(undefined)).toEqual(["hero", "categories", "featured", "benefits", "story"]);
    expect(sectionsShown([])).toEqual(["hero", "categories", "featured", "benefits", "story"]);
  });

  it("follow the owner's order, leave out what they switched off, and add what they never placed", () => {
    const order = [
      { section: "story", shown: true },
      { section: "hero", shown: true },
      { section: "featured", shown: false },
      { section: "story", shown: false },
      { section: "newsletter", shown: true },
    ];
    expect(sectionsShown(order)).toEqual(["story", "hero", "categories", "benefits"]);
    expect(sectionList(order).map((r) => r.section)).toEqual(["story", "hero", "featured", "categories", "benefits"]);
  });
});
