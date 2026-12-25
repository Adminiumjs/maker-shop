/**
 * THE UPDATE CONTRACT: 0.2.21 WITH ORDERS ON THE BENCH, UPDATED IN PLACE, FIRST WITHOUT THE VAN AND THEN WITH IT.
 *
 * On SQLite, Postgres and MySQL, the released package of 0.2.21 (`CONTRACT_FROM_0221`: the bytes from
 * downloads.adminium.dev) with its add-ons and its sample, and an order at each step before the update: placed, on the
 * bench, ready, posted.
 *
 *   - THIS build, as an operator updates it, no Deliveries on the server: every order keeps what it said, and goes on as
 *     it did — made ready, back to the bench, posted with one e-mail, its address held once it has left;
 *   - Deliveries installed and connected afterwards: nothing from before becomes a stop; a service becomes the van's,
 *     and what was bought by it before still goes by post; the next one goes with the van.
 *
 * It runs with `CONTRACT=1` where a built Adminium, the add-ons and that package are, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5620), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DELIVERIES } from "../manifest/van.ts";
import type { Row } from "../shop/port.ts";
import { addOnBundle, appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "../testing/contract-harness.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";
import { linesOf, mailsOf, makeReady, num, placeOrder, standUp, stopsOf, yes, type Stand } from "../testing/van-stand.ts";

const base = missing() ?? ["customiser", "forms"].map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the van's update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0221");
/** The first half needs no Deliveries; the second waits for an add-ons checkout that has it. */
const noVan = missingAddOn(DELIVERIES);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5620);
/** This checkout under a version later than 0.2.21, whatever it says today. */
const THIS = JSON.stringify({ ...(JSON.parse(MANIFEST_TEXT) as Record<string, unknown>), version: "0.2.99" });

describe.skipIf(why !== null)(`0.2.21 updated to the studio's own van${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let service: Row;
      const before = new Map<string, Row>();
      const linesBefore = new Map<string, Row[]>();

      const get = (order: Row) => stand.row("orders", order["id"]);
      const buy = async (who: string) => (await placeOrder(stand, who, service["id"])).order;
      const post = async (order: Row): Promise<Row> => {
        for (const line of await linesOf(stand, order)) await stand.set(stand.admin, "order_lines", line["id"], { stage: "posted" });
        return stand.set(stand.admin, "orders", order["id"], { status: "posted" });
      };
      const told = async (order: Row) => (await mailsOf(stand, order, "order-posted")).length;

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0221"]!);
        expect(earlier.version).toBe("0.2.21");
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "van_update", earlier, ["customiser", "forms"]);
        service = (await stand.shop()).catalogue.services[0]! as unknown as Row;
        const bench = await buy("Bea");
        await stand.set(stand.admin, "orders", bench["id"], { status: "making" });
        const orders = { placed: await buy("Ada"), bench, ready: await makeReady(stand, stand.admin, await buy("Cy")), back: await makeReady(stand, stand.admin, await buy("Dora")), posted: await post(await makeReady(stand, stand.admin, await buy("Eli"))) };
        await until(async () => ((await told(orders.posted)) === 1 ? true : undefined), "the e-mail of the one posted before", 60_000);
        for (const [name, order] of Object.entries(orders)) {
          before.set(name, await get(order));
          linesBefore.set(name, await linesOf(stand, order));
        }

        const app = appBundle({ manifest: THIS });
        const staged = await stand.admin.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await stand.admin.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await stand.admin.post<{ to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/maker/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
        expect(reply.body.to).toBe(app.version);
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("keeps every order and its pieces as they were, and works the new figures out for them", async () => {
        for (const [name, was] of before) {
          const now = await get(was);
          expect(Object.fromEntries(Object.keys(was).map((key) => [key, now[key]])), name).toEqual(was);
          expect([yes(now["by_van"]), now["van_receipt"] ?? null, now["delivery_stage"] ?? null, now["van_tells"] ?? null, now["van_order"] ?? null], name).toEqual([false, null, null, null, null]);
          expect([num(now["address_open"]), num(now["in_person"]), num(now["post_free"]) + num(now["post_hold"])], name).toEqual([name === "posted" ? 0 : 1, 0, [1, 2].includes(num(was["pay_mode"])) ? 1 : 0]);
          const lines = await linesOf(stand, was);
          linesBefore.get(name)!.forEach((line, i) => expect(Object.fromEntries(Object.keys(line).map((key) => [key, lines[i]![key]])), `${name}, piece ${String(i)}`).toEqual(line));
        }
        expect((await stand.rows("postage_services")).some((s) => yes(s["own_van"]))).toBe(false);
        expect((await stand.shop()).catalogue.services.some((s) => s.ownVan === true)).toBe(false);
      });

      it("goes on with them as before: made, back to the bench, posted once and told once, held once it has left", async () => {
        expect((await makeReady(stand, stand.admin, before.get("placed")!))["status"]).toBe("ready");
        const back = ok(await stand.change(stand.admin, "orders", before.get("back")!["id"], { status: "making" }, "ready"));
        expect((back as { data: Row }).data["status"]).toBe("making");
        const posted = await post(before.get("ready")!);
        await until(async () => ((await told(posted)) > 0 ? true : undefined), "its posted e-mail", 60_000);
        expect([await told(posted), await told(before.get("posted")!)]).toEqual([1, 1]);
        for (const gone of [posted, before.get("posted")!]) expect((await stand.change(stand.admin, "orders", gone["id"], { address_line1: "1 Other St" })).status).toBeGreaterThanOrEqual(400);
        // And one bought after the update.
        const next = await post(await makeReady(stand, stand.admin, await buy("Fay")));
        await until(async () => ((await told(next)) === 1 ? true : undefined), "its posted e-mail", 60_000);
      }, 300_000);

      it.skipIf(noVan !== null)("Deliveries comes later: nothing from before is a stop, and only what is bought from then on goes with the van", async () => {
        const addOn = addOnBundle(DELIVERIES);
        const staged = await stand.admin.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 600)).toContain(staged.status);
        const installed = await stand.admin.post("/api/v1/add-ons", { key: addOn.key, version: addOn.version, attachTo: ["maker"], connectionId: stand.connectionId });
        expect([200, 201], JSON.stringify(installed.body).slice(0, 1500)).toContain(installed.status);
        expect(await stand.rows("deliveries_stops")).toEqual([]);

        // The studio makes its post service the van's: what was bought by it before still goes by post.
        await stand.set(stand.admin, "postage_services", service["id"], { own_van: true });
        for (const name of ["bench", "back"]) {
          const order = before.get(name)!;
          for (const line of await linesOf(stand, order)) {
            if (line["stage"] === "make") await stand.set(stand.admin, "order_lines", line["id"], { stage: "making" });
            if (line["stage"] !== "ready") await stand.set(stand.admin, "order_lines", line["id"], { stage: "ready" });
          }
          const ready = await stand.set(stand.admin, "orders", order["id"], { status: "ready" });
          expect([ready["status"], yes(ready["by_van"])], name).toEqual(["ready", false]);
        }
        expect(await stand.rows("deliveries_stops")).toEqual([]);

        const next = await makeReady(stand, stand.admin, await buy("Gus"));
        expect(yes(next["by_van"])).toBe(true);
        expect((await stopsOf(stand, next)).map((s) => [s["reference"], s["line1"]])).toEqual([[next["number"], "12 Mill Lane"]]);
        expect(await stand.rows("deliveries_stops")).toHaveLength(1);
      }, 300_000);
    });
  });
});
