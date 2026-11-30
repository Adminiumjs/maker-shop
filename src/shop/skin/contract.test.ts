/**
 * THE SHOP'S SKIN CONTRACT, HELD.
 *
 *  - `public/skin-contract.json` is a contract the kit reads, and it says what
 *    the shop's own code does: the same slots, hosts, routes, rules slots and
 *    icons as `props.ts`, `hosts.tsx` and the icon set.
 *  - Every screen the shop routes is named a rules or bare screen, or is a
 *    free one on purpose.
 *  - A minor only adds: every released contract in `skin-contracts/` stays
 *    additive to the current one (the kit's `assertAdditive`).
 *  - The manifest says the contract the build speaks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { contractProblems, parseContract, validateSkin, type SkinContract } from "@adminiumjs/skin-kit";
import { assertAdditive } from "@adminiumjs/skin-kit/testing";
import { describe, expect, it } from "vitest";

import { PIECE_ICONS } from "../parts.tsx";
import { FIXED_ROUTES, HOST_IDS, RULES_SLOTS, SLOT_HOSTS, SLOT_IDS } from "./props.ts";
import { placeOfRoute } from "./routes.ts";

const root = join(__dirname, "..", "..", "..");
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), "utf8"));
const contract = read("public/skin-contract.json") as SkinContract;

/** The screens the shop draws as free ones: its catalogue, a piece, its own pages, and the 404. */
const FREE = ["shop", "product", "search", "postage", "care", "about", "design", "missing"];

describe("the shop's skin contract", () => {
  it("is a contract the kit reads", () => {
    expect(contractProblems(contract)).toEqual([]);
    expect(parseContract(contract).app).toBe("maker");
  });

  it("names what the shop's own code draws", () => {
    expect(Object.keys(contract.slots).sort()).toEqual([...SLOT_IDS].sort());
    expect(Object.keys(contract.hosts).sort()).toEqual([...HOST_IDS].sort());
    for (const id of SLOT_IDS) expect(contract.slots[id]?.hosts ?? [], id).toEqual(SLOT_HOSTS[id] ?? []);
    expect([...contract.rulesSlots].sort()).toEqual([...RULES_SLOTS].sort());
    expect([...contract.routes].sort()).toEqual([...FIXED_ROUTES].sort());
    expect([...(contract.icons ?? [])].sort()).toEqual([...PIECE_ICONS].sort());
  });

  it("resolves every route it lists to a place of the shop's", () => {
    for (const route of contract.routes) expect(placeOfRoute(route), route).not.toBeNull();
    expect(placeOfRoute("product:coast-wal")).toEqual({ view: "product", code: "coast-wal" });
    expect(placeOfRoute("product:../x")).toBeNull();
    expect(placeOfRoute("https://example.com")).toBeNull();
  });

  it("says what kind every routed screen is", () => {
    const views = ["shop", "product", "customise", "basket", "checkout", "confirm", "order", "find", "ask", "problem", "postage", "care", "about", "search", "design", "link", "missing", "legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw"];
    const kebab = (v: string) => v.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    const named = new Set([...contract.screens.rules, ...contract.screens.bare]);
    expect(views.filter((v) => !named.has(kebab(v)) && !FREE.includes(v))).toEqual([]);
    expect(contract.screens.bare).toEqual(["checkout"]);
  });

  it("keeps the legal band and the main content guarded, never a slot or a host", () => {
    expect(contract.guards).toEqual(["[data-kit-band]", "main#main"]);
    expect(Object.keys(contract.slots)).not.toContain("legal");
    expect(Object.keys(contract.hosts)).not.toContain("legal");
  });

  it("only adds within a major", () => {
    for (const file of readdirSync(join(root, "skin-contracts"))) {
      const released = read(join("skin-contracts", file)) as SkinContract;
      if (released.contract.split(".")[0] === contract.contract.split(".")[0]) expect(() => assertAdditive(released, contract), file).not.toThrow();
    }
  });

  it("fits the example skin, Fernlight", () => {
    const manifest = read("skins/fernlight/manifest.json") as { addOn: { attaches: { app: string }[]; skin: { of: { app: string; contract: string }; assets: string[] } } };
    expect(manifest.addOn.skin.of).toEqual({ app: "maker", contract: contract.contract });
    expect(manifest.addOn.attaches).toEqual([{ app: "maker" }]);
    const result = validateSkin(read("skins/fernlight/skin.json"), contract, { files: manifest.addOn.skin.assets });
    expect(result.problems).toEqual([]);
  });

  it("is the contract the manifest says the customer side speaks", () => {
    const manifest = read("manifest.json") as { frontends: { side: string; skin?: { contract: string } }[] };
    expect(manifest.frontends.find((f) => f.side === "customer")?.skin?.contract).toBe(contract.contract);
    expect(manifest.frontends.find((f) => f.side === "staff")?.skin).toBeUndefined();
  });
});
