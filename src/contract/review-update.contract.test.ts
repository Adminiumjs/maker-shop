/**
 * THE UPDATE CONTRACT: THE LAST RELEASE (0.2.19) UPDATED IN PLACE TO HOW NEW REVIEWS GO OUT.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_FROM_0219`: the bytes from downloads.adminium.dev,
 * checked against RELEASES.json) installed with the Customiser, Forms & surveys and its sample at 16:40 on Thursday
 * 6 August 2026 in Settle, asking on. Before the update, two orders posted and reviewed through their e-mails' links,
 * one review published by the studio and one waiting, and one order still on the bench. Then THIS build, as an
 * operator updates it. After it:
 *
 *   - every review keeps its state: the update publishes nothing and hides nothing, and makes no review;
 *   - the new settings read the updated install's defaults: check each first, the one-time note not yet answered;
 *     asking and showing stay as the owner left them, and no seed row is written;
 *   - every order from before keeps what it held, and no review e-mail is queued by the update;
 *   - the studio's name may be empty now, as a new install's is until it names itself;
 *   - the order from the bench, posted after the update, is asked, and its review waits for the studio, the filter's
 *     finding given as advice only.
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
import { addOnBundle, addSample, appBundle, boot, Caller, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";
import { sinkMail, subjectOf } from "./mail.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";

const base = missing() ?? (["customiser", "forms"] as const).map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0219");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5960);
/** A live studio's public https address (the sample's own domain): the only kind Adminium sends a review mail on. */
const PUBLIC_ORIGIN = "https://birchrow.example";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const DAY = 86_400_000;
/** 10:00 in Settle in August (UTC+1) on the day `days` after a moment's day there. */
const tenAfter = (at: string, days: number) => Date.parse(`${new Date(Date.parse(at) + 3_600_000).toISOString().slice(0, 10)}T09:00:00Z`) + days * DAY;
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

describe.skipIf(why !== null)(`0.2.19 updated to how new reviews go out${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      // Forms' reviews table by its real name, as a staff page knows it.
      const REVIEWS = "forms_reviews";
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
      const reviews = async (): Promise<Row[]> => rows("forms_reviews");
      /**
       * Adminium sends a review mail only with its stop link, and makes one only on a public https address, as a live
       * studio's is: on the stand's own loopback address every review mail is written off as not reachable. The studio
       * is given one while the requests go out, set before the clock moves, and the stand's own comes back after.
       */
      const whilePublic = async <T,>(run: () => Promise<T>): Promise<T> => {
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: PUBLIC_ORIGIN }));
        try {
          return await run();
        } finally {
          await staff.signIn(ADMIN.email, ADMIN.password);
          ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        }
      };
      /** The review link in the request e-mail sent for an order, at its hour, as the customer's shop reads it. */
      const reviewThrough = async (order: Row, email: string, review: { stars: number; title: string | null; body: string | null }) => {
        const subject = subjectOf(MANIFEST_TEXT, "review-request", { "line.product_name": String((await row("order_lines", order["line_id"]))["product_name"]) });
        const sent = await until(async () => (await sinkMail(server.sink)).find((m) => m.to.includes(email) && subject.test(m.subject)), `the review request to ${email}`, 180_000);
        const token = /\/review#([A-Za-z0-9_.-]{20,})/.exec(sent.html)?.[1];
        if (token === undefined) throw new Error(`no review link in ${sent.html.slice(0, 1500)}`);
        const { door } = await shop();
        const taken = await door.reviews().sendLink(token, review);
        const kept = await until(async () => (await reviews()).find((r) => String(r["subject_key"]) === String(order["line_id"])), "the review in Forms", 30_000);
        return { taken, kept };
      };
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
      const emailOf = (who: string) => `${who.toLowerCase()}.update.${engine}@birch-row-shoppers.dev`;
      const placed = async (who: string): Promise<Row> => {
        const { door, catalogue } = await shop();
        const piece = catalogue.products.filter((p) => !p.takesLettering && p.baseId === null).sort((a, b) => Number(b.price) - Number(a.price))[0]!;
        const first = (kind: string) => catalogue.options.filter((o) => String(o.productId) === String(piece.id) && o.kind === kind)[0]?.id ?? null;
        const line: BasketLine = { id: "l1", productId: piece.id, qty: 1, materialId: first("material"), sizeId: first("size"), finishId: first("finish"), lettering: null, design: null, features: [] };
        const service = catalogue.services.find((s) => s.code === "second")!.id;
        const body = orderBody({ name: `${who} Lindqvist`, email: emailOf(who), address_line1: "12 Mill Lane", town: "Settle", postcode: "BD24 9AA", may_email: false, language: "en-US", service_id: service }, [line]);
        const quoted = await door.quote(body);
        const made = await door.place(body, `maker-review-update-${engine}-${who}-0123456789`, String(quoted.order["total"]));
        return row("orders", made.order["id"]);
      };

      let benchBefore: Row;
      let ordersBefore: Row[];
      let reviewsBefore: Row[];
      let mailsBefore: Row[];

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0219"]!);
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
        // Both add-ons staged; 0.2.19 installs with the Customiser it requires and Forms, as its install ticks it.
        const customiser = addOnBundle("customiser");
        const forms = addOnBundle("forms");
        for (const addOn of [customiser, forms]) {
          const staged = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
          if (![200, 201].includes(staged.status)) throw new Error(`${addOn.key} upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        }
        const stagedEarlier = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(earlier.integrity)}`, earlier.buffer);
        if (![200, 201].includes(stagedEarlier.status)) throw new Error(`upload ${from}: ${JSON.stringify(stagedEarlier.body).slice(0, 1500)}`);
        const body = { key: earlier.key, version: earlier.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [customiser.key, forms.key] })).plan;
        if (!plan.installable) throw new Error(`${from} not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [customiser, forms].map((a) => ({ key: a.key, version: a.version })) }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(THURSDAY, true);
        await addSample(staff);
        await server.setClock(THURSDAY);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        const s = await settings();
        if (s["pay_first"] === true) await patch("settings", s["id"], { pay_first: false });

        // On 0.2.19, asking: two orders placed through its shop and posted; another made and ready, not yet posted.
        await patch("settings", s["id"], { reviews_on: true });
        const ada = await post(await placed("Ada"));
        const eve = await post(await placed("Eve"));
        benchBefore = await placed("Bo");
        await toReady(benchBefore);
        benchBefore = await row("orders", benchBefore["id"]);
        // A week on, both customers review through their e-mails' links; the studio publishes Ada's.
        const first = await whilePublic(async () => {
          await server.setClock(tenAfter(String(ada["posted_at"]), 7) + 60_000);
          await staff.signIn(ADMIN.email, ADMIN.password);
          const adas = await reviewThrough(ada, emailOf("Ada"), { stars: 5, title: "Lovely grain", body: "Came well wrapped." });
          await reviewThrough(eve, emailOf("Eve"), { stars: 3, title: null, body: "Took a while." });
          return adas;
        });
        await patch("forms_reviews", first.kept["id"], { state: "published" });
        reviewsBefore = await reviews();
        expect(reviewsBefore.map((r) => r["state"]).sort()).toEqual(["published", "waiting"]);
        ordersBefore = await rows("orders");
        mailsBefore = await reviewMails();

        // THIS build, as an operator updates it: the plan, then the update, Forms ticked, allowing what its check asks.
        const app = appBundle({ manifest: NEXT.text });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const next = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>(`/api/v1/apps/plan?connectionId=${encodeURIComponent(connectionId)}`, { key: app.key, version: app.version, connectionId, addOns: [customiser.key, forms.key] })).plan;
        expect([next.installable, next.problems]).toEqual([true, []]);
        const reply = await staff.post<{ from: string; to: string; app?: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/maker/update?connectionId=${encodeURIComponent(connectionId)}`, {
          planChecksum: next.checksum,
          addOns: [],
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

      it("keeps every review as it was, published or waiting, and makes none", async () => {
        expect(from).toBe("0.2.19");
        const now = await reviews();
        expect(now.map((r) => [String(r["id"]), r["state"], num(r["stars"])]).sort()).toEqual(reviewsBefore.map((r) => [String(r["id"]), r["state"], num(r["stars"])]).sort());
      });

      it("checks each first, the note not yet answered; asking and showing stay as they were, and no seed row is written", async () => {
        const all = await rows("settings");
        expect(all).toHaveLength(1);
        const s = all[0]!;
        expect([s["reviews_publish"], s["reviews_publish_asked"], s["reviews_on"], s["reviews_public"], s["studio_name"]]).toEqual(["check", false, true, true, "Birch Row"]);
      });

      it("keeps every order from before as it was, and queues no review e-mail", async () => {
        const now = await rows("orders");
        for (const before of ordersBefore) {
          const after = now.find((o) => String(o["id"]) === String(before["id"]))!;
          for (const [column, value] of Object.entries(before)) expect(after[column], `order ${String(before["id"])} ${column}`).toEqual(value);
        }
        expect((await reviewMails()).map((m) => [String(m["id"]), m["kind"]]).sort()).toEqual(mailsBefore.map((m) => [String(m["id"]), m["kind"]]).sort());
      });

      it("lets the studio's name be empty, as a new install's is until it names itself", async () => {
        const s = await settings();
        expect((await patch("settings", s["id"], { studio_name: null }))["studio_name"] ?? null).toBeNull();
        await patch("settings", s["id"], { studio_name: "Birch Row" });
      });

      it("asks the order from the bench once posted, and its review waits, the filter's finding given as advice", async () => {
        const posted = await post(benchBefore);
        expect([posted["status"], num(posted["review_ask"])]).toEqual(["posted", 1]);
        await until(async () => ((await reviewMails()).filter((m) => String(m["order_id"]) === String(posted["id"])).length === 2 ? true : undefined), "Bo's two review e-mails", 60_000);
        const { taken, kept } = await whilePublic(async () => {
          await server.setClock(tenAfter(String(posted["posted_at"]), 7) + 60_000);
          await staff.signIn(ADMIN.email, ADMIN.password);
          return reviewThrough(posted, emailOf("Bo"), { stars: 4, title: null, body: "Call me on 07700 900456 if the next one is late." });
        });
        expect([taken, kept["state"]]).toEqual([{ state: "waiting" }, "waiting"]);
        const holds = ok(await staff.get<{ data: unknown[] }>(`/api/v1/reviews/${connectionId}/${encodeURIComponent(REVIEWS)}/holds?ids=${String(kept["id"])}`)).data;
        expect(holds).toEqual([{ id: String(kept["id"]), reasons: ["phone"], private: null, mode: "check", held: false }]);
      }, 600_000);
    });
  });
});
