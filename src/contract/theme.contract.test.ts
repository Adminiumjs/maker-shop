/**
 * A STUDIO ON 0.2.11 TAKES THE THEME LAYER, AND KEEPS THE SHOP IT HAD; THE
 * OWNER'S THEME THEN REACHES THE SHOP.
 *
 * The released 0.2.11 manifest (kept in `released/`, with its sample)
 * installed with the Customiser on a BUILT Adminium and its sample added; then
 * this checkout's manifest, packed as the next release, staged and the app
 * updated in place, as the operator allows it. The update adds the theme
 * layer's columns to the settings and its three lists, all empty: the shop
 * reads them as Adminium serves them to it and draws exactly as before (no
 * CSS of the owner's, the home page's sections in the shop's order, no footer
 * lines, every live page in the nav). Then the owner sets a theme as the
 * studio's Look screen saves it, and the shop reads it back: the colours held,
 * the faces and corners, the sections in the owner's order, the footer's lines
 * and links, the pages chosen.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise. Its ports start at
 * `CONTRACT_PORT_BASE` (5700), three an engine.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { THEME_SELECT } from "../manifest/public.ts";
import { brandCss } from "../shop/brand.ts";
import { catalogueFrom, type CatalogueRows } from "../shop/door.ts";
import { chosenPages, footerLines } from "../shop/skin/points.tsx";
import { sectionsShown } from "../theme/layout.ts";
import { addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, type Server } from "../testing/contract-harness.ts";
import { MANIFEST_TEXT } from "../testing/contract-release.ts";

const why = missing() ?? missingAddOn("customiser");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the theme layer's update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5700);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 16:40 on Thursday 6 August 2026 in Settle, the sample's moment. */
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const FROM = "0.2.11";
const FROM_SEEDS = join(REPO, "src", "contract", "released", `seeds-${FROM}`);
const FROM_MANIFEST = readFileSync(join(REPO, "src", "contract", "released", `maker-${FROM}.manifest.json`), "utf8");
/** This checkout's manifest, as the release after 0.2.11 (the release stamps its number). */
const TO_MANIFEST = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  return manifest.version === FROM ? JSON.stringify({ ...manifest, version: "0.2.12" }, null, 2) : MANIFEST_TEXT;
})();
const LISTS = ["look_sections", "footer_links", "nav_pages"] as const;
const LANDING = [
  { address: "our-story", title: "Our story", language: "en" },
  { address: "visiting", title: "Visiting", language: "en" },
];

type Row = Record<string, unknown> & { id: number | string };

describe(`the released ${FROM} manifest kept beside the theme layer's update contract`, () => {
  it(`says it is ${FROM}, and has none of the theme layer's columns or lists`, () => {
    const manifest = JSON.parse(FROM_MANIFEST) as { version: string; requiredSchema: { tables: { ref: string; columns: { ref: string }[] }[] } };
    expect(manifest.version).toBe(FROM);
    const settings = manifest.requiredSchema.tables.find((tb) => tb.ref === "settings")!.columns.map((c) => c.ref);
    expect(settings.filter((c) => THEME_SELECT.includes(c))).toEqual([]);
    expect(manifest.requiredSchema.tables.filter((tb) => (LISTS as readonly string[]).includes(tb.ref))).toEqual([]);
  });
});

describe.skipIf(why !== null)(`a studio on ${FROM} updated to the theme layer${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      const data = (ref: string, rest = "") => `/api/v1/data/${connectionId}/maker_${ref}${rest}`;
      const rows = async (ref: string): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(data(ref, "?limit=200"))).data;
      const stage = async (manifest: string) => {
        const app = appBundle({ manifest, ...(manifest === FROM_MANIFEST ? { seeds: FROM_SEEDS } : {}) });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        return app;
      };
      /** What the shop reads, as its key reads it: the settings row and the theme layer's three lists. */
      const shopRows = async (): Promise<CatalogueRows> => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; tables?: Record<string, string> }>("/apps/maker/customer/surface-config.json"));
        const shopper = new Caller(server.base, { origin: server.base, authorization: `Bearer ${served.publishableKey}` });
        const read = async (ref: string) => ok(await shopper.get<{ data: Row[] }>(`/api/v1/public/records/${served.tables?.[ref] ?? `maker_${ref}`}`)).data;
        return { products: [], options: [], materials: [], services: [], settings: await read("settings"), lookSections: await read("look_sections"), footerLinks: await read("footer_links"), navPages: await read("nav_pages") };
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, THURSDAY - 60_000, { database: `maker_theme_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `maker-theme-contract-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "birch-row", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const addOn = addOnBundle("customiser");
        const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
        if (![200, 201].includes(stagedAddOn.status)) throw new Error(`add-on upload: ${JSON.stringify(stagedAddOn.body).slice(0, 600)}`);
        const app = await stage(FROM_MANIFEST);
        expect(app.version).toBe(FROM);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [addOn.key] })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: addOn.key, version: addOn.version }] }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(THURSDAY, true);
        await addSample(staff);
        await server.setClock(THURSDAY);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it(`has no theme layer on ${FROM}`, async () => {
        const settings = (await rows("settings"))[0]!;
        expect(Object.keys(settings).filter((c) => THEME_SELECT.includes(c))).toEqual([]);
      });

      it(`updates in place from ${FROM}`, async () => {
        const app = await stage(TO_MANIFEST);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await staff.post<{ from: string; to: string }>("/api/v1/apps/maker/update", { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual([FROM, app.version]);
      }, 300_000);

      it("adds the theme layer's columns and lists, all empty", async () => {
        const settings = (await rows("settings"))[0]!;
        expect(Object.fromEntries(THEME_SELECT.map((c) => [c, settings[c] ?? null]))).toEqual(Object.fromEntries(THEME_SELECT.map((c) => [c, null])));
        for (const list of LISTS) expect(await rows(list), list).toEqual([]);
      });

      it("serves them to the shop empty, so it draws as it did", async () => {
        const read = await shopRows();
        expect(read.settings[0]).toHaveProperty("page_bg");
        const studio = catalogueFrom(read, () => null).studio;
        expect(brandCss(studio, undefined, "workshop")).toBeNull();
        expect(sectionsShown(studio.home?.order)).toEqual(["hero", "categories", "featured", "benefits", "story"]);
        expect(footerLines(studio)).toEqual({ contact: [], links: [] });
        expect(chosenPages(LANDING, studio.navPages, "nav")).toEqual(LANDING);
        expect(studio.home?.announcementShown).toBe(true);
      });

      it("serves the owner's theme to the shop as the Look screen saves it", async () => {
        const settings = (await rows("settings"))[0]!;
        ok(await staff.patch(data("settings", `/${String(settings.id)}`), { values: { look: "soft", page_bg: "#333333", accent_2: "#f59e0b", heading_face: "pacifico", text_face: "pacifico", shape: "round", footer_contact: "Unit 4, Station Yard\nSettle", announcement_shown: false } }));
        const add = async (table: string, values: Record<string, unknown>) => ok(await staff.post(data(table), { values: { settings_id: settings.id, ...values } }), 201);
        await add("look_sections", { section: "story", shown: true, position: 1 });
        await add("look_sections", { section: "featured", shown: false, position: 2 });
        await add("footer_links", { label: "Instagram", url: "https://instagram.com/birchrow", position: 1 });
        await add("footer_links", { label: "Sneaky", url: "javascript:alert(1)", position: 2 });
        await add("nav_pages", { page: "visiting", in_nav: true, in_footer: false, position: 1 });

        const studio = catalogueFrom(await shopRows(), () => null).studio;
        const css = brandCss(studio, undefined, "soft")!;
        // The page background is held: shown as a colour Soft's text reads on, never the dark grey typed.
        expect(css).toMatch(/:root:root:root\[data-theme="light"\] \{ --bg: #[0-9a-f]{6};/);
        expect(css).not.toContain("#333333");
        expect(css).toContain("--accent-2: #f59e0b;");
        expect(css).toContain('--font-heading: "Pacifico"');
        expect(css).not.toContain("--font-text");
        expect(css).toContain("--radius-card: 24px");
        expect(sectionsShown(studio.home?.order)).toEqual(["story", "hero", "categories", "benefits"]);
        expect(studio.home?.announcementShown).toBe(false);
        expect(footerLines(studio)).toEqual({ contact: ["Unit 4, Station Yard", "Settle"], links: [{ label: "Instagram", to: "https://instagram.com/birchrow" }] });
        expect(chosenPages(LANDING, studio.navPages, "nav").map((p) => p.address)).toEqual(["visiting", "our-story"]);
        expect(chosenPages(LANDING, studio.navPages, "footer").map((p) => p.address)).toEqual(["our-story"]);
      });
    });
  });
});
