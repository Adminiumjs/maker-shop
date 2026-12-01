/**
 * THE CUSTOMER SURFACE, AS THE SHOP READS IT (plan 83, F4).
 *
 * - `surface-config.json` names the surface (Adminium 0.3.83): read and
 *   checked into the store, a malformed one dropped; a `503 SURFACE_CLOSED`
 *   is a closed shop, not an unconnected one.
 * - Every answer is heard for the surface's own refusals
 *   (`SURFACE_SIGN_IN_REQUIRED`, `SURFACE_NOT_MEMBER`, `SURFACE_CLOSED`),
 *   whatever the client makes of the code, and for the `home` a sign-in
 *   link's answer names.
 * - The store draws the gate for each, reading only what every surface
 *   keeps open; a switched-off surface asks for nothing else at all.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AdminiumShop, listenForSurface } from "./door.ts";
import { leaveForHome, leaving } from "./gate.ts";
import { isShopError, type ShopPort, type ShopSurface } from "./port.ts";
import { readShop, resolveShop, surfaceOf } from "./served.ts";
import { drawnView, loadShop, resetShop, surfaceRefused, useShop } from "./store.ts";
import { fakePort, sampleCatalogue } from "./testing.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const TRADE: ShopSurface = { id: "trade", name: "Trade", audience: "group", open: true, primary: "trade.example.test" };

describe("the config's surface", () => {
  const config = (doc: unknown, status = 200) => readShop({ hosted: true, base: "/apps/maker/customer/", baked: {}, fetchImpl: async () => json(status === 200 ? { baseUrl: "https://shop.example.test", ...(doc as object) } : doc, status) });

  it("is read as Adminium names it, the owner's words trimmed; surface one's name is null", async () => {
    const served = await config({ publishableKey: "pk", surface: { id: "trade", name: " Trade ", audience: "group", open: true, primary: "trade.example.test" } });
    expect(served !== null && served !== "closed" && served.surface).toEqual(TRADE);
    expect(surfaceOf({ id: "main", name: null, audience: "open", open: true, primary: null })).toEqual({ id: "main", name: null, audience: "open", open: true, primary: null });
    expect(surfaceOf({ id: "shut", name: "Shut", audience: "open", open: false, primary: null })?.open).toBe(false);
  });

  it("is dropped when the shop cannot read it, and the shop is drawn as the one shop open to all", async () => {
    for (const bad of [null, "main", [], { id: "Main", audience: "open", open: true }, { id: "trade", audience: "friends", open: true }, { id: "trade", audience: "group", open: "yes" }, { id: "x".repeat(40), audience: "open", open: true }]) {
      expect(surfaceOf(bad), JSON.stringify(bad)).toBeNull();
      const served = await config({ publishableKey: "pk", surface: bad });
      expect(served !== null && served !== "closed" && served.surface, JSON.stringify(bad)).toBeUndefined();
    }
  });

  it("closed by Adminium (`503 SURFACE_CLOSED`) is a closed shop; any other failure is a shop not connected", async () => {
    expect(await config({ error: { code: "SURFACE_CLOSED", message: "This shop is closed." } }, 503)).toBe("closed");
    expect(await resolveShop({ hosted: true, base: "/apps/maker/customer/", baked: {}, fetchImpl: async () => json({ error: { code: "SURFACE_CLOSED" } }, 503) })).toBeNull();
    expect(await config({ error: { code: "PUBLIC_UPSTREAM_UNAVAILABLE" } }, 503)).toBeNull();
    expect(await config({ error: { code: "NOT_FOUND" } }, 404)).toBeNull();
  });
});

describe("what the door hears of the surface", () => {
  const refusal = (status: number, code: string) => ({ status, body: { error: { code, message: "no", params: { surface: "trade" } } } });

  function wire(answers: Record<string, { status?: number; body: unknown }>) {
    const asked: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      asked.push(`${init?.method ?? "GET"} ${url.pathname}`);
      const answer = answers[`${init?.method ?? "GET"} ${url.pathname}`] ?? { status: 404, body: { error: { code: "PUBLIC_REF_NOT_FOUND" } } };
      return json(answer.body, answer.status ?? 200);
    }) as typeof fetch;
    return { fetchImpl, asked };
  }

  it.each([
    [401, "SURFACE_SIGN_IN_REQUIRED", "sign-in"],
    [403, "SURFACE_NOT_MEMBER", "not-member"],
    [403, "SURFACE_CLOSED", "closed"],
  ] as const)("hears %i %s as the gate %s, and the page still gets the refusal", async (status, code, gate) => {
    // Every read the catalogue makes is refused, as Adminium refuses them on that surface.
    const reads = ["products", "categories", "options", "materials", "postage_services", "settings", "legal_versions", "look_sections", "footer_links", "nav_pages"];
    const { fetchImpl } = wire(Object.fromEntries(reads.map((r) => [`GET /api/v1/public/records/maker_${r}`, refusal(status, code)])));
    const shop = new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" }, { fetch: fetchImpl, humanCheck: false });
    const heard: string[] = [];
    shop.onSurfaceRefused((g) => heard.push(g));
    const error = await shop.catalogue().catch((e: unknown) => e);
    expect(heard).toContain(gate);
    expect(isShopError(error) && error.refused.status).toBe(status);
  });

  it("hears nothing in another refusal, and nothing once it is told to stop", async () => {
    const { fetchImpl } = wire({ "GET /api/v1/public/records/maker_products": refusal(403, "PUBLIC_SWITCHED_OFF") });
    const shop = new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" }, { fetch: fetchImpl, humanCheck: false });
    const heard: string[] = [];
    shop.onSurfaceRefused((g) => heard.push(g));
    await shop.catalogue().catch(() => null);
    expect(heard).toEqual([]);
    const closed = wire({ "GET /api/v1/public/records/maker_products": refusal(403, "SURFACE_CLOSED") });
    const other = new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" }, { fetch: closed.fetchImpl, humanCheck: false });
    other.onSurfaceRefused((g) => heard.push(g));
    other.onSurfaceRefused(null);
    await other.catalogue().catch(() => null);
    expect(heard).toEqual([]);
  });

  it("passes an answer it cannot read on untouched", async () => {
    const odd = { ok: false, status: 403, headers: new Headers(), json: async () => ({}) } as unknown as Response;
    const heard: string[] = [];
    const listened = listenForSurface((async () => odd) as typeof fetch, { refused: (g) => heard.push(g), elsewhere: () => undefined });
    expect(await listened("https://shop.example.test/api/v1/public/config")).toBe(odd);
    expect(heard).toEqual([]);
  });

  it("reads what every surface keeps open, and nothing else: the settings, the legal texts as published and the post's services", async () => {
    const { fetchImpl, asked } = wire({
      "GET /api/v1/public/records/maker_settings": { body: { data: [{ id: 1, studio_name: "Birch Row", email: "hello@birchrow.example", eu_on: 1, terms: "Drafted terms." }] } },
      "GET /api/v1/public/records/maker_legal_versions": { body: { data: [{ id: 4, version: 2, terms: "Published terms.", published_at: "2026-08-01T09:00:00Z" }] } },
      "GET /api/v1/public/records/maker_postage_services": { body: { data: [{ id: 1, code: "second", name: "Second class", detail: null, tracked: 0, position: 1, country: null }] } },
      "GET /api/v1/public/config": refusal(403, "SURFACE_CLOSED"),
    });
    const shop = new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" }, { fetch: fetchImpl, humanCheck: false });
    const read = await shop.essentials();
    expect(read.studio).toMatchObject({ name: "Birch Row", email: "hello@birchrow.example", euOn: true, terms: "Published terms.", legalVersion: 2, logo: null });
    expect(read.products).toEqual([]);
    expect(read.services.map((one) => one.name)).toEqual(["Second class"]);
    expect(asked.filter((a) => a.includes("/records/")).sort()).toEqual(["GET /api/v1/public/records/maker_legal_versions", "GET /api/v1/public/records/maker_postage_services", "GET /api/v1/public/records/maker_settings"]);
  });

  it("names the surface the config handed it", () => {
    expect(new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "pk", surface: TRADE }).surface()).toEqual(TRADE);
    expect(new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "pk" }).surface()).toBeNull();
  });

  const ELSEWHERE = { status: 409, body: { error: { code: "SURFACE_ELSEWHERE", message: "This link opens on another of the shop's addresses.", params: { surface: "trade", home: "https://trade.example.test" } } } };

  it("hears a link for another surface refused here (`409 SURFACE_ELSEWHERE`), and hands its address over once", async () => {
    const { fetchImpl } = wire({ "POST /api/v1/public/claim/link/verify": ELSEWHERE });
    const shop = new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" }, { fetch: fetchImpl, humanCheck: false });
    const after = shop.after();
    await expect(after.openSignInLink("SIGNINLINK0000000000000000000000000000000000")).rejects.toThrow();
    expect(after.linkElsewhere?.()).toBe("https://trade.example.test");
    expect(after.linkElsewhere?.()).toBeNull();
    // The typed code, refused the same way.
    await expect(after.verifyCode("ana@example.test", "123456")).rejects.toThrow();
    expect(after.linkElsewhere?.()).toBe("https://trade.example.test");
  });

  it("takes the address from a client that knows the code (`error.elsewhere`, Adminium 0.3.83's client)", async () => {
    const shop = new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" }, { humanCheck: false });
    const refused = Object.assign(new Error("elsewhere"), { code: "SURFACE_ELSEWHERE", elsewhere: { surface: "trade", home: "https://trade.example.test" } });
    Object.assign(shop.client, { openLink: async () => Promise.reject(refused) });
    await expect(shop.after().openSignInLink("SIGNINLINK0000000000000000000000000000000000")).rejects.toThrow();
    expect(shop.after().linkElsewhere?.()).toBe("https://trade.example.test");
  });

  it("opens a link for this surface, whether the client answers true or the surface it opened on", async () => {
    const { fetchImpl } = wire({ "POST /api/v1/public/claim/link/verify": { body: { data: { session: "S1", expiresAt: 4102444800000, level: "verified", surface: "main" } } } });
    const shop = new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" }, { fetch: fetchImpl, humanCheck: false });
    expect(await shop.after().openSignInLink("SIGNINLINK0000000000000000000000000000000000")).toBe(true);
    expect(shop.after().linkElsewhere?.()).toBeNull();
    Object.assign(shop.client, { openLink: async () => ({ surface: "main", home: null }) });
    expect(await shop.after().openSignInLink("SIGNINLINK0000000000000000000000000000000000")).toBe(true);
    Object.assign(shop.client, { openLink: async () => false });
    expect(await shop.after().openSignInLink("SIGNINLINK0000000000000000000000000000000000")).toBe(false);
  });
});

describe("going to the surface a sign-in link belongs to", () => {
  const was = leaving.to;
  let went: string[] = [];
  beforeEach(() => {
    went = [];
    leaving.to = (url) => void went.push(url);
  });
  afterEach(() => {
    leaving.to = was;
  });

  const HERE = { origin: "https://shop.example.test", pathname: "/c" };

  it("goes to another surface's address, with the link after it", () => {
    expect(leaveForHome("https://trade.example.test", "c#SIGNINLINK000000", HERE)).toBe(true);
    expect(leaveForHome("https://studio.example.test/apps/maker/customer", "c#SIGNINLINK000000", HERE)).toBe(true);
    // A mount on the same origin that is not this one: another install's or another surface's.
    expect(leaveForHome("https://shop.example.test/apps/maker/trade/customer", "", { origin: "https://shop.example.test", pathname: "/apps/maker/customer/c" })).toBe(true);
    expect(leaveForHome("https://trade.example.test/", "", HERE)).toBe(true);
    expect(went).toEqual(["https://trade.example.test/c#SIGNINLINK000000", "https://studio.example.test/apps/maker/customer/c#SIGNINLINK000000", "https://shop.example.test/apps/maker/trade/customer/", "https://trade.example.test/"]);
  });

  it("stays where it already is, for none, and for anything that is not a web address", () => {
    for (const home of [null, undefined, "", "https://shop.example.test", "https://shop.example.test/", "javascript:alert(1)", "not a url", "https://user:pw@trade.example.test/", "data:text/html,x"]) {
      expect(leaveForHome(home, "c#SIGNINLINK000000", HERE), String(home)).toBe(false);
    }
    expect(leaveForHome("https://shop.example.test/apps/maker/customer", "", { origin: "https://shop.example.test", pathname: "/apps/maker/customer/c" })).toBe(false);
    expect(went).toEqual([]);
  });
});

describe("the gate in the shop's store", () => {
  beforeEach(() => resetShop(null));

  /** The fake shop, on a surface, its catalogue refused for the surface's reason when `refuse` is given. */
  function surfacePort(surface: ShopSurface | null, refuse?: "sign-in" | "not-member" | "closed") {
    const port = fakePort();
    let tell: ((gate: "sign-in" | "not-member" | "closed") => void) | null = null;
    const asked: string[] = [];
    const essentials = sampleCatalogue();
    Object.assign(port, {
      surface: () => surface,
      onSurfaceRefused: (listener: typeof tell) => {
        tell = listener;
      },
      catalogue: async () => {
        asked.push("catalogue");
        if (refuse === undefined) return sampleCatalogue();
        tell?.(refuse);
        throw new Error("refused");
      },
      config: async () => {
        asked.push("config");
        return { timezone: "Europe/London", currency: "GBP" };
      },
      essentials: async () => {
        asked.push("essentials");
        return { ...essentials, products: [], options: [] };
      },
    } satisfies Partial<ShopPort>);
    return { port, asked };
  }

  it("keeps the surface the config named, where whatever the shop keeps per surface can read it", async () => {
    const { port } = surfacePort(TRADE);
    resetShop(port);
    await loadShop();
    expect(useShop.getState()).toMatchObject({ surface: TRADE, gate: null, loading: "ok" });
  });

  it("draws a switched-off surface closed, asking for nothing but what stays open", async () => {
    const { port, asked } = surfacePort({ ...TRADE, open: false });
    resetShop(port);
    await loadShop();
    // What stays open, and the config a closed surface answers reduced (Adminium 0.3.83): the studio's own clock.
    expect(asked.sort()).toEqual(["config", "essentials"]);
    expect(useShop.getState()).toMatchObject({ gate: "closed", loading: "ok", config: { timezone: "Europe/London" } });
    expect(useShop.getState().catalogue?.studio.name).toBe(sampleCatalogue().studio.name);
  });

  it.each(["sign-in", "not-member", "closed"] as const)("draws the gate for %s, with the studio's essentials to draw beside it", async (gate) => {
    const { port, asked } = surfacePort(TRADE, gate);
    resetShop(port);
    await loadShop();
    expect(useShop.getState()).toMatchObject({ gate, loading: "ok" });
    expect(asked).toContain("essentials");
    expect(useShop.getState().catalogue?.products).toEqual([]);
  });

  it("fails as it always did on a refusal that is not the surface's", async () => {
    const { port } = surfacePort(TRADE);
    port.catalogue = async () => {
      throw new Error("offline");
    };
    resetShop(port);
    await loadShop();
    expect(useShop.getState()).toMatchObject({ gate: null, loading: "failed" });
  });

  it("keeps a closed surface closed, whatever is refused after", () => {
    useShop.setState({ gate: "closed" });
    surfaceRefused("sign-in");
    expect(useShop.getState().gate).toBe("closed");
    useShop.setState({ gate: null });
    surfaceRefused("not-member");
    expect(useShop.getState().gate).toBe("not-member");
  });

  it("draws the gate in place of every screen but the legal pages and Shipping and payment, and the link's own page where one may sign in", () => {
    const catalogue = sampleCatalogue();
    expect(drawnView({ view: "basket", gate: null, catalogue })).toBe("basket");
    for (const view of ["shop", "basket", "checkout", "product", "order", "find", "about", "care", "search"] as const) {
      expect(drawnView({ view, gate: "sign-in", catalogue }), view).toBe("gate");
    }
    for (const view of ["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw", "postage"] as const) {
      expect(drawnView({ view, gate: "closed", catalogue }), view).toBe(view);
      expect(drawnView({ view, gate: "not-member", catalogue }), view).toBe(view);
    }
    expect(drawnView({ view: "link", gate: "sign-in", catalogue })).toBe("link");
    expect(drawnView({ view: "link", gate: "closed", catalogue })).toBe("gate");
    // Closed with nothing read at all (no key): no legal text to show, only "closed".
    expect(drawnView({ view: "terms", gate: "closed", catalogue: null })).toBe("gate");
  });
});
