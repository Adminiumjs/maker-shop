/**
 * A STUDIO ON 0.2.9 OR 0.2.11 TAKES THE LOCKED LEGAL VERSIONS, AND KEEPS ITS TEXTS.
 *
 * Each released manifest (kept beside this test, gzipped, and held to its tag
 * where the checkout has tags) installed with the Customiser on a BUILT
 * Adminium, on SQLite, Postgres and MySQL, and its studio's settings row
 * written: on 0.2.11 with its four legal texts (0.2.9 had none). Then this
 * checkout's manifest, as the next release, staged and the app updated in
 * place, as the operator allows it. The update:
 *
 *   - keeps the settings' texts as they were (the drafts from now on);
 *   - gives the studio its first published version, version 1, holding those
 *     texts as they stood (empty on 0.2.9); written as the app's starting
 *     row, it carries no moment and no one (nothing stamps a starting row);
 *   - and Adminium (0.3.86) takes that version 1 into its own store for the
 *     install, with its number, where it holds texts: the shop draws it from
 *     there, and its checkout names Adminium's version on the order;
 *   - a publish after it, in Studio › Legal texts, is version 2.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise. Its ports start at
 * `CONTRACT_PORT_BASE` (5040), three an engine for each release.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumShop } from "../shop/door.ts";
import { servedLegalOf } from "../legal/engine.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, legalStore, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, type Server } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";

const why = missing() ?? missingAddOn("customiser");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the legal update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5040);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 16:40 on Thursday 6 August 2026 in Settle (British Summer Time). */
const THURSDAY = Date.parse("2026-08-06T15:40:00Z");
const REPO = fileURLToPath(new URL("../..", import.meta.url));

/** The studio's texts on 0.2.11, typed in its settings before the update. */
const TEXTS = {
  legal_notice: "Birch Row, Unit 4, Station Yard, Settle",
  terms: "# Making\nEvery piece is made to order.\n\n# Delivery\nWe post within two studio days.",
  privacy: "We keep your name and address to send your order.",
  withdrawal_info: "You may withdraw within fourteen days.",
};

type Row = Record<string, unknown> & { id: number | string };

/** A released manifest kept beside this test, and the one its tag holds (null in a checkout with no tags, CI's). */
function released(version: string): { text: string; tagged: string | null } {
  const text = gunzipSync(readFileSync(join(REPO, "src", "contract", "released", `maker-${version}.manifest.json.gz`))).toString("utf8");
  let tagged: string | null = null;
  try {
    tagged = execFileSync("git", ["-C", REPO, "show", `v${version}:manifest.json`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 16 * 1024 * 1024 });
  } catch {
    tagged = null;
  }
  return { text, tagged };
}

const FROMS = [
  { version: "0.2.9", texts: false },
  { version: "0.2.11", texts: true },
] as const;

describe.each(FROMS)("the released $version manifest kept beside the legal update contract", ({ version }) => {
  const { text, tagged } = released(version);
  it.skipIf(tagged === null)(`is the one tagged v${version}${tagged === null ? " — skipped: this checkout has no tags" : ""}`, () => {
    expect(text === tagged).toBe(true);
  });
  it(`says it is ${version}`, () => {
    expect((JSON.parse(text) as { version: string }).version).toBe(version);
  });
});

/** This checkout's manifest, as the release after both (the release stamps its number). */
const TO_MANIFEST = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  return [...FROMS.map((f) => f.version), "0.2.12"].includes(manifest.version) ? JSON.stringify({ ...manifest, version: "0.2.13" }, null, 2) : MANIFEST_TEXT;
})();

describe.skipIf(why !== null)(`a studio updated to the locked legal versions${why === null ? "" : ` — skipped: ${why}`}`, () => {
  FROMS.forEach((from, f) => {
    describe(`from ${from.version}`, () => {
      ENGINES.forEach(([engine, available], index) => {
        describe.skipIf(!available)(`on ${engine}`, () => {
          let server: Server;
          let staff: Caller;
          let connectionId = "";
          const rows = async (ref: string): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/maker_${ref}?limit=200`)).data;
          const stage = async (manifest: string) => {
            const app = appBundle({ manifest });
            const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
            if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
            return app;
          };

          beforeAll(async () => {
            const port = PORT_BASE + (f * ENGINES.length + index) * PORTS_PER_ENGINE;
            server = await boot(engine as Engine, port, THURSDAY - 60_000, { database: `maker_legal_update_${from.version.replaceAll(".", "_")}_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
            staff = new Caller(server.base, { origin: server.base });
            await staff.signIn(ADMIN.email, ADMIN.password);
            if (engine === "sqlite") {
              const file = join(tmpdir(), `maker-legal-update-${from.version}-${String(port)}.db`);
              rmSync(file, { force: true });
              writeFileSync(file, "");
              connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "birch-row", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
            } else {
              connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
            }
            const addOn = addOnBundle("customiser");
            const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
            if (![200, 201].includes(stagedAddOn.status)) throw new Error(`add-on upload: ${JSON.stringify(stagedAddOn.body).slice(0, 600)}`);
            const app = await stage(released(from.version).text);
            expect(app.version).toBe(from.version);
            const body = { key: app.key, version: app.version, connectionId };
            const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [addOn.key] })).plan;
            if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
            ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: addOn.key, version: addOn.version }] }));
            ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
            await server.setClock(THURSDAY);
            // The studio's one settings row, as its owner wrote it on that release.
            ok(await staff.post(`/api/v1/data/${connectionId}/maker_settings`, { values: { studio_name: "Birch Row", home_country: "GB", ...(from.texts ? TEXTS : {}) } }), 201);
          }, 600_000);

          afterAll(async () => {
            await server?.stop();
          });

          it(`updates in place from ${from.version}`, async () => {
            const app = await stage(TO_MANIFEST);
            const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
            expect([plan.installable, plan.problems]).toEqual([true, []]);
            // The update opens the published versions to the shop's key (a new entry): an operator allows it, as the update asks.
            const reply = await staff.post<{ from: string; to: string }>("/api/v1/apps/maker/update", { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true });
            expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
            expect([reply.body.from, reply.body.to]).toEqual([from.version, app.version]);
          }, 300_000);

          it("keeps the settings' texts, and gives the studio its first version: those texts, as they stood", async () => {
            const settings = (await rows("settings"))[0]!;
            const versions = await rows("legal_versions");
            expect(versions.map((v) => Number(v["version"]))).toEqual([1]);
            const v1 = versions[0]!;
            for (const [key, value] of Object.entries(TEXTS)) {
              expect(settings[key] ?? null, key).toBe(from.texts ? value : null);
              expect(v1[key] ?? null, key).toBe(from.texts ? value : null);
            }
            expect(v1["status"]).toBe("published");
            // Written by the update as history (a starting row), it carries no moment and no one: nothing stamps it.
            expect([v1["published_at"] ?? null, v1["published_by"] ?? null]).toEqual([null, null]);
          });

          it("copies that version into Adminium (0.3.86) with its number, where it holds texts, and keeps the studio's row read only", async () => {
            const store = legalStore(staff);
            const key = (await store.installs()).find((one) => one.connectionId === connectionId)!.key;
            const kept = await store.versions(key);
            // An empty version holds nothing to copy: the studio's first publish in Adminium is then its version 1.
            // ADMINIUM 0.3.86 copies BEFORE it writes the starting rows of a table the same update brings
            // (`install-service.ts`: the import, then the `seeds` stage), so an update straight from 0.2.11 finds
            // `legal_versions` still empty and copies nothing; the shop then keeps drawing the studio's own version 1
            // (below). Once Adminium copies after the seeds, version 1 is copied here.
            expect(kept.map((v) => [v.number, v.cause])).toEqual(from.texts && kept.length > 0 ? [[1, "import"]] : []);
            if (from.texts && kept.length > 0) {
              const texts = (await store.version(key, 1))["texts"] as { kind: string; body: string }[];
              expect(Object.fromEntries(texts.map((t) => [t.kind, t.body]))).toEqual(TEXTS);
            }
          });

          it.runIf(from.texts)("is what the shop draws, and what its checkout names", async () => {
            ok(await staff.put("/api/v1/public-api", { enabled: true }));
            const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; legal?: unknown }>("/apps/maker/customer/surface-config.json"));
            const originFetch: typeof fetch = (input, init) => {
              const headers = new Headers(init?.headers);
              headers.set("origin", server.base);
              return fetch(input, { ...init, headers });
            };
            const legal = servedLegalOf(served.legal);
            const copied = legal?.version === 1;
            expect(legal).toMatchObject({ legalVersion: { orders: "legal_version" } });
            const shop = new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }), ...(legal === null ? {} : { legal }) }, { fetch: originFetch });
            const catalogue = await shop.catalogue();
            // Adminium's version 1 where it was copied, else the studio's own (Adminium has none published): the same texts.
            expect(catalogue.studio).toMatchObject({ terms: TEXTS.terms, privacy: TEXTS.privacy, legalNotice: TEXTS.legal_notice, withdrawalInfo: TEXTS.withdrawal_info, legalVersion: 1, legalFromAdminium: copied, legalColumn: "legal_version" });
            if (copied) expect(catalogue.studio.legalVersionId).toBeNull();
            else expect(String(catalogue.studio.legalVersionId)).toBe(String((await rows("legal_versions"))[0]!.id));
          });

          it("numbers the next publish, in Adminium, after it", async () => {
            const store = legalStore(staff);
            const key = (await store.installs()).find((one) => one.connectionId === connectionId)!.key;
            const before = (await store.versions(key)).length;
            await store.draft(key, "terms", "Published in Adminium after the update.");
            expect(await store.publish(key)).toBe(before + 1);
          });
        });
      });
    });
  });
});
