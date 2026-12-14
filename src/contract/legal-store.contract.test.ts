/**
 * A STUDIO ON 0.2.12 TAKES THE LEGAL TEXTS INTO ADMINIUM, AND KEEPS WHAT EVERY ORDER WAS SHOWN.
 *
 * The released 0.2.12 manifest (kept beside this test, gzipped, and held to
 * its tag where the checkout has tags) installed with the Customiser on a
 * BUILT Adminium 0.3.86, on SQLite, Postgres and MySQL, its sample added.
 * On 0.2.12 the studio keeps its texts itself (`legal_versions`): the install
 * writes an empty version 1, the owner publishes version 2, a shopper orders
 * under it (this checkout's own shop build, sending the studio's version as
 * an install on 0.2.12 takes it), and the owner publishes version 3. Then this
 * checkout's manifest, as the next release, staged and the app updated in
 * place, as the operator allows it. The update:
 *
 *   - copies the studio's versions into Adminium once, with the SAME NUMBERS,
 *     DATES AND PUBLISHERS (2 and 3; the empty 1 holds nothing to copy), and
 *     leaves the studio's own rows as they were, read only;
 *   - keeps the old order on version 2: a confirmation sent for it after the
 *     update prints version 2's terms, never version 3's;
 *   - and a new order through the same shop build names Adminium's newest,
 *     3, which Adminium keeps and stamps.
 *
 * And on SQLite, TWO INSTALLS ON ONE SERVER (V9): a second studio still on
 * 0.2.12 beside the updated one. One customer build serves both, so the build
 * reads each install's own config: the updated one names Adminium's version,
 * the old one keeps naming its own, and keeps taking orders.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise. Its ports start at
 * `CONTRACT_PORT_BASE` (5100), three an engine.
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
import { addOnBundle, appBundle, boot, Caller, ENGINES, legalStore, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";
import { sinkMail, type Mail } from "./mail.ts";
import { engineAtLeast, MANIFEST_TEXT } from "../testing/contract-release.ts";

const why = missing() ?? missingAddOn("customiser") ?? (engineAtLeast("0.3.86") ? null : "an Adminium before it kept legal texts (0.3.86)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the legal store contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5100);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 16:40 on Thursday 6 August 2026 in Settle (British Summer Time). */
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const FROM = "0.2.12";

const TERMS_2 = "Version two. Every piece is made to order, as these terms say.";
const TERMS_3 = "Version three. Published after the first order, which never agreed to it.";
const WITHDRAWAL = "You may withdraw within fourteen days of receiving a piece not made to your design.";
const NOTICE = "Birch Row Ltd, Unit 4, Station Yard, Settle";
const PRIVACY = "We keep your name and address to send your order.";

/** The released manifest kept beside this test, and the one its tag holds (null in a checkout with no tags, CI's). */
const FROM_TEXT = gunzipSync(readFileSync(join(REPO, "src", "contract", "released", `maker-${FROM}.manifest.json.gz`))).toString("utf8");
const TAGGED = (() => {
  try {
    return execFileSync("git", ["-C", REPO, "show", `v${FROM}:manifest.json`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 16 * 1024 * 1024 });
  } catch {
    return null;
  }
})();

/** This checkout's manifest, as the release after 0.2.12 (the release stamps its number). */
const TO_MANIFEST = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  return manifest.version === FROM ? JSON.stringify({ ...manifest, version: "0.2.13" }, null, 2) : MANIFEST_TEXT;
})();

describe(`the released ${FROM} manifest kept beside the legal store contract`, () => {
  it.skipIf(TAGGED === null)(`is the one tagged v${FROM}${TAGGED === null ? " — skipped: this checkout has no tags" : ""}`, () => {
    expect(FROM_TEXT === TAGGED).toBe(true);
  });
  it(`says it is ${FROM}, keeps its texts itself, and this checkout keeps them in Adminium`, () => {
    const from = JSON.parse(FROM_TEXT) as { version: string; legal?: unknown };
    expect([from.version, from.legal]).toEqual([FROM, undefined]);
    expect((JSON.parse(TO_MANIFEST) as { legal?: unknown }).legal).toBeDefined();
  });
});

type Apps = { apps: { key: string; slug?: string; connectionId?: string | null; connectionName?: string | null }[] };

describe.skipIf(why !== null)(`a studio on ${FROM} takes the legal texts into Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let shopA = "";
      /** The second studio, still on 0.2.12 (SQLite's leg only). */
      let shopB = "";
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
      /** The studio publishes its drafts as its next version, as its 0.2.12 Legal pages do. */
      const publishOwn = async (connectionId: string) => ok(await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/maker_legal_versions`, { values: { status: "published" } }), 201).data;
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
        const file = join(tmpdir(), `maker-legal-store-${engine}-${name}-${String(PORT_BASE)}.db`);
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
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, THURSDAY - 60_000, { database: `maker_legal_store_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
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
        if (engine === "sqlite") {
          shopB = await sqliteConnection("kiln-lane");
          await install(shopB);
        }
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
      });

      let v2: Row;
      let v3: Row;
      let oldOrder: Row;

      it(`on ${FROM}: the studio publishes version 2, a shopper orders under it, and version 3 is published after`, async () => {
        const settings = (await rows(shopA, "settings"))[0]!;
        // A studio in the EU: the withdrawal parts are on.
        await change(shopA, "settings", settings["id"], { home_country: "DE", terms: TERMS_2, withdrawal_info: WITHDRAWAL, legal_notice: NOTICE, privacy: PRIVACY });
        v2 = await publishOwn(shopA);
        expect(Number(v2["version"])).toBe(2);
        const placed = await order(shopA, "first.order@birch-row-shoppers.dev");
        // The install still on 0.2.12 takes the studio's own version: this build names it, and no Adminium number.
        expect(placed.catalogue.studio.legalColumn).toBeNull();
        expect(String(placed.body.values["legal_version_id"])).toBe(String(v2["id"]));
        expect(placed.body.values["legal_version"]).toBeUndefined();
        oldOrder = placed.stored;
        expect(String(oldOrder["legal_version_id"])).toBe(String(v2["id"]));
        await change(shopA, "settings", settings["id"], { terms: TERMS_3 });
        v3 = await publishOwn(shopA);
        expect(Number(v3["version"])).toBe(3);
      }, 300_000);

      it(`updates in place from ${FROM}, the second studio left on ${FROM}`, async () => {
        const app = appBundle({ manifest: TO_MANIFEST });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>(`/api/v1/apps/plan?connectionId=${encodeURIComponent(shopA)}`, { key: app.key, version: app.version, connectionId: shopA })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await staff.post<{ from: string; to: string }>(`/api/v1/apps/maker/update?connectionId=${encodeURIComponent(shopA)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual([FROM, app.version]);
        if (shopB !== "") {
          const apps = ok(await staff.get<{ apps: { key: string; connectionName?: string | null; version: string }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "maker");
          expect(apps.find((a) => a.connectionName === names[shopB])?.version).toBe(FROM);
        }
      }, 300_000);

      it("Adminium holds the studio's versions with the same numbers, dates and publishers; the studio's rows stay as they were", async () => {
        const store = legalStore(staff, shopA);
        const key = (await store.installs()).find((one) => one.connectionId === shopA)!.key;
        const kept = await store.versions(key);
        // The empty version 1 the install wrote holds nothing to copy.
        expect(kept.map((v) => [v.number, v.cause]).sort()).toEqual([
          [2, "import"],
          [3, "import"],
        ]);
        for (const [own, number] of [[v2, 2], [v3, 3]] as const) {
          const copy = kept.find((v) => v.number === number)!;
          expect(copy.publishedAt, `version ${String(number)}'s date`).toBe(new Date(String(own["published_at"])).getTime());
          expect(copy.publishedByName, `version ${String(number)}'s publisher`).toBe(String(own["published_by"]));
        }
        const texts = (await store.version(key, 2))["texts"] as { kind: string; body: string }[];
        expect(Object.fromEntries(texts.map((t) => [t.kind, t.body]))).toEqual({ terms: TERMS_2, withdrawal_info: WITHDRAWAL, legal_notice: NOTICE, privacy: PRIVACY });
        expect(((await store.version(key, 3))["texts"] as { kind: string; body: string }[]).find((t) => t.kind === "terms")?.body).toBe(TERMS_3);
        // The studio's own rows: as they were, and the old order still names its version.
        expect((await rows(shopA, "legal_versions")).map((v) => Number(v["version"])).sort()).toEqual([1, 2, 3]);
        const order = (await rows(shopA, "orders")).find((o) => String(o["id"]) === String(oldOrder["id"]))!;
        expect(String(order["legal_version_id"])).toBe(String(v2["id"]));
        expect(order["legal_version"] ?? null).toBeNull();
      });

      it("keeps the old order on version 2: its confirmation, sent after the update, prints version 2's terms", async () => {
        const to = "first.order@birch-row-shoppers.dev";
        const sent = async () => (await sinkMail(server.sink)).filter((m: Mail) => m.to.includes(to) && /Model withdrawal form/.test(m.text));
        // The confirmation sent when the order came in, on 0.2.12; then the same e-mail again, sent after the update.
        const before = (await until(async () => ((await sent()).length > 0 ? await sent() : undefined), "the order's first confirmation", 90_000)).length;
        ok(await staff.post(`/api/v1/data/${shopA}/maker_messages`, { values: { kind: "order-received", order_id: oldOrder["id"], to_address: to, language: "en-US" } }), 201);
        const mail = await until(async () => ((await sent()).length > before ? (await sent()).at(-1) : undefined), "the confirmation sent after the update", 90_000);
        expect(mail.text).toContain(TERMS_2);
        expect(mail.text).not.toContain(TERMS_3);
        expect(mail.text).toContain(WITHDRAWAL);
      }, 120_000);

      it("names Adminium's newest version on a new order, through the same shop build", async () => {
        const placed = await order(shopA, "second.order@birch-row-shoppers.dev");
        expect(placed.catalogue.studio).toMatchObject({ legalFromAdminium: true, legalVersion: 3, legalColumn: "legal_version", terms: TERMS_3 });
        expect(placed.body.values["legal_version"]).toBe(3);
        expect(placed.body.values["legal_version_id"]).toBeUndefined();
        expect(String(placed.stored["legal_version"])).toMatch(/^lgv_/);
        expect(placed.stored["legal_version_id"] ?? null).toBeNull();
        expect(new Date(String(placed.stored["legal_accepted_at"])).getTime()).toBeGreaterThan(THURSDAY - 120_000);
        const mail = await mailTo("second.order@birch-row-shoppers.dev", /Model withdrawal form/);
        expect(mail.text).toContain(TERMS_3);
        expect(mail.text).not.toContain(TERMS_2);
      }, 180_000);

      it.runIf(engine === "sqlite")(`lets the second studio, still on ${FROM}, keep taking orders from the same build, naming its own version`, async () => {
        const config = ok(await new Caller(server.base).get<Record<string, unknown>>(`${at(shopB)}surface-config.json`));
        expect(config["legal"]).toBeUndefined();
        const updated = ok(await new Caller(server.base).get<Record<string, unknown>>(`${at(shopA)}surface-config.json`));
        expect(updated["legal"]).toMatchObject({ version: 3, legalVersion: { orders: "legal_version" } });
        const ownB = (await rows(shopB, "legal_versions")).sort((a, b) => Number(b["version"]) - Number(a["version"]))[0]!;
        const placed = await order(shopB, "kiln.order@birch-row-shoppers.dev");
        expect(placed.catalogue.studio).toMatchObject({ legalFromAdminium: false, legalColumn: null });
        expect(String(placed.body.values["legal_version_id"])).toBe(String(ownB["id"]));
        expect(placed.body.values["legal_version"]).toBeUndefined();
        expect(String(placed.stored["legal_version_id"])).toBe(String(ownB["id"]));
      }, 180_000);
    });
  });
});
