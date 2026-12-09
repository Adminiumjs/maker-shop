// @vitest-environment jsdom
/**
 * THE OWNER'S PAGES, INSIDE THE SHOP.
 *
 *  - `/p/<address>` is the page view both ways, and `page:<address>` its route id;
 *    a bad address is no page.
 *  - The config is asked for the pages in the site format (`?pages=2`), and its
 *    `pages` entry is read only as two paths on this site (the list's may name
 *    that format, `?v=2`); the door reads the list and one page (`?v=2`) with
 *    the shop's own cookies, never cached; any miss is the same "no page".
 *  - A page is the site format, or version 1 from a server that still sends it:
 *    both draw.
 *  - A live Landing page draws through the kit's renderer, inside the shop's
 *    header and footer; its title is the tab's while it shows; a page that
 *    isn't live is the shop's own "that page isn't here".
 *  - The header and footer are given the owner's pages (Landing first, then the
 *    skin's own at other addresses), and the shop's own look draws them.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import { resetAfter } from "../after.ts";
import { AdminiumShop, servedPage } from "../door.ts";
import { pathOf, placeOf } from "../route.ts";
import { resolveShop } from "../served.ts";
import ShopApp from "../ShopApp.tsx";
import { resetShop, useShop } from "../store.ts";
import { readShopPage } from "@adminiumjs/skin-kit";

import { demoPage } from "../../demo/pages.ts";
import type { ServedPage } from "../port.ts";
import { fakePort, samplePage, samplePageV1, type FakePort } from "../testing.ts";
import { ownerPages } from "./points.tsx";
import { placeOfRoute } from "./routes.ts";

vi.mock("../../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: (held: readonly unknown[]) => held.length > 0,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
  REFS: {},
  customiserApi: () => ({}),
}));
vi.mock("../../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("a page's address", () => {
  it("is `p/<address>` both ways, and `page:<address>` as a route id", () => {
    expect(placeOf("p/our-story")).toEqual({ view: "page", code: "our-story" });
    expect(pathOf({ view: "page", code: "our-story" })).toBe("p/our-story");
    expect(placeOfRoute("page:our-story")).toEqual({ view: "page", code: "our-story" });
  });

  it("is no page for an address outside the Landing rule, or a path deeper than one", () => {
    for (const bad of ["p/Our-Story", "p/-story", "p/story-", "p/a%2Fb", `p/${"a".repeat(81)}`]) expect(placeOf(bad).view, bad).toBe("missing");
    expect(placeOf("p/our-story/more").view).toBe("missing");
  });
});

describe("reading the owner's pages", () => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("asks for the pages in the site format, and takes the config's entry only as two paths on this site", async () => {
    const asked: string[] = [];
    const config = (pages: unknown) =>
      resolveShop({
        hosted: true,
        base: "/apps/maker/customer/",
        baked: {},
        fetchImpl: (async (url: string) => {
          asked.push(url);
          return json({ publishableKey: "pk", pages });
        }) as typeof fetch,
      });
    expect((await config({ base: "/apps/maker/customer/_pages/", list: "/apps/maker/customer/_pages/index.json?v=2" }))?.pages).toEqual({ base: "/apps/maker/customer/_pages/", list: "/apps/maker/customer/_pages/index.json?v=2" });
    expect(asked).toEqual(["/apps/maker/customer/surface-config.json?pages=2"]);
    // A server without sites names the list as it always did.
    expect((await config({ base: "/apps/maker/customer/_pages/", list: "/apps/maker/customer/_pages/index.json" }))?.pages).toEqual({ base: "/apps/maker/customer/_pages/", list: "/apps/maker/customer/_pages/index.json" });
    for (const bad of [{ base: "https://evil.example/_pages/", list: "/x" }, { base: "//evil.example/", list: "/x" }, { base: "/no-slash", list: "/x" }, { base: "/m/", list: "/x?v=3" }, { base: "/m/?v=2", list: "/x" }, "nope", null]) {
      expect((await config(bad))?.pages, JSON.stringify(bad)).toBeUndefined();
    }
  });

  it("reads the list and one page with the shop's own cookies, never cached; any miss is no page", async () => {
    const asked: { url: string; init: RequestInit | undefined }[] = [];
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      asked.push({ url, init });
      if (url.endsWith("index.json?v=2")) return json({ pages: [{ address: "our-story", title: "Our story", language: "en-GB" }, { address: "Bad Address", title: "x" }] });
      if (url.endsWith("/our-story?v=2")) return json(samplePage());
      if (url.endsWith("/as-before?v=2")) return json(samplePageV1("As before"));
      if (url.endsWith("/old-shape?v=2")) return json({ address: "old-shape", title: "Old", description: "x", blocks: [] });
      return json({ error: { code: "NOT_FOUND" } }, 404);
    }) as typeof fetch;
    const door = new AdminiumShop({ baseUrl: "http://shop.test", publishableKey: "pk", pages: { base: "/m/_pages/", list: "/m/_pages/index.json?v=2" } }, { fetch: fetchImpl });
    const pages = door.pages()!;
    expect(await pages.list()).toEqual([{ address: "our-story", title: "Our story", language: "en-GB" }]);
    expect(await pages.page("our-story")).toEqual(samplePage());
    expect(await pages.page("as-before")).toEqual(samplePageV1("As before"));
    expect(await pages.page("a-draft")).toBeNull();
    expect(await pages.page("old-shape")).toBeNull();
    expect(await pages.page("../index.json")).toBeNull();
    expect(asked.map((a) => a.url)).toEqual(["/m/_pages/index.json?v=2", "/m/_pages/our-story?v=2", "/m/_pages/as-before?v=2", "/m/_pages/a-draft?v=2", "/m/_pages/old-shape?v=2"]);
    expect(asked.every((a) => a.init?.credentials === "same-origin" && a.init.cache === "no-store")).toBe(true);
    expect(new AdminiumShop({ baseUrl: "http://shop.test", publishableKey: "pk" }).pages()).toBeNull();
  });

  it("takes a served page as a one-page site document or the kit's version 1 document, and nothing else", () => {
    const page = samplePage();
    expect(servedPage(page)).toBe(page);
    const v1 = samplePageV1();
    expect(servedPage(v1)).toBe(v1);
    const site = page as unknown as Record<string, unknown>;
    for (const bad of [{ ...site, v: 3 }, { ...site, pages: [] }, { ...site, pages: [{}, {}] }, { ...site, words: [] }, { ...site, defaultLanguage: 1 }, { ...site, languages: "en-GB" }]) expect(servedPage(bad), JSON.stringify(bad)).toBeNull();
    for (const bad of [{ ...v1, v: 2 }, { ...v1, blocks: "x" }, { ...v1, language: 3 }, { title: "no blocks" }, null, []]) expect(servedPage(bad), JSON.stringify(bad)).toBeNull();
  });

  it("has sample and demo pages the kit reads as served site-format pages", () => {
    for (const page of [samplePage(), demoPage("our-story")]) expect(readShopPage(page, { kind: "served" })).toMatchObject({ ok: true, format: 2 });
    expect(readShopPage(samplePageV1(), { kind: "served" })).toMatchObject({ ok: true, format: 1 });
  });
});

describe("the owner's pages in the nav and footer", () => {
  it("are the live Landing pages in order, then the skin's own at any other address", () => {
    const landing = [{ address: "our-story", title: "Our story", language: "en" }, { address: "visiting", title: "Visiting", language: "en" }];
    expect(ownerPages(landing, [{ address: "visiting", title: "The skin's visiting" }, { address: "lookbook", title: "Lookbook" }])).toEqual([
      { label: "Our story", to: "page:our-story" },
      { label: "Visiting", to: "page:visiting" },
      { label: "Lookbook", to: "page:lookbook" },
    ]);
    expect(ownerPages([], [])).toEqual([]);
  });
});

// ── drawn ────────────────────────────────────────────────────────────────

let root: Root | null = null;
let host: HTMLDivElement = document.createElement("div");
let port: FakePort;

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
  }
}

async function open(path: string, served: Record<string, ServedPage> | null): Promise<void> {
  port = fakePort();
  port.served = served;
  resetShop(port);
  window.history.replaceState(null, "", path);
  localStorage.setItem("maker-shop-locale", "en-US");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <ShopApp />
      </I18nProvider>,
    );
  });
  await settle();
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.scrollTo = () => {};
  resetAfter(null);
  document.title = "Maker Shop";
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
  vi.useRealTimers();
  localStorage.clear();
});

describe("an owner's page, drawn", () => {
  it("draws a live Landing page inside the shop's header and footer, its title the tab's", async () => {
    await open("/p/our-story", { "our-story": samplePage(), visiting: samplePage("Visiting", "our-story") });
    const page = host.querySelector("main .kit-page")!;
    expect(page.getAttribute("data-format")).toBe("2");
    expect(page.querySelector("h1")!.textContent).toBe("Our story");
    expect(host.querySelector('[data-slot="header"]')).not.toBeNull();
    expect(host.querySelector("[data-kit-band]")).not.toBeNull();
    expect(page.querySelector("img")!.getAttribute("src")).toBe("/p-pictures/nook.jpg");
    // A button to another live page is a link to it, followed by the shop's own router.
    const visiting = page.querySelector<HTMLAnchorElement>('a[href="/p/visiting"]')!;
    expect(visiting.textContent).toBe("Visiting");
    expect(document.title).toBe("Our story");
    await act(async () => visiting.click());
    await settle();
    expect([useShop.getState().view, useShop.getState().productCode]).toEqual(["page", "visiting"]);
    expect(window.location.pathname).toBe("/p/visiting");
    expect(document.title).toBe("Visiting");
  });

  it("names the pages in the nav and the footer, and opens one from there", async () => {
    await open("/", { "our-story": samplePage(), visiting: samplePage("Visiting", "our-story") });
    const nav = [...host.querySelectorAll<HTMLButtonElement>(".sh-nav-item")];
    expect(nav.map((b) => b.textContent)).toEqual(["Shop", "Your order", "About us", "Our story", "Visiting"]);
    expect([...host.querySelectorAll(".sh-footer-link")].slice(0, 2).map((b) => b.textContent)).toEqual(["Our story", "Visiting"]);
    await act(async () => nav[3]!.click());
    await settle();
    expect(useShop.getState().view).toBe("page");
    expect(nav[3]!.getAttribute("aria-current")).toBe("page");
    expect(nav[4]!.getAttribute("aria-current")).toBeNull();
  });

  it("is the shop's own 'that page isn't here' for a page that isn't live, and with no pages served", async () => {
    await open("/p/a-draft", { "our-story": samplePage() });
    expect(host.querySelector("#sa-missing-title")).not.toBeNull();
    expect(host.querySelector(".kit-page")).toBeNull();
    act(() => root?.unmount());
    host.remove();
    await open("/p/our-story", null);
    expect(host.querySelector("#sa-missing-title")).not.toBeNull();
    expect([...host.querySelectorAll(".sh-nav-item")].map((b) => b.textContent)).toEqual(["Shop", "Your order", "About us"]);
  });

  it("draws a version 1 page as before, from a server that still sends one", async () => {
    await open("/p/our-story", { "our-story": samplePageV1(), visiting: samplePageV1("Visiting", "our-story") });
    const page = host.querySelector("main .kit-page")!;
    expect(page.getAttribute("data-format")).toBe("1");
    expect(page.querySelector("h1")!.textContent).toBe("Our story");
    expect(page.querySelector("img")!.getAttribute("src")).toBe("/p-pictures/nook.jpg");
    expect(page.querySelector('a[href="/p/visiting"]')!.textContent).toBe("Visiting");
    expect(document.title).toBe("Our story");
  });

  it("is the shop's own 'that page isn't here' for a page the kit refuses", async () => {
    const site = samplePage() as Extract<ServedPage, { v: 2 }>;
    const withForm = { ...site, pages: [{ id: "page", title: "page.title", sections: [{ id: "f", kind: "section", children: [{ id: "f-1", kind: "form", addOn: "forms", form: "contact" }] }] }] };
    await open("/p/our-story", { "our-story": withForm });
    expect(host.querySelector("#sa-missing-title")).not.toBeNull();
    act(() => root?.unmount());
    host.remove();
    await open("/p/our-story", { "our-story": { ...(samplePageV1() as Extract<ServedPage, { v: 1 }>), blocks: [{ id: "x", kind: "form" }] } });
    expect(host.querySelector("#sa-missing-title")).not.toBeNull();
  });
});
