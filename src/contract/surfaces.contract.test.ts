/**
 * SEVERAL CUSTOMER SURFACES, ON A BUILT ADMINIUM (plan 83, F4; Adminium
 * 0.3.83).
 *
 * The app and the Customiser are installed on a BUILT Adminium as an operator
 * installs them, with the manifest that ships, whose settings, legal texts
 * and "Cancel a contract" are marked `everySurface`. The owner adds two
 * surfaces beside the shop's own: "Trade", open to the customers the studio
 * invited, and "Shut", switched off; each has a domain of its own. Then,
 * through the shop's own door and as a browser on each domain asks:
 *
 * - the config names each surface, and a switched-off one is still served
 *   (Adminium serves it only to an app that keeps something open on every
 *   surface: the proof the installed manifest carries `everySurface`);
 * - a stranger on Trade is refused the catalogue with
 *   `401 SURFACE_SIGN_IN_REQUIRED`, which the shop hears as its sign-in gate,
 *   and still reads the studio and its legal texts;
 * - signed in with an address not on Trade's list: `403 SURFACE_NOT_MEMBER`;
 *   with an invited address: the shop;
 * - a sign-in link for Trade opened on the shop's own address is refused
 *   `409 SURFACE_ELSEWHERE` with Trade's address, spending nothing, and the
 *   same link then opens once on Trade's domain;
 * - on Shut the catalogue is refused `403 SURFACE_CLOSED`; the legal texts as
 *   published, Shipping and payment's data and a reduced config still read,
 *   and "Cancel a contract" is taken.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { request } from "node:http";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumShop, freshClientKey } from "../shop/door.ts";
import { isShopError, type Row, type ShopSurface, type SurfaceGate } from "../shop/port.ts";
import { readShop } from "../shop/served.ts";
import { addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";
import { sinkMail, type Mail } from "./mail.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";

const why = missing() ?? missingAddOn("customiser");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5800);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 16:40 on Thursday 6 August 2026 in Settle (British Summer Time). */
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
/** The trade shop's domain, and the switched-off one's. */
const TRADE = "trade.birchrow.dev";
const SHUT = "closed.birchrow.dev";
/** Made-up addresses on a domain not kept for examples: the mail goes to the sink. */
const MEMBER = "ana.trade@birch-row-shoppers.dev";
const OUTSIDER = "olu.walkin@birch-row-shoppers.dev";
const TERMS = "Trade terms: every piece is made to order.";

/**
 * A browser on one of the shop's domains: Node's fetch always says the address it dials as the `Host`, so this one
 * dials the server and says the domain, as a request that came through the domain's DNS does.
 */
function on(base: string, host: string, origin: string): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const url = new URL(String(input), base);
      const headers = Object.fromEntries(new Headers(init?.headers).entries());
      const req = request(
        { hostname: url.hostname, port: url.port, path: `${url.pathname}${url.search}`, method: init?.method ?? "GET", headers: { ...headers, host, origin } },
        (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => {
            const status = res.statusCode ?? 500;
            const body = status === 204 || status === 304 ? null : Buffer.concat(chunks);
            const out = new Headers();
            for (const [name, value] of Object.entries(res.headers)) if (typeof value === "string") out.set(name, value);
            resolve(new Response(body, { status, headers: out }));
          });
        },
      );
      req.on("error", reject);
      if (init?.body !== undefined && init.body !== null) req.write(typeof init.body === "string" ? init.body : Buffer.from(init.body as ArrayBuffer));
      req.end();
    })) as typeof fetch;
}

describe.skipIf(why !== null)(`several customer surfaces, on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      const table = (ref: string, tables: Record<string, string> = {}) => encodeURIComponent(tables[ref] ?? `maker_${ref}`);
      const mail = (): Promise<Mail[]> => sinkMail(server.sink);
      const mailTo = (address: string, match: RegExp, after = 0) =>
        until(async () => (await mail()).slice(after).filter((m) => m.to.includes(address) && match.test(`${m.text}\n${m.html}`)).at(-1), `an e-mail to ${address} matching ${String(match)}`, 90_000).catch(async (error: unknown) => {
          throw new Error(`${String(error)}; the sink holds: ${JSON.stringify((await mail()).map((m) => [m.to, m.subject]))}; the server said: ${server.log().slice(-3000)}`);
        });

      /** The shop as a browser on `host` opens it: its config read there, its door speaking there. */
      async function shopOn(host: string, mount = "/"): Promise<{ shop: AdminiumShop; surface: ShopSurface | undefined; heard: SurfaceGate[]; fetch: typeof fetch }> {
        const fetchImpl = on(server.base, host, `https://${host}`);
        const served = await readShop({ hosted: true, base: mount, baked: {}, origin: server.base, fetchImpl });
        if (served === null || served === "closed") throw new Error(`the shop is not served on ${host}: ${String(served)}`);
        const shop = new AdminiumShop({ ...served, baseUrl: server.base }, { fetch: fetchImpl });
        const heard: SurfaceGate[] = [];
        shop.onSurfaceRefused((gate) => heard.push(gate));
        return { shop, surface: served.surface, heard, fetch: fetchImpl };
      }

      /** One public read on `host`, as the client sends it: the status and Adminium's code. */
      async function readOn(host: string, ref: string, key: string): Promise<{ status: number; code: string | null }> {
        const res = await on(server.base, host, `https://${host}`)(`${server.base}/api/v1/public/records/${ref}`, { headers: { authorization: `Bearer ${key}` } });
        const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
        return { status: res.status, code: body?.error?.code ?? null };
      }

      /** Sign in on `host` with the code the e-mail carries, as the shop's gate does. */
      async function signIn(shop: AdminiumShop, address: string): Promise<void> {
        const asked = (await mail()).length;
        await shop.after().requestCode(address, "en-US");
        const message = await mailTo(address, /\b\d{6}\b/, asked);
        const code = /\b(\d{6})\b/.exec(message.text)![1]!;
        expect(await shop.after().verifyCode(address, code)).toEqual({ ok: true });
      }

      let tables: Record<string, string> = {};
      let key = "";

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, THURSDAY - 60_000, { database: `maker_surfaces_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `maker-surfaces-contract-${engine}-${String(PORT_BASE)}.db`);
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
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: addOn.key, version: addOn.version }] }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(THURSDAY, true);
        await addSample(staff);
        await server.setClock(THURSDAY);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));

        // The shop's own address first: its key, its tables, and the terms published.
        const own = ok(await new Caller(server.base).get<{ publishableKey: string; tables?: Record<string, string> }>("/apps/maker/customer/surface-config.json"));
        key = own.publishableKey;
        tables = own.tables ?? {};
        const settings = ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/${table("settings", tables)}?limit=1`)).data[0]!;
        ok(await staff.patch(`/api/v1/data/${connectionId}/${table("settings", tables)}/${String(settings["id"])}`, { values: { terms: TERMS, legal_notice: "Birch Row, Settle" } }));
        ok(await staff.post(`/api/v1/data/${connectionId}/${table("legal_versions", tables)}`, { values: { status: "published" } }), 201);
        // A customer the studio has on file, never invited to the trade shop.
        ok(await staff.post(`/api/v1/data/${connectionId}/${table("customers", tables)}`, { values: { name: "Olu Walkin", email: OUTSIDER } }), 201);

        // The owner's two surfaces beside the shop's own, each on a domain of its own; one address invited to Trade.
        ok(await staff.put("/api/v1/surfaces/maker/customer-surfaces", { surfaces: [{ id: "main" }, { id: "trade", name: "Trade", audience: "group" }, { id: "shut", name: "Shut", open: false }] }));
        ok(await staff.put("/api/v1/surfaces/domains", { domains: { [TRADE]: { appKey: "maker", side: "customer", surface: "trade" }, [SHUT]: { appKey: "maker", side: "customer", surface: "shut" } } }));
        ok(await staff.post("/api/v1/surfaces/maker/customer-surfaces/trade/members", { email: MEMBER }));
      }, 420_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("installs the manifest that keeps the legal texts, Shipping and payment and Cancel a contract on every surface", () => {
        const manifest = JSON.parse(MANIFEST_TEXT) as { publicAccess: { table: string; methods: string[]; everySurface?: true }[] };
        expect(manifest.publicAccess.filter((e) => e.everySurface === true).map((e) => `${e.methods.join()} ${e.table}`).sort()).toEqual(["GET closures", "GET legal_versions", "GET postage_rates", "GET postage_services", "GET settings", "POST withdrawals"]);
      });

      it("names each surface in its config, and serves the switched-off one so the shop can say closed beside its legal pages", async () => {
        expect((await shopOn(TRADE)).surface).toEqual({ id: "trade", name: "Trade", audience: "group", open: true, primary: TRADE });
        // Adminium serves a switched-off surface only to an app that keeps something open on every surface.
        expect((await shopOn(SHUT)).surface).toMatchObject({ id: "shut", open: false });
        const own = await readShop({ hosted: true, base: "/apps/maker/customer/", baked: {}, origin: server.base, fetchImpl: (input, init) => fetch(new URL(String(input), server.base), init) });
        expect(own !== null && own !== "closed" && own.surface).toMatchObject({ id: "main", audience: "open", open: true });
      });

      it("refuses a stranger on the trade shop with SURFACE_SIGN_IN_REQUIRED, heard as the sign-in gate, and still reads what stays open", async () => {
        expect(await readOn(TRADE, `${tables["products"] ?? "maker_products"}`, key)).toEqual({ status: 401, code: "SURFACE_SIGN_IN_REQUIRED" });
        const { shop, heard } = await shopOn(TRADE);
        await expect(shop.catalogue()).rejects.toThrow();
        expect(heard).toContain("sign-in");
        const open = await shop.essentials();
        expect(open.studio).toMatchObject({ terms: TERMS, legalNotice: "Birch Row, Settle" });
        expect(open.studio.name).not.toBe("");
        // The shop's own address is open to all, as it always was.
        expect(await readOn("127.0.0.1", `${tables["products"] ?? "maker_products"}`, key)).toMatchObject({ status: 200 });
      });

      it("refuses an address not on the trade shop's list with SURFACE_NOT_MEMBER", { timeout: 240_000 }, async () => {
        const outsider = await shopOn(TRADE);
        await signIn(outsider.shop, OUTSIDER);
        await expect(outsider.shop.catalogue()).rejects.toThrow();
        expect(outsider.heard).toContain("not-member");
      });

      it("refuses an invited address's link on another surface's address, spending nothing, and opens it on the trade shop's", { timeout: 240_000 }, async () => {
        const invite = await mailTo(MEMBER, /\/c#[A-Za-z0-9_-]{43}/);
        const token = /\/c#([A-Za-z0-9_-]{43})/.exec(`${invite.text}\n${invite.html}`)![1]!;
        expect(`${invite.text}\n${invite.html}`).toContain(`https://${TRADE}/c#`);

        // Opened on the shop's own address: 409 SURFACE_ELSEWHERE, the trade shop's address said, nobody signed in.
        const raw = await on(server.base, "127.0.0.1", "https://127.0.0.1")(`${server.base}/api/v1/public/claim/link/verify`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ token }) });
        expect(raw.status, await raw.clone().text()).toBe(409);
        expect(((await raw.json()) as { error: unknown }).error).toMatchObject({ code: "SURFACE_ELSEWHERE", params: { surface: "trade", home: `https://${TRADE}` } });
        const elsewhere = await shopOn("127.0.0.1", "/apps/maker/customer/");
        await expect(elsewhere.shop.after().openSignInLink(token)).rejects.toThrow();
        expect(elsewhere.shop.after().linkElsewhere?.()).toBe(`https://${TRADE}`);
        expect(elsewhere.shop.after().signedIn()).toBe(false);

        // The same link, where the shop sends it (`<home>/c#<token>`): it opens once, signed in on the trade shop.
        const member = await shopOn(TRADE);
        expect(await member.shop.after().openSignInLink(token)).toBe(true);
        expect(member.shop.after().signedIn()).toBe(true);
        const catalogue = await member.shop.catalogue();
        expect(catalogue.products.length).toBeGreaterThan(0);
        expect(member.heard).toEqual([]);
        // Once: a second opening spends nothing more.
        expect(await (await shopOn(TRADE)).shop.after().openSignInLink(token)).toBe(false);
      });

      it("keeps the legal texts as published on the switched-off surface, and nothing else", async () => {
        expect(await readOn(SHUT, `${tables["products"] ?? "maker_products"}`, key)).toEqual({ status: 403, code: "SURFACE_CLOSED" });
        const { shop, heard } = await shopOn(SHUT);
        await expect(shop.catalogue()).rejects.toThrow();
        expect(heard).toContain("closed");
        const open = await shop.essentials();
        expect(open.studio).toMatchObject({ terms: TERMS, legalNotice: "Birch Row, Settle", legalVersion: 2 });
      });

      it("serves the Shipping and payment page's data on the switched-off surface: the services, their rates, the closures", async () => {
        const ref = (name: string) => `${tables[name] ?? `maker_${name}`}`;
        for (const name of ["postage_services", "postage_rates", "closures"]) expect(await readOn(SHUT, ref(name), key), name).toMatchObject({ status: 200 });
        // What the page does not need stays shut: the pieces, About us's machines.
        expect(await readOn(SHUT, ref("machines"), key)).toEqual({ status: 403, code: "SURFACE_CLOSED" });
        const { shop } = await shopOn(SHUT);
        const open = await shop.essentials();
        expect(open.services.map((one) => one.code)).toContain("second");
        const extras = await shop.after().extras();
        expect(extras.rates.map((r) => Number(r["price"])).sort()).toEqual([3.95, 7.5]);
        expect(extras.closures.map((c) => [String(c["from_date"]).slice(0, 10), c["reason"]])).toEqual([["2026-08-15", "Closed — we're at the Whitby craft fair"]]);
        expect(extras.machines).toEqual([]);
      });

      it("answers the switched-off surface's config reduced to what stays open, with the studio's clock", async () => {
        const { shop } = await shopOn(SHUT);
        expect(await shop.config()).toEqual({ timezone: "Europe/London", currency: "GBP" });
      });

      it("takes a cancellation on the switched-off surface, its human check good only there", { timeout: 120_000 }, async () => {
        const { shop, heard } = await shopOn(SHUT);
        const sent = await shop.after().withdraw({ name: "Jana Novák", order_ref: "BR-2291", scope: "all", email: OUTSIDER, language: "en-US", client_key: freshClientKey() });
        expect(sent["number"]).toBeTruthy();
        expect(sent["received_at"]).toBeTruthy();
        // Any other write the shop makes stays shut there.
        const asked = await shop.after().ask({ idea: "A slate sign", name: "Jana Novák", email: OUTSIDER, language: "en-US", client_key: freshClientKey() }).catch((error: unknown) => error);
        expect(isShopError(asked) && asked.refused.status).toBe(403);
        expect(heard).toContain("closed");
      });
    });
  });
});
