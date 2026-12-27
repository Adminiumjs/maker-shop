/**
 * BIRCH ROW'S OWN VAN: an order that Deliveries brings, from the checkout to the door.
 *
 * On each engine, the app installed with the Customiser, Forms & surveys and Deliveries, its sample added at 16:40 on
 * Thursday 6 August 2026 in Settle. Each person signed in as themselves: a shopper at the checkout, the owner, the
 * maker and the packer of the studio, the planner and the driver of the van.
 *
 *   - the owner SETS IT UP in the studio's Settings, and the shop offers it with the postcodes it goes to; a service is
 *     the van's or goes abroad, never both;
 *   - at the CHECKOUT its price and its likely day are told, and the order knows it goes with the van;
 *   - READY, with its last piece and not with the first, the order is a stop: where to, and what each piece is made of,
 *     never the words on it or the shopper's note; BACK ON THE BENCH it is taken back; ready again it is a second stop;
 *   - a CORRECTED ADDRESS reaches the stop until the driver is at the door, and again after a failed try;
 *   - the order LEARNS that the driver set off, and is posted by itself with its pieces, and no second e-mail; that a
 *     neighbour took it; that only some of it was handed over; that nobody was there, and nothing else of it moves;
 *   - what its customer reads, and what is kept from them; when they are asked for a review;
 *   - a round that is over leaves its open stop waiting for a new day;
 *   - REMOVING a customer, by themselves or by the studio, empties their stops too, while Deliveries is off as well;
 *   - Deliveries SWITCHED OFF: every order is made ready as before, and the van's is caught up with later.
 *
 * It runs with `CONTRACT=1` where a built Adminium and the add-ons, Deliveries among them, are, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5600), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DELIVERIES } from "../manifest/van.ts";
import { VAN_DAYS, SETTINGS } from "../manifest/settings.ts";
import type { Row } from "../shop/port.ts";
import type { AdminiumStudio } from "../studio/adminiumStudio.ts";
import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Caller, type Engine } from "../testing/contract-harness.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";
import { markHandedOver } from "../studio/actions.ts";
import { sinkMail } from "./mail.ts";
import { day, heard, iso, linesOf, mailsOf, makeReady, num, office, placeOrder, plainPieces, staged, standUp, stopsOf, thisApp, THURSDAY, yes, type Stand } from "../testing/van-stand.ts";
import { removedStillInVan, stopNamesNobody } from "../studio/facts.ts";

const ADD_ONS = ["customiser", "forms", DELIVERIES] as const;
const base = missing() ?? ["customiser", "forms"].map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the van's contract must run here, and cannot: ${base}`);
/** Deliveries may be later than the add-ons at hand. */
const why = base ?? missingAddOn(DELIVERIES);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5600);
const DAY = 86_400_000;
const WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DRIVES = new Set(String(SETTINGS.find((s) => s.key === VAN_DAYS)!.default).split(","));

describe.skipIf(why !== null)(`Birch Row's own van${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let owner: Caller;
      let maker: Caller;
      let packer: Caller;
      let planner: Caller;
      let driver: Caller;
      let studio: AdminiumStudio;
      let van: ReturnType<typeof office>;
      let vanId: unknown;
      let postId: unknown;

      const get = (order: Row) => stand.row("orders", order["id"]);
      const stops = (order: Row) => stopsOf(stand, order);
      const hears = (order: Row, what: string, is: (row: Row) => boolean) => heard(stand, order, what, is);
      /** The van's first day after `from`, the studio's closures left out. */
      const drivesAfter = async (from: string): Promise<string> => {
        const closures = (await stand.rows("closures")).filter((c) => yes(c["active"]));
        for (let at = Date.parse(`${from}T12:00:00Z`) + DAY; ; at += DAY) {
          const on = iso(at).slice(0, 10);
          if (DRIVES.has(WEEK[new Date(at).getUTCDay()]!) && !closures.some((c) => day(c["from_date"])! <= on && on <= (day(c["to_date"]) ?? day(c["from_date"]))!)) return on;
        }
      };
      const ready = async (who: string, more: Row = {}, pieces = 1) => {
        const { order } = await placeOrder(stand, who, vanId, pieces, more);
        return makeReady(stand, maker, order);
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "van", thisApp(MANIFEST_TEXT), ADD_ONS);
        owner = (await stand.hire(/^owner$/i, "Nell", true)).caller;
        maker = (await stand.hire(/^maker$/i, "Jo", true)).caller;
        packer = (await stand.hire(/^packer$/i, "Ade", true)).caller;
        planner = (await stand.hire(/^delivery planner$/i, "Paula", false)).caller;
        const hired = await stand.hire(/^driver$/i, "Dario", false);
        driver = hired.caller;
        van = office(stand, planner, driver, hired.id);
        studio = await stand.studio(owner);
        postId = (await stand.shop()).catalogue.services[0]!.id;
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("is set up by the owner, and offered in the shop with where it goes; abroad and the van are never one service", async () => {
        expect((await stand.shop()).catalogue.services.some((s) => s.ownVan === true)).toBe(false);
        await studio.van().save({ id: null, name: "Our own van", area: "BD24, LA2", price: "5.00", byWeight: false, offered: true });
        const [kept] = await studio.van().rows();
        expect(kept).toMatchObject({ name: "Our own van", area: "BD24, LA2", byWeight: false, offered: true });
        expect(num(kept!.price)).toBe(5);
        vanId = kept!.id;
        const service = (await stand.shop()).catalogue.services.find((s) => String(s.id) === String(vanId));
        expect(service).toMatchObject({ ownVan: true, area: "BD24, LA2", name: "Our own van" });
        // The packer keeps no postage.
        await expect((await stand.studio(packer)).van().save({ ...kept!, area: "" })).rejects.toBeDefined();
        expect((await stand.change(stand.admin, "postage_services", vanId, { abroad: true })).status).toBe(403);
        expect((await stand.admin.post(stand.data("postage_services"), { values: { code: "both", name: "Both", abroad: true, own_van: true, country: "DE" } })).status).toBe(403);
        // Sent again as it is, nothing moves.
        await studio.van().save(kept!);
        expect(await studio.van().rows()).toEqual([kept]);
      });

      it("is bought at the checkout, its price and its likely day told before it is placed", async () => {
        const { door, catalogue } = await stand.shop();
        const line = plainPieces(catalogue, 1)[0]!;
        const quoted = await door.quote({ values: { service_id: vanId, language: "en-US" }, children: { order_lines: [{ values: { product_id: line.productId, qty: 1 } as never }] } } as never);
        expect([num(quoted.order["postage"]), yes(quoted.order["by_van"])]).toEqual([5, true]);
        expect(day(quoted.order["est_van_day"])).toBe(await drivesAfter(day(quoted.order["post_by"])!));
        const { order } = await placeOrder(stand, "Vera", vanId, 1, { phone: "01729 555 0142" });
        expect([yes(order["by_van"]), num(order["postage"]), order["phone"], day(order["est_van_day"])]).toEqual([true, 5, "01729 555 0142", await drivesAfter(day(order["post_by"])!)]);
        expect(await stops(order)).toEqual([]);
        // The usual post beside it is as it was.
        const post = (await placeOrder(stand, "Pia", postId)).order;
        expect([yes(post["by_van"]), post["van_order"] ?? null, num(post["address_open"])]).toEqual([false, null, 1]);
      });

      it("goes to the office with its last piece: where to, and what it is made of, never the words or the note", async () => {
        const { order } = await placeOrder(stand, "Ada", vanId, 3, { note: "A present for Mia" });
        await stand.set(maker, "orders", order["id"], { status: "making" });
        const lines = await linesOf(stand, order);
        expect(lines).toHaveLength(3);
        await stand.set(stand.admin, "order_lines", lines[0]!["id"], { stage: "cancelled" });
        await stand.set(maker, "order_lines", lines[1]!["id"], { stage: "making" });
        await stand.set(maker, "order_lines", lines[1]!["id"], { stage: "ready" });
        // One piece on the shelf is no delivery yet.
        expect(await stops(order)).toEqual([]);
        await stand.set(maker, "order_lines", lines[2]!["id"], { stage: "making" });
        await stand.set(maker, "order_lines", lines[2]!["id"], { stage: "ready" });
        const row = await stand.set(maker, "orders", order["id"], { status: "ready" });
        expect(day(row["van_day"])).toBe(await drivesAfter(day(iso(THURSDAY))!));
        const made = await stops(order);
        expect(made).toHaveLength(1);
        expect(made[0]).toMatchObject({ reference: order["number"], state: "waiting", name: "Ada Shah", line1: "12 Mill Lane", postcode: order["postcode"], town: order["town"], email: order["email"] });
        expect(day(made[0]!["wanted_day"])).toBe(day(row["van_day"]));
        const items = (await stand.rows("deliveries_stop_items")).filter((i) => String(i["stop_id"]) === String(made[0]!["id"]));
        expect(items.map((i) => [i["name"], num(i["quantity"]), i["item_note"] ?? null])).toEqual([lines[1]!, lines[2]!].map((l) => [l["product_name"], num(l["qty"]), l["made_of"] ?? null]));
        expect(JSON.stringify([made, items])).not.toContain("Mia");
        const told = await hears(order, "that it waits for a round", staged(1));
        expect([told["delivery_state"], told["status"], num(told["van_tells"])]).toEqual(["waiting", "ready", 1]);
      });

      it("leaves an order that goes by post as it always was", async () => {
        const order = await makeReady(stand, maker, (await placeOrder(stand, "Rosa", postId)).order);
        expect(await stops(order)).toEqual([]);
        for (const line of await linesOf(stand, order)) await stand.set(packer, "order_lines", line["id"], { stage: "posted" });
        const posted = await stand.set(packer, "orders", order["id"], { status: "posted" });
        expect([posted["van_receipt"] ?? null, posted["van_tells"] ?? null, posted["van_left_at"] ?? null, num(posted["address_open"])]).toEqual([null, null, null, 0]);
        await until(async () => ((await mailsOf(stand, order, "order-posted")).length === 1 ? true : undefined), "its posted e-mail", 60_000);
        for (const who of [owner, stand.admin]) expect((await stand.change(who, "orders", order["id"], { address_line1: "1 Other St" })).status).toBeGreaterThanOrEqual(400);
      });

      it("comes back when it goes back to the bench, and is a second stop when it is ready again", async () => {
        const order = await ready("Bea");
        await hears(order, "the stop", staged(1));
        await stand.set(maker, "orders", order["id"], { status: "making" }, "ready");
        expect((await stops(order)).map((s) => s["state"])).toEqual(["withdrawn"]);
        const back = await hears(order, "that it was taken back", staged(0));
        expect([back["delivery_state"], back["van_tells"] ?? null]).toEqual(["withdrawn", null]);
        await stand.set(maker, "orders", order["id"], { status: "ready" });
        expect((await stops(order)).map((s) => s["state"])).toEqual(["withdrawn", "waiting"]);
        expect((await hears(order, "the second stop", staged(1)))["delivery_state"]).toBe("waiting");
      });

      it("lets nobody type what only Deliveries says", async () => {
        const { order } = await placeOrder(stand, "Cy", vanId);
        for (const who of [owner, maker, packer])
          for (const values of [{ delivery_state: "delivered" }, { delivery_stage: 4 }, { van_receipt: 1 }, { delivery_note: "door" }, { by_van: false }, { van_left_at: iso(stand.now()) }]) expect((await stand.change(who, "orders", order["id"], values as Row)).status, JSON.stringify(values)).toBeGreaterThanOrEqual(400);
      });

      it("is posted by itself when the driver sets off for its door, its pieces after it, and nobody is told twice", async () => {
        const order = await ready("Dora", {}, 2);
        const [stop] = await stops(order);
        await hears(order, "the stop", staged(1));
        const run = await van.letOut([stop!]);
        const onVan = await hears(order, "that it is on the van", staged(2));
        expect([onVan["status"], num(onVan["address_open"])]).toEqual(["ready", 1]);
        // Corrected while the van is out, before the driver sets off for it: by the owner, on the order's card.
        await expect((await stand.studio(maker)).saveAddress(onVan as never, { address_line1: "9 Not Yours" })).rejects.toBeDefined();
        await studio.saveAddress(onVan as never, { address_line1: "2 Mill Lane" });
        expect((await stops(order)).map((s) => [s["line1"], s["state"]])).toEqual([["2 Mill Lane", "planned"]]);
        await stand.set(driver, "deliveries_stops", stop!["id"], { state: "on_way", on_way_said_at: iso(stand.now()) });
        const posted = await hears(order, "posted by itself", (row) => row["status"] === "posted");
        expect([num(posted["delivery_stage"]), num(posted["address_open"]), posted["posted_at"] !== null, posted["van_left_at"] !== null]).toEqual([3, 0, true, true]);
        // Too late for the address, and to take it back.
        expect((await stand.change(owner, "orders", order["id"], { address_line1: "3 Mill Lane" })).status).toBeGreaterThanOrEqual(400);
        expect((await stand.change(maker, "orders", order["id"], { status: "making" }, "posted")).status).toBeGreaterThanOrEqual(400);
        await van.handOver(stop!, { kind: "neighbour", to_name: "Kolbe" });
        const delivered = await hears(order, "delivered", staged(4));
        expect([delivered["delivery_state"], delivered["delivery_note"], num(delivered["delivery_how"]), delivered["delivered_at"] !== null]).toEqual(["delivered", "neighbour", 2, true]);
        await van.home(run);
        await until(async () => ((await linesOf(stand, order)).every((l) => l["stage"] === "posted") ? true : undefined), "its pieces posted after it", 400_000);
        expect((await stops(order)).length).toBe(1);
        expect(await mailsOf(stand, order, "order-posted")).toEqual([]);
      }, 600_000);

      it("learns it was delivered when the driver never said \"Drive there\", and when only some of it was", async () => {
        const [left, some] = [await ready("Eli"), await ready("Fay", {}, 2)];
        const [one, two] = [(await stops(left))[0]!, (await stops(some))[0]!];
        const run = await van.letOut([one, two]);
        await van.handOver(one, { kind: "left", left_where: "Garage door" });
        const first = await hears(left, "posted and delivered", (o) => o["status"] === "posted" && staged(4)(o));
        expect(num(first["delivery_how"])).toBe(3);
        const [item] = (await stand.rows("deliveries_stop_items")).filter((i) => String(i["stop_id"]) === String(two["id"]) && num(i["quantity"]) === 2);
        await stand.set(driver, "deliveries_stop_items", item!["id"], { short: 1 });
        await van.handOver(two, { kind: "door" });
        const second = await hears(some, "that only some of it came", (o) => o["status"] === "posted" && staged(4)(o));
        expect([second["delivery_state"], second["delivery_note"], num(second["delivery_how"])]).toEqual(["delivered", "2/3", 6]);
        await van.home(run);
      }, 300_000);

      it("learns it was not delivered, and decides nothing: the money and the order stay the studio's", async () => {
        await stand.nextHour();
        const order = await ready("Gus");
        const [stop] = await stops(order);
        const run = await van.letOut([stop!]);
        const before = await get(order);
        await van.failed(stop!, "nobody_there");
        const row = await hears(order, "not delivered", (o) => o["status"] === "posted" && staged(5)(o));
        expect([row["delivery_state"], row["delivery_note"], num(row["delivery_how"]), num(row["address_open"])]).toEqual(["failed", "nobody_there", 5, 1]);
        for (const kept of ["paid", "pay_due", "refunded", "total"]) expect(num(row[kept]), kept).toBe(num(before[kept]));
        // The office brings it again, to the address the customer corrects.
        await studio.saveAddress(row as never, { address_line1: "9 Hill Road", postcode: "LA2 7AB" });
        expect((await stops(order)).at(-1)).toMatchObject({ line1: "9 Hill Road", postcode: "LA2 7AB" });
        await van.home(run);
      }, 300_000);

      it("waits for a new day when its round is over without it", async () => {
        const order = await ready("Hal");
        const [stop] = await stops(order);
        const run = await van.letOut([stop!]);
        await hears(order, "on the van", staged(2));
        await stand.set(planner, "deliveries_runs", run["id"], { driver_id: null });
        ok(await stand.change(planner, "deliveries_runs", run["id"], { state: "closed" }));
        const row = await hears(order, "that it waits again", staged(1));
        expect([row["status"], num(row["address_open"])]).toEqual(["ready", 1]);
      }, 300_000);

      it("shows its customer where the van is, and never the studio's own words for it", async () => {
        const { order, door, token } = await placeOrder(stand, "Ivy", vanId);
        await makeReady(stand, maker, order);
        const [stop] = await stops(order);
        const run = await van.letOut([stop!]);
        await hears(order, "on the van", staged(2));
        const after = door.after();
        expect(await after.openShared(token!)).toBe("opened");
        const mine = async () => (await after.readShared())!.order;
        const seen = await mine();
        expect([yes(seen["by_van"]), num(seen["delivery_stage"]), day(seen["van_day"]) !== null]).toEqual([true, 2, true]);
        for (const kept of ["delivery_note", "delivery_state", "van_receipt", "address_open", "van_left_at"]) expect(kept in seen, kept).toBe(false);
        // A reason the studio wrote for itself: the customer reads that it was not delivered, not why.
        const own = await stand.create(planner, "deliveries_fail_reasons", { name: "Dog in the yard", again: true });
        await van.failed(stop!, String(own["name"]));
        expect((await hears(order, "not delivered", staged(5)))["delivery_note"]).toBe("Dog in the yard");
        const told = await mine();
        expect([num(told["delivery_stage"]), told["delivery_how"] ?? null, JSON.stringify(told).includes("Dog")]).toEqual([5, null, false]);
        await van.home(run);
      }, 300_000);

      it("handed over all the same after it went back to the bench, is the owner's to mark, and no second stop", async () => {
        const order = await ready("Jan");
        const [stop] = await stops(order);
        const run = await van.letOut([stop!]);
        await hears(order, "on the van", staged(2));
        await stand.set(maker, "orders", order["id"], { status: "making" }, "ready");
        await hears(order, "that it is stopped", staged(0));
        // Still on the bench, it cannot be posted.
        expect((await stand.change(owner, "orders", order["id"], { status: "posted" }, "making")).status).toBeGreaterThanOrEqual(400);
        await van.handOver(stop!, { kind: "door" });
        const row = await hears(order, "handed over all the same", staged(4));
        expect([row["status"], num(row["in_person"])]).toEqual(["making", 1]);
        const door = await stand.studio(owner);
        await markHandedOver(door, await door.load(), row as never);
        expect((await get(order))["status"]).toBe("posted");
        expect(await linesOf(stand, order)).toMatchObject([{ stage: "posted" }]);
        expect((await stops(order)).length).toBe(1);
        await van.home(run);
      }, 300_000);

      it("asks for a review a week after it was delivered, never after it only left", async () => {
        await stand.nextHour();
        const order = await ready("Kay");
        const [stop] = await stops(order);
        const run = await van.letOut([stop!]);
        await stand.set(driver, "deliveries_stops", stop!["id"], { state: "on_way", on_way_said_at: iso(stand.now()) });
        await hears(order, "posted by itself", (row) => row["status"] === "posted");
        await new Promise((done) => setTimeout(done, 5_000));
        expect(await mailsOf(stand, order, "review-request")).toEqual([]);
        await van.handOver(stop!, { kind: "door" });
        const row = await hears(order, "delivered", staged(4));
        const asked = await until(async () => (await mailsOf(stand, order, "review-request"))[0], "the review request", 60_000);
        const tenOn = Date.parse(`${day(iso(Date.parse(String(row["delivered_at"])) + 3_600_000))!}T09:00:00Z`) + 7 * DAY;
        expect([Date.parse(String(asked["due"])), asked["status"]]).toEqual([tenOn, "queued"]);
        await van.home(run);
      }, 300_000);

      it("removes a customer from Deliveries too: by themselves, by staff, and while it is switched off", async () => {
        const toggle = async (enabled: boolean) => void ok(await stand.admin.patch(`/api/v1/add-ons/${DELIVERIES}`, { enabled, attachedTo: "maker" }));
        const TABLES = ["deliveries_stops", "deliveries_stop_items", "deliveries_handovers", "deliveries_tries"];
        /** Every word Deliveries still has of somebody, over the tables a stop writes to. */
        const kept = async (words: string[]): Promise<string[]> => {
          const all = JSON.stringify(await Promise.all(TABLES.map((table) => stand.rows(table))));
          return words.filter((word) => all.includes(word));
        };
        const erase = async (by: Caller, address: unknown) => void ok(await by.post("/api/v1/privacy/erase", { address, confirm: address }));
        type End = "waiting" | "planned" | "door" | "neighbour" | "failed";
        const cases: ["self" | "owner" | "admin" | "off", End, string][] = [
          ["self", "waiting", "Lea"], ["self", "planned", "Mara"], ["self", "neighbour", "Nils"], ["owner", "door", "Vera"], ["owner", "failed", "Piet"], ["admin", "neighbour", "Wim"], ["admin", "planned", "Rolf"], ["off", "door", "Svea"],
        ];
        for (const [at, [way, end, who]] of cases.entries()) {
          const said = `${way}, ${end}`;
          const street = `${String(11 + at)} Birch Way`;
          await stand.nextHour();
          const { order, door } = await placeOrder(stand, who, vanId, 1, { address_line1: street });
          await makeReady(stand, maker, order);
          const words = [String(order["name"]), String(order["email"]), street];
          await hears(order, "its stop", staged(1));
          const [stop] = await stops(order);
          if (end === "planned") {
            // On a round the office has not let out yet.
            const later = await stand.create(planner, "deliveries_runs", { day: iso(stand.now() + DAY).slice(0, 10), starts_at: iso(stand.now() + DAY), ends_at: iso(stand.now() + DAY + 3_600_000) });
            await stand.set(planner, "deliveries_stops", stop!["id"], { run_id: later["id"], position: 1, state: "planned" });
          } else if (end !== "waiting") {
            const run = await van.letOut([stop!]);
            if (end === "door") await van.handOver(stop!, { kind: "door", to_name: String(order["name"]) });
            if (end === "neighbour") {
              await van.handOver(stop!, { kind: "neighbour", to_name: `Nora Nextdoor${String(at)}x`, left_where: `Flat ${String(900 + at)}x` });
              words.push(`Nora Nextdoor${String(at)}x`, `Flat ${String(900 + at)}x`);
            }
            if (end === "failed") await van.failed(stop!, "nobody_there");
            await hears(order, end, (row) => staged(end === "failed" ? 5 : 4)(row) && row["status"] === "posted");
            await van.home(run);
          }
          const [before, stood] = [await get(order), (await stops(order))[0]!];
          expect(await kept(words), said).toEqual(words);
          if (way === "off") await toggle(false);
          try {
            if (way === "self") {
              const email = String(order["email"]);
              await door.after().requestCode(email, "en-US");
              const code = await until(async () => (await sinkMail(stand.server.sink)).filter((m) => m.to.includes(email)).map((m) => /\b(\d{6})\b/.exec(m.text)?.[1]).filter((found) => found !== undefined).at(-1), "the code to sign in with", 60_000);
              expect(await door.after().verifyCode(email, code)).toEqual({ ok: true });
              await door.client.forgetMe();
            } else await erase(way === "owner" ? owner : stand.admin, order["email"]);
          } finally {
            if (way === "off") await toggle(true);
          }
          await until(async () => ((await kept(words)).length === 0 ? true : undefined), `${said}: nothing of them left in Deliveries`, 30_000);
          // That there was a stop, its number and how it ended stay, and the order as the law has it kept.
          const [stop2] = await stops(order);
          expect([stop2!["id"], stop2!["state"], stop2!["reference"], stop2!["run_id"] ?? null], said).toEqual([stood["id"], stood["state"], order["number"], stood["run_id"] ?? null]);
          const after = await get(order);
          for (const column of ["number", "status", "total", "name", "address_line1", "delivery_stage"]) expect(after[column], `${said}: ${column}`).toEqual(before[column]);
          // The order's card knows it, as the owner reads it: its stop names nobody.
          const data = await studio.load();
          const read = data.orders.find((o) => String(o.id) === String(order["id"]))!;
          expect([stopNamesNobody(data, read), removedStillInVan(data, read)], said).toEqual([true, false]);
        }

        // Ready only after the removal: a new stop, with the address the order keeps. The owner is reminded once it is over.
        await stand.nextHour();
        const { order: late } = await placeOrder(stand, "Tove", vanId, 1, { address_line1: "31 Birch Way" });
        await erase(owner, late["email"]);
        // MySQL keeps whole seconds.
        await new Promise((resolve) => setTimeout(resolve, 2_100));
        await makeReady(stand, maker, late);
        await hears(late, "its stop", staged(1));
        const [named] = await stops(late);
        expect(named!["line1"]).toBe("31 Birch Way");
        const reminded = async () => {
          const data = await studio.load();
          const read = data.orders.find((o) => String(o.id) === String(late["id"]))!;
          return [stopNamesNobody(data, read), removedStillInVan(data, read)];
        };
        expect(await reminded()).toEqual([false, false]);
        const last = await van.letOut([named!]);
        await van.handOver(named!, { kind: "door", to_name: String(late["name"]) });
        await hears(late, "delivered", staged(4));
        await van.home(last);
        expect(await reminded()).toEqual([false, true]);
      }, 900_000);

      it("makes every order ready while Deliveries is switched off, and catches up when it is back", async () => {
        const toggle = async (enabled: boolean) => void ok(await stand.admin.patch(`/api/v1/add-ons/${DELIVERIES}`, { enabled, attachedTo: "maker" }));
        const offered = async () => (await stand.shop()).catalogue.services.some((s) => s.ownVan === true);
        await stand.nextHour();
        const [mine, post] = [(await placeOrder(stand, "Moe", vanId)).order, (await placeOrder(stand, "Nan", postId)).order];
        const stands = await ready("Ola");
        await hears(stands, "its stop", staged(1));
        expect(await offered()).toBe(true);
        await toggle(false);
        try {
          await makeReady(stand, maker, post);
          await makeReady(stand, maker, mine);
          expect(await stops(mine)).toEqual([]);
          expect((await get(mine))["delivery_stage"] ?? null).toBeNull();
          expect(await offered()).toBe(false);
          // An address is put right where Deliveries has nothing of the order; a stop would leave the driver at the old door.
          await studio.saveAddress((await get(mine)) as never, { address_line1: "9 Elm St" });
          const held = await stand.change(owner, "orders", stands["id"], { address_line1: "9 Elm St" });
          expect([held.status, held.body]).toMatchObject([409, { error: { details: { reason: "add-on-holds", name: "Deliveries" } } }]);
          expect((await get(stands))["address_line1"]).toBe("12 Mill Lane");
        } finally {
          await toggle(true);
        }
        ok(await stand.admin.post(`/api/v1/ledgers/${DELIVERIES}/stops/catch-up`, { connectionId: stand.connectionId }));
        await hears(mine, "the stop that was missed", staged(1));
        expect((await stops(mine)).map((s) => s["line1"])).toEqual(["9 Elm St"]);
        expect(await stops(post)).toEqual([]);
      }, 300_000);
    });
  });
});
