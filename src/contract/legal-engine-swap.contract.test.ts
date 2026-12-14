/**
 * THE WHOLE WAY A STUDIO GOES: MAKER 0.2.12 ON ADMINIUM 0.3.85, THEN ITS FLOOR, THEN THIS RELEASE.
 *
 * On SQLite, one data directory kept across two engines:
 *
 *   1. Adminium 0.3.85 (`CONTRACT_FROM_ADMINIUM`, a built checkout), the
 *      released Maker 0.2.12 and the Customiser installed, the sample added;
 *      the studio publishes its legal texts as version 2 (the install wrote an
 *      empty 1), a shopper orders under it through this checkout's own shop
 *      build, and the studio publishes version 3;
 *   2. the server stopped, and the Adminium this release needs (`ADMINIUM_REPO`) booted on the
 *      same data: the studio on 0.2.12 still takes an order, naming its own
 *      version;
 *   3. this release staged and the app updated in place: Adminium holds
 *      versions 2 and 3 with the same numbers, dates and publishers; a
 *      confirmation sent for the first order prints version 2's terms; a new
 *      order names Adminium's version 3.
 *
 * It needs an e2e boot that keeps its data between boots (`E2E_KEEP_DIR`),
 * which Adminium's own e2e script does not have yet: it runs only where both
 * checkouts' scripts carry it, and says why it skipped otherwise. Its ports
 * start at `CONTRACT_PORT_BASE` (5190).
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { gunzipSync } from "node:zlib";

import { afterAll, describe, expect, it } from "vitest";

import { AdminiumShop, freshClientKey } from "../shop/door.ts";
import { type Row } from "../shop/port.ts";
import { readShop } from "../shop/served.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { ADMINIUM_REPO, addOnBundle, appBundle, boot, Caller, legalStore, missing, missingAddOn, ok, until, type Server } from "../testing/contract-harness.ts";
import { sinkMail, type Mail } from "./mail.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";

const FROM_ADMINIUM = process.env["CONTRACT_FROM_ADMINIUM"] ?? "";
const keeps = (checkout: string) => existsSync(join(checkout, "apps", "e2e", "scripts", "e2e-server.mjs")) && readFileSync(join(checkout, "apps", "e2e", "scripts", "e2e-server.mjs"), "utf8").includes("E2E_KEEP_DIR");
const why =
  missing() ??
  missingAddOn("customiser") ??
  (FROM_ADMINIUM === "" ? "CONTRACT_FROM_ADMINIUM (a built Adminium 0.3.85) is not set" : null) ??
  (FROM_ADMINIUM !== "" && keeps(FROM_ADMINIUM) && keeps(ADMINIUM_REPO) ? null : "an e2e boot that keeps its data between boots (E2E_KEEP_DIR)");
const PORT = Number(process.env["CONTRACT_PORT_BASE"] ?? 5190);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const FROM_TEXT = gunzipSync(readFileSync(join(REPO, "src", "contract", "released", "maker-0.2.12.manifest.json.gz"))).toString("utf8");
const TO_MANIFEST = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  return manifest.version === "0.2.12" ? JSON.stringify({ ...manifest, version: "0.2.13" }, null, 2) : MANIFEST_TEXT;
})();
const TERMS_2 = "Version two, published on Adminium 0.3.85.";
const TERMS_3 = "Version three, published after the first order.";
const WITHDRAWAL = "You may withdraw within fourteen days.";

describe.skipIf(why !== null)(`Maker 0.2.12 on Adminium 0.3.85, then its floor, then this release${why === null ? "" : ` — skipped: ${why}`}`, () => {
  const keep = join(tmpdir(), `maker-engine-swap-${String(PORT)}`);
  const file = join(tmpdir(), `maker-engine-swap-${String(PORT)}.db`);
  let server: Server | null = null;
  let staff: Caller;
  let connectionId = "";
  let v2: Row;
  let v3: Row;
  let first: Row;
  const rows = async (ref: string): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/maker_${ref}?limit=200`)).data;
  const originFetch: typeof fetch = (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("origin", server!.base);
    return fetch(input, { ...init, headers });
  };
  const order = async (email: string) => {
    const read = await readShop({ base: `${server!.base}/apps/maker/customer/`, fetchImpl: originFetch, baked: {}, origin: server!.base });
    if (read === null || read === "closed") throw new Error("no shop");
    const shop = new AdminiumShop({ ...read, baseUrl: server!.base }, { fetch: originFetch });
    const catalogue = await shop.catalogue();
    useShop.setState({ catalogue });
    const p = catalogue.products.find((x) => !x.takesLettering && x.baseId === null) ?? catalogue.products[0]!;
    const pick = (kind: string) => catalogue.options.filter((o) => String(o.productId) === String(p.id) && o.kind === kind)[0]?.id ?? null;
    const line: BasketLine = { id: "l1", productId: p.id, qty: 1, materialId: pick("material"), sizeId: pick("size"), finishId: pick("finish"), lettering: null, design: null, features: [] };
    const body = orderBody({ name: "Jana Novák", email, address_line1: "12 Mill Lane", town: "Settle", postcode: "BD24 9AA", may_email: false, language: "en-US", service_id: catalogue.services[0]!.id }, [line]);
    const quoted = await shop.quote(body);
    const placed = await shop.place(body, freshClientKey(), String(quoted.order["total"]));
    return { catalogue, body, stored: (await rows("orders")).find((o) => String(o["id"]) === String(placed.order["id"]))! };
  };
  const start = async (checkout: string) => {
    process.env["E2E_KEEP_DIR"] = keep;
    server = await boot("sqlite", PORT, THURSDAY - 60_000, { adminium: checkout });
    staff = new Caller(server.base, { origin: server.base });
    await staff.signIn(ADMIN.email, ADMIN.password);
  };
  const stage = async (manifest: string) => {
    const app = appBundle({ manifest });
    const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
    if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
    return app;
  };
  const publishOwn = async () => ok(await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/maker_legal_versions`, { values: { status: "published" } }), 201).data;

  afterAll(async () => {
    await server?.stop();
    delete process.env["E2E_KEEP_DIR"];
    delete process.env["E2E_KEEP_SECRET"];
    rmSync(keep, { recursive: true, force: true });
    rmSync(file, { force: true });
  });

  it("on Adminium 0.3.85 and Maker 0.2.12: version 2 published, an order under it, version 3 published", async () => {
    rmSync(keep, { recursive: true, force: true });
    rmSync(file, { force: true });
    writeFileSync(file, "");
    process.env["E2E_KEEP_SECRET"] = randomBytes(32).toString("hex");
    await start(FROM_ADMINIUM);
    connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "birch-row", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
    const customiser = addOnBundle("customiser");
    const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(customiser.integrity)}`, customiser.buffer);
    expect([200, 201]).toContain(stagedAddOn.status);
    const app = await stage(FROM_TEXT);
    const body = { key: "maker", version: app.version, connectionId };
    const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [customiser.key] })).plan;
    expect(plan.installable).toBe(true);
    ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: customiser.key, version: customiser.version }] }));
    ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
    await server!.setClock(THURSDAY, true);
    const { jobId } = ok(await staff.post<{ jobId: string }>("/api/v1/apps/maker/sample-data"));
    await until(async () => (ok(await staff.get<{ data: { status: string } }>(`/api/v1/jobs/${encodeURIComponent(jobId)}`)).data.status === "succeeded" ? true : undefined), "the sample", 240_000);
    await server!.setClock(THURSDAY);
    ok(await staff.put("/api/v1/public-api", { enabled: true }));
    ok(await staff.put("/api/v1/settings/email", { publicOrigin: server!.base }));
    const settings = (await rows("settings"))[0]!;
    ok(await staff.patch(`/api/v1/data/${connectionId}/maker_settings/${String(settings["id"])}`, { values: { home_country: "DE", terms: TERMS_2, withdrawal_info: WITHDRAWAL, legal_notice: "Birch Row Ltd, Settle", privacy: "We keep your address." } }));
    v2 = await publishOwn();
    expect(Number(v2["version"])).toBe(2);
    const placed = await order("swap.first@birch-row-shoppers.dev");
    expect(String(placed.body.values["legal_version_id"])).toBe(String(v2["id"]));
    first = placed.stored;
    ok(await staff.patch(`/api/v1/data/${connectionId}/maker_settings/${String(settings["id"])}`, { values: { terms: TERMS_3 } }));
    v3 = await publishOwn();
    expect(Number(v3["version"])).toBe(3);
    await server!.stop();
    server = null;
  }, 600_000);

  it("on the floor Adminium, the same data: the studio on 0.2.12 still takes an order, naming its own version", async () => {
    await start(ADMINIUM_REPO);
    expect(ok(await staff.get<{ apps: { key: string; version: string }[] }>("/api/v1/apps")).apps.find((a) => a.key === "maker")?.version).toBe("0.2.12");
    const placed = await order("swap.between@birch-row-shoppers.dev");
    expect(placed.catalogue.studio.legalColumn).toBeNull();
    expect(String(placed.stored["legal_version_id"])).toBe(String(v3["id"]));
  }, 300_000);

  it("then this release: Adminium holds 2 and 3 as the studio published them, the first order keeps 2, a new one names 3", async () => {
    const app = await stage(TO_MANIFEST);
    const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
    expect([plan.installable, plan.problems]).toEqual([true, []]);
    ok(await staff.post("/api/v1/apps/maker/update", { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true }));
    const store = legalStore(staff);
    const key = (await store.installs()).find((one) => one.connectionId === connectionId)!.key;
    const kept = await store.versions(key);
    expect(kept.map((v) => v.number).sort()).toEqual([2, 3]);
    for (const [own, number] of [[v2, 2], [v3, 3]] as const) {
      const copy = kept.find((v) => v.number === number)!;
      expect([copy.cause, copy.publishedAt, copy.publishedByName]).toEqual(["import", new Date(String(own["published_at"])).getTime(), String(own["published_by"])]);
    }
    // The first order's confirmation again, sent now: version 2's terms.
    const to = "swap.first@birch-row-shoppers.dev";
    ok(await staff.post(`/api/v1/data/${connectionId}/maker_messages`, { values: { kind: "order-received", order_id: first["id"], to_address: to, language: "en-US" } }), 201);
    const mail = await until(async () => (await sinkMail(server!.sink)).filter((m: Mail) => m.to.includes(to) && /Model withdrawal form/.test(m.text)).at(-1), "the first order's confirmation, sent again", 90_000);
    expect(mail.text).toContain(TERMS_2);
    expect(mail.text).not.toContain(TERMS_3);
    const placed = await order("swap.after@birch-row-shoppers.dev");
    expect(placed.body.values["legal_version"]).toBe(3);
    expect(String(placed.stored["legal_version"])).toMatch(/^lgv_/);
  }, 300_000);
});
