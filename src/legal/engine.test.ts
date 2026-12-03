/**
 * THE LEGAL TEXTS AS ADMINIUM KEEPS THEM, AND WHAT AN ORDER SAYS OF THEM.
 *
 * - The install's config is read strictly: its scope, its newest number and
 *   where an order names the version (`legalVersion`), nothing else.
 * - Adminium's public legal read becomes the shop's version rows, newest first,
 *   read back only while a text is still the same (to say when it changed).
 * - One customer build serves every install of the app (V9): an order names
 *   Adminium's number only where the install's config says it takes one, the
 *   studio's own version only where it takes none, and never both.
 * - A newer version published while the checkout was open is told apart, even
 *   by a client that does not know Adminium's code for it.
 */
import { PublicApiError } from "@adminiumjs/public-client";
import { describe, expect, it } from "vitest";

import { refusalOf } from "../shop/door.ts";
import { acceptedLegal } from "../shop/store.ts";
import { ADMINIUM_ID, isAdminiumVersion, publishedRows, publishedSetOf, readPublished, servedLegalOf } from "./engine.ts";

describe("the install's config", () => {
  it("takes the scope, the newest number and where an order names it", () => {
    expect(servedLegalOf({ scope: "ins_1", version: 3, legalVersion: { orders: "legal_version" } })).toEqual({ scope: "ins_1", version: 3, legalVersion: { orders: "legal_version" } });
    expect(servedLegalOf({ scope: "ins_1", version: null })).toEqual({ scope: "ins_1", version: null });
  });

  it("refuses anything else: no scope, a number that is none, a column that is no name", () => {
    for (const bad of [null, undefined, "x", [], {}, { version: 2 }, { scope: "" }]) expect(servedLegalOf(bad), JSON.stringify(bad)).toBeNull();
    expect(servedLegalOf({ scope: "ins_1", version: 0 })?.version).toBeNull();
    expect(servedLegalOf({ scope: "ins_1", version: 2.5 })?.version).toBeNull();
    expect(servedLegalOf({ scope: "ins_1", version: 1, legalVersion: { orders: "x; drop", "Bad Ref": "legal_version" } })).toEqual({ scope: "ins_1", version: 1 });
  });
});

describe("Adminium's public legal read", () => {
  it("reads a published version strictly, and none while nothing is published", () => {
    expect(publishedSetOf({ data: { version: 2, publishedAt: "2026-12-03T10:00:00.000Z", texts: { terms: { body: "Ours.", source: "own" }, privacy: { body: "  ", source: "own" }, other: { body: "x" } } } })).toEqual({ version: 2, publishedAt: "2026-12-03T10:00:00.000Z", texts: { terms: "Ours." } });
    expect(publishedSetOf({ data: { version: null, publishedAt: null, texts: {}, identity: null } })).toBeNull();
    expect(publishedSetOf("<html>")).toBeNull();
  });

  /** A server holding versions 1 to 4: the terms changed at 3, the legal notice never. */
  function server(calls: string[]) {
    const texts: Record<number, Record<string, string>> = {
      1: { legal_notice: "Birch Row", terms: "Old." },
      2: { legal_notice: "Birch Row", terms: "Old.", privacy: "Ours." },
      3: { legal_notice: "Birch Row", terms: "New.", privacy: "Ours." },
      4: { legal_notice: "Birch Row", terms: "New.", privacy: "Ours, again." },
    };
    return (async (url: string, init?: RequestInit) => {
      calls.push(`${url} ${String((init?.headers as Record<string, string>)["authorization"])}`);
      const m = /\/versions\/(\d+)$/.exec(url);
      const n = m === null ? 4 : Number(m[1]);
      if (texts[n] === undefined) return new Response("{}", { status: 404 });
      const body = { data: { version: n, publishedAt: `2026-1${String(n)}-01T00:00:00.000Z`, texts: Object.fromEntries(Object.entries(texts[n]!).map(([k, v]) => [k, { body: v, source: "own" }])), identity: null } };
      return new Response(JSON.stringify(body), { status: 200 });
    }) as typeof fetch;
  }

  it("reads with the shop's key, and gives the newest and the ones before it while a text is still the same", async () => {
    const calls: string[] = [];
    const rows = await publishedRows({ baseUrl: "https://shop.example/", publishableKey: "pk_1", fetch: server(calls) });
    expect(calls[0]).toBe("https://shop.example/api/v1/public/legal Bearer pk_1");
    // The legal notice is the same back to version 1, so every version is read; no further.
    expect(rows.map((r) => r["version"])).toEqual([4, 3, 2, 1]);
    expect(rows[0]).toMatchObject({ id: `${ADMINIUM_ID}4`, legal_notice: "Birch Row", terms: "New.", privacy: "Ours, again.", withdrawal_info: null });
    expect(isAdminiumVersion(rows[0]!["id"])).toBe(true);
    expect(isAdminiumVersion(4)).toBe(false);
  });

  it("answers no rows while nothing is published, and fails loudly for a refused read", async () => {
    const none = (async () => new Response(JSON.stringify({ data: { version: null, publishedAt: null, texts: {}, identity: null } }))) as typeof fetch;
    expect(await publishedRows({ baseUrl: "https://shop.example", publishableKey: "pk", fetch: none })).toEqual([]);
    const refused = (async () => new Response("{}", { status: 503 })) as typeof fetch;
    await expect(readPublished({ baseUrl: "https://shop.example", publishableKey: "pk", fetch: refused })).rejects.toThrow("503");
  });
});

describe("what an order says of the legal texts it was placed under (one build, every install)", () => {
  const values = { name: "Priya" };

  it("names Adminium's number where the install takes one, and only while the texts shown are Adminium's", () => {
    expect(acceptedLegal(values, { legalColumn: "legal_version", legalFromAdminium: true, legalVersion: 3, legalVersionId: null })).toEqual({ name: "Priya", legal_version: 3 });
    // Adminium has none published yet: the studio's own texts are shown, and the order names none (Adminium takes the newest).
    expect(acceptedLegal(values, { legalColumn: "legal_version", legalFromAdminium: false, legalVersion: 2, legalVersionId: 7 })).toEqual(values);
  });

  it("names the studio's own version on an install still on 0.2.12, as before, and never both", () => {
    expect(acceptedLegal(values, { legalColumn: null, legalFromAdminium: false, legalVersion: 2, legalVersionId: 7 })).toEqual({ name: "Priya", legal_version_id: 7 });
    expect(acceptedLegal(values, { legalColumn: null, legalFromAdminium: true, legalVersion: 3, legalVersionId: null })).toEqual(values);
    expect(acceptedLegal(values, null)).toEqual(values);
  });
});

describe("a newer version published while the checkout was open", () => {
  it("is told apart by Adminium's answer: 409 with the newest number", () => {
    const moved = new PublicApiError("PUBLIC_UPSTREAM_UNAVAILABLE" as never, 409, "The legal texts changed while the page was open", undefined, { latest: 4 });
    expect(refusalOf(moved)?.code).toBe("LEGAL_VERSION_MOVED");
    const other = new PublicApiError("PUBLIC_SLOT_BUSY" as never, 409, "busy", undefined, {});
    expect(refusalOf(other)?.code).toBe("PUBLIC_SLOT_BUSY");
  });
});
