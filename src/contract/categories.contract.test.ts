/**
 * A STUDIO ON 0.2.10 TAKES THE SHOP'S OWN CATEGORIES.
 *
 * Until 0.2.10 a product's category is a closed list of six crafts
 * (`products.category`). The released 0.2.10 manifest (kept in `released/`)
 * is installed with the Customiser on a BUILT Adminium, on SQLite, Postgres
 * and MySQL, its sample added, and one product added by hand. Then this
 * checkout's manifest, packed as the next release, is staged and the app
 * updated in place.
 *
 * The update (the table's `retired` column) makes the old column optional,
 * writes the six crafts as the shop's first categories, in the updating
 * person's language and Birch Row's order, and files every product under the
 * one its old value named: the sample's and the one added by hand. A product
 * made after the update needs no category. The shop's door reads the
 * categories, and its filter offers each one a product is filed under.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise. Its ports start at
 * `CONTRACT_PORT_BASE` (4950), three an engine.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { STARTER_CATEGORIES } from "../manifest/categories.ts";
import { inCategory, shopCategories } from "../shop/categories.ts";
import { AdminiumShop } from "../shop/door.ts";
import { addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, type Server } from "../testing/contract-harness.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";

const why = missing() ?? missingAddOn("customiser");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the categories contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4950);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 16:40 on Thursday 6 August 2026 in Settle (British Summer Time), the sample's moment. */
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const FROM = "0.2.10";
/** The released 0.2.10's own manifest and sample, kept beside this test: read the same in a shallow CI checkout. */
const FROM_MANIFEST = readFileSync(join(REPO, "src", "contract", "released", `maker-${FROM}.manifest.json`), "utf8");
const FROM_SEEDS = join(REPO, "src", "contract", "released", `seeds-${FROM}`);

/** This checkout's manifest, as the release after 0.2.10 (the release stamps its number). */
const TO_MANIFEST = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  return manifest.version === FROM ? JSON.stringify({ ...manifest, version: "0.2.11" }, null, 2) : MANIFEST_TEXT;
})();

type Row = Record<string, unknown> & { id: number | string };

describe(`the released ${FROM} manifest kept beside the categories contract`, () => {
  it(`says it is ${FROM}, and files a product under the closed list of six`, () => {
    const manifest = JSON.parse(FROM_MANIFEST) as { version: string; requiredSchema: { tables: { ref: string; columns: { ref: string; enum?: string[] }[] }[] } };
    expect(manifest.version).toBe(FROM);
    const products = manifest.requiredSchema.tables.find((t) => t.ref === "products")!;
    expect(products.columns.find((c) => c.ref === "category")?.enum).toEqual(["coasters", "signs", "keyrings", "pots", "desk", "mugs"]);
  });
});

describe.skipIf(why !== null)(`a studio on ${FROM} updated to the shop's own categories${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      /** Each product's old category, by its key, as 0.2.10 held it. */
      let oldCategory: Map<string, string>;
      const rows = async (ref: string): Promise<Row[]> => {
        const out: Row[] = [];
        for (let offset = 0; ; offset += 200) {
          const page = ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/maker_${ref}?limit=200&offset=${String(offset)}`)).data;
          out.push(...page);
          if (page.length < 200) return out;
        }
      };
      const stage = async (manifest: string) => {
        const app = appBundle({ manifest, ...(manifest === FROM_MANIFEST ? { seeds: FROM_SEEDS } : {}) });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        return app;
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, THURSDAY - 60_000, { database: `maker_categories_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `maker-categories-contract-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "birch-row", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const addOn = addOnBundle("customiser");
        const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
        if (![200, 201].includes(stagedAddOn.status)) throw new Error(`add-on upload: ${JSON.stringify(stagedAddOn.body).slice(0, 600)}`);
        const app = await stage(FROM_MANIFEST);
        expect(app.version).toBe(FROM);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [addOn.key] })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: addOn.key, version: addOn.version }] }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(THURSDAY, true);
        await addSample(staff);
        await server.setClock(THURSDAY);
        // On 0.2.10: the owner adds a mug of their own on the dashboard, filed under the closed list.
        ok(await staff.post(`/api/v1/data/${connectionId}/maker_products`, { values: { code: "mug-tall", name: "Tall stoneware mug", category: "mugs", unit: "each", price: "36.00", machine_kind: "kiln" } }), 201);
        oldCategory = new Map((await rows("products")).map((p) => [String(p.id), String(p["category"])]));
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it(`holds every product under one of the six on ${FROM}, the one added by hand among them`, () => {
        expect(oldCategory.size).toBeGreaterThan(20);
        expect(new Set(oldCategory.values())).toEqual(new Set(STARTER_CATEGORIES.map((c) => c.slug)));
      });

      it(`updates in place from ${FROM}`, async () => {
        const app = await stage(TO_MANIFEST);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        // The shop reads the categories (wider: `publicWider`), and the studio's roles read them (`roleGrants`): an operator allows both.
        const reply = await staff.post<{ from: string; to: string }>("/api/v1/apps/maker/update", { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual([FROM, app.version]);
      }, 300_000);

      it("writes the six crafts as the shop's first categories, in Birch Row's order and the owner's language", async () => {
        const categories = (await rows("categories")).sort((a, b) => Number(a["position"]) - Number(b["position"]));
        expect(categories.map((c) => [c["slug"], c["name"], Number(c["position"])])).toEqual(STARTER_CATEGORIES.map((c, i) => [c.slug, c.name, i + 1]));
      });

      it("files every product under the category its old value named, the one added by hand too", async () => {
        const slugOf = new Map((await rows("categories")).map((c) => [String(c.id), String(c["slug"])]));
        const products = await rows("products");
        expect(products.length).toBe(oldCategory.size);
        const filed = products.map((p) => [p["code"], p["category_id"] === null ? null : slugOf.get(String(p["category_id"]))]);
        expect(filed).toEqual(products.map((p) => [p["code"], oldCategory.get(String(p.id))]));
        expect(filed.find(([code]) => code === "mug-tall")).toEqual(["mug-tall", "mugs"]);
      });

      it("takes a product made after the update with no category, and one filed under a category the owner adds", async () => {
        ok(await staff.post(`/api/v1/data/${connectionId}/maker_products`, { values: { code: "tote", name: "Printed tote", unit: "each", price: "18.00", machine_kind: "printer" } }), 201);
        const bags = ok(await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/maker_categories`, { values: { name: "Bags", slug: "bags", position: 7 } }), 201).data;
        const filed = ok(await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/maker_products`, { values: { code: "tote-2", name: "Lettered tote", category_id: bags.id, unit: "each", price: "20.00", machine_kind: "printer" } }), 201).data;
        expect(String(filed["category_id"])).toBe(String(bags.id));
      });

      it("lets the shop's door read the categories, and its filter offer each one a product in the shop is filed under", async () => {
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string> }>("/apps/maker/customer/surface-config.json"));
        const originFetch: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          return fetch(input, { ...init, headers });
        };
        const door = new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }) }, { fetch: originFetch });
        const catalogue = await door.catalogue();
        expect(catalogue.categories.map((c) => c.slug)).toEqual([...STARTER_CATEGORIES.map((c) => c.slug), "bags"]);
        expect(shopCategories(catalogue).map((c) => c.slug)).toEqual([...STARTER_CATEGORIES.map((c) => c.slug), "bags"]);
        const mugs = catalogue.products.filter((p) => inCategory(catalogue, p, "mugs")).map((p) => p.code);
        expect(mugs).toEqual(expect.arrayContaining(["mug-stone", "mug-tall"]));
        // The tote filed under nothing is in the shop under Everything alone.
        const tote = catalogue.products.find((p) => p.code === "tote")!;
        expect([tote.categoryId, inCategory(catalogue, tote, "all")]).toEqual([null, true]);
      }, 120_000);
    });
  });
});
