/**
 * THE UPDATE CONTRACT: 0.2.22 WITH ORDERS IN IT, UPDATED IN PLACE TO THE VAT RATE AND AN ORDER'S OWN CURRENCY.
 *
 * On SQLite, Postgres and MySQL, the released package of 0.2.22 (`CONTRACT_FROM_0222`: the bytes from
 * downloads.adminium.dev) with its add-ons and its sample, and two orders, one of them posted. Then THIS build, as an
 * operator updates it:
 *
 *   - every order keeps what it said; none gets a VAT rate, not even once the studio sets one;
 *   - an order placed after it has the rate of that day, its VAT (in the price, never on top), and keeps both, and its
 *     currency, when the settings and Adminium's currency change: in the row, for the shopper, in the e-mail;
 *   - its receipt names the VAT, and its rows add up to its total;
 *   - only an order with the buyer's own words carries the made-to-design line in its e-mail.
 *
 * Its ports start at `CONTRACT_PORT_BASE` (5680), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Row } from "../shop/port.ts";
import { orderBody } from "../shop/store.ts";
import { appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "../testing/contract-harness.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";
import { linesOf, mailsOf, makeReady, num, placeOrder, plainPieces, standUp, type Stand } from "../testing/van-stand.ts";
import { delivered, plain } from "./mail.ts";

const base = missing() ?? ["customiser", "forms", "invoices"].map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`this update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0222");
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5680);
/** This checkout under a version later than 0.2.22, whatever it says today. */
const THIS = JSON.stringify({ ...(JSON.parse(MANIFEST_TEXT) as Record<string, unknown>), version: "0.2.99" });

describe.skipIf(why !== null)(`0.2.22 updated to the VAT rate and an order's own currency${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let service: Row;
      const before = new Map<string, Row>();

      const settings = async (values: Row) => stand.set(stand.admin, "settings", (await stand.rows("settings"))[0]!["id"], values);
      const money = async (currency: string) => void ok(await stand.admin.patch(`/api/v1/connections/${stand.connectionId}`, { currency }));
      const mailOf = async (order: Row) =>
        plain(
          (
            await delivered({
              sink: stand.server.sink,
              manifest: MANIFEST_TEXT,
              kind: "order-received",
              to: String(order["email"]),
              known: { "order.number": String(order["number"]) },
              row: async () => (await mailsOf(stand, order, "order-received"))[0],
            })
          ).mail.html,
        );

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0222"]!);
        expect(earlier.version).toBe("0.2.22");
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "sums_update", earlier, ["customiser", "forms", "invoices"]);
        service = (await stand.shop()).catalogue.services[0]! as unknown as Row;
        const open = (await placeOrder(stand, "Ada", service["id"])).order;
        const ready = await makeReady(stand, stand.admin, (await placeOrder(stand, "Bea", service["id"])).order);
        for (const line of await linesOf(stand, ready)) await stand.set(stand.admin, "order_lines", line["id"], { stage: "posted" });
        await stand.set(stand.admin, "orders", ready["id"], { status: "posted" });
        await until(async () => ((await mailsOf(stand, ready, "order-posted")).some((m) => m["status"] === "sent") ? true : undefined), "its posted e-mail", 60_000);
        for (const order of [open, ready]) before.set(String(order["id"]), await stand.row("orders", order["id"]));

        const app = appBundle({ manifest: THIS });
        const staged = await stand.admin.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await stand.admin.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await stand.admin.post<{ to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/maker/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roles: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("keeps every order as it was, with no VAT and no currency of its own", async () => {
        for (const [id, was] of before) {
          const now = await stand.row("orders", id);
          expect(Object.fromEntries(Object.keys(was).map((key) => [key, now[key]]))).toEqual(was);
          expect([now["vat_rate"] ?? null, num(now["tax"]), now["currency"] ?? ""]).toEqual([null, 0, ""]);
        }
      });

      let sold: Row;
      it("an order placed now has the rate of its day, the VAT in its price, and its currency", async () => {
        await settings({ vat_rate: 20, home_country: "DE" });
        for (const id of before.keys()) expect((await stand.row("orders", id))["vat_rate"] ?? null).toBeNull();
        sold = (await placeOrder(stand, "Cy", service["id"])).order;
        const total = num(sold["total"]);
        expect(total).toBe(num(sold["pieces_total"]) + num(sold["postage"]));
        expect([num(sold["vat_rate"]), sold["currency"]]).toEqual([20, "GBP"]);
        expect(num(sold["tax"])).toBeCloseTo(Math.round((total - total / 1.2) * 100) / 100, 2);
        const words = await mailOf(sold);
        expect(words).toMatch(new RegExp(`Including VAT £${num(sold["tax"]).toFixed(2).replace(".", "\\.")}`));
        // In the EU, with the notice's link; it has no words of the buyer's, so nothing of "no right of withdrawal".
        expect(words).toContain("The EU's notice on the legal guarantee: https://europa.eu/youreurope/");
        expect(words).not.toContain("Made to your design");
      }, 180_000);

      it("keeps them when the rate and Adminium's currency change", async () => {
        await money("EUR");
        await settings({ vat_rate: 7 });
        const still = await stand.row("orders", sold["id"]);
        expect([num(still["vat_rate"]), num(still["tax"]), still["currency"], num(still["total"])]).toEqual([20, num(sold["tax"]), "GBP", num(sold["total"])]);
        expect((await linesOf(stand, sold)).map((l) => l["currency"])).toEqual(["GBP"]);
        const { order, door } = await placeOrder(stand, "Dora", service["id"]);
        expect([num(order["vat_rate"]), order["currency"]]).toEqual([7, "EUR"]);
        // What the shopper's own page reads.
        const own = await door.orderClient!.list<Row>("maker_orders_claimed");
        expect(own.data.map((o) => [num(o["vat_rate"]), o["currency"], num(o["tax"]) > 0])).toEqual([[7, "EUR", true]]);
        // Its next e-mail is in its own currency too, though everything else is in euros by now.
        await makeReady(stand, stand.admin, sold);
        expect((await stand.row("orders", sold["id"]))["currency"]).toBe("GBP");
      }, 180_000);

      it("draws its receipt with the VAT, in rows that add up, in its own currency", async () => {
        const render = await stand.admin.post<{ printUrl: string }>("/api/v1/apps/maker/documents/render", { kind: "receipt", ref: "orders", pk: { id: sold["id"] }, locale: "en-US" });
        expect([200, 201], JSON.stringify(render.body).slice(0, 800)).toContain(render.status);
        const words = plain(String(ok(await stand.admin.get<unknown>(render.body.printUrl.replace(stand.server.base, "")))));
        const row = await stand.row("orders", sold["id"]);
        const sum = Math.round((num(row["receipt_pieces"]) + num(row["receipt_postage"]) + num(row["tax"])) * 100) / 100;
        expect(sum).toBe(num(row["total"]));
        expect(words).toMatch(/20\s?%/);
        for (const part of ["receipt_pieces", "receipt_postage", "tax", "total"]) expect(words, part).toContain(`£${num(row[part]).toFixed(2)}`);
      }, 120_000);

      it("says “no right of withdrawal” only to somebody whose order has their own words", async () => {
        const { door, catalogue } = await stand.shop();
        const piece = catalogue.products.find((p) => p.takesLettering && p.baseId === null) ?? catalogue.products.find((p) => p.takesLettering)!;
        const option = (kind: string) => catalogue.options.find((o) => String(o.productId) === String(piece.id) && o.kind === kind)?.id ?? null;
        const email = `eve.${engine}@birch-row-shoppers.dev`;
        const lines = [
          { ...plainPieces(catalogue, 1)[0]!, id: "a" },
          { id: "b", productId: piece.id, qty: 1, materialId: option("material"), sizeId: option("size"), finishId: option("finish"), lettering: "Mill Lane", design: null, features: [] },
        ];
        const body = orderBody({ name: "Eve Shah", email, address_line1: "12 Mill Lane", town: "Settle", postcode: "BD24 9AA", may_email: false, language: "en-US", service_id: service["id"] } as Row, lines);
        const quoted = await door.quote(body);
        const made = await door.place(body, `maker-sums-${engine}-words-0123456789`, String(quoted.order["total"]));
        const words = await mailOf(await stand.row("orders", made.order["id"]));
        expect(words).toContain("Made to your design: no right of withdrawal");
      }, 120_000);
    });
  });
});
