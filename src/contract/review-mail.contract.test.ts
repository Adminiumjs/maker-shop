/**
 * PLAN 91: BIRCH ROW ASKS WHAT A CUSTOMER THOUGHT OF THE DEAREST PIECE THEY ORDERED, A WEEK AFTER IT WAS POSTED.
 *
 * On each engine, the app installed with the Customiser and Forms & surveys (as an operator ticks them), its sample
 * added at 16:40 on Thursday 6 August 2026 in Settle. Orders placed through the shop's own door (`AdminiumShop`) and
 * moved through the studio to posted. Then:
 *
 *   - the sample adds no review, so none can reach a live total (LEG-14);
 *   - a new install asks nobody (the settings row is the owner's own: no seed may fill it), and shows reviews;
 *   - while it asks nobody, a posted order queues no review e-mail, nor once asking is turned on after;
 *   - asking, a posted order of two pieces queues the request at 10:00 seven days after it was posted, and the
 *     reminder four days after that, both about its dearest line;
 *   - an order whose box said "Don't ask me to review this order" queues none;
 *   - an order made in the studio queues none unless the owner ticked "Told about the review e-mail" (LEG-6);
 *   - at the request's hour the e-mail goes out to the customer with its review link; through the shop's door the
 *     link names the piece, takes one review into Forms & surveys, waiting, stamps the line, and refuses a second;
 *   - and once the line is reviewed, the reminder is never sent.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons checkout are, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5900), three an engine.
 */
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumShop } from "../shop/door.ts";
import { isShopError, type Catalogue, type Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "./harness.ts";
import { plain, sinkMail, subjectOf } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";

const ADD_ONS = ["customiser", "forms"] as const;
const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review mail contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5900);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 16:40 on Thursday 6 August 2026 in Settle (British Summer Time). */
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const DAY = 86_400_000;
/** 10:00 in Settle in August (UTC+1) on the day `days` after a moment's day there. */
const tenAfter = (at: string, days: number) => Date.parse(`${new Date(Date.parse(at) + 3_600_000).toISOString().slice(0, 10)}T09:00:00Z`) + days * DAY;
const num = (value: unknown) => Number(value ?? 0);

/** A forms table by its ref, or the app's own. */
const tableName = (ref: string) => (ref.startsWith("forms_") ? ref : `maker_${ref}`);

describe.skipIf(why !== null)(`the review e-mail${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let tables: Record<string, string> = {};
      let door: AdminiumShop;
      let catalogue: Catalogue;
      const data = (ref: string) => `/api/v1/data/${connectionId}/${encodeURIComponent(tables[ref] ?? tableName(ref))}`;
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
      const create = async (ref: string, values: Row): Promise<Row> => {
        const reply = await staff.post<{ data: Row }>(data(ref), { values });
        if (reply.status !== 201 && reply.status !== 200) throw new Error(`create ${ref}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
        return reply.body.data;
      };
      const settings = async (): Promise<Row> => (await rows("settings"))[0]!;
      const reviewMails = async (order: Row): Promise<Row[]> => (await rows("messages")).filter((m) => String(m["order_id"]) === String(order["id"]) && String(m["kind"]).startsWith("review-"));
      const shopper = (who: string) => ({ name: `${who} Shah`, email: `${who.toLowerCase()}.review.${engine}@birch-row-shoppers.dev`, address_line1: "12 Mill Lane", town: "Settle", postcode: "BD24 9AA", may_email: false, language: "en-US" });

      /** Pieces that need no proof, dearest first, at two prices. */
      const plain2 = () => {
        const free = catalogue.products.filter((p) => !p.takesLettering && p.baseId === null).sort((a, b) => Number(b.price) - Number(a.price));
        const dear = free[0]!;
        const cheap = free.find((p) => Number(p.price) < Number(dear.price))!;
        return [dear, cheap];
      };
      const first = (productId: unknown, kind: string) => catalogue.options.filter((o) => String(o.productId) === String(productId) && o.kind === kind)[0]?.id ?? null;
      const lineOf = (productId: unknown, i: number): BasketLine => ({ id: `l${String(i)}`, productId: productId as never, qty: 1, materialId: first(productId, "material"), sizeId: first(productId, "size"), finishId: first(productId, "finish"), lettering: null, design: null, features: [] });
      const second = () => catalogue.services.find((s) => s.code === "second")!.id;

      /** An order through the shop's own door: its row as the studio reads it. */
      const placed = async (who: string, productIds: unknown[], more: Row = {}): Promise<Row> => {
        const body = orderBody({ ...shopper(who), service_id: second(), ...more }, productIds.map((id, i) => lineOf(id, i)));
        const quoted = await door.quote(body);
        const made = await door.place(body, `maker-review-${engine}-${who}-0123456789`, String(quoted.order["total"]));
        return row("orders", made.order["id"]);
      };
      /** On the bench and out of the door: the order's lines made and ready, then posted, as the studio moves them. */
      const post = async (order: Row): Promise<Row> => {
        await patch("orders", order["id"], { status: "making" });
        const lines = (await rows("order_lines")).filter((l) => String(l["order_id"]) === String(order["id"]));
        for (const line of lines) {
          await patch("order_lines", line["id"], { stage: "making" });
          await patch("order_lines", line["id"], { stage: "ready" });
        }
        await patch("orders", order["id"], { status: "ready" });
        for (const line of lines) await patch("order_lines", line["id"], { stage: "posted" });
        await patch("orders", order["id"], { status: "posted" });
        return row("orders", order["id"]);
      };
      /** Long enough for a producer to have queued one, if it would. */
      const aMoment = () => new Promise((resolve) => setTimeout(resolve, 5_000));

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, THURSDAY - 60_000, { database: `maker_review_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `maker-review-contract-${engine}-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "birch-row", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const addOns = ADD_ONS.map((key) => addOnBundle(key));
        for (const addOn of addOns) {
          const staged = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
          if (![200, 201].includes(staged.status)) throw new Error(`${addOn.key} upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        }
        const app = appBundle({ manifest: MANIFEST_TEXT });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: addOns.map((a) => a.key) })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        const installed = ok(await staff.post<{ rules: { skipped: unknown[] } }>("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: addOns.map((a) => ({ key: a.key, version: a.version })) }));
        if (installed.rules.skipped.length > 0) throw new Error(`the install skipped rules: ${JSON.stringify(installed.rules.skipped).slice(0, 3000)}`);
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(THURSDAY, true);
        await addSample(staff);
        await server.setClock(THURSDAY);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));

        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string> }>("/apps/maker/customer/surface-config.json"));
        const originFetch: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          return fetch(input, { ...init, headers });
        };
        tables = served.tables ?? {};
        door = new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }) }, { fetch: originFetch });
        catalogue = await door.catalogue();
        useShop.setState({ catalogue });
        // Paid or not, the pieces go to the bench: this contract is about the posting, not the money.
        const s = await settings();
        if (s["pay_first"] === true) await patch("settings", s["id"], { pay_first: false });
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("adds no review with the sample, so no sample review ever counts in a live total (LEG-14)", async () => {
        expect(await rows("forms_reviews")).toEqual([]);
        expect(await rows("forms_review_totals")).toEqual([]);
      });

      it("starts asking nobody and showing reviews; a posted order queues nothing, nor once asking is turned on", async () => {
        const s = await settings();
        expect([s["reviews_on"], s["reviews_public"], s["reviews_public_since"] ?? null]).toEqual([false, true, null]);
        const [dear] = plain2();
        const order = await post(await placed("Ada", [dear!.id]));
        expect([order["status"], order["channel"], num(order["review_ask"])]).toEqual(["posted", "online", 1]);
        await aMoment();
        expect(await reviewMails(order)).toEqual([]);
        await patch("settings", s["id"], { reviews_on: true });
        await aMoment();
        expect(await reviewMails(order)).toEqual([]);
      }, 300_000);

      let asked: Row;
      let who: ReturnType<typeof shopper>;
      it("asking, queues the request and the reminder about the order's dearest line, at 10:00 a week on and four days after", async () => {
        const [dear, cheap] = plain2();
        who = shopper("Bea");
        // The cheaper piece first: the dearest is found by its total, not its place.
        asked = await post(await placed("Bea", [cheap!.id, dear!.id]));
        const lines = (await rows("order_lines")).filter((l) => String(l["order_id"]) === String(asked["id"]));
        const dearest = [...lines].sort((a, b) => num(b["line_total"]) - num(a["line_total"]))[0]!;
        expect(String(dearest["product_id"])).toBe(String(dear!.id));
        expect([asked["channel"], String(asked["line_id"]), num(asked["review_ask"]), asked["review_ask_from"] !== null]).toEqual(["online", String(dearest["id"]), 1, true]);
        const queued = await until(async () => {
          const found = await reviewMails(asked);
          return found.length === 2 ? found : undefined;
        }, "the review request and its reminder queued", 60_000);
        const posted = String(asked["posted_at"]);
        expect(queued.map((m) => [m["kind"], Date.parse(String(m["due"])), String(m["line_id"]), m["status"]]).sort()).toEqual(
          [
            ["review-reminder", tenAfter(posted, 11), String(dearest["id"]), "queued"],
            ["review-request", tenAfter(posted, 7), String(dearest["id"]), "queued"],
          ].sort(),
        );
      }, 300_000);

      it("queues none for an order whose box said no", async () => {
        const [dear] = plain2();
        const order = await post(await placed("Cy", [dear!.id], { no_review_request: true }));
        expect([order["no_review_request"], num(order["review_ask"])]).toEqual([true, 0]);
        await aMoment();
        expect(await reviewMails(order)).toEqual([]);
      }, 300_000);

      it("queues none for an order made in the studio unless the owner said it at the sale (LEG-6), then asks", async () => {
        const [dear] = plain2();
        // Ada, a known customer (her first order came through the shop): never Bea, whose request the next test reads.
        const ada = shopper("Ada");
        const customer = (await rows("customers")).find((c) => String(c["email"]) === ada.email)!;
        const desk = async (told: boolean): Promise<Row> => {
          const order = await create("orders", { name: ada.name, email: ada.email, address_line1: "12 Mill Lane", town: "Settle", postcode: "BD24 9AA", service_id: second(), customer_id: customer["id"], told_reviews: told, language: "en-US" });
          await create("order_lines", { order_id: order["id"], product_id: dear!.id, qty: 1, position: 1, material_id: first(dear!.id, "material"), size_id: first(dear!.id, "size"), finish_id: first(dear!.id, "finish") });
          return post(await row("orders", order["id"]));
        };
        const untold = await desk(false);
        expect([untold["channel"], num(untold["review_ask"])]).toEqual(["desk", 0]);
        const told = await desk(true);
        expect([told["channel"], told["told_reviews"], num(told["review_ask"])]).toEqual(["desk", true, 1]);
        await until(async () => ((await reviewMails(told)).length === 2 ? true : undefined), "the told order's two review e-mails", 60_000);
        expect(await reviewMails(untold)).toEqual([]);
      }, 300_000);

      it("sends the request at its hour; through the shop's door its link names the piece and takes one review, waiting", async () => {
        await server.setClock(tenAfter(String(asked["posted_at"]), 7) + 60_000);
        // A week on: the staff session has run out, as a person's would; signed in again.
        await staff.signIn(ADMIN.email, ADMIN.password);
        const subject = subjectOf(MANIFEST_TEXT, "review-request", { "line.product_name": String((await row("order_lines", asked["line_id"]))["product_name"]) });
        const sent = await until(async () => (await sinkMail(server.sink)).find((m) => m.to.includes(who.email) && subject.test(m.subject)), "the review request in the sink", 180_000);
        const dearest = await row("order_lines", asked["line_id"]);
        expect(plain(sent.html)).toContain(String(dearest["product_name"]));
        // The five stars each open the page with theirs chosen; the stop link is the e-mail's own.
        for (const n of [1, 2, 3, 4, 5]) expect(sent.html).toMatch(new RegExp(`/review#[A-Za-z0-9_.-]{20,}(&amp;|&)star=${String(n)}`));
        const token = /\/review#([A-Za-z0-9_.-]{20,})/.exec(sent.html)?.[1];
        expect(token, sent.html.slice(0, 2000)).toBeDefined();
        const reviews = door.reviews();
        const open = await reviews.readLink(token!);
        expect([open.open, open.reviewedAt, open.about]).toEqual([true, null, dearest["product_name"]]);
        // Shown as the first name and an initial (`shownName.full`).
        expect(open.shownName).toBe("Bea S.");
        await reviews.sendLink(token!, { stars: 5, title: "Better than the photo", body: "The grain is lovely and it came well wrapped." });
        let refused: unknown = null;
        try {
          await reviews.sendLink(token!, { stars: 1, title: null, body: null });
        } catch (error) {
          refused = error;
        }
        expect(isShopError(refused), String(refused)).toBe(true);
        const review = await until(async () => (await rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(asked["line_id"])), "the review in Forms", 30_000);
        expect([review["state"], num(review["stars"]), review["title"], review["about_name"], review["shown_name"]]).toEqual(["waiting", 5, "Better than the photo", dearest["product_name"], "Bea S."]);
        expect((await row("order_lines", asked["line_id"]))["reviewed_at"]).not.toBeNull();
        expect((await reviews.readLink(token!)).reviewedAt).not.toBeNull();
      }, 300_000);

      it("shows the review on the shop once the studio publishes it, through the shop's own reader", async () => {
        const review = (await rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(asked["line_id"]))!;
        await patch("forms_reviews", review["id"], { state: "published" });
        const dearest = await row("order_lines", asked["line_id"]);
        const source = door.reviews().source();
        const about = String(dearest["product_id"]);
        const totals = await until(async () => (await source.totals(about)) ?? undefined, "the piece's totals", 30_000);
        expect([totals.count, totals.sum]).toEqual([1, 5]);
        const page = await source.page({ about, stars: null, limit: 10, offset: 0 });
        expect(page.list.map((r) => [r.stars, r.title, r.name])).toEqual([[5, "Better than the photo", "Bea S."]]);
        expect((await source.page({ about: null, stars: 5, limit: 10, offset: 0 })).list).toHaveLength(1);
      }, 120_000);

      it("never sends the reminder once the line is reviewed", async () => {
        await server.setClock(tenAfter(String(asked["posted_at"]), 11) + 60_000);
        await staff.signIn(ADMIN.email, ADMIN.password);
        const reminder = await until(async () => {
          const found = (await reviewMails(asked)).find((m) => m["kind"] === "review-reminder");
          return found !== undefined && found["status"] !== "queued" ? found : undefined;
        }, "the reminder to leave the queue", 180_000);
        expect(reminder["status"], JSON.stringify(reminder)).not.toBe("sent");
        const subject = subjectOf(MANIFEST_TEXT, "review-reminder", { "line.product_name": String((await row("order_lines", asked["line_id"]))["product_name"]) });
        expect((await sinkMail(server.sink)).filter((m) => m.to.includes(who.email) && subject.test(m.subject))).toEqual([]);
      }, 300_000);
    });
  });
});
