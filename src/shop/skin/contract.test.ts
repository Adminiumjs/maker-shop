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

import { contractProblems, fits, parseContract, validateSkin, type SkinContract } from "@adminiumjs/skin-kit";
import { assertAdditive, contractConformance, diffContracts } from "@adminiumjs/skin-kit/testing";
import { describe, expect, it } from "vitest";

import { fernlightHome, fernlightHomeManifest } from "../../contract/fernlight-home.ts";
import type { TFunction } from "../../i18n/index.tsx";
import { PIECE_ICONS } from "../parts.tsx";
import { FREE_SCREENS, isRulesScreen } from "./kit.tsx";
import { FIXED_ROUTES, HOME_SLOTS, HOST_IDS, RULES_SLOTS, SLOT_HOSTS, SLOT_IDS } from "./props.ts";
import { placeOfRoute } from "./routes.ts";
import { WORDS } from "./slot.tsx";

const root = join(__dirname, "..", "..", "..");
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), "utf8"));
const contract = read("public/skin-contract.json") as SkinContract;

/** Every screen the shop's router draws, by its view's name. */
const VIEWS = ["shop", "pieces", "page", "product", "customise", "basket", "checkout", "confirm", "order", "find", "ask", "problem", "postage", "care", "about", "search", "design", "link", "missing", "legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw", "reviews", "review", "gate"] as const;
const kebab = (v: string) => v.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const t = ((key: string) => key) as unknown as TFunction;

describe("the shop's skin contract", () => {
  it("is a contract the kit reads", () => {
    expect(contractProblems(contract)).toEqual([]);
    expect(parseContract(contract).app).toBe("maker");
  });

  it("names what the shop's own code draws (the kit's conformance check)", () => {
    expect(
      contractConformance(contract, {
        slots: SLOT_IDS,
        hosts: HOST_IDS,
        slotHosts: SLOT_HOSTS as Record<string, readonly string[]>,
        rulesSlots: RULES_SLOTS,
        routes: FIXED_ROUTES,
        icons: PIECE_ICONS,
        words: Object.fromEntries(SLOT_IDS.map((id) => [id, Object.keys(WORDS[id](t))])),
        views: VIEWS.map(kebab),
        free: FREE_SCREENS.map(kebab),
      }),
    ).toEqual([]);
    // Every icon the contract lists is one the shop draws, too.
    expect([...(contract.icons ?? [])].sort()).toEqual([...PIECE_ICONS].sort());
  });

  it("resolves every route it lists to a place of the shop's", () => {
    for (const route of contract.routes) expect(placeOfRoute(route), route).not.toBeNull();
    expect(placeOfRoute("product:coast-wal")).toEqual({ view: "product", code: "coast-wal" });
    expect(placeOfRoute("product:../x")).toBeNull();
    expect(placeOfRoute("https://example.com")).toBeNull();
  });

  it("says what kind every routed screen is, and draws every screen it doesn't list free as a rules screen", () => {
    expect(contract.screens.bare).toEqual(["checkout"]);
    for (const view of VIEWS) expect(isRulesScreen(view), view).toBe(!(FREE_SCREENS as readonly string[]).includes(view));
    // A screen added later and named nowhere keeps the shop's own faces until it is called free.
    expect(isRulesScreen("somethingNew" as never)).toBe(true);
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

  it("fits the example skin, Fernlight, written for 1.0", () => {
    const manifest = read("skins/fernlight/manifest.json") as { addOn: { attaches: { app: string }[]; skin: { of: { app: string; contract: string }; assets: string[] } } };
    expect(manifest.addOn.skin.of.app).toBe("maker");
    expect(fits(contract.contract, manifest.addOn.skin.of.contract)).toBe(true);
    expect(manifest.addOn.attaches).toEqual([{ app: "maker" }]);
    const result = validateSkin(read("skins/fernlight/skin.json"), contract, { files: manifest.addOn.skin.assets });
    expect(result.problems).toEqual([]);
  });

  it("fits Fernlight made a 1.1 skin, with the announcement and the home page drawn", () => {
    const manifest = fernlightHomeManifest(read("skins/fernlight/manifest.json") as Record<string, unknown>) as { addOn: { skin: { assets: string[] } } };
    const result = validateSkin(fernlightHome(read("skins/fernlight/skin.json") as Record<string, unknown>), contract, { files: manifest.addOn.skin.assets });
    expect(result.problems).toEqual([]);
    // …and the same package refused by the 1.0 contract it no longer fits.
    const older = read("skin-contracts/1.0.json") as SkinContract;
    expect(validateSkin(fernlightHome(read("skins/fernlight/skin.json") as Record<string, unknown>), older, { files: manifest.addOn.skin.assets }).ok).toBe(false);
  });

  it("gives each slot the words the contract lists, and lists the home page's slots", () => {
    for (const id of SLOT_IDS) expect(Object.keys(WORDS[id](t)).sort(), id).toEqual([...(contract.slots[id]?.words ?? [])].sort());
    expect(HOME_SLOTS.every((id) => id in contract.slots)).toBe(true);
    expect(contract.routes).toContain("pieces");
    // 1.1 only adds to 1.0: the new slots, the route to the catalogue, the text page's Print button, and the owner's
    // pages (shown at /p/, and given to the header and footer); 1.2 the studio's own lines in the footer, the order button's corner and the per-theme tints;
    // 1.4 the route to every review (its rules screens are not routes, so they show only in the 1.4 test below).
    const changes = diffContracts(read("skin-contracts/1.0.json") as SkinContract, contract);
    expect(changes.filter((c) => c.kind === "breaking")).toEqual([]);
    expect(changes.map((c) => `${c.path} ${c.what}`).sort()).toEqual(['routes "pieces" added', 'routes "reviews" added', "hosts.print added", "pages shows pages at /p/", "slots.header.props.pages added", "slots.footer.props.pages added", "slots.footer.props.contact added", "slots.footer.props.links added", "contractRadius unset became 11px", 'derived.--accent-hover ["--accent","--fg",84] became ["--accent","--fg",{"light":84,"dark":88}]', 'derived.--accent-soft ["--accent","--surface",10] became ["--accent","--surface",{"light":10,"dark":20}]', ...SLOT_IDS.filter((id) => !["header", "footer", "product.card"].includes(id)).map((id) => `slots.${id} added`)].sort());
  });

  it("shows the owner's pages at /p/, in the site format kit 1.3 reads, and resolves a page's route id", () => {
    expect(parseContract(contract).pages).toEqual({ prefix: "/p/", format: 2 });
    expect(contract.kit).toBe("1.3");
    expect(placeOfRoute("page:our-story")).toEqual({ view: "page", code: "our-story" });
    for (const bad of ["page:", "page:Our-Story", "page:a/b", "page:-a", `page:${"a".repeat(81)}`]) expect(placeOfRoute(bad), bad).toBeNull();
  });

  it("takes its pages in the site format and changes nothing else (1.3, kit 1.3): a 1.2 skin fits as it is", () => {
    // 1.3 against 1.2, as released: 1.4 adds more (below).
    const changes = diffContracts(read("skin-contracts/1.2.json") as SkinContract, read("skin-contracts/1.3.json") as SkinContract);
    expect(changes.map((c) => `${c.kind} ${c.path} ${c.what}`)).toEqual(["additive pages.format takes its pages in the site format"]);
    const manifest = fernlightHomeManifest(read("skins/fernlight/manifest.json") as Record<string, unknown>) as { addOn: { skin: { assets: string[] } } };
    expect(validateSkin(fernlightHome(read("skins/fernlight/skin.json") as Record<string, unknown>), contract, { files: manifest.addOn.skin.assets }).problems).toEqual([]);
  });

  it("adds the reviews' two rules screens and their route, and changes nothing else (1.4, plan 91): a 1.3 skin fits as it is", () => {
    expect(contract.contract).toBe("1.4");
    expect(contract.kit).toBe("1.3");
    const changes = diffContracts(read("skin-contracts/1.3.json") as SkinContract, contract);
    expect(changes.every((c) => c.kind === "additive"), JSON.stringify(changes)).toBe(true);
    expect(changes.map((c) => c.path).filter((p) => !/route|screen|rules/.test(p))).toEqual([]);
    expect(contract.routes).toContain("reviews");
    expect(contract.screens.rules).toEqual(expect.arrayContaining(["reviews", "review"]));
    expect(isRulesScreen("reviews")).toBe(true);
    expect(isRulesScreen("review")).toBe(true);
    expect(placeOfRoute("reviews")).toEqual({ view: "reviews", code: null });
    expect(read("skin-contracts/1.4.json")).toEqual(contract);
    const manifest = fernlightHomeManifest(read("skins/fernlight/manifest.json") as Record<string, unknown>) as { addOn: { skin: { assets: string[] } } };
    expect(validateSkin(fernlightHome(read("skins/fernlight/skin.json") as Record<string, unknown>), contract, { files: manifest.addOn.skin.assets }).problems).toEqual([]);
  });

  it("pins the order button's corner and works the tints out per theme, as the shop's own sheets do (1.2, kit 1.2)", () => {
    // Workshop's control corner (`--radius-control` in tokens.css); the shop's own rule hands it to the button under a skin.
    expect(contract.contractRadius).toBe("11px");
    expect(readFileSync(join(root, "src/styles/tokens.css"), "utf8")).toContain("--radius-control: 11px;");
    expect(readFileSync(join(root, "src/shop/shop.css"), "utf8")).toMatch(/:root\[data-kit-skin\] \.kit-contract \{\s*--app-contract-radius: inherit;/);
    expect(contract.derived).toEqual({ "--accent-soft": ["--accent", "--surface", { light: 10, dark: 20 }], "--accent-hover": ["--accent", "--fg", { light: 84, dark: 88 }] });
    // The page titles take no heading level: the 1.1 Fernlight names its sections by their title (`label: "{title}"`),
    // which kit 1.2's heading rule refuses, and an installed skin drawn the same way would go dark.
    expect(contract.slots["home.hero"]?.props["title"]).toEqual({ kind: "text" });
    expect(contract.slots["page.text"]?.props["title"]).toEqual({ kind: "text" });
  });

  it("is the contract the manifest says the customer side speaks", () => {
    const manifest = read("manifest.json") as { frontends: { side: string; skin?: { contract: string } }[] };
    expect(manifest.frontends.find((f) => f.side === "customer")?.skin?.contract).toBe(contract.contract);
    expect(manifest.frontends.find((f) => f.side === "staff")?.skin).toBeUndefined();
  });
});
