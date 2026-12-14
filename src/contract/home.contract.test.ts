/**
 * A STUDIO ON 0.2.11 TAKES THE HOME PAGE, AND KEEPS THE SHOP IT HAD.
 *
 * The released 0.2.11 manifest (kept in `released/`, with its sample)
 * installed with the Customiser on a BUILT Adminium and its sample added; then
 * this checkout's manifest, packed as the next release, staged and the app
 * updated in place, as the operator allows it. The update adds the home
 * page's settings and a piece's "featured" switch, all empty: nothing a
 * shopper sees changes until the owner switches the sections on. The shop
 * reads the settings as Adminium serves them to it, and its address still
 * opens on the catalogue, with no announcement.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise. Its ports start at
 * `CONTRACT_PORT_BASE` (5600), three an engine.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { HOME_SELECT } from "../manifest/public.ts";
import { catalogueFrom } from "../shop/door.ts";
import { sectionsOn } from "../shop/home.ts";
import { announcementProps, storyProps } from "../shop/skin/points.tsx";
import { addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, type Server } from "../testing/contract-harness.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";

const why = missing() ?? missingAddOn("customiser");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the home page's update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5600);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 16:40 on Thursday 6 August 2026 in Settle, the sample's moment. */
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const FROM = "0.2.11";
const FROM_SEEDS = join(REPO, "src", "contract", "released", `seeds-${FROM}`);
const FROM_MANIFEST = readFileSync(join(REPO, "src", "contract", "released", `maker-${FROM}.manifest.json`), "utf8");
/** This checkout's manifest, as the release after 0.2.11 (the release stamps its number). */
const TO_MANIFEST = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  return manifest.version === FROM ? JSON.stringify({ ...manifest, version: "0.2.12" }, null, 2) : MANIFEST_TEXT;
})();
/** The words the shop's own code would show: their keys are enough here. */
const t = ((key: string) => key) as never;

type Row = Record<string, unknown> & { id: number | string };

describe(`the released ${FROM} manifest kept beside the home page's update contract`, () => {
  it(`says it is ${FROM}, and has none of the home page's settings`, () => {
    const manifest = JSON.parse(FROM_MANIFEST) as { version: string; requiredSchema: { tables: { ref: string; columns: { ref: string }[] }[] } };
    expect(manifest.version).toBe(FROM);
    const columns = (ref: string) => manifest.requiredSchema.tables.find((tb) => tb.ref === ref)!.columns.map((c) => c.ref);
    expect(columns("settings").filter((c) => HOME_SELECT.includes(c))).toEqual([]);
    expect(columns("products")).not.toContain("featured");
  });
});

describe.skipIf(why !== null)(`a studio on ${FROM} updated to the home page${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      const rows = async (ref: string): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/maker_${ref}?limit=200`)).data;
      const stage = async (manifest: string) => {
        const app = appBundle({ manifest, ...(manifest === FROM_MANIFEST ? { seeds: FROM_SEEDS } : {}) });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        return app;
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, THURSDAY - 60_000, { database: `maker_home_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `maker-home-contract-${String(PORT_BASE)}.db`);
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
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it(`has no home page on ${FROM}`, async () => {
        const settings = (await rows("settings"))[0]!;
        expect(Object.keys(settings).filter((c) => HOME_SELECT.includes(c))).toEqual([]);
      });

      it(`updates in place from ${FROM}`, async () => {
        const app = await stage(TO_MANIFEST);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await staff.post<{ from: string; to: string }>("/api/v1/apps/maker/update", { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual([FROM, app.version]);
      }, 300_000);

      it("adds the home page's settings and every piece's featured switch, all empty", async () => {
        const settings = (await rows("settings"))[0]!;
        expect(Object.fromEntries(HOME_SELECT.map((c) => [c, settings[c] ?? null]))).toEqual(Object.fromEntries(HOME_SELECT.map((c) => [c, null])));
        const products = await rows("products");
        expect(products.length).toBeGreaterThan(3);
        expect(products.filter((p) => p["featured"] !== null && p["featured"] !== undefined).map((p) => p["code"])).toEqual([]);
      });

      it("serves them to the shop empty, so its address still opens on the catalogue, with no announcement", async () => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; tables?: Record<string, string> }>("/apps/maker/customer/surface-config.json"));
        const shopper = new Caller(server.base, { origin: server.base, authorization: `Bearer ${served.publishableKey}` });
        const read = async (ref: string) => ok(await shopper.get<{ data: Row[] }>(`/api/v1/public/records/${served.tables?.[ref] ?? `maker_${ref}`}`)).data;
        const settings = await read("settings");
        expect(settings[0]).toHaveProperty("home_sections");
        const studio = catalogueFrom({ products: await read("products"), options: [], materials: [], services: [], settings }, () => null, () => null).studio;
        expect(sectionsOn(studio)).toBe(false);
        expect(announcementProps(studio.home, t)).toBeNull();
        expect(storyProps(studio.home, t)).toBeNull();
      });
    });
  });
});
