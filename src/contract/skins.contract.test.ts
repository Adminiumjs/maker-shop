/**
 * A SHOP'S OWN SKIN, ON A BUILT ADMINIUM.
 *
 * One engine, the shop on two databases (two studios), two different
 * `local-…-skin` packages uploaded as an owner uploads them:
 *  - each install's config hands out its own skin, and each file route serves
 *    only its own files at its own pin;
 *  - Studio says which shop wears which skin;
 *  - the hostile packages never reach a shopper: a catalogue key under
 *    another publisher, an SVG, a path out of the package, an input field, a
 *    skin for another contract, a second skin on one shop;
 *  - in a real browser the skinned shop draws the skin's slots with the shop's
 *    own controls whole, the legal band after the footer, the checkout bare,
 *    the basket a rules screen, and `?skin=off` draws Workshop; a skin that
 *    hides the basket gets Workshop's header instead;
 *  - the first studio wears Fernlight made a 1.1 skin (`fernlight-home.ts`):
 *    with its home page's sections on, the announcement and the home page are
 *    the skin's, the featured pieces its reused card; the second wears it as
 *    the 1.0 skin it ships as, and the kit fits it to 1.1.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface` (the customer build carries the contract and the kit).
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fernlightHome, fernlightHomeManifest, HOME_CSS } from "./fernlight-home.ts";
import { addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, skinBundle, type Bundle, type Engine, type Server } from "../testing/contract-harness.ts";

const built = existsSync(join(__dirname, "..", "..", "dist-surface", "maker", "customer", "skin-contract.json"));
const why = missing() ?? missingAddOn("customiser") ?? (built ? null : "no built customer surface with its skin contract (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the skins contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5520);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const CLOCK = Date.parse("2026-11-30T10:00:00Z");

type Json = Record<string, unknown>;
type Apps = { apps: { key: string; slug?: string; connectionName?: string | null }[] };
const edit = (files: Record<string, Buffer>, path: string, change: (doc: Json) => void) => {
  const doc = JSON.parse((files[path] as Buffer).toString("utf8")) as Json;
  change(doc);
  files[path] = Buffer.from(JSON.stringify(doc));
};
/** Fernlight under another key and name: the second studio's own skin. */
const renamed = (key: string, name: string) => (files: Record<string, Buffer>) => {
  edit(files, "manifest.json", (m) => {
    m["key"] = key;
    m["name"] = name;
  });
  edit(files, "skin.json", (s) => {
    s["name"] = name;
  });
};
/** Fernlight made a 1.1 skin: the announcement and the home page's slots, and their CSS. */
const homeOf = (files: Record<string, Buffer>) => {
  edit(files, "skin.json", (s) => Object.assign(s, fernlightHome(s)));
  edit(files, "manifest.json", (m) => Object.assign(m, fernlightHomeManifest(m)));
  for (const [file, { css }] of Object.entries(HOME_CSS)) files[file] = Buffer.from(css);
};
const assets = (m: Json) => ((m["addOn"] as Json)["skin"] as { assets: string[] }).assets;

describe.skipIf(why !== null)(`a studio's own skin on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let customiser: Bundle & { key: string; version: string };
      let app: Bundle & { key: string; version: string };
      const db: Record<string, string> = {};
      const slugs: Record<string, string> = {};

      const upload = async (bundle: { buffer: Buffer; integrity: string }) => staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
      const installSkin = (key: string, connectionId: string) => staff.post("/api/v1/add-ons", { key, version: "1.0.0", attachTo: ["maker"], connectionId });

      /** The shop on a database of its own, named `name`; its address's slug. */
      async function shop(name: string): Promise<string> {
        const file = join(tmpdir(), `maker-skins-${engine}-${name}-${String(PORT_BASE)}.db`);
        rmSync(file, { force: true });
        writeFileSync(file, "");
        db[name] = ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        const body = { key: app.key, version: app.version, connectionId: db[name] };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: customiser.key, version: customiser.version }] }));
        slugs[name] = ok(await staff.get<Apps>("/api/v1/apps")).apps.find((a) => a.key === "maker" && a.connectionName === name)?.slug ?? "";
        return slugs[name]!;
      }
      const at = (name: string) => (slugs[name] === "" ? "/apps/maker/customer/" : `/apps/maker/${slugs[name]}/customer/`);

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, CLOCK, { database: `maker_skins_${engine}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        customiser = addOnBundle("customiser");
        const stagedAddOn = await upload(customiser);
        if (![200, 201].includes(stagedAddOn.status)) throw new Error(`add-on upload: ${JSON.stringify(stagedAddOn.body).slice(0, 600)}`);
        app = appBundle({ built: true });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        await shop("fern");
        // Birch Row's pieces in the first studio's shop, so its cards draw (while it is the only install).
        await addSample(staff);
        await shop("moss");
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        // The first studio's home page on, its words the sample's: what the 1.1 skin draws.
        const settings = ok(await staff.get<{ data: { id: number | string }[] }>(`/api/v1/data/${db["fern"]!}/maker_settings?limit=1`)).data[0]!;
        ok(await staff.patch(`/api/v1/data/${db["fern"]!}/maker_settings/${String(settings.id)}`, { values: { home_sections: true } }));
        ok(await upload(skinBundle("skins/fernlight", homeOf)));
        ok(await upload(skinBundle("skins/fernlight", renamed("local-moss-skin", "Moss"))));
        ok(await installSkin("local-fernlight-skin", db["fern"]!));
        ok(await installSkin("local-moss-skin", db["moss"]!));
      }, 480_000);

      afterAll(async () => {
        await server?.stop();
      });

      const config = async (path: string) => ok(await new Caller(server.base).get<{ skin?: { key: string; base: string } }>(path));

      it("hands each studio's shop its own skin, and serves each only its own files", async () => {
        const fern = (await config(`${at("fern")}surface-config.json`)).skin;
        const moss = (await config(`${at("moss")}surface-config.json`)).skin;
        expect(fern?.key).toBe("local-fernlight-skin");
        expect(moss?.key).toBe("local-moss-skin");
        const read = async (url: string) => fetch(`${server.base}${url}`);
        expect(((await (await read(`${fern!.base}skin.json`)).json()) as Json)["name"]).toBe("Fernlight");
        expect(((await (await read(`${moss!.base}skin.json`)).json()) as Json)["name"]).toBe("Moss");
        const font = await read(`${fern!.base}fonts/archivo.woff2`);
        expect([font.status, font.headers.get("content-type"), font.headers.get("x-content-type-options")]).toEqual([200, "font/woff2", "nosniff"]);
        // One studio's pin on the other's path, and a file the package doesn't serve: nothing.
        expect((await read(`${at("moss")}_skin/${fern!.base.split("/_skin/")[1]!}skin.json`)).status).toBe(404);
        expect((await read(`${fern!.base}manifest.json`)).status).toBe(404);
      });

      it("says in Studio which shop wears which skin", async () => {
        const fern = ok(await staff.get<{ shops: { wears: boolean; slug: string }[] }>("/api/v1/add-ons/local-fernlight-skin/skin"));
        expect(fern.shops).toEqual([expect.objectContaining({ wears: true, slug: slugs["fern"] })]);
        const moss = ok(await staff.get<{ shops: { wears: boolean; slug: string }[] }>("/api/v1/add-ons/local-moss-skin/skin"));
        expect(moss.shops).toEqual([expect.objectContaining({ wears: true, slug: slugs["moss"] })]);
      });

      it("never lets a hostile package reach a shopper", async () => {
        // A catalogue key under Adminium's name, from a file: refused, nothing kept.
        const squat = await upload(
          skinBundle("skins/fernlight", (f) =>
            edit(f, "manifest.json", (m) => {
              m["key"] = "inventory";
              m["publisher"] = { id: "adminium", name: "Adminium" };
            }),
          ),
        );
        expect([squat.status, squat.details["reason"]]).toEqual([422, "UPLOAD_NOT_LOCAL"]);
        // An SVG, and a path out of the package: the manifest is refused.
        const svg = await upload(
          skinBundle("skins/fernlight", (f) => {
            renamed("local-svg-skin", "Svg")(f);
            f["img/logo.svg"] = Buffer.from("<svg onload=alert(1)/>");
            edit(f, "manifest.json", (m) => assets(m).push("img/logo.svg"));
          }),
        );
        expect(svg.status).toBe(422);
        const climb = await upload(
          skinBundle("skins/fernlight", (f) => {
            renamed("local-climb-skin", "Climb")(f);
            edit(f, "manifest.json", (m) => assets(m).push("../manifest.json"));
          }),
        );
        expect(climb.status).toBe(422);
        // A second skin on a shop that wears one (from Adminium 0.3.83, one per customer surface): attached, and the
        // shop keeps wearing the first one attached until a surface picks the second.
        ok(await upload(skinBundle("skins/fernlight", renamed("local-second-skin", "Second"))));
        const second = await installSkin("local-second-skin", db["fern"]!);
        expect(second.status).toBe(200);
        expect((await config(`${at("fern")}surface-config.json`)).skin?.key).toBe("local-fernlight-skin");
        // A skin for another major: refused at attach, by the contract the shop speaks.
        await shop("inputs");
        ok(
          await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed("local-future-skin", "Future")(f);
              edit(f, "manifest.json", (m) => {
                ((m["addOn"] as Json)["skin"] as Json)["of"] = { app: "maker", contract: "2.0" };
              });
            }),
          ),
        );
        const future = await installSkin("local-future-skin", db["inputs"]!);
        expect(future.status).toBe(422);
        expect(JSON.stringify(future.body)).toContain("SKIN_CONTRACT");
        // An input field in a block: the package installs, and the shop never serves it.
        ok(
          await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed("local-input-skin", "Input")(f);
              edit(f, "skin.json", (s) => {
                ((s["slots"] as Json)["header"] as { c: unknown[] }).c.push({ t: "input", name: "card" });
              });
            }),
          ),
        );
        ok(await installSkin("local-input-skin", db["inputs"]!));
        expect((await config(`${at("inputs")}surface-config.json`)).skin).toBeUndefined();
        const state = ok(await staff.get<{ shops: { wears: boolean; problems: { path: string; message: string }[] }[] }>("/api/v1/add-ons/local-input-skin/skin"));
        expect(state.shops[0]?.wears).toBe(false);
        expect(state.shops[0]?.problems.some((p) => p.message.includes('block type "input"'))).toBe(true);
      });

      it("draws the skin in a real browser, keeps the shop's controls whole, and steps aside where it must", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          const errors: string[] = [];
          const said: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          page.on("console", (m) => said.push(`${m.type()}: ${m.text()}`));
          await page.goto(`${server.base}${at("fern")}`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 15_000 }).catch(async (e: unknown) => {
            // What the page said and drew, so a failure here names its cause.
            throw new Error(`${String(e)}\nconsole: ${said.join(" | ").slice(0, 2000)}\nerrors: ${errors.join(" | ")}\nbody: ${(await page.locator("body").innerHTML()).slice(0, 1500)}`);
          });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-fernlight-skin");
          for (const host of ["basket", "search", "nav", "theme"]) expect(await page.locator(`[data-kit-slot="header"] .kit-host[data-kit-host="${host}"]`).isVisible(), host).toBe(true);
          expect(await page.locator("[data-kit-band]").isVisible()).toBe(true);
          // The legal band is the shop's own, after the footer's slot and outside it.
          expect(await page.evaluate(() => document.querySelector("[data-kit-band]")!.closest("[data-kit-slot]") === null)).toBe(true);
          // The skin's colours reached the page; the guard's containment holds.
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toBe("#1f4b36");
          expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-kit-slot="header"]')!).contain)).toContain("paint");
          // The home page and the announcement are the 1.1 skin's, the featured pieces its reused card.
          for (const slot of ["announcement", "home.hero", "home.categories", "home.featured", "home.benefits", "home.story"]) {
            await page.waitForSelector(`[data-kit-slot="${slot}"]`, { timeout: 15_000 });
          }
          expect(await page.locator('[data-kit-slot="home.featured"] [data-kit-slot="product.card"]').count()).toBe(4);
          expect(await page.locator('[data-kit-slot="home.hero"] h1').textContent()).toBe("Made after you order it");
          expect(await page.locator('[data-kit-slot="announcement"]').textContent()).toContain("Order by 17:00 and we start it the same studio day.");
          expect(await page.locator('[data-kit-slot="announcement"] a').getAttribute("href")).toMatch(/\/postage$/);
          // A category's tile opens the catalogue standing on it.
          expect(await page.locator('[data-kit-slot="home.categories"] a').first().getAttribute("href")).toMatch(/\/pieces\?category=coasters$/);
          // Every piece's card is the skin's, at the catalogue's own address.
          await page.goto(`${server.base}${at("fern")}pieces`);
          await page.waitForSelector('[data-kit-slot="product.card"]', { timeout: 15_000 });
          expect(await page.locator('[data-kit-slot="product.card"]').count()).toBeGreaterThan(3);
          expect(await page.locator('[data-kit-slot^="home."]').count()).toBe(0);
          // The shop without its skin: Workshop.
          await page.goto(`${server.base}${at("fern")}?skin=off`);
          await page.waitForSelector(".sh-header", { timeout: 15_000 });
          expect(await page.locator("[data-kit-slot]").count()).toBe(0);
          // A legal page is a rules screen: the skin's own text page never draws there, the shop's does, Print and all.
          await page.goto(`${server.base}${at("fern")}terms`);
          await page.waitForSelector(".lg-page .lg-print", { timeout: 15_000 });
          expect(await page.locator('[data-kit-slot="page.text"]').count()).toBe(0);
          // The basket is a rules screen: only the header and footer draw from the skin; the announcement is the shop's own.
          await page.goto(`${server.base}${at("fern")}basket`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 15_000 });
          expect(await page.locator("[data-kit-rules-main]").count()).toBe(1);
          await page.waitForSelector(".sh-announce", { timeout: 15_000 });
          expect(await page.locator('[data-kit-slot="announcement"]').count()).toBe(0);
          // The checkout is bare: no slot of the skin's draws there, and no announcement.
          await page.goto(`${server.base}${at("fern")}checkout`);
          await page.waitForSelector(".sh-header", { timeout: 15_000 });
          await page.waitForSelector(".sh-loading", { state: "detached", timeout: 15_000 });
          expect(await page.locator("[data-kit-slot]").count()).toBe(0);
          expect(await page.locator(".sh-announce").count()).toBe(0);
          // The second studio's shop wears its own, a 1.0 skin on the 1.1 shop.
          await page.goto(`${server.base}${at("moss")}`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 15_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-moss-skin");
          expect((await config(`${at("moss")}surface-config.json`)).skin).toMatchObject({ key: "local-moss-skin" });
          // A skin that hides the block holding the basket: the header draws the shop's own, never a shop without a basket.
          await shop("hide");
          ok(
            await upload(
              skinBundle("skins/fernlight", (f) => {
                renamed("local-hide-skin", "Hide")(f);
                f["css/header.css"] = Buffer.from(`${(f["css/header.css"] as Buffer).toString("utf8")}\n.tools{display:none}\n`);
              }),
            ),
          );
          ok(await installSkin("local-hide-skin", db["hide"]!));
          await page.goto(`${server.base}${at("hide")}`);
          await page.waitForSelector('[data-kit-slot="footer"]', { timeout: 15_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-hide-skin");
          expect(await page.locator('[data-kit-slot="header"]').count()).toBe(0);
          expect(await page.locator(".sh-header .sh-basket-button").isVisible()).toBe(true);
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 180_000);
    });
  });
});
