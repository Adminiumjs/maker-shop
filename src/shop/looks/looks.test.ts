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
