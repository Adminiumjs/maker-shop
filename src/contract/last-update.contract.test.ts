/**
 * A STUDIO ON MAKER 0.2.13, THE LAST RELEASE, TAKES THIS ONE (product research, not legal advice).
 *
 * The released 0.2.13 manifest (kept beside this test, gzipped, and held to its tag where the checkout has tags)
 * installed with the Customiser on a built Adminium, on SQLite, Postgres and MySQL, its sample added; the studio in
 * the EU, its legal texts published in Studio › Legal texts as version 1; a shopper orders under it through this
 * checkout's own shop build. Then this checkout's manifest staged and the app updated in place, with nothing more to
 * allow than 0.2.13 had but what the review requests add (the Owner's say on Forms & surveys' reviews, the shop's reading of the
 * review settings and the checkout's box; refused without it). The order keeps its legal texts version and the moment it was accepted; the shop still
 * orders under version 1 through the same build.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons checkout are, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5130), three an engine.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumShop, freshClientKey, type ShopServed } from "../shop/door.ts";
import { type Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";
import { sinkMail, type Mail } from "./mail.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";

const why = missing() ?? missingAddOn("customiser");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the last release's update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5130);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 16:40 on Thursday 6 August 2026 in Settle (British Summer Time). */
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const FROM = "0.2.13";
const TEXTS = {
  legal_notice: "Birch Row, Unit 4, Station Yard, Settle",
  terms: "Version one. Every piece is made to order.",
  privacy: "We keep your name and address to send your order.",
  withdrawal_info: "You may withdraw within fourteen days of receiving a piece not made to your design.",
};

const FROM_TEXT = gunzipSync(readFileSync(join(REPO, "src", "contract", "released", `maker-${FROM}.manifest.json.gz`))).toString("utf8");
const TAGGED = (() => {
  try {
    return execFileSync("git", ["-C", REPO, "show", `v${FROM}:manifest.json`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 16 * 1024 * 1024 });
  } catch {
    return null;
  }
})();

describe(`the released ${FROM} manifest kept beside the last release's update contract`, () => {
  it.skipIf(TAGGED === null)(`is the one tagged v${FROM}${TAGGED === null ? " — skipped: this checkout has no tags" : ""}`, () => {
    expect(FROM_TEXT === TAGGED).toBe(true);
  });
  it(`says it is ${FROM}, and this checkout is the release after it`, () => {
    expect((JSON.parse(FROM_TEXT) as { version: string }).version).toBe(FROM);
    expect((JSON.parse(MANIFEST_TEXT) as { version: string }).version).not.toBe(FROM);
  });
});

type Apps = { apps: { key: string; slug?: string; connectionId?: string | null; connectionName?: string | null }[] };

describe.skipIf(why !== null)(`a studio on ${FROM} updated to this checkout${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let shopA = "";
            const slugs: Record<string, string> = {};
      let customiser: ReturnType<typeof addOnBundle>;
      const rows = async (connectionId: string, ref: string): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/maker_${ref}?limit=200`)).data;
      const change = async (connectionId: string, ref: string, id: unknown, values: Row) => ok(await staff.patch(`/api/v1/data/${connectionId}/maker_${ref}/${String(id)}`, { values }));
      const names: Record<string, string> = {};
      const at = (connectionId: string) => (slugs[connectionId] === "" ? "/apps/maker/customer/" : `/apps/maker/${slugs[connectionId]!}/customer/`);
      const originFetch: typeof fetch = (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("origin", server.base);
        return fetch(input, { ...init, headers });
      };
      /** A shopper's browser on one studio's shop: this checkout's own build, reading that install's config. */
      const browser = async (connectionId: string) => {
        const served = ok(await new Caller(server.base).get<ShopServed & Record<string, unknown>>(`${at(connectionId)}surface-config.json`));
        const { readShop } = await import("../shop/served.ts");
        const read = await readShop({ base: `${server.base}${at(connectionId)}`, fetchImpl: originFetch, baked: {}, origin: server.base });
        if (read === null || read === "closed") throw new Error(`no shop at ${at(connectionId)}: ${JSON.stringify(served).slice(0, 400)}`);
        return new AdminiumShop({ ...read, baseUrl: server.base }, { fetch: originFetch });
      };
      const mailTo = (address: string, match: RegExp) =>
        until(async () => (await sinkMail(server.sink)).filter((m: Mail) => m.to.includes(address) && match.test(`${m.subject}\n${m.text}`)).at(-1), `an e-mail to ${address} matching ${String(match)}`, 90_000);
      /** The studio publishes its texts in Studio › Legal texts, as Adminium keeps them from 0.2.13. */
      const publish = async (connectionId: string, texts: Record<string, string>) => {
        const one = `?connectionId=${encodeURIComponent(connectionId)}`;
        for (const [kind, body] of Object.entries(texts)) ok(await staff.put(`/api/v1/legal/apps/maker/drafts/${kind}${one}`, { body }));
        ok(await staff.post(`/api/v1/legal/apps/maker/publish${one}`, {}));
      };
      /** One order, through the shop: a piece, the first post, the shopper. */
      const order = async (connectionId: string, email: string) => {
        const shop = await browser(connectionId);
        const catalogue = await shop.catalogue();
        useShop.setState({ catalogue });
        const p = catalogue.products.find((x) => !x.takesLettering && x.baseId === null) ?? catalogue.products[0]!;
        const first = (kind: string) => catalogue.options.filter((o) => String(o.productId) === String(p.id) && o.kind === kind)[0]?.id ?? null;
        const line: BasketLine = { id: "l1", productId: p.id, qty: 1, materialId: first("material"), sizeId: first("size"), finishId: first("finish"), lettering: null, design: null, features: [] };
        const body = orderBody({ name: "Jana Novák", email, address_line1: "12 Mill Lane", town: "Settle", postcode: "BD24 9AA", may_email: false, language: "en-US", service_id: catalogue.services[0]!.id }, [line]);
        const quoted = await shop.quote(body);
        const placed = await shop.place(body, freshClientKey(), String(quoted.order["total"])).catch((error: unknown) => {
          throw new Error(`refused: ${JSON.stringify((error as { refused?: unknown }).refused ?? String(error)).slice(0, 800)}`);
        });
        const stored = (await rows(connectionId, "orders")).find((o) => String(o["id"]) === String(placed.order["id"]))!;
        return { catalogue, body, stored };
      };
      const sqliteConnection = async (name: string) => {
        const file = join(tmpdir(), `maker-last-update-${engine}-${name}-${String(PORT_BASE)}.db`);
        rmSync(file, { force: true });
        writeFileSync(file, "");
        const id = ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        names[id] = name;
        return id;
      };
      const install = async (connectionId: string) => {
        const body = { key: "maker", version: FROM, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [customiser.key] })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: customiser.key, version: customiser.version }] }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        slugs[connectionId] = ok(await staff.get<Apps>("/api/v1/apps")).apps.find((a) => a.key === "maker" && a.connectionName === names[connectionId])?.slug ?? "";
        await server.setClock(THURSDAY, true);
        const { jobId } = ok(await staff.post<{ jobId: string }>(`/api/v1/apps/maker/sample-data?connectionId=${encodeURIComponent(connectionId)}`));
        await until(async () => {
          const job = ok(await staff.get<{ data: { status: string; lastError: string | null } }>(`/api/v1/jobs/${encodeURIComponent(jobId)}`)).data;
          if (job.status === "succeeded") return true;
          if (job.status === "failed" || job.status === "cancelled") throw new Error(`the sample's job ${job.status}: ${String(job.lastError)}`);
          return undefined;
        }, "the sample's job to finish", 240_000);
        await server.setClock(THURSDAY);
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, THURSDAY - 60_000, { database: `maker_last_update_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") shopA = await sqliteConnection("birch-row");
        else {
          shopA = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
          names[shopA] = "northwind";
        }
        customiser = addOnBundle("customiser");
        const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(customiser.integrity)}`, customiser.buffer);
        if (![200, 201].includes(stagedAddOn.status)) throw new Error(`add-on upload: ${JSON.stringify(stagedAddOn.body).slice(0, 600)}`);
        const app = appBundle({ manifest: FROM_TEXT });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        await install(shopA);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
      });

      let oldOrder: Row;

      it(`on ${FROM}: the studio publishes its texts in Adminium as version 1, and a shopper orders under them`, async () => {
        const settings = (await rows(shopA, "settings"))[0]!;
        // A studio in the EU: the withdrawal parts are on.
        await change(shopA, "settings", settings["id"], { home_country: "DE" });
        await publish(shopA, TEXTS);
        const placed = await order(shopA, "first.order@birch-row-shoppers.dev");
        expect(placed.catalogue.studio).toMatchObject({ legalFromAdminium: true, legalVersion: 1, legalColumn: "legal_version" });
        oldOrder = placed.stored;
        expect(String(oldOrder["legal_version"])).toMatch(/^lgv_/);
      }, 300_000);

      it(`updates in place from ${FROM}, asking only what the review requests add`, async () => {
        const app = appBundle({ manifest: MANIFEST_TEXT });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>(`/api/v1/apps/plan?connectionId=${encodeURIComponent(shopA)}`, { key: app.key, version: app.version, connectionId: shopA })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        // The review requests give the Owner Forms & surveys' reviews to moderate, and the shop three settings to read (asking,
        // showing, the review-elsewhere link) and the checkout's "Don't ask me" box: an update asks both, and refuses
        // without them.
        const unasked = await staff.post(`/api/v1/apps/maker/update?connectionId=${encodeURIComponent(shopA)}`, { planChecksum: plan.checksum });
        expect(unasked.status, JSON.stringify(unasked.body).slice(0, 1500)).not.toBe(200);
        expect(JSON.stringify(unasked.body)).toMatch(/forms's \\"reviews\\"|reviews_on/);
        // As the update window sends it: the shop's own access ticked, or the checkout's changed entry waits for a yes.
        const reply = await staff.post<{ from: string; to: string }>(`/api/v1/apps/maker/update?connectionId=${encodeURIComponent(shopA)}`, { planChecksum: plan.checksum, publicAccess: true, roleTables: true, publicWider: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual([FROM, app.version]);
      }, 300_000);

      it("keeps the order's legal texts version and when it was accepted, and orders on under version 1", async () => {
        const kept = (await rows(shopA, "orders")).find((o) => String(o["id"]) === String(oldOrder["id"]))!;
        expect([kept["legal_version"], kept["legal_accepted_at"] ?? null]).toEqual([oldOrder["legal_version"], oldOrder["legal_accepted_at"] ?? null]);
        const placed = await order(shopA, "second.order@birch-row-shoppers.dev");
        expect(placed.catalogue.studio).toMatchObject({ legalFromAdminium: true, legalVersion: 1 });
        expect(placed.stored["legal_version"]).toBe(oldOrder["legal_version"]);
        const mail = await mailTo("second.order@birch-row-shoppers.dev", /Model withdrawal form/);
        expect(mail.text).toContain(TEXTS.terms);
      }, 300_000);
    });
  });
});
