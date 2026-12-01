// @vitest-environment jsdom
/**
 * THE SHOP WEARING POSTER: ITS DRAWINGS, THE HOSTS THEY PLACE, AND AXE.
 *
 *  - The look is the studio's choice (`studio.look`), named on the page
 *    (`data-look`), so its sheet's tokens and rules apply.
 *  - Each slot Poster draws is drawn from the same props, and places the
 *    same hosts as Workshop's: the search, the basket, the nav and the theme
 *    switch in the header; Print on a text page. The legal band is still the
 *    shop's, after the footer.
 *  - The hero's sticker is the quickest piece's days, worked out, in the
 *    shop's mono face; the benefits' post-by date too.
 *  - Every screen it draws is swept by axe, in English and in Arabic, light
 *    and dark: the home with every section, the catalogue, a piece, a legal
 *    text long enough to list its parts. (Contrast and target size are the
 *    real-browser run's, `e2e/visual/look-poster.visual.ts`.)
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
import { lookFor } from "../index.ts";
import { POSTER } from "./index.tsx";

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
    "target-size": { enabled: false }, // jsdom lays nothing out
  },
};

/** Terms in five parts: the page lists them under "On this page". */
const LONG_TERMS = ["# Who we are", "Birch Row, Settle.", "# Making", "Every piece is made to order.", "# Delivery", "- Within two studio days\n- Tracked", "# Returns", "See [the form](https://example.com/form).", "# Disputes", "We answer every message."].join("\n\n");

/** Birch Row wearing Poster, its home page on, with pictures for the hero, the story and a category. */
function posterShop(): Catalogue {
  const c = sampleCatalogue();
  return {
    ...c,
    categories: c.categories.map((cat) => (cat.slug === "signs" ? { ...cat, picture: "/pictures/sign.jpg" } : cat)),
    studio: {
      ...c.studio,
      look: "poster",
      home: { ...sampleHome(), heroPicture: "/pictures/hero.jpg", heroAlt: "A slate house sign", storyPicture: "/pictures/nook.jpg", storyAlt: "A book nook" },
      legalChanged: { terms: "2026-08-05T10:00:00Z" },
      terms: LONG_TERMS,
    },
  };
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
  }
}

async function mount(path: string): Promise<void> {
  window.history.replaceState(null, "", path);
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

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

beforeEach(() => {
  vi.useFakeTimers();
  document.title = "Maker Shop";
  sessionStorage.clear();
  localStorage.clear();
  window.scrollTo = () => {};
  resetShop(fakePort(posterShop()));
  resetAfter(null);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  vi.useRealTimers();
});

describe("the look's entry", () => {
  it("draws the header, the footer, the card, the home's five sections and a text page, and has a sheet", () => {
    expect(Object.keys(POSTER).sort()).toEqual(["footer", "header", "home.benefits", "home.categories", "home.featured", "home.hero", "home.story", "page.text", "product.card"]);
    expect(lookFor("poster").drawings).toBe(POSTER);
    expect(typeof lookFor("poster").sheet).toBe("function");
  });
});

describe("the shop wearing Poster", () => {
  it("names the look on the page", async () => {
    await mount("/");
    expect(document.documentElement.getAttribute("data-look")).toBe("poster");
  });

  it("draws its header with every host the slot has", async () => {
    await mount("/");
    const header = $("[data-slot='header'] .po-header")!;
    expect(header).not.toBeNull();
    expect(header.querySelector("form[role='search'] input[type='search']")).not.toBeNull();
    expect(header.querySelector(".sh-basket-button")).not.toBeNull();
    expect(header.querySelector("nav.sh-nav")).not.toBeNull();
    expect(header.querySelector(".sh-icon-button")).not.toBeNull();
    expect(header.querySelector(".po-brand-name")!.textContent).toBe("Birch Row");
  });

  it("draws the home's sections from their props: the sticker's figure in mono, colour-block categories, cards, the story", async () => {
    await mount("/");
    const hero = $("[data-slot='home.hero'] .po-hero")!;
    expect(hero.querySelector("h1")!.textContent).toBe("Made after you order it");
    expect(hero.querySelector(".po-hero-picture")!.getAttribute("alt")).toBe("A slate house sign");
    // The quickest piece takes three studio days.
    const sticker = hero.querySelector(".po-hero-sticker")!;
    expect(sticker.querySelector(".sh-mono")!.textContent).toBe("3");
    expect(sticker.textContent).toContain("studio days");

    const cats = $$("[data-slot='home.categories'] .po-cat");
    expect(cats.map((c) => c.textContent)).toEqual(["Coasters", "Signs"]);
    expect(cats.map((c) => [...c.classList].find((k) => /^po-cat--\d$/.test(k)))).toEqual(["po-cat--0", "po-cat--1"]);
    expect(cats.every((c) => c.tagName === "A" && c.getAttribute("href") !== null)).toBe(true);

    const cards = $$("[data-slot='home.featured'] [data-slot='product.card'] .po-card");
    expect(cards.length).toBe(3);
    expect(cards[0]!.querySelector(".po-price")!.classList.contains("sh-mono")).toBe(true);
    expect($$("[data-slot='home.featured'] .po-card-yours").length).toBe(2);

    expect($$("[data-slot='home.benefits'] .po-benefit").length).toBe(3);
    const story = $("[data-slot='home.story'] .po-story")!;
    expect(story.querySelector("h2")!.textContent).toBe("The studio");
    expect(story.querySelector("a.po-button--on-accent")!.getAttribute("href")).not.toBeNull();
  });

  it("draws its footer with links that open in a tab, and the legal band after it, the shop's own", async () => {
    await mount("/");
    const footer = $("[data-slot='footer'] .po-footer")!;
    const links = [...footer.querySelectorAll<HTMLAnchorElement>("a.po-footer-link")];
    expect(links.length).toBe(5);
    expect(links.every((a) => a.getAttribute("href") !== null)).toBe(true);
    expect(footer.querySelector(".po-footer-name")!.getAttribute("aria-hidden")).toBe("true");
    const slot = $("[data-slot='footer']")!;
    expect(slot.nextElementSibling?.matches("[data-band='legal'], .lg-band") ?? false).toBe(true);
  });

  it("draws the catalogue's cards as Poster's", async () => {
    await mount("/pieces");
    expect($$(".sh-grid [data-slot='product.card'] .po-card").length).toBe(3);
  });

  it("draws a long legal text with its parts listed and the shop's Print, the date in mono", async () => {
    await mount("/terms");
    const doc = $("[data-slot='page.text'] .po-doc")!;
    expect(doc.querySelectorAll(".lg-toc-link").length).toBe(5);
    expect(doc.querySelector(".lg-date")!.classList.contains("sh-mono")).toBe(true);
    expect(doc.querySelector(".lg-meta button")).not.toBeNull();
    expect(doc.querySelectorAll("h2.lg-part-h[tabindex='-1']").length).toBe(5);
  });

  it("follows the shopper's language, right to left in Arabic", async () => {
    localStorage.setItem("maker-shop-locale", "ar-EG");
    await mount("/");
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
    // The figure as the shop formats it for the language, still in the mono face.
    expect($(".po-hero-sticker .sh-mono")!.textContent).toBe(new Intl.NumberFormat("ar-EG").format(3));
  });
});

const SCREENS: { name: string; path: string; shows: string }[] = [
  { name: "the home, every section", path: "/", shows: ".po-story" },
  { name: "the catalogue", path: "/pieces", shows: ".sh-grid .po-card" },
  { name: "a piece", path: "/piece/coast-wal", shows: ".sh-total-bar" },
  { name: "a legal text with its parts", path: "/terms", shows: ".po-doc .lg-toc" },
];

describe.each([
  ["en-US", "ltr"],
  ["ar-EG", "rtl"],
] as const)("Poster under axe in %s", (locale, dir) => {
  describe.each(["light", "dark"] as const)("in the %s theme", (theme) => {
    it.each(SCREENS.map((s) => [s.name, s] as const))("%s", async (label, screen) => {
      localStorage.setItem("maker-shop-locale", locale);
      localStorage.setItem("maker-shop-theme", theme);
      await mount(screen.path);
      expect(document.documentElement.getAttribute("dir")).toBe(dir);
      expect(document.documentElement.getAttribute("data-look")).toBe("poster");
      expect($(screen.shows), `${label}: never reached ${screen.shows}`).not.toBeNull();
      expect($$("main").length).toBe(1);
      expect($$("h1").length, `${label}: one h1`).toBe(1);
      vi.useRealTimers();
      const result = await axe.run(document, AXE);
      vi.useFakeTimers();
      expect(result.passes.length).toBeGreaterThan(0);
      expect(result.violations.map((v) => `${v.id} (${v.impact ?? "?"}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  });
});

// The store is the shop's: nothing above may leave it wearing Poster for the next file.
afterEach(() => {
  useShop.setState({ catalogue: null });
});
