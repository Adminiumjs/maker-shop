/**
 * THE OWNER'S LANDING PAGES INSIDE THE SHOP, ON A BUILT ADMINIUM.
 *
 * The shop installed with its sample, the Landing pages add-on installed on
 * the same database and attached to it, the privacy notice set (the pages
 * door's rule), and two pages: "Our story" live, another a draft. Then, on a
 * server with sites (the e2e boot's `E2E_EXPERIMENTAL_SITES`), where the
 * shop asks for the site page format:
 *  - the shop's config, asked with `?pages=2`, names its `_pages/` folder and
 *    a list in that format (`?v=2`), which names only the live page; asked as
 *    an older build asks, it names no pages at all;
 *  - a page read with `?v=2` is a one-page site document; read as an older
 *    build reads it, it is the one same 404;
 *  - in a real browser, `/p/our-story` draws the site-format page inside the
 *    shop's header and footer, its title in the tab (and in the document's
 *    own `<head>`, which the contract's `pages.format: 2` asks for), and the
 *    nav names it;
 *  - the draft's address is the shop's own "that page isn't here", and its
 *    document is the same 404 as an address nobody made.
 * And on a server without sites, with a Landing pages that writes version 1
 * pages (skipped where the checkout's writes the site format, which needs
 * sites), the same shop shows the same page from version 1, as before.
 *
 * It runs with `CONTRACT=1` where a built Adminium (one that serves the site
 * format, 0.3.96) and a built add-ons checkout are, after `npm run build:surface`.
 * Its ports start at `CONTRACT_PORT_BASE` (5660), three an engine.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ADD_ONS_REPO, addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, type Server } from "../testing/contract-harness.ts";
import { engineAtLeast } from "../testing/contract-release.ts";

const built = existsSync(join(__dirname, "..", "..", "dist-surface", "maker", "customer", "index.html"));
const why = missing() ?? missingAddOn("customiser") ?? missingAddOn("pages") ?? (built ? null : "no built customer surface (npm run build:surface)") ?? (engineAtLeast("0.3.96") || process.env["CONTRACT_PAGES"] === "1" ? null : "an Adminium before the site page format (0.3.96)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the pages contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5660);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const CLOCK = Date.parse("2026-12-01T10:00:00Z");
/** Whether the checkout's Landing pages writes its pages in the site format (`addOn.landing.format: 2`), which needs sites. */
const pagesWritesSites = (() => {
  try {
    return (JSON.parse(readFileSync(join(ADD_ONS_REPO, "packages", "pages", "manifest.json"), "utf8")) as { addOn?: { landing?: { format?: unknown } } }).addOn?.landing?.format === 2;
  } catch {
    return false;
  }
})();

type Row = Record<string, unknown>;
/** A Landing page's published document. */
const doc = (title: string, text: string) => ({ v: 1, title, description: `${title}: how it started.`, blocks: [{ id: "h", kind: "hero", heading: title, text }, { id: "t", kind: "text", text: "Ada cut the first one.\n\nNell had a wheel and a kiln." }] });

/** One server, with sites or without: the same shop and pages on each. */
function onAServer(sites: boolean, slot: number) {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available || engine !== "sqlite" || (!sites && pagesWritesSites))(`on ${engine}${!sites && pagesWritesSites ? " — skipped: the checkout's Landing pages writes the site format, which needs sites" : ""}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let pagesTable = "";

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + (slot * ENGINES.length + index) * PORTS_PER_ENGINE, CLOCK, { database: `maker_pages_${sites ? "sites" : "v1"}_${engine}`, env: { E2E_EXPERIMENTAL_SITES: sites ? "true" : "false" } });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const file = join(tmpdir(), `maker-pages-contract-${String(PORT_BASE)}-${sites ? "sites" : "v1"}.db`);
        rmSync(file, { force: true });
        writeFileSync(file, "");
        connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "birch-row", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        const upload = async (bundle: { buffer: Buffer; integrity: string }, kind: "add-ons" | "apps") => {
          const staged = await staff.post(`/api/v1/${kind}/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
          if (![200, 201].includes(staged.status)) throw new Error(`${kind} upload: ${JSON.stringify(staged.body).slice(0, 800)}`);
        };
        const customiser = addOnBundle("customiser");
        await upload(customiser, "add-ons");
        const app = appBundle({ built: true });
        await upload(app, "apps");
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: customiser.key, version: customiser.version }] }));
        await addSample(staff);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        // The Landing pages add-on, on the shop's database and attached to it; the privacy notice its pages need.
        const pages = addOnBundle("pages");
        await upload(pages, "add-ons");
        ok(await staff.post("/api/v1/add-ons", { key: pages.key, version: pages.version, attachTo: ["maker"], connectionId }));
        ok(await staff.put("/api/v1/privacy/notice", { businessName: "Birch Row", noticeUrl: "https://birchrow.example/privacy" }));
        // Its pages table, as the database has it (never one of the shop's own `maker_` tables, such as `maker_nav_pages`).
        const schema = JSON.stringify(ok(await staff.get<unknown>(`/api/v1/connections/${connectionId}/schema`)));
        pagesTable = [...new Set([...schema.matchAll(/"([a-z0-9_]*pages)"/g)].map((m) => m[1]!))].find((name) => !name.startsWith("maker_") && !name.startsWith("adminium")) ?? "";
        if (pagesTable === "") throw new Error(`no pages table in ${schema.slice(0, 1500)}`);
        // A page starts as a draft; "Our story" is then published and switched live, as its editor does.
        const add = async (values: Row) => ok(await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/${pagesTable}`, { values }), 201).data;
        const story = await add({ name: "Our story", slug: "our-story", language: "en-GB", draft: JSON.stringify(doc("Our story", "How two people ended up in a yard.")) });
        ok(await staff.patch(`/api/v1/data/${connectionId}/${pagesTable}/${String(story["id"])}`, { values: { state: "live", published: JSON.stringify(doc("Our story", "How two people ended up in a yard.")), published_at: "2026-11-30 09:00:00" }, from: "draft" }));
        await add({ name: "Not yet", slug: "a-draft", language: "en-GB", draft: JSON.stringify(doc("Not yet", "Still being written.")) });
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      const base = "/apps/maker/customer/";

      it("names its pages folder in the shop's config, and lists the live page only", async () => {
        const visitor = new Caller(server.base);
        const config = ok(await visitor.get<{ pages?: { base: string; list: string } }>(`${base}surface-config.json?pages=2`));
        expect(config.pages).toEqual({ base: `${base}_pages/`, list: `${base}_pages/index.json${sites ? "?v=2" : ""}` });
        // A build that does not ask for the site format is named no pages on a server with sites.
        const older = ok(await visitor.get<{ pages?: unknown }>(`${base}surface-config.json`));
        if (sites) expect(older.pages).toBeUndefined();
        else expect(older.pages).toEqual(config.pages);
        const list = ok(await visitor.get<{ pages: { address: string; title: string }[] }>(config.pages!.list));
        expect(list.pages.map((p) => [p.address, p.title])).toEqual([["our-story", "Our story"]]);
        // The page as the shop reads it: the site format on a server with sites, version 1 without.
        const story = ok(await visitor.get<Row>(`${base}_pages/our-story?v=2`));
        if (sites) expect(story).toMatchObject({ v: 2, pages: [{ id: expect.any(String) }] });
        else expect(story).toMatchObject({ v: 1, title: "Our story" });
        const asBefore = await fetch(`${server.base}${base}_pages/our-story`);
        expect(asBefore.status).toBe(sites ? 404 : 200);
        const draft = await fetch(`${server.base}${base}_pages/a-draft?v=2`);
        const nobody = await fetch(`${server.base}${base}_pages/nobody-made-this?v=2`);
        expect([draft.status, nobody.status]).toEqual([404, 404]);
        // The same answer either way, but for the request's own id.
        const bare = async (res: Response) => ({ ...((await res.json()) as { error: Row }).error, requestId: null });
        expect(await bare(draft)).toEqual(await bare(nobody));
      });

      it("draws the page's own head on its address, for a crawler that runs no script", async () => {
        const html = await (await fetch(`${server.base}${base}p/our-story`)).text();
        expect(html).toMatch(/<title>Our story(?: — [^<]*)?<\/title>/);
      });

      it("draws the live page at /p/our-story inside the shop, and the draft as the shop's own 404", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          await page.goto(`${server.base}${base}p/our-story`);
          await page.waitForSelector("main .kit-page h1", { timeout: 20_000 });
          expect(await page.locator("main .kit-page").getAttribute("data-format")).toBe(sites ? "2" : "1");
          expect(await page.locator("main .kit-page h1").textContent()).toBe("Our story");
          expect(await page.locator("main .kit-page").textContent()).toContain("Nell had a wheel and a kiln.");
          expect(await page.locator(".sh-header").count()).toBe(1);
          expect(await page.locator("[data-kit-band]").isVisible()).toBe(true);
          expect(await page.title()).toBe("Our story");
          // The nav names it, and says it is the page showing; nothing of the page is markup or a script.
          expect(await page.locator(".sh-nav-item", { hasText: "Our story" }).getAttribute("aria-current")).toBe("page");
          expect(await page.locator("main .kit-page script, main .kit-page [onclick]").count()).toBe(0);
          // From the shop's own nav, the same page.
          await page.goto(`${server.base}${base}`);
          await page.locator(".sh-nav-item", { hasText: "Our story" }).click();
          await page.waitForSelector("main .kit-page h1", { timeout: 20_000 });
          expect(new URL(page.url()).pathname).toBe(`${base}p/our-story`);
          // The draft: the shop's own "that page isn't here".
          await page.goto(`${server.base}${base}p/a-draft`);
          await page.waitForSelector("#sa-missing-title", { timeout: 20_000 });
          expect(await page.locator(".kit-page").count()).toBe(0);
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 180_000);
    });
  });
}

describe.skipIf(why !== null)(`the owner's pages inside the shop on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  describe("with sites, in the site page format", () => onAServer(true, 0));
  describe("without sites, in version 1 as before", () => onAServer(false, 1));
});
