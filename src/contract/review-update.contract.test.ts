/**
 * PLAN 91'S UPDATE CONTRACT: THE LAST RELEASE (0.2.18) UPDATED IN PLACE TO THE REVIEW REQUESTS.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_FROM_0218`: the bytes from downloads.adminium.dev,
 * checked against RELEASES.json) installed with the Customiser and its sample at 16:40 on Thursday 6 August 2026 in
 * Settle. Before the update, one order posted and one still on the bench. Then THIS build, as an operator updates it,
 * Forms & surveys ticked as the update suggests. After it:
 *
 *   - nothing is queued for a row from before: no review e-mail at all;
 *   - the new settings read their defaults: asking nobody, showing reviews, shown since never set;
 *   - every order from before keeps what it held, and is never asked (no `review_ask_from`), even posted after the
 *     update with asking on;
 *   - no review is made by the update: 0.2.18 kept none, and Forms holds none after;
 *   - an order placed after the update, with asking on, is asked once it is posted.
 *
 * It runs with `CONTRACT=1` where a built Adminium, a built add-ons checkout and the released package are, and says
 * why it skipped otherwise. Its ports start at `CONTRACT_PORT_BASE` (5960), three an engine.
 */
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumShop } from "../shop/door.ts";
import type { Catalogue, Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { addOnBundle, addSample, appBundle, boot, Caller, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";

const base = missing() ?? (["customiser", "forms"] as const).map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0218");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5960);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const num = (value: unknown) => Number(value ?? 0);
/**
 * THIS build, as the release will be: the checkout still says the last release's version, and Adminium updates only to
 * a newer one, so it is staged one patch on (the release itself sets the version: never bumped here).
 */
const NEXT = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  const [major, minor, patch] = manifest.version.split(".").map(Number) as [number, number, number];
  const version = `${String(major)}.${String(minor)}.${String(patch + 1)}`;
  return { version, text: JSON.stringify({ ...manifest, version }) };
})();
const NEW_ON_ORDERS = ["channel", "review_ask_from", "told_reviews", "no_review_request", "customer_proved", "line_id", "review_ask"];

describe.skipIf(why !== null)(`0.2.18 updated to the review requests${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let from = "";
      const data = (ref: string) => `/api/v1/data/${connectionId}/${encodeURIComponent(ref.startsWith("forms_") ? ref : `maker_${ref}`)}`;
      const rows = async (ref: string): Promise<Row[]> => {
        const out: Row[] = [];
        for (let offset = 0; ; offset += 200) {
          const page = ok(await staff.get<{ data: Row[] }>(`${data(ref)}?limit=200&offset=${String(offset)}`)).data;
          out.push(...page);
          if (page.length < 200) return out;
        }
      };
      const row = async (ref: string, id: unknown): Promise<Row> => ok(await staff.get<{ data: Row }>(`${data(ref)}/${encodeURIComponent(String(id))}`)).data;
      const patch = async (ref: string, id: unknown, values: Row): Promise<Row> => {
        const reply = await staff.patch<{ data: Row }>(`${data(ref)}/${encodeURIComponent(String(id))}`, { values });
        if (reply.status !== 200) throw new Error(`patch ${ref} ${String(id)} ${JSON.stringify(values)}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
        return reply.body.data;
      };
      const settings = async (): Promise<Row> => (await rows("settings"))[0]!;
      const reviewMails = async (): Promise<Row[]> => (await rows("messages")).filter((m) => String(m["kind"]).startsWith("review-"));
      const linesOf = async (order: Row) => (await rows("order_lines")).filter((l) => String(l["order_id"]) === String(order["id"]));
      /** The order's lines made and ready, then posted, as the studio moves them. */
      const toReady = async (order: Row): Promise<void> => {
        await patch("orders", order["id"], { status: "making" });
        for (const line of await linesOf(order)) {
          await patch("order_lines", line["id"], { stage: "making" });
          await patch("order_lines", line["id"], { stage: "ready" });
        }
        await patch("orders", order["id"], { status: "ready" });
      };
      const post = async (order: Row): Promise<Row> => {
        if (order["status"] !== "ready") await toReady(order);
        for (const line of await linesOf(order)) await patch("order_lines", line["id"], { stage: "posted" });
        await patch("orders", order["id"], { status: "posted" });
        return row("orders", order["id"]);
      };

      /** The shop, as its customer build opens it, on whichever release is installed. */
      const shop = async (): Promise<{ door: AdminiumShop; catalogue: Catalogue }> => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string> }>("/apps/maker/customer/surface-config.json"));
        const originFetch: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          return fetch(input, { ...init, headers });
        };
        const door = new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }) }, { fetch: originFetch });
        const catalogue = await door.catalogue();
        useShop.setState({ catalogue });
        return { door, catalogue };
      };
      const placed = async (who: string): Promise<Row> => {
        const { door, catalogue } = await shop();
        const piece = catalogue.products.filter((p) => !p.takesLettering && p.baseId === null).sort((a, b) => Number(b.price) - Number(a.price))[0]!;
        const first = (kind: string) => catalogue.options.filter((o) => String(o.productId) === String(piece.id) && o.kind === kind)[0]?.id ?? null;
        const line: BasketLine = { id: "l1", productId: piece.id, qty: 1, materialId: first("material"), sizeId: first("size"), finishId: first("finish"), lettering: null, design: null, features: [] };
        const service = catalogue.services.find((s) => s.code === "second")!.id;
        const body = orderBody({ name: `${who} Lindqvist`, email: `${who.toLowerCase()}.update.${engine}@birch-row-shoppers.dev`, address_line1: "12 Mill Lane", town: "Settle", postcode: "BD24 9AA", may_email: false, language: "en-US", service_id: service }, [line]);
        const quoted = await door.quote(body);
        const made = await door.place(body, `maker-review-update-${engine}-${who}-0123456789`, String(quoted.order["total"]));
        return row("orders", made.order["id"]);
      };

      let postedBefore: Row;
      let benchBefore: Row;
      let ordersBefore: Row[];

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0218"]!);
        from = earlier.version;
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, THURSDAY - 60_000, { database: `maker_review_update_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `maker-review-update-${engine}-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "birch-row", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        // Both add-ons staged; 0.2.18 installs with the Customiser it requires, and Forms waits for the update.
        const customiser = addOnBundle("customiser");
        const forms = addOnBundle("forms");
        for (const addOn of [customiser, forms]) {
          const staged = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
          if (![200, 201].includes(staged.status)) throw new Error(`${addOn.key} upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        }
        const stagedEarlier = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(earlier.integrity)}`, earlier.buffer);
        if (![200, 201].includes(stagedEarlier.status)) throw new Error(`upload ${from}: ${JSON.stringify(stagedEarlier.body).slice(0, 1500)}`);
        const body = { key: earlier.key, version: earlier.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [customiser.key] })).plan;
        if (!plan.installable) throw new Error(`${from} not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: customiser.key, version: customiser.version }] }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(THURSDAY, true);
        await addSample(staff);
        await server.setClock(THURSDAY);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        const s = await settings();
        if (s["pay_first"] === true) await patch("settings", s["id"], { pay_first: false });

        // On 0.2.18: an order placed through its shop and posted; another made and ready, not yet posted.
        postedBefore = await post(await placed("Ada"));
        benchBefore = await placed("Bo");
        await toReady(benchBefore);
        benchBefore = await row("orders", benchBefore["id"]);
        ordersBefore = await rows("orders");

        // THIS build, as an operator updates it: the plan, then the update, Forms ticked, allowing what its check asks.
        const app = appBundle({ manifest: NEXT.text });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const next = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>(`/api/v1/apps/plan?connectionId=${encodeURIComponent(connectionId)}`, { key: app.key, version: app.version, connectionId, addOns: [customiser.key, forms.key] })).plan;
        expect([next.installable, next.problems]).toEqual([true, []]);
        const reply = await staff.post<{ from: string; to: string; app?: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/maker/update?connectionId=${encodeURIComponent(connectionId)}`, {
          planChecksum: next.checksum,
          addOns: [{ key: forms.key, version: forms.version }],
          publicAccess: true,
          publicWider: true,
          roleGrants: true,
          roleTables: true,
        });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app?.rules?.skipped ?? [])).toBe("[]");
        expect([reply.body.from, reply.body.to]).toEqual([from, NEXT.version]);
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("queues nothing for a row from before, and reads the new settings' defaults", async () => {
        expect(from).toBe("0.2.18");
        expect(await reviewMails()).toEqual([]);
        const s = await settings();
        expect([s["reviews_on"], s["reviews_public"], s["reviews_public_since"] ?? null, s["review_link"] ?? null]).toEqual([false, true, null, null]);
      });

      it("keeps every order from before as it was, and never marks one as one to ask", async () => {
        const now = await rows("orders");
        for (const before of ordersBefore) {
          const after = now.find((o) => String(o["id"]) === String(before["id"]))!;
          for (const [column, value] of Object.entries(before)) expect(after[column], `order ${String(before["id"])} ${column}`).toEqual(value);
          expect([after["channel"] ?? null, after["review_ask_from"] ?? null, num(after["review_ask"])], `order ${String(before["id"])}`).toEqual([null, null, 0]);
        }
        expect(NEW_ON_ORDERS.every((column) => column in now[0]!)).toBe(true);
      });

      it("makes no review: Forms holds none after the update", async () => {
        expect(await rows("forms_reviews")).toEqual([]);
        expect(await rows("forms_review_totals")).toEqual([]);
      });

      it("never asks an order from before, even posted after the update with asking on; asks one placed after", async () => {
        await patch("settings", (await settings())["id"], { reviews_on: true });
        const postedAfter = await post(benchBefore);
        expect([postedAfter["status"], num(postedAfter["review_ask"])]).toEqual(["posted", 0]);
        const placedAfter = await post(await placed("Cy"));
        expect([placedAfter["channel"], num(placedAfter["review_ask"])]).toEqual(["online", 1]);
        const queued = await until(async () => {
          const found = (await reviewMails()).filter((m) => String(m["order_id"]) === String(placedAfter["id"]));
          return found.length === 2 ? found : undefined;
        }, "the new order's review request and reminder", 60_000);
        expect(queued.map((m) => m["kind"]).sort()).toEqual(["review-reminder", "review-request"]);
        expect((await reviewMails()).filter((m) => String(m["order_id"]) !== String(placedAfter["id"]))).toEqual([]);
        expect(String((await row("orders", postedBefore["id"]))["status"])).toBe("posted");
      }, 300_000);
    });
  });
});
