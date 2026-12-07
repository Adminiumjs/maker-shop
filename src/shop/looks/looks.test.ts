/**
 * THE LOOK THE SHOP WEARS: the studio's choice of a built-in look, Workshop
 * when it chose none or something the shop does not have, and in the demo a
 * look the address asks for.
 */
import { describe, expect, it } from "vitest";

import { DEMO } from "../../surface.ts";
import { LOOK_IDS, lookFor, lookOf } from "./index.ts";

describe("the look", () => {
  it("is the studio's choice, or Workshop", () => {
    expect(lookOf("soft", null, "")).toBe("soft");
    expect(lookOf(null, null, "")).toBe("workshop");
    expect(lookOf("brutal", null, "")).toBe("workshop");
  });

  it("takes the address's look only in the demo, and only one the shop has", () => {
    expect(lookOf("soft", null, "?look=poster")).toBe(DEMO ? "poster" : "soft");
    expect(lookOf("soft", null, "?look=brutal")).toBe("soft");
  });

  it("has an entry for every look the manifest offers", () => {
    for (const id of LOOK_IDS) expect(lookFor(id).drawings, id).toBeDefined();
  });
});

describe("each look's grounds", () => {
  it("are the colours its tokens.css sets, so the owner's accent is held to what the page draws", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    for (const id of LOOK_IDS.filter((l) => l !== "workshop")) {
      const css = readFileSync(join(process.cwd(), `src/shop/looks/${id}/tokens.css`), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      const block = (selector: string) => {
        const out: Record<string, string> = {};
        for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (m[1]!.trim() === selector) for (const d of m[2]!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[d[1]!] = d[2]!.trim();
        return out;
      };
      const light = block(`:root[data-look="${id}"]`);
      const dark = { ...light, ...block(`:root[data-look="${id}"][data-theme="dark"]`) };
      const pick = (t: Record<string, string>) => Object.fromEntries(["--accent-fg", "--bg", "--surface", "--surface-2", "--surface-3"].map((k) => [k, t[k]]));
      expect(lookFor(id).grounds, id).toEqual({ light: pick(light), dark: pick(dark) });
    }
  });
});

describe("each look's theme facts", () => {
  it("are the colours and accent pair its tokens.css sets, so the theme layer holds an owner's colours to what the page draws", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { LOOK_THEMES, THEME_TOKENS } = await import("../../theme/looks.ts");
    const blocks = (path: string) => {
      const css = readFileSync(join(process.cwd(), path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      const out = new Map<string, Record<string, string>>();
      for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const at = out.get(m[1]!.trim()) ?? {};
        for (const d of m[2]!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) at[d[1]!] = d[2]!.trim();
        out.set(m[1]!.trim(), at);
      }
      return out;
    };
    for (const id of LOOK_IDS) {
      const [path, light, dark] = id === "workshop" ? ["src/styles/tokens.css", ":root", ':root[data-theme="dark"]'] : [`src/shop/looks/${id}/tokens.css`, `:root[data-look="${id}"]`, `:root[data-look="${id}"][data-theme="dark"]`];
      const b = blocks(path);
      const l = b.get(light)!;
      const d = { ...l, ...b.get(dark) };
      const pick = (t: Record<string, string>) => Object.fromEntries(THEME_TOKENS.map((k) => [k, t[k]]));
      expect(LOOK_THEMES[id].tokens, id).toEqual({ light: pick(l), dark: pick(d) });
      const pair = { ...b.get(":root"), ...b.get(`:root:where([data-look="${id}"])`), ...l };
      expect(LOOK_THEMES[id].accent, id).toEqual({ light: pair["--accent-light"], dark: pair["--accent-dark"] });
      expect(lookFor(id).faces, id).toBe(LOOK_THEMES[id].faces);
    }
  });
});
