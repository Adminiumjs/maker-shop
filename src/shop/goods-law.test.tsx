// @vitest-environment jsdom
/**
 * WHAT THE SHOP SAYS OF THE LAW AROUND GOODS: the EU's own notice on the legal guarantee, whole and one press away,
 * before the order; which pieces may not be sent back (only those with the buyer's words or design); the legal right to
 * cancel beside "I've changed my mind"; postage and VAT beside a price; and an order's amounts in its own currency.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { catalogueFrom } from "./door.ts";
import type { Catalogue, Studio } from "./port.ts";
import ShopApp from "./ShopApp.tsx";
import { goView, resetShop, useShop } from "./store.ts";
import { fakePort, sampleCatalogue, type FakePort } from "./testing.ts";
import { currencyOf } from "./Vat.tsx";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: () => false,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement;
const $ = <E extends HTMLElement>(selector: string) => document.querySelector<E>(selector);
const words = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

const settle = async (times = 4) => {
  for (let i = 0; i < times; i += 1) await act(async () => void (await vi.advanceTimersByTimeAsync(200)));
};
const click = async (el: HTMLElement | null) => {
  await act(async () => el!.click());
  await settle();
};
async function open(studio: Partial<Studio> = {}, locale = "en-US") {
  const base = sampleCatalogue();
  const catalogue: Catalogue = { ...base, studio: { ...base.studio, ...studio } };
  port = fakePort(catalogue);
  resetShop(port);
  localStorage.setItem("maker-shop-locale", locale);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(<I18nProvider><ShopApp /></I18nProvider>));
  await settle();
}
const piece = (n: number) => click(document.querySelectorAll<HTMLButtonElement>(".sh-piece")[n]!);
async function type(selector: string, value: string) {
  const el = $<HTMLTextAreaElement>(selector)!;
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle(2);
}
const add = () => click($(".sh-total-bar button"));
const show = async (view: Parameters<typeof goView>[0]) => {
  await act(async () => goView(view));
  await settle();
};

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.scrollTo = () => {};
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  vi.useRealTimers();
});

describe("the EU's own notice on the legal guarantee", () => {
  it.each([
    ["en-US", "Your legal guarantee rights", "en", "https://europa.eu/youreurope/citizens/consumers/shopping/guarantees/index_en.htm", false],
    ["de-DE", "Ihre gesetzlichen Gewährleistungsrechte", "de", "https://europa.eu/youreurope/citizens/consumers/shopping/guarantees-returns/index_de.htm", false],
    ["zh-TW", "您的法定保固權利", "en", "https://europa.eu/youreurope/citizens/consumers/shopping/guarantees/index_en.htm", true],
  ])("EU on, in %s: opens from a piece's page and from the band, whole, with its link, and Escape closes it", async (locale, line, file, href, translated) => {
    await open({ euOn: true }, locale);
    await piece(1);
    const openers = [...document.querySelectorAll<HTMLButtonElement>("[data-legal='guarantee-open']")];
    expect(openers.map(words)).toEqual([line, line]);
    for (const opener of openers) {
      opener.focus();
      await click(opener);
      const notice = $("[data-legal='guarantee-notice']")!;
      expect(notice.closest("[data-slot]")).toBeNull();
      expect(notice.querySelector("img")!.getAttribute("src")).toContain(`/${file}`);
      expect(notice.querySelector("img")!.alt.length).toBeGreaterThan(100);
      expect(notice.querySelector("a")!.getAttribute("href")).toBe(href);
      expect(notice.querySelector(".lg-notice-note") !== null).toBe(translated);
      await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
      expect($("[data-legal='guarantee-notice']")).toBeNull();
      expect(document.activeElement).toBe(opener);
    }
  });

  it("stands above the order button with its picture, and nowhere while the EU parts are off", async () => {
    await open({ euOn: true });
    await piece(1);
    await add();
    await show("checkout");
    expect($("[data-legal='guarantee'] [data-legal='guarantee-open'] img")!.getAttribute("src")).toContain("/en");
    await act(async () => root?.unmount());
    host.remove();
    window.history.replaceState(null, "", "/");
    await open();
    await piece(1);
    expect(words($("h1"))).not.toBe("");
    expect($("[data-legal='guarantee-open']")).toBeNull();
  });
});

describe("made to your design: no right of withdrawal", () => {
  const said = () => [...document.querySelectorAll("[data-legal='made-to-design']")].map(words);

  it("is said of a piece once it carries the buyer's words, and of that piece only", async () => {
    await open({ euOn: true });
    await piece(1);
    expect(said()).toEqual([]);
    await add();
    await show("shop");
    await piece(1);
    await type("#sh-words", "Mill Lane");
    expect(said()).toEqual(["Made to your design: no right of withdrawal"]);
    await add();
    await show("checkout");
    const lines = [...document.querySelectorAll(".lg-points li")].slice(0, 2).map((li) => li.querySelector("[data-legal='made-to-design']") !== null);
    expect(lines).toEqual([false, true]);
  });
});

describe("“I've changed my mind”", () => {
  const right = () => $("[data-legal='right-to-cancel']");

  it("has the legal right to cancel beside it while the EU parts are on, with the way to it", async () => {
    await open({ euOn: true });
    await show("problem");
    expect(right()).toBeNull();
    await click($("#sa-wr-kind-3"));
    expect(words(right())).toContain("Within 14 days of the day your order arrives, you can cancel without giving a reason: choose “Cancel a contract”.");
    expect(words(right())).toContain("This doesn't cover pieces made with your own words or design.");
    expect([...right()!.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(["/withdraw", "/withdrawal"]);
  });

  it("never says that made-to-order pieces can't be resold, and nothing of EU law where it is off", async () => {
    await open();
    await show("problem");
    await click($("#sa-wr-kind-3"));
    expect(right()).toBeNull();
    expect(words($("#sa-wr-kind-3"))).toBe("I've changed my mindTell us as soon as you can: we may not have started on it yet");
  });
});

describe("postage and VAT", () => {
  const note = () => $("[data-legal='price-note']");

  it("a piece's page says postage comes on top, with the way to what it costs, and nothing of VAT without a rate", async () => {
    await open();
    await piece(1);
    expect(words(note())).toBe("Plus postage");
    await click(note()!.querySelector("a"));
    expect(useShop.getState().view).toBe("postage");
  });

  it("names the rate where the studio's settings have one", async () => {
    await open({ vatRate: 19 }, "de-DE");
    await piece(1);
    expect(words(note())).toBe("Inkl. 19 % MwSt., zzgl. Versandkosten");
  });

  it("reads the rate off the settings, and takes none or nothing as no VAT", () => {
    const rows = (rate: unknown) => ({ products: [], options: [], materials: [], services: [], settings: [{ studio_name: "Birch Row", vat_rate: rate }] as never[] });
    expect([rows("19.00"), rows(null), rows("0.00"), rows(undefined)].map((r) => catalogueFrom(r as never, () => null).studio.vatRate)).toEqual([19, null, null, null]);
  });

  it("says the VAT in the basket's total as Adminium worked it out", async () => {
    await open({ vatRate: 20 });
    await piece(1);
    await add();
    await act(async () => useShop.setState((s) => ({ basketQuote: { ...s.basketQuote!, figures: { ...s.basketQuote!.figures!, order: { ...s.basketQuote!.figures!.order, vat_rate: "20.00", tax: "4.70" } } } })));
    await show("basket");
    await act(async () => useShop.setState((s) => ({ basketQuote: { ...s.basketQuote!, figures: { ...s.basketQuote!.figures!, order: { ...s.basketQuote!.figures!.order, vat_rate: "20.00", tax: "4.70" } } } })));
    expect(words($("[data-legal='vat']"))).toMatch(/^Including \D*4\.70 VAT \(20%\)$/);
  });
});

describe("an order's currency", () => {
  it("is the order's own once it has one, else the studio's", () => {
    expect(currencyOf({ currency: "GBP" } as never, "EUR")).toBe("GBP");
    for (const open of [{ currency: null }, { currency: "" }, {}, null]) expect(currencyOf(open as never, "EUR")).toBe("EUR");
  });
});
