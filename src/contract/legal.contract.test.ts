/**
 * THE LEGAL DUTIES, ON A BUILT ADMINIUM (plan 83, B0; product research, not
 * legal advice).
 *
 * The app and the Customiser are installed on a BUILT Adminium as an operator
 * installs them, the sample added, and the shop opened the way its customer
 * build opens it. Then, through the doors the shop's pages and the studio's
 * screens use:
 *
 * - "Cancel a contract" is written by anyone, signed in or not, behind the
 *   human check, and LOOKS NOTHING UP: an order number that is no order gets
 *   the same answer as a real one (the reference and when it was received,
 *   stamped by Adminium, nothing else), and the order row is not touched;
 * - its receipt goes to the address typed, saying what was typed;
 * - the owner links it to an order and checks it, and Adminium stamps when
 *   and by whom; what the shopper typed cannot be changed by staff;
 * - the EU switch: left alone it follows the studio's country (in the EU: on;
 *   in Great Britain: off), and the owner's yes or no wins; the shop reads
 *   `eu_on` and the legal texts, never the switch itself;
 * - the legal texts as published: an install starts at version 1; publishing
 *   locks the drafts as they stand as the next version, stamped when and by
 *   whom, never changed or deleted after; the shop draws the newest, and a
 *   draft reaches it only once published;
 * - an order records the version its checkout showed (a real one, or it is
 *   refused) and Adminium stamps when it was accepted; its confirmation
 *   carries that version's terms, and while EU is on its withdrawal
 *   information and the model withdrawal form, even once a newer version is
 *   published.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons checkout
 * are, and says why it skipped otherwise.
 */
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumShop, freshClientKey } from "../shop/door.ts";
import { type Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "./harness.ts";
import { sinkMail, type Mail } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";

const why = missing() ?? missingAddOn("customiser");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4990);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 16:40 on Thursday 6 August 2026 in Settle (British Summer Time). */
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
/** The retry keys, as the shop makes them: the first send of a cancellation is sent again with its own. */
const KEYS = { first: freshClientKey(), second: freshClientKey(), order: freshClientKey() };
/** Made-up addresses on a domain not kept for examples: the outbox sends to them, so they reach the sink. */
const SHOPPER = { name: "Jana Novák", email: "jana.novak@birch-row-shoppers.dev", address_line1: "12 Mill Lane", town: "Settle", postcode: "BD24 9AA", may_email: false, language: "de-DE" };
const STRANGER = "kai.berg@birch-row-shoppers.dev";
const TERMS = "Every piece is made to order. These are the studio's own terms.";
/** A draft written after the order: published once the order is in, it never reaches that order's confirmation. */
const NEWER = "These terms came later, and no order before them agreed to them.";
const WITHDRAWAL = "You may withdraw within fourteen days. These are the studio's own words.";

describe.skipIf(why !== null)(`the legal duties, on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let settingsId = "";
      let served: { publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; settings?: Record<string, unknown> };
      const tables = () => served.tables ?? {};
      const table = (ref: string) => encodeURIComponent(tables()[ref] ?? `maker_${ref}`);
      const originFetch: typeof fetch = (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("origin", server.base);
        return fetch(input, { ...init, headers });
      };
      /** A new browser: its own door, holding no session. */
      const browser = () =>
        new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }), ...(served.settings === undefined ? {} : { settings: served.settings }) }, { fetch: originFetch });
      const rows = async (ref: string): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/${table(ref)}?limit=200`)).data;
      const change = (ref: string, id: unknown, values: Row) => staff.patch(`/api/v1/data/${connectionId}/${table(ref)}/${String(id)}`, { values });
      const settings = async () => (await rows("settings"))[0]!;
      /** Publishing: a version made with nothing in it but its state (a create names a column), each text filled by Adminium from its draft. */
      const publish = async () => ok(await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/${table("legal_versions")}`, { values: { status: "published" } }), 201).data;
      const versions = async () => (await rows("legal_versions")).sort((a, b) => Number(a["version"]) - Number(b["version"]));
      const mailTo = (address: string, match: RegExp) =>
        until(async () => (await sinkMail(server.sink)).filter((m: Mail) => m.to.includes(address) && match.test(`${m.subject}\n${m.text}`)).at(-1), `an e-mail to ${address} matching ${String(match)}`, 90_000);
      const withdraw = (values: Row, key: string) =>
        browser()
          .after()
          .withdraw({ ...values, client_key: key })
          .catch((error: unknown) => {
            throw new Error(`refused: ${JSON.stringify((error as { refused?: unknown }).refused ?? String(error)).slice(0, 800)}`);
          });

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, THURSDAY - 60_000, { database: `maker_legal_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `maker-legal-contract-${engine}-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "birch-row", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const addOn = addOnBundle("customiser");
        const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
        if (![200, 201].includes(stagedAddOn.status)) throw new Error(`add-on upload: ${JSON.stringify(stagedAddOn.body).slice(0, 600)}`);
        const app = appBundle({ manifest: MANIFEST_TEXT });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) {
          const { create: _create, ...rest } = plan as Record<string, unknown>;
          throw new Error(`not installable: ${JSON.stringify(rest).slice(0, 4000)}`);
        }
        const installed = ok(await staff.post<{ rules: { skipped: unknown[] } }>("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: addOn.key, version: addOn.version }] }));
        if (installed.rules.skipped.length > 0) throw new Error(`the install skipped rules: ${JSON.stringify(installed.rules.skipped).slice(0, 1500)}`);
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(THURSDAY, true);
        await addSample(staff);
        await server.setClock(THURSDAY);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        served = ok(await new Caller(server.base).get<typeof served>("/apps/maker/customer/surface-config.json"));
        settingsId = String((await settings())["id"]);
      }, 360_000);

      afterAll(async () => {
        await server?.stop();
      });

      describe("the EU switch", () => {
        it("left alone, follows the studio's country; the owner's yes or no wins; the shop reads `eu_on`, never the switch", async () => {
          ok(await change("settings", settingsId, { home_country: "GB" }));
          expect((await settings())["eu_on"] ?? null).toBeNull();
          ok(await change("settings", settingsId, { home_country: "DE" }));
          expect(Number((await settings())["eu_on"])).toBe(1);
          ok(await change("settings", settingsId, { sells_eu: false }));
          expect((await settings())["eu_on"] ?? null).toBeNull();
          ok(await change("settings", settingsId, { sells_eu: true, home_country: "GB", terms: TERMS, withdrawal_info: WITHDRAWAL, legal_notice: "Birch Row, Settle" }));
          expect(Number((await settings())["eu_on"])).toBe(1);

          // The drafts reach the shop once published.
          await publish();
          const catalogue = await browser().catalogue();
          expect(catalogue.studio).toMatchObject({ euOn: true, terms: TERMS, withdrawalInfo: WITHDRAWAL, legalNotice: "Birch Row, Settle" });
          const raw = ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${served.publishableKey}` }).get<{ data: Row[] }>(`/api/v1/public/records/${tables()["settings"] ?? "maker_settings"}`));
          expect(raw.data[0]).not.toHaveProperty("sells_eu");
        });
      });

      describe("the legal texts as published", () => {
        it("start at version 1 at the install, and each publish locks the drafts as they stand as the next, stamped", async () => {
          const all = await versions();
          expect(all.map((v) => Number(v["version"]))).toEqual([1, 2]);
          // The install wrote version 1 before the studio had any text.
          expect([all[0]!["terms"] ?? null, all[0]!["withdrawal_info"] ?? null]).toEqual([null, null]);
          expect(all[1]).toMatchObject({ terms: TERMS, withdrawal_info: WITHDRAWAL, legal_notice: "Birch Row, Settle", status: "published" });
          expect(new Date(String(all[1]!["published_at"])).getTime()).toBeGreaterThan(THURSDAY - 120_000);
          expect(all[1]!["published_by"]).toBeTruthy();
        });

        it("are locked: a version is never changed or deleted, and what a writer sends for its stamps is dropped", async () => {
          const v2 = (await versions())[1]!;
          const changed = await change("legal_versions", v2["id"], { terms: "Changed afterwards." });
          expect(changed.status).toBe(409);
          const removed = await staff.send("DELETE", `/api/v1/data/${connectionId}/${table("legal_versions")}/${String(v2["id"])}`);
          expect(removed.status).toBeGreaterThanOrEqual(400);
          expect((await versions())[1]!["terms"]).toBe(TERMS);
        });

        it("reach the shop only once published: a draft is the owner's until then", async () => {
          ok(await change("settings", settingsId, { terms: NEWER }));
          const catalogue = await browser().catalogue();
          expect(catalogue.studio.terms).toBe(TERMS);
          expect(catalogue.studio.legalVersion).toBe(2);
          expect(String(catalogue.studio.legalVersionId)).toBe(String((await versions())[1]!["id"]));
          // The shop never reads who published a version.
          const raw = ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${served.publishableKey}` }).get<{ data: Row[] }>(`/api/v1/public/records/${tables()["legal_versions"] ?? "maker_legal_versions"}`));
          expect(raw.data[0]).not.toHaveProperty("published_by");
        });
      });

      describe("'Cancel a contract'", () => {
        let made: Row;

        it("is written by anyone and looks nothing up: a real order number and no order at all get the same answer", async () => {
          const orders = await rows("orders");
          const real = orders[0]!;
          const before = JSON.stringify(real);
          made = await withdraw({ name: SHOPPER.name, order_ref: String(real["number"]), scope: "some", which: "the two coasters", email: SHOPPER.email, language: "de-DE" }, KEYS.first);
          const nobody = await withdraw({ name: "Kai Berg", order_ref: "XX-0000", scope: "all", email: STRANGER, language: "en-US" }, KEYS.second);
          // Only the reference, the scope and when Adminium received it come back; the same keys whatever was typed.
          expect(Object.keys(made).sort()).toEqual(Object.keys(nobody).sort());
          expect(Object.keys(made).filter((k) => !["id", "number", "scope", "received_at"].includes(k))).toEqual([]);
          expect(String(made["number"])).toMatch(/^WD-\d+$/);
          expect(new Date(String(made["received_at"])).getTime()).toBeGreaterThan(THURSDAY - 120_000);
          // The order is not touched, and the stored row is what was typed, with no order linked.
          expect(JSON.stringify((await rows("orders")).find((o) => o["id"] === real["id"]))).toBe(before);
          const stored = (await rows("withdrawals")).find((w) => String(w["id"]) === String(made["id"]))!;
          expect(stored).toMatchObject({ name: SHOPPER.name, order_ref: String(real["number"]), scope: "some", which: "the two coasters", email: SHOPPER.email });
          expect(stored["order_id"] ?? null).toBeNull();
        });

        it("is one row for a send retried with the same key", async () => {
          const again = await withdraw({ name: SHOPPER.name, order_ref: "BR-0000", scope: "all", email: SHOPPER.email, language: "de-DE" }, KEYS.first);
          expect(String(again["id"])).toBe(String(made["id"]));
          expect((await rows("withdrawals")).length).toBe(2);
        });

        it("sends its receipt to the address typed, in the language it was sent in", async () => {
          const receipt = await mailTo(SHOPPER.email, new RegExp(`Ihr Widerruf ${String(made["number"])}`));
          expect(receipt.text).toContain("the two coasters");
          await mailTo(STRANGER, /We received your cancellation WD-/);
        });

        it("is linked and checked from the studio, and Adminium stamps when and by whom", async () => {
          const order = (await rows("orders"))[0]!;
          ok(await change("withdrawals", made["id"], { order_id: order["id"], checked: true }));
          const checked = (await rows("withdrawals")).find((w) => String(w["id"]) === String(made["id"]))!;
          expect(String(checked["order_id"])).toBe(String(order["id"]));
          expect(checked["checked_at"]).toBeTruthy();
          expect(checked["checked_by"]).toBeTruthy();
        });
      });

      describe("the order's confirmation", () => {
        it("carries the terms of the version the order accepted, its withdrawal information and the model form while EU is on, after a newer version is published", async () => {
          const shop = browser();
          const catalogue = await shop.catalogue();
          useShop.setState({ catalogue });
          const p = catalogue.products.find((x) => !x.takesLettering && x.baseId === null) ?? catalogue.products[0]!;
          const first = (kind: string) => catalogue.options.filter((o) => String(o.productId) === String(p.id) && o.kind === kind)[0]?.id ?? null;
          const line: BasketLine = { id: "l1", productId: p.id, qty: 1, materialId: first("material"), sizeId: first("size"), finishId: first("finish"), lettering: null, design: null, features: [] };
          const service = catalogue.services[0]!.id;
          const body = orderBody({ ...SHOPPER, service_id: service }, [line]);
          const quoted = await shop.quote(body);
          expect(String(body.values["legal_version_id"])).toBe(String(catalogue.studio.legalVersionId));
          const placed = await shop.place(body, KEYS.order, String(quoted.order["total"])).catch((error: unknown) => {
            throw new Error(`refused: ${JSON.stringify((error as { refused?: unknown }).refused ?? String(error)).slice(0, 800)}`);
          });
          // The owner publishes the newer draft at once: the order keeps the version it was shown.
          const v3 = await publish();
          expect(v3["terms"]).toBe(NEWER);
          const order = (await rows("orders")).find((o) => String(o["id"]) === String(placed.order["id"]))!;
          expect(String(order["legal_version_id"])).toBe(String(catalogue.studio.legalVersionId));
          expect(new Date(String(order["terms_accepted_at"])).getTime()).toBeGreaterThan(THURSDAY - 120_000);
          const confirmation = await mailTo(SHOPPER.email, /Muster-Widerrufsformular/);
          expect(confirmation.text).toContain(TERMS);
          expect(confirmation.text).not.toContain(NEWER);
          expect(confirmation.text).toContain(WITHDRAWAL);
          expect(confirmation.text).toContain("Hiermit widerrufe(n) ich/wir");
        });

        it("is refused for an order that names no published version", async () => {
          const shop = browser();
          const catalogue = await shop.catalogue();
          useShop.setState({ catalogue });
          const p = catalogue.products.find((x) => !x.takesLettering && x.baseId === null) ?? catalogue.products[0]!;
          const first = (kind: string) => catalogue.options.filter((o) => String(o.productId) === String(p.id) && o.kind === kind)[0]?.id ?? null;
          const line: BasketLine = { id: "l1", productId: p.id, qty: 1, materialId: first("material"), sizeId: first("size"), finishId: first("finish"), lettering: null, design: null, features: [] };
          // The same order naming the version the shop shows is priced; naming one that is not there, it is refused.
          await shop.quote(orderBody({ ...SHOPPER, service_id: catalogue.services[0]!.id }, [line]));
          await expect(shop.quote(orderBody({ ...SHOPPER, service_id: catalogue.services[0]!.id, legal_version_id: 987654 }, [line]))).rejects.toBeTruthy();
        });
      });
    });
  });
});
