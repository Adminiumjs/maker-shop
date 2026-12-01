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
    expect(lookOf("soft", "")).toBe("soft");
    expect(lookOf(null, "")).toBe("workshop");
    expect(lookOf("brutal", "")).toBe("workshop");
  });

  it("takes the address's look only in the demo, and only one the shop has", () => {
    expect(lookOf("soft", "?look=poster")).toBe(DEMO ? "poster" : "soft");
    expect(lookOf("soft", "?look=brutal")).toBe("soft");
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
