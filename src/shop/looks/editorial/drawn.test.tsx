// @vitest-environment jsdom
/**
 * THE SHOP WEARING EDITORIAL: ITS SLOTS DRAWN, THE SHOP'S OWN CONTROLS PLACED, AND AXE.
 *
 * Editorial draws the header, the footer, the piece card, the home page's
 * sections and the legal texts itself, from the same props Workshop is given.
 * What this holds, with the studio's look set to Editorial:
 *
 *  - every slot draws in its `[data-slot]` wrapper, in the home page's order,
 *    with the look named on the page for its sheet (`data-look`);
 *  - the header places the shop's own search, nav, theme switch and basket,
 *    and each works; the footer lists the owner's pages and the help pages;
 *  - the categories are a numbered list of links to the catalogue on each;
 *  - a count of days is drawn in the display face, a date (the post-by day)
 *    in the shop's mono face, as every date is;
 *  - the pull quote repeats the story's last sentence and is hidden from a
 *    reader, who hears it once in the text;
 *  - a legal text places the shop's Print button, lists its parts from five,
 *    and keeps the model form after the text;
 *  - in English and in Arabic (`dir="rtl"`), light and dark, axe finds nothing
 *    on the home page, the catalogue, a piece, the basket and a legal text
 *    (colour contrast and target size are the real-browser run's,
 *    `e2e/visual/look-editorial.visual.ts`).
 */
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../../i18n/index.tsx";
import { resetAfter } from "../../after.ts";
import type { Catalogue } from "../../port.ts";
import ShopApp from "../../ShopApp.tsx";
import { resetShop, useShop } from "../../store.ts";
import { fakePort, sampleCatalogue, sampleHome } from "../../testing.ts";
import { pullOf } from "./index.tsx";

vi.mock("../../../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: (held: readonly unknown[]) => held.length > 0,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
}));
vi.mock("../../../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const AXE: axe.RunOptions = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
  rules: {
    "color-contrast": { enabled: false }, // jsdom computes no colours over a layout
    "target-size": { enabled: false }, // jsdom lays nothing out, so every box is 0 × 0
  },
};

/** Terms in five parts, with a list and a link: the page lists them under "On this page". */
const LONG_TERMS = ["# Who we are", "Birch Row, Settle.", "# Making", "Every piece is made to order.", "# Delivery", "- Within two studio days\n- Tracked", "# Returns", "See [the form](https://example.com/form).", "# Disputes", "We answer every message."].join("\n\n");

let root: Root | null = null;
let host: HTMLDivElement = document.createElement("div");

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
  }
}

/** Birch Row wearing Editorial, its home page's sections on, opened at a path. */
async function open(path: string, more: { locale?: string; theme?: "light" | "dark"; studio?: Partial<Catalogue["studio"]> } = {}): Promise<void> {
  const catalogue = sampleCatalogue();
  catalogue.studio = { ...catalogue.studio, look: "editorial", home: sampleHome(), ...more.studio };
  resetShop(fakePort(catalogue));
  window.history.replaceState(null, "", path);
  localStorage.setItem("maker-shop-locale", more.locale ?? "en-US");
  localStorage.setItem("maker-shop-theme", more.theme ?? "light");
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

const $ = <T extends Element = HTMLElement>(selector: string) => host.querySelector<T>(selector);
const $$ = <T extends Element = HTMLElement>(selector: string) => [...host.querySelectorAll<T>(selector)];
const slots = () => $$("main [data-slot]").map((el) => el.getAttribute("data-slot")).filter((id) => id !== "product.card");

async function click(el: HTMLElement | null): Promise<void> {
  if (el === null) throw new Error("nothing to click");
  await act(async () => el.click());
  await settle();
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  document.title = "Maker Shop";
  window.scrollTo = () => {};
  resetAfter(null);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
  vi.useRealTimers();
  localStorage.clear();
  document.documentElement.removeAttribute("data-look");
});

describe("the home page, in Editorial", () => {
  it("names the look on the page and draws each section in its own drawing, in the home's order", async () => {
    await open("/");
    expect(document.documentElement.getAttribute("data-look")).toBe("editorial");
    expect(slots()).toEqual(["home.hero", "home.categories", "home.featured", "home.benefits", "home.story"]);
    expect($('[data-slot="home.hero"] h1.ed-hero-title')!.textContent).toBe("Made after you order it");
    // Workshop's drawings are nowhere on the page.
    expect($$(".sh-hero, .sh-cats, .sh-benefits, .sh-story, .sh-piece, .sh-header, .sh-footer")).toEqual([]);
    expect($$("h1").length).toBe(1);
  });

  it("lists the categories as numbered links, each opening the catalogue on it", async () => {
    await open("/");
    const rows = $$<HTMLAnchorElement>(".ed-cats-list .ed-cat");
    expect(rows.map((a) => [a.querySelector(".ed-cat-n")!.textContent, a.querySelector(".ed-cat-name")!.textContent, a.getAttribute("href")])).toEqual([
      ["01", "Coasters", "/pieces?category=coasters"],
      ["02", "Signs", "/pieces?category=signs"],
    ]);
    expect(rows[0]!.querySelector(".ed-cat-n")!.classList.contains("sh-mono")).toBe(true);
    await click(rows[1]!);
    expect([useShop.getState().view, useShop.getState().category]).toEqual(["pieces", "signs"]);
    // The catalogue's cards are Editorial's too.
    expect($$(".sh-grid .ed-card .ed-card-name").map((n) => n.textContent)).toEqual(["Slate house sign"]);
  });

  it("features the pieces as its own cards, the price in mono, each opening its piece", async () => {
    await open("/");
    const cards = $$<HTMLButtonElement>('.ed-featured-grid [data-slot="product.card"] .ed-card');
    expect(cards.map((c) => c.querySelector(".ed-card-name")!.textContent)).toEqual(["Slate house sign", "Birch ply coasters", "Engraved walnut coasters"]);
    expect(cards[0]!.querySelector(".ed-card-price")!.classList.contains("sh-mono")).toBe(true);
    expect(cards[0]!.querySelector(".ed-card-price")!.textContent).toContain("48");
    expect(cards[2]!.querySelector(".ed-card-yours")).not.toBeNull();
    await click(cards[2]!);
    expect([useShop.getState().view, useShop.getState().productCode]).toEqual(["product", "coast-wal"]);
  });

  it("draws the count of days in the display face and the post-by date in the shop's mono face", async () => {
    await open("/");
    const lead = $(".ed-benefit-figure--lead-days .ed-benefit-value")!;
    expect(lead.textContent).toBe("3");
    expect(lead.classList.contains("sh-mono")).toBe(false);
    const date = $(".ed-benefit-figure--post-by .ed-benefit-value")!;
    expect(date.textContent).toBe("Tue 11 Aug");
    expect(date.classList.contains("sh-mono")).toBe(true);
    expect($(".ed-benefits")!.getAttribute("aria-label")).not.toBe("");
  });

  it("pulls the story's last sentence out as its quote, hidden from a reader who hears it in the text", async () => {
    await open("/");
    const pull = $(".ed-pull")!;
    expect(pull.textContent).toBe("We work Tuesday to Saturday.");
    expect(pull.getAttribute("aria-hidden")).toBe("true");
    expect($(".ed-story-text")!.textContent).toContain("We work Tuesday to Saturday.");
    expect(pullOf([{ p: [{ text: "One. Two! The last one?" }] }])).toBe("The last one?");
    expect(pullOf([{ ul: [[{ text: "a list" }]] }])).toBeNull();
  });

  it("draws a plain hero and a plain story while the owner gave no picture", async () => {
    await open("/");
    expect($(".ed-hero")!.classList.contains("ed-hero--plain")).toBe(true);
    expect($(".ed-story")!.classList.contains("ed-story--plain")).toBe(true);
    expect($$("main img")).toEqual([]);
  });
});

describe("the masthead and the colophon, in Editorial", () => {
  it("places the shop's own search, nav, theme switch and basket, and each works", async () => {
    await open("/");
    const header = $('[data-slot="header"] header.ed-header')!;
    expect(header.querySelector("form[role='search'] input[type='search']")).not.toBeNull();
    expect(header.querySelector("nav.sh-nav")).not.toBeNull();
    await click(header.querySelector<HTMLButtonElement>(".sh-icon-button"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    await click(header.querySelector<HTMLButtonElement>(".sh-basket-button"));
    expect(useShop.getState().view).toBe("basket");
    await click(header.querySelector<HTMLButtonElement>(".ed-brand"));
    expect(slots()[0]).toBe("home.hero");
  });

  it("lists the help pages in the colophon, and the legal band stays the shop's, after it", async () => {
    await open("/");
    const footer = $('[data-slot="footer"] footer.ed-footer')!;
    expect(footer.querySelector(".ed-colophon-name")!.textContent).toBe("Birch Row");
    const links = [...footer.querySelectorAll<HTMLButtonElement>(".ed-footer-link")];
    expect(links.length).toBe(5);
    await click(links.find((b) => b.textContent === "Postage and the calendar") ?? links[0]!);
    expect(useShop.getState().view).toBe("postage");
    expect(footer.querySelector(".ed-footer-link[aria-current='page']")).not.toBeNull();
    const band = $("[data-kit-band]")!;
    expect(band.closest("[data-slot]")).toBeNull();
    expect(footer.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("a legal text, in Editorial", () => {
  it("lists its parts from five, places the shop's Print button, and keeps the model form after the text", async () => {
    await open("/withdrawal", { studio: { euOn: true, withdrawalInfo: LONG_TERMS } });
    const slot = $('[data-slot="page.text"]')!;
    expect(slot.querySelector("article.ed-text h1")!.textContent).not.toBe("");
    expect(slot.querySelector(".lg-meta .lg-print")).not.toBeNull();
    expect([...slot.querySelectorAll(".ed-toc-link")].map((a) => a.textContent)).toEqual(["1Who we are", "2Making", "3Delivery", "4Returns", "5Disputes"]);
    expect(slot.querySelector(".ed-part-h .sh-mono")!.textContent).toBe("1");
    expect(slot.querySelector(".lg-text")!.compareDocumentPosition(slot.querySelector("[data-model-form]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // On paper only the form, when asked: it sits in the text's own column with the rest.
    expect(slot.querySelector(".lg-body > [data-model-form]")).not.toBeNull();
  });
});

const PAGES: [string, string, string][] = [
  ["the home page", "/", "home.story"],
  ["the catalogue", "/pieces", "product.card"],
  ["a piece", "/piece/coast-wal", "header"],
  ["the basket", "/basket", "footer"],
  ["a legal text", "/terms", "page.text"],
];

describe.each([
  ["en-US", "ltr"],
  ["ar-EG", "rtl"],
] as const)("Editorial in %s", (locale, dir) => {
  describe.each(["light", "dark"] as const)("in the %s theme", (theme) => {
    it.each(PAGES)("%s draws its slots and axe finds nothing", async (_label, path, slot) => {
      await open(path, { locale, theme, studio: { terms: LONG_TERMS } });
      expect(document.documentElement.getAttribute("dir")).toBe(dir);
      expect(document.documentElement.getAttribute("data-theme")).toBe(theme);
      expect($(`[data-slot="${slot}"]`), slot).not.toBeNull();
      expect($$("h1").length).toBe(1);
      vi.useRealTimers();
      const result = await axe.run(document, AXE);
      vi.useFakeTimers({ shouldAdvanceTime: true });
      expect(result.passes.length).toBeGreaterThan(0);
      expect(result.violations.map((v) => `${v.id} (${v.impact ?? "?"}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  });
});
